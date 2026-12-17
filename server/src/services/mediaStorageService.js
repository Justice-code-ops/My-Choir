import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { cloudinary, isCloudinaryConfigured } from "../config/cloudinary.js";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { detectMediaMimeType } from "./uploadService.js";

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const extensionsByMime = new Map([
  ["image/jpeg", "jpg"], ["image/png", "png"], ["image/webp", "webp"],
  ["application/pdf", "pdf"], ["application/msword", "doc"],
  ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "docx"],
  ["audio/mpeg", "mp3"], ["audio/wav", "wav"], ["video/mp4", "mp4"], ["video/webm", "webm"]
]);
const inlineTypes = new Set([
  "image/jpeg", "image/png", "image/webp", "application/pdf", "audio/mpeg", "audio/wav", "video/mp4", "video/webm"
]);
const mimeByExtension = new Map([...extensionsByMime.entries()].map(([mime, extension]) => [extension, mime]));
const resourceTypeFor = (file) => file.resourceType || (
  file.mimeType?.startsWith("image/") ? "image"
    : ["audio/mpeg", "audio/wav", "video/mp4", "video/webm"].includes(file.mimeType) ? "video"
      : "raw"
);

export const resolveLocalStoredFile = (publicId) => {
  const uploadRoot = path.resolve(serverRoot, env.uploadDir);
  const candidate = path.resolve(uploadRoot, publicId || "");
  const relative = path.relative(uploadRoot, candidate);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new ApiError(404, "File not found");
  }
  return candidate;
};

const cloudinaryDownloadUrl = (file) => {
  if (!isCloudinaryConfigured) throw new ApiError(503, "Media storage is unavailable");
  const format = extensionsByMime.get(file.mimeType);
  if (!file.publicId || !format) throw new ApiError(404, "File not found");
  return cloudinary.utils.private_download_url(file.publicId, format, {
    resource_type: resourceTypeFor(file),
    type: file.accessType || "upload",
    expires_at: Math.floor(Date.now() / 1000) + 60,
    secure: true
  });
};

export const sendStoredFile = async (file, res, { fileName = "choir-material" } = {}) => {
  if (!file?.publicId) throw new ApiError(404, "File not found");
  const extensionHint = path.extname(file.url || file.publicId).slice(1).toLowerCase();
  const mimeType = file.mimeType || mimeByExtension.get(extensionHint);
  if (!extensionsByMime.has(mimeType)) throw new ApiError(404, "File not found");
  const normalizedFile = { ...file, mimeType };
  let buffer;

  if (file.provider === "cloudinary") {
    const response = await fetch(cloudinaryDownloadUrl(normalizedFile), { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new ApiError(502, "Stored file could not be retrieved");
    const length = Number(response.headers.get("content-length"));
    if (length && length > env.maxFileSizeMb * 1024 * 1024) throw new ApiError(413, "Stored file exceeds the allowed size");
    buffer = Buffer.from(await response.arrayBuffer());
  } else {
    try {
      buffer = await fs.readFile(resolveLocalStoredFile(file.publicId));
    } catch (error) {
      if (error.code === "ENOENT") throw new ApiError(404, "File not found");
      throw error;
    }
  }

  if (buffer.length > env.maxFileSizeMb * 1024 * 1024) throw new ApiError(413, "Stored file exceeds the allowed size");
  const detectedType = detectMediaMimeType(buffer, mimeType);
  if (detectedType !== mimeType) throw new ApiError(415, "Stored file content does not match its saved type");

  const extension = extensionsByMime.get(mimeType);
  const safeName = `${String(fileName).replace(/[^a-z0-9 _-]/gi, "").trim().slice(0, 80) || "choir-material"}.${extension}`;
  res.set({
    "Cache-Control": "private, no-store, max-age=0",
    "Content-Type": mimeType,
    "Content-Disposition": `${inlineTypes.has(mimeType) ? "inline" : "attachment"}; filename="${safeName}"`,
    "X-Content-Type-Options": "nosniff",
    "Cross-Origin-Resource-Policy": "cross-origin",
    Vary: "Authorization, Cookie",
    "Content-Length": buffer.length
  });
  res.send(buffer);
};

export const deleteStoredFile = async (file) => {
  if (!file?.publicId) return;
  if (file.provider === "cloudinary") {
    if (!isCloudinaryConfigured) throw new ApiError(503, "Media storage is unavailable");
    await cloudinary.uploader.destroy(file.publicId, {
      resource_type: resourceTypeFor(file),
      type: file.accessType || "upload",
      invalidate: true
    });
    return;
  }

  try {
    await fs.unlink(resolveLocalStoredFile(file.publicId));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
};
