import { Member } from "../models/Member.js";
import { User } from "../models/User.js";
import { Payment } from "../models/Payment.js";
import { Attendance } from "../models/Attendance.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getPagination } from "../utils/pagination.js";
import { getDueMonths, calculateBalance } from "../services/paymentService.js";
import { recordAudit } from "../services/auditService.js";
import { storeProfilePicture } from "../services/uploadService.js";
import { sendPrivateProfilePhoto } from "../services/privatePhotoService.js";
import { serializeMember } from "../services/memberSerializer.js";
import { parseBoolean } from "../utils/formatters.js";

const canManageMembers = (user) => ["admin", "super-admin"].includes(user.role);

const assertCanAccessMember = (req, member) => {
  if (canManageMembers(req.user)) return;
  if (req.user._id.toString() === member.user.toString()) return;
  throw new ApiError(403, "Unauthorized");
};

export const getProfile = asyncHandler(async (req, res) => {
  const member = await Member.findOne({ user: req.user._id }).populate("user", "email role status");
  if (!member) {
    throw new ApiError(404, "Member profile not found");
  }

  res.json({
    success: true,
    data: serializeMember(member)
  });
});

export const getMemberById = asyncHandler(async (req, res) => {
  const member = await Member.findById(req.params.id).populate("user", "email role status");
  if (!member) {
    throw new ApiError(404, "Member not found");
  }

  res.json({
    success: true,
    data: serializeMember(member)
  });
});

export const listMembers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { status, voicePart, search } = req.query;

  const filter = {};
  if (status) filter.status = status;
  if (voicePart) filter.voicePart = voicePart;

  if (search) {
    filter.$text = { $search: search };
  }

  const total = await Member.countDocuments(filter);
  const members = await Member.find(filter)
    .populate("user", "email role status")
    .populate("approval.reviewedBy", "email")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  res.json({
    success: true,
    data: members.map(serializeMember),
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

export const searchMembers = asyncHandler(async (req, res) => {
  const { q } = req.query;

  if (typeof q !== "string" || q.trim().length < 2 || q.trim().length > 80) {
    throw new ApiError(400, "Search query must be at least 2 characters");
  }

  const escapedQuery = q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const members = await Member.find({
    status: "approved",
    showInDirectory: true,
    $or: [
      { fullName: { $regex: escapedQuery, $options: "i" } },
      { voicePart: { $regex: escapedQuery, $options: "i" } },
      { choirPost: { $regex: escapedQuery, $options: "i" } }
    ]
  })
    .select("fullName voicePart choirPost showProfilePhotoInDirectory profilePicture.publicId")
    .sort({ fullName: 1 })
    .limit(Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 10, 1), 50));

  res.json({
    success: true,
    data: members.map((member) => ({
      _id: member._id,
      fullName: member.fullName,
      voicePart: member.voicePart,
      choirPost: member.choirPost || "Choir Member",
      profilePicture: member.showProfilePhotoInDirectory && member.profilePicture?.publicId
        ? { url: `/members/${member._id}/photo?v=${new Date(member.updatedAt || 0).getTime()}` }
        : null
    }))
  });
});

export const getProfilePhoto = asyncHandler(async (req, res) => {
  const member = await Member.findOne({ user: req.user._id });
  if (!member) throw new ApiError(404, "Member profile not found");
  await sendPrivateProfilePhoto(member, res);
});

export const getMemberPhoto = asyncHandler(async (req, res) => {
  const member = await Member.findById(req.params.id);
  if (!member) throw new ApiError(404, "Member not found");

  const canAccess = canManageMembers(req.user) || req.user._id.toString() === member.user.toString();
  const directoryAccess = req.user.status === "approved"
    && member.status === "approved"
    && member.showInDirectory
    && member.showProfilePhotoInDirectory;
  if (!canAccess && !directoryAccess) throw new ApiError(403, "You do not have permission to access this photo");

  await sendPrivateProfilePhoto(member, res);
});

