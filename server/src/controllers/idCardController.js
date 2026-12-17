import { Member } from "../models/Member.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  buildIdCardPayload,
  createVerificationReference,
  isIdCardActive,
  isVerificationReference
} from "../services/idCardService.js";
import { recordAudit } from "../services/auditService.js";

const canManageIdCards = (user) => ["admin", "super-admin"].includes(user.role);

const assertCanAccessMember = (req, member) => {
  if (canManageIdCards(req.user)) return;
  const memberUserId = member.user?._id || member.user;
  if (req.user._id.toString() === memberUserId?.toString()) return;
  throw new ApiError(403, "You do not have permission to access this ID card");
};

export const generateIDCard = asyncHandler(async (req, res) => {
  const member = await Member.findById(req.params.memberId)
    .select("+idCard.verificationToken")
    .populate("user", "email role status");
  if (!member) throw new ApiError(404, "Member not found");
  assertCanAccessMember(req, member);
  if (member.status !== "approved") throw new ApiError(403, "Only approved members can generate ID cards");

  const data = await buildIdCardPayload(member);
  res.json({ success: true, message: "ID card generated", data });
});

export const verifyIDCard = asyncHandler(async (req, res) => {
  const { reference } = req.params;
  if (!isVerificationReference(reference)) throw new ApiError(404, "ID not found");

  const member = await Member.findOne({ "idCard.verificationToken": reference })
    .select("fullName choirId status idCard.expiresAt idCard.revokedAt");
  if (!member) throw new ApiError(404, "ID not found");

  const isValid = isIdCardActive(member);
  const status = member.idCard?.revokedAt
    ? "revoked"
    : member.status !== "approved"
      ? "inactive"
      : member.idCard?.expiresAt && new Date(member.idCard.expiresAt) < new Date()
        ? "expired"
        : "active";

  res.set("Cache-Control", "no-store").json({
    success: true,
    message: isValid ? "ID verified" : "This ID is not valid",
    data: {
      isValid,
      name: member.fullName,
      choirId: member.choirId,
      status,
      validUntil: member.idCard?.expiresAt || null
    }
  });
});

export const downloadIDCard = asyncHandler(async (req, res) => {
  const member = await Member.findById(req.params.memberId)
    .select("+idCard.verificationToken")
    .populate("user", "email role status");
  if (!member) throw new ApiError(404, "Member not found");
  assertCanAccessMember(req, member);
  if (member.status !== "approved") throw new ApiError(403, "Only approved members can download ID cards");

  const data = await buildIdCardPayload(member);
  res.json({ success: true, message: "ID card ready for download", data });
});

export const getMemberIDCard = asyncHandler(async (req, res) => {
  const member = await Member.findOne({ user: req.user._id })
    .select("+idCard.verificationToken")
    .populate("user", "email role status");
  if (!member) throw new ApiError(404, "Member profile not found");
  if (member.status !== "approved") throw new ApiError(403, "Your account must be approved to view your ID card");

  const data = await buildIdCardPayload(member);
  res.set("Cache-Control", "private, no-store").json({ success: true, data });
});

export const revokeIDCard = asyncHandler(async (req, res) => {
  const member = await Member.findById(req.params.memberId).select("+idCard.verificationToken");
  if (!member) throw new ApiError(404, "Member not found");
  if (!member.idCard?.verificationToken) throw new ApiError(400, "This member has no issued ID card");

  member.idCard.revokedAt = new Date();
  await member.save();
  await recordAudit(req, "ID_CARD_REVOKED", "Member", member._id, { choirId: member.choirId });
  res.json({ success: true, message: "ID card verification has been revoked" });
});

export const reissueIDCard = asyncHandler(async (req, res) => {
  const member = await Member.findById(req.params.memberId)
    .select("+idCard.verificationToken")
    .populate("user", "email role status");
  if (!member) throw new ApiError(404, "Member not found");
  if (member.status !== "approved") throw new ApiError(400, "Only approved members can receive an ID card");

  member.idCard = {
    ...member.idCard?.toObject?.(),
    issuedAt: new Date(),
    expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    verificationToken: createVerificationReference(),
    revokedAt: undefined,
    signatureLabel: member.idCard?.signatureLabel || "Choir Secretary"
  };
  await member.save();
  await recordAudit(req, "ID_CARD_REISSUED", "Member", member._id, { choirId: member.choirId });
  const data = await buildIdCardPayload(member);
  res.json({ success: true, message: "ID card reissued", data });
});
