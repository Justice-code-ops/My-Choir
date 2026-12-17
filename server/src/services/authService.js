import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { MEMBER_STATUSES, ROLES } from "../constants/index.js";
import { Member } from "../models/Member.js";
import { User } from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { parseBoolean } from "../utils/formatters.js";
import { signToken } from "../utils/tokens.js";
import { storeFile, storeProfilePicture } from "./uploadService.js";
import { serializeAuthMember } from "./memberSerializer.js";
import { deleteStoredFile } from "./mediaStorageService.js";

export const serializeUser = (user) => ({
  id: user._id,
  _id: user._id,
  email: user.email,
  role: user.role,
  status: user.status,
  userId: user._id,
  memberId: user.member?._id,
  member: serializeAuthMember(user.member),
  fullName: user.member?.fullName,
  voicePart: user.member?.voicePart,
  choirPost: user.member?.choirPost,
  choirId: user.member?.choirId,
  createdAt: user.member?.createdAt || user.createdAt
});

const buildMemberPayload = (body, profilePicture, auditionRecording, userId) => {
  const fullName = body.fullName || [body.firstName, body.lastName].filter(Boolean).join(" ");

  return {
    user: userId,
    fullName,
    gender: body.gender,
    dob: body.dob || body.dateOfBirth || undefined,
    phone: body.phone,
    email: body.email,
    address: body.address,
    occupation: body.occupation,
    nextOfKin: {
      name: body.nextOfKinName || body.nokName,
      phone: body.nextOfKinPhone || body.nokPhone,
      relationship: body.nextOfKinRelationship
    },
    previousChoirExperience: body.previousChoirExperience,
    voicePart: body.voicePart,
    instrument: body.instrument,
    applicationDetails: {
      motivation: body.motivation,
      availability: body.availability,
      consentConfirmedAt: new Date(),
      auditionRecording
    },
    baptized: parseBoolean(body.baptized),
    confirmed: parseBoolean(body.confirmed),
    dateJoinedChurch: body.dateJoinedChurch || undefined,
    status: MEMBER_STATUSES.PENDING,
    profilePicture
  };
};

export const registerMember = async ({ body, file, auditionFile }) => {
  if (!String(body.motivation || "").trim() || !String(body.availability || "").trim() || !parseBoolean(body.applicationConsent)) {
    throw new ApiError(400, "Motivation, availability, and application consent are required");
  }
  const existing = await User.findOne({ email: body.email.toLowerCase() });
  if (existing) throw new ApiError(409, "An account already exists for this email address");

  const passwordHash = await bcrypt.hash(body.password, env.bcryptRounds);
  const user = await User.create({
    email: body.email.toLowerCase(),
    passwordHash,
    role: ROLES.MEMBER,
    status: MEMBER_STATUSES.PENDING
  });

  let profilePicture;
  let auditionRecording;
  try {
    profilePicture = await storeProfilePicture(file);
    if (auditionFile) auditionRecording = await storeFile(auditionFile, "auditions", { privateAsset: true });
    const member = await Member.create(buildMemberPayload(body, profilePicture, auditionRecording, user._id));
    user.member = member._id;
    await user.save();

    return {
      user: serializeUser(await user.populate("member")),
      member
    };
  } catch (error) {
    await Promise.allSettled([
      User.findByIdAndDelete(user._id),
      deleteStoredFile(profilePicture),
      deleteStoredFile(auditionRecording)
    ]);
    throw error;
  }
};

export const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email: email.toLowerCase() })
    .select("+passwordHash +tokenVersion")
    .populate("member");
  if (!user) throw new ApiError(401, "Invalid email or password");

  const matches = await user.comparePassword(password);
  if (!matches) throw new ApiError(401, "Invalid email or password");

  if (user.status !== MEMBER_STATUSES.APPROVED) {
    throw new ApiError(403, "Your registration must be approved before you can log in");
  }

  user.lastLoginAt = new Date();
  await user.save();

  return {
    token: signToken(user),
    user: serializeUser(user)
  };
};

export const changeUserPassword = async (userId, currentPassword, nextPassword) => {
  const user = await User.findById(userId).select("+passwordHash +tokenVersion");
  if (!user) throw new ApiError(404, "User not found");

  const matches = await user.comparePassword(currentPassword);
  if (!matches) throw new ApiError(401, "Current password is incorrect");

  user.passwordHash = await bcrypt.hash(nextPassword, env.bcryptRounds);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
};

export const hashPassword = async (password) => {
  return bcrypt.hash(password, env.bcryptRounds);
};