export const updateMember = asyncHandler(async (req, res) => {
  const member = req.params.id
    ? await Member.findById(req.params.id)
    : await Member.findOne({ user: req.user._id });

  if (!member) {
    throw new ApiError(404, "Member not found");
  }

  assertCanAccessMember(req, member);

  const allowedFields = [
    "fullName",
    "gender",
    "dob",
    "phone",
    "address",
    "occupation",
    "nextOfKin",
    "previousChoirExperience",
    "voicePart",
    "instrument",
    "baptized",
    "confirmed",
    "emergencyNotes",
    "dateJoinedChurch",
    "showInDirectory",
    "showProfilePhotoInDirectory"
  ];
  const adminOnlyFields = ["choirPost"];
  const editableFields = canManageMembers(req.user)
    ? [...allowedFields, ...adminOnlyFields]
    : allowedFields;

  const requiredStringFields = ["fullName", "gender", "phone", "address", "voicePart"];

  requiredStringFields.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(req.body, field) && !String(req.body[field] || "").trim()) {
      throw new ApiError(400, `${field} cannot be empty`);
    }
  });

  if (req.body.nextOfKinName || req.body.nextOfKinPhone || req.body.nextOfKinRelationship) {
    member.nextOfKin = {
      name: req.body.nextOfKinName || member.nextOfKin?.name,
      phone: req.body.nextOfKinPhone || member.nextOfKin?.phone,
      relationship: req.body.nextOfKinRelationship || member.nextOfKin?.relationship
    };
  }

  editableFields.forEach((key) => {
    if (!Object.prototype.hasOwnProperty.call(req.body, key)) return;

    if (key === "nextOfKin") {
      member.nextOfKin = req.body.nextOfKin;
      return;
    }

    if (["baptized", "confirmed", "showInDirectory", "showProfilePhotoInDirectory"].includes(key)) {
      member[key] = parseBoolean(req.body[key]);
      return;
    }

    if (["dob", "dateJoinedChurch"].includes(key)) {
      member[key] = req.body[key] ? new Date(req.body[key]) : undefined;
      return;
    }

    member[key] = typeof req.body[key] === "string" ? req.body[key].trim() : req.body[key];
  });

  if (!member.showInDirectory) member.showProfilePhotoInDirectory = false;

  if (req.file) {
    member.profilePicture = await storeProfilePicture(req.file);
  }

  await member.save();

  // Record audit
  await recordAudit(req, "MEMBER_UPDATED", "Member", member._id, {
    fields: [
      ...Object.keys(req.body).filter((k) => editableFields.includes(k) || k.startsWith("nextOfKin")),
      ...(req.file ? ["profilePicture"] : [])
    ]
  });

  res.json({
    success: true,
    message: "Member updated successfully",
    data: serializeMember(member)
  });
});

export const getMemberStats = asyncHandler(async (req, res) => {
  const member = await Member.findById(req.params.id);
  if (!member) {
    throw new ApiError(404, "Member not found");
  }

  assertCanAccessMember(req, member);

  // Get payment stats
  const dueMonths = getDueMonths(member);
  const payments = await Payment.find({ member: member._id });
  const paidMonths = payments.filter((p) => p.status === "paid").length;
  const balance = await calculateBalance(member);

  // Get attendance stats
  const attendanceRecords = await Attendance.find({ member: member._id });
  const present = attendanceRecords.filter((a) => a.status === "present").length;
  const late = attendanceRecords.filter((a) => a.status === "late").length;
  const absent = attendanceRecords.filter((a) => a.status === "absent").length;

  res.json({
    success: true,
    data: {
      memberInfo: {
        id: member._id,
        name: member.fullName,
        voicePart: member.voicePart,
        status: member.status
      },
      payments: {
        dueMonths: dueMonths.length,
        paidMonths,
        unpaidMonths: dueMonths.length - paidMonths,
        balance
      },
      attendance: {
        total: attendanceRecords.length,
        present,
        late,
        absent,
        attendanceRate: attendanceRecords.length > 0 ? (present / attendanceRecords.length * 100).toFixed(2) + "%" : "0%"
      }
    }
  });
});

export const deleteMember = asyncHandler(async (req, res) => {
  const member = await Member.findByIdAndDelete(req.params.id);
  if (!member) {
    throw new ApiError(404, "Member not found");
  }

  // Delete associated user account
  await User.deleteOne({ _id: member.user });

  // Record audit
  await recordAudit(req, "MEMBER_DELETED", "Member", member._id, {
    name: member.fullName
  });

  res.json({
    success: true,
    message: "Member deleted successfully"
  });
});

export const restoreMember = asyncHandler(async (req, res) => {
  const member = await Member.findById(req.params.id);
  if (!member) {
    throw new ApiError(404, "Member not found");
  }

  if (member.status === "suspended") {
    member.status = "approved";
    await member.save();

    // Record audit
    await recordAudit(req, "MEMBER_RESTORED", "Member", member._id, {});

    res.json({
      success: true,
      message: "Member restored successfully",
      data: member
    });
  } else {
    throw new ApiError(400, "Member is not suspended");
  }
});
