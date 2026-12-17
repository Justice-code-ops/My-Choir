import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { cloudinary, isCloudinaryConfigured } from "../config/cloudinary.js";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, "..", "..");

const imageTypes = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"]
]);
const extensionsByMime = new Map([
  ...imageTypes,
  ["application/pdf", ".pdf"],
  ["application/msword", ".doc"],
  ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".docx"],
  ["audio/mpeg", ".mp3"],
  ["audio/wav", ".wav"],
  ["video/mp4", ".mp4"],
  ["video/webm", ".webm"]
]);

export const detectImageMimeType = (buffer) => {
  if (!Buffer.isBuffer(buffer)) return null;
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
};

export const detectMediaMimeType = (buffer, declaredType) => {
  const imageType = detectImageMimeType(buffer);
  if (imageType) return imageType;
  if (!Buffer.isBuffer(buffer)) return null;
  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") return "application/pdf";
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WAVE") return "audio/wav";
  if (buffer.length >= 8 && buffer.toString("ascii", 4, 8) === "ftyp") return "video/mp4";
  if (buffer.length >= 4 && buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return "video/webm";
  if (buffer.length >= 3 && (buffer.subarray(0, 3).toString("ascii") === "ID3" || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0))) {
    return "audio/mpeg";
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))) {
    return "application/msword";
  }
  if (buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
    return declaredType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ? declaredType : null;
  }
  return null;
};

export const validateMediaFile = (file) => {
  const detectedType = detectMediaMimeType(file?.buffer, file?.mimetype);
  if (!detectedType || detectedType !== file.mimetype || !extensionsByMime.has(detectedType)) {
    throw new ApiError(400, "The uploaded file content does not match a supported file type");
  }
  return detectedType;
};

export const validateProfileImage = (file) => {
  const detectedType = validateMediaFile(file);
  if (!detectedType || detectedType !== file.mimetype || !imageTypes.has(detectedType)) {
    throw new ApiError(400, "The uploaded file is not a supported JPEG, PNG, or WEBP image");
  }
  return detectedType;
};

const uploadToCloudinary = (file, folder, { resourceType, privateAsset = true } = {}) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
        ...(privateAsset ? { type: "authenticated" } : {}),
        use_filename: true,
        unique_filename: true
      },
      (error, result) => {
        if (error) return reject(error);
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          provider: "cloudinary",
          ...(privateAsset ? { accessType: "authenticated" } : {}),
          mimeType: file.mimetype,
          resourceType
        });
      }
    );

    stream.end(file.buffer);
  });

const uploadLocally = async (file, folder, mimeType) => {
  const uploadsPath = path.resolve(serverRoot, env.uploadDir, folder);
  await fs.mkdir(uploadsPath, { recursive: true });
  const extension = extensionsByMime.get(mimeType) || path.extname(file.originalname || "").toLowerCase().replace(/[^a-z0-9.]/g, "").slice(0, 10) || ".bin";
  const safeName = `${Date.now()}-${crypto.randomBytes(16).toString("hex")}${extension}`;
  const target = path.join(uploadsPath, safeName);
  await fs.writeFile(target, file.buffer);

  return {
    url: `/uploads/${folder}/${safeName}`,
    publicId: `${folder}/${safeName}`,
    provider: "local",
    mimeType,
    resourceType: mimeType.startsWith("image/") ? "image" : ["audio/mpeg", "audio/wav", "video/mp4", "video/webm"].includes(mimeType) ? "video" : "raw"
  };
};

export const storeFile = async (file, folder = "library", options = {}) => {
  if (!file) return null;
  const mimeType = validateMediaFile(file);
  if (options.privateImage && !imageTypes.has(mimeType)) {
    throw new ApiError(400, "Profile photos must be JPEG, PNG, or WEBP images");
  }
  const resourceType = mimeType.startsWith("image/")
    ? "image"
    : ["audio/mpeg", "audio/wav", "video/mp4", "video/webm"].includes(mimeType)
      ? "video"
      : "raw";
  if (isCloudinaryConfigured) {
    return uploadToCloudinary(file, `voice-of-light/${folder}`, { resourceType, privateAsset: options.privateAsset !== false });
  }
  return uploadLocally(file, folder, mimeType);
};

export const storeProfilePicture = (file) => storeFile(file, "profiles", { privateImage: true });
