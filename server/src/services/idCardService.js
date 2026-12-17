import crypto from "crypto";
import QRCode from "qrcode";
import { env } from "../config/env.js";
import { generateChoirId } from "../utils/idGenerator.js";

export const createVerificationReference = () => crypto.randomBytes(32).toString("base64url");

export const buildVerificationUrl = (reference) =>
  `${env.publicAppUrl.replace(/\/+$/, "")}/verify/${encodeURIComponent(reference)}`;

export const isVerificationReference = (reference) =>
  typeof reference === "string" && /^[A-Za-z0-9_-]{43}$/.test(reference);

export const isIdCardActive = (member, now = new Date()) =>
  member.status === "approved"
  && !member.idCard?.revokedAt
  && (!member.idCard?.expiresAt || new Date(member.idCard.expiresAt) >= now);

export const ensureIdCardForMember = async (member) => {
  let changed = false;

  if (!member.choirId) {
    member.choirId = generateChoirId();
    changed = true;
  }

  if (!member.idCard?.verificationToken && !member.idCard?.revokedAt) {
    member.idCard = {
      ...member.idCard?.toObject?.(),
      issuedAt: member.idCard?.issuedAt || new Date(),
      expiresAt: member.idCard?.expiresAt || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      signatureLabel: member.idCard?.signatureLabel || "Choir Secretary",
      verificationToken: createVerificationReference()
    };
    changed = true;
  }

  if (!member.idCard?.issuedAt || !member.idCard?.expiresAt) {
    member.idCard = {
      ...member.idCard?.toObject?.(),
      issuedAt: member.idCard?.issuedAt || new Date(),
      expiresAt: member.idCard?.expiresAt || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      signatureLabel: member.idCard?.signatureLabel || "Choir Secretary"
    };
    changed = true;
  }

  if (changed) {
    await member.save();
  }

  return member;
};

export const buildIdCardPayload = async (member) => {
  await ensureIdCardForMember(member);
  const verificationUrl = buildVerificationUrl(member.idCard.verificationToken || "");
  const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 320
  });
  const accountRole = typeof member.user === "object" ? member.user?.role : undefined;
  const fallbackPost = ["admin", "super-admin"].includes(accountRole) ? "Choir Administrator" : "Choir Member";
  const officialPost = member.choirPost || fallbackPost;

  return {
    choirName: env.organizationName,
    churchName: env.churchName,
    logoUrl: "/assets/logo.png",
    member: {
      fullName: member.fullName,
      membershipId: member.choirId,
      choirId: member.choirId,
      role: officialPost,
      choirPost: officialPost,
      accountRole: accountRole || "member",
      voicePart: member.voicePart,
      phone: member.phone,
      email: member.email,
      photoUrl: member.profilePicture?.publicId
        ? `/members/${member._id}/photo?v=${new Date(member.updatedAt || 0).getTime()}`
        : null,
      dateJoined: member.dateJoinedChoir || member.dateJoinedChurch || member.createdAt,
      registrationDate: member.createdAt,
      status: member.status,
      isActive: isIdCardActive(member)
    },
    issuedAt: member.idCard?.issuedAt,
    expiresAt: member.idCard?.expiresAt,
    signatureLabel: member.idCard?.signatureLabel || "Choir Secretary",
    verificationUrl,
    qrCodeDataUrl
  };
};
