import { ContentItem } from "../models/ContentItem.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getPagination } from "../utils/pagination.js";
import { parseBoolean, slugify } from "../utils/formatters.js";
import { recordAudit } from "../services/auditService.js";
import { storeFile } from "../services/uploadService.js";
import { sendStoredFile, deleteStoredFile } from "../services/mediaStorageService.js";
import { serializeContentItem } from "../services/contentSerializer.js";

const mediaTypes = ["music-audio", "music-sheet", "resource", "gallery-image", "gallery-video"];
const fileTypeByContentType = {
  "music-audio": (mime) => mime.startsWith("audio/"),
  "music-sheet": (mime) => ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"].includes(mime) || mime.startsWith("image/"),
  resource: () => true,
  "gallery-image": (mime) => mime.startsWith("image/"),
  "gallery-video": (mime) => mime.startsWith("video/")
};

const parseMediaPayload = (body) => ({
  title: String(body.title || "").trim(),
  summary: String(body.summary || "").trim(),
  category: String(body.category || "").trim(),
  composer: String(body.composer || "").trim(),
  voicePart: body.voicePart || undefined,
  mediaGroup: String(body.mediaGroup || "").trim(),
  featured: parseBoolean(body.featured),
  tags: normalizeTags(body.tags),
  visibility: ["public", "members", "admins"].includes(body.visibility) ? body.visibility : "admins",
  published: Object.prototype.hasOwnProperty.call(body, "published") ? parseBoolean(body.published) : false,
  approvedForPublic: parseBoolean(body.approvedForPublic),
  consentConfirmed: parseBoolean(body.consentConfirmed)
});

const assertPublicMediaApproved = (payload) => {
  if (payload.visibility === "public" && payload.published && (!payload.approvedForPublic || !payload.consentConfirmed)) {
    throw new ApiError(400, "Public media requires explicit publication approval and consent confirmation");
  }
};

const blogFields = ["title", "summary", "body", "category", "tags", "visibility", "published", "approvedForPublic", "consentConfirmed"];

const normalizeTags = (tags) => {
  if (Array.isArray(tags)) {
    return tags.map((tag) => String(tag).trim()).filter(Boolean);
  }

  if (typeof tags === "string") {
    return tags.split(",").map((tag) => tag.trim()).filter(Boolean);
  }

  return [];
};

const buildUniqueSlug = async (title, excludedId) => {
  const baseSlug = slugify(title);
  if (!baseSlug) {
    throw new ApiError(400, "A valid title is required");
  }

  let slug = baseSlug;
  let counter = 2;

  while (
    await ContentItem.exists({
      type: "blog",
      slug,
      ...(excludedId ? { _id: { $ne: excludedId } } : {})
    })
  ) {
    slug = `${baseSlug}-${counter}`;
    counter += 1;
  }

  return slug;
};

const buildBlogPayload = (body) => {
  const payload = {};

  blogFields.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(body, field)) {
      payload[field] = body[field];
    }
  });

  if (payload.title) payload.title = String(payload.title).trim();
  if (payload.summary) payload.summary = String(payload.summary).trim();
  if (payload.body) payload.body = String(payload.body).trim();
  if (payload.category) payload.category = String(payload.category).trim();
  if (Object.prototype.hasOwnProperty.call(payload, "tags")) payload.tags = normalizeTags(payload.tags);
  if (!payload.visibility) payload.visibility = "admins";
  if (Object.prototype.hasOwnProperty.call(payload, "published")) payload.published = parseBoolean(payload.published);
  if (Object.prototype.hasOwnProperty.call(payload, "approvedForPublic")) payload.approvedForPublic = parseBoolean(payload.approvedForPublic);
  if (Object.prototype.hasOwnProperty.call(payload, "consentConfirmed")) payload.consentConfirmed = parseBoolean(payload.consentConfirmed);

  return payload;
};

export const listBlogPosts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const { published, search } = req.query;
  const filter = { type: "blog" };

  if (published === "true") filter.published = true;
  if (published === "false") filter.published = false;
  if (search) filter.$text = { $search: search };

  const total = await ContentItem.countDocuments(filter);
  const posts = await ContentItem.find(filter)
    .populate("createdBy", "email role")
    .sort({ updatedAt: -1 })
    .skip(skip)
    .limit(limit);

  res.json({
    success: true,
    data: posts,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

export const createBlogPost = asyncHandler(async (req, res) => {
  const payload = buildBlogPayload(req.body);
  if (!Object.prototype.hasOwnProperty.call(payload, "published")) payload.published = false;
  if (!Object.prototype.hasOwnProperty.call(payload, "visibility")) payload.visibility = "admins";

  if (!payload.title || !payload.body) {
    throw new ApiError(400, "Title and body are required");
  }
  if (payload.visibility === "public" && payload.published && (!payload.approvedForPublic || !payload.consentConfirmed)) {
    throw new ApiError(400, "Public posts require explicit publication approval and consent confirmation");
  }

  payload.type = "blog";
  payload.slug = await buildUniqueSlug(payload.title);
  payload.createdBy = req.user._id;
  if (payload.published) payload.publishedAt = new Date();

  const post = await ContentItem.create(payload);

  await recordAudit(req, "BLOG_POST_CREATED", "ContentItem", post._id, {
    title: post.title,
    published: post.published
  });

  res.status(201).json({
    success: true,
    message: "Blog post created",
    data: post
  });
});

export const updateBlogPost = asyncHandler(async (req, res) => {
  const post = await ContentItem.findOne({ _id: req.params.id, type: "blog" });
  if (!post) {
    throw new ApiError(404, "Blog post not found");
  }

  const payload = buildBlogPayload(req.body);

  const effectiveVisibility = payload.visibility || post.visibility;
  const effectivePublished = Object.prototype.hasOwnProperty.call(payload, "published") ? payload.published : post.published;
  const effectiveApproval = Object.prototype.hasOwnProperty.call(payload, "approvedForPublic") ? payload.approvedForPublic : post.approvedForPublic;
  const effectiveConsent = Object.prototype.hasOwnProperty.call(payload, "consentConfirmed") ? payload.consentConfirmed : post.consentConfirmed;
  if (effectiveVisibility === "public" && effectivePublished && (!effectiveApproval || !effectiveConsent)) {
    throw new ApiError(400, "Public posts require explicit publication approval and consent confirmation");
  }

  if (Object.prototype.hasOwnProperty.call(payload, "title") && !payload.title) {
    throw new ApiError(400, "Title cannot be empty");
  }

  if (Object.prototype.hasOwnProperty.call(payload, "body") && !payload.body) {
    throw new ApiError(400, "Body cannot be empty");
  }

  if (payload.title && payload.title !== post.title) {
    payload.slug = await buildUniqueSlug(payload.title, post._id);
  }

  if (payload.published === true && !post.publishedAt) {
    payload.publishedAt = new Date();
  }

  Object.assign(post, payload);
  await post.save();

  await recordAudit(req, "BLOG_POST_UPDATED", "ContentItem", post._id, {
    title: post.title,
    published: post.published
  });

  res.json({
    success: true,
    message: "Blog post updated",
    data: post
  });
});

export const deleteBlogPost = asyncHandler(async (req, res) => {
  const post = await ContentItem.findOneAndDelete({ _id: req.params.id, type: "blog" });
  if (!post) {
    throw new ApiError(404, "Blog post not found");
  }

  await recordAudit(req, "BLOG_POST_DELETED", "ContentItem", post._id, {
    title: post.title
  });

  res.json({
    success: true,
    message: "Blog post deleted"
  });
});

export const listMedia = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { type: { $in: mediaTypes } };
  if (req.query.type && mediaTypes.includes(req.query.type)) filter.type = req.query.type;
  if (req.query.search) {
    const query = String(req.query.search).trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.title = { $regex: query, $options: "i" };
  }
  const total = await ContentItem.countDocuments(filter);
  const items = await ContentItem.find(filter)
    .populate("createdBy updatedBy", "email role")
    .sort({ updatedAt: -1 })
    .skip(skip)
    .limit(limit);
  res.json({
    success: true,
    data: items.map(serializeContentItem),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
});

export const createMedia = asyncHandler(async (req, res) => {
  const payload = parseMediaPayload(req.body);
  if (!mediaTypes.includes(req.body.type)) throw new ApiError(400, "Unsupported library material type");
  if (!payload.title || payload.title.length > 160) throw new ApiError(400, "A title of 160 characters or fewer is required");
  if (!req.file) throw new ApiError(400, "A material file is required");
  if (!fileTypeByContentType[req.body.type](req.file.mimetype)) throw new ApiError(400, "The selected file type does not match this material");
  assertPublicMediaApproved(payload);

  const storedFile = await storeFile(req.file, "library", { privateAsset: true });
  const item = await ContentItem.create({
    ...payload,
    type: req.body.type,
    file: { ...storedFile, size: req.file.size, version: 1 },
    publishedAt: payload.published ? new Date() : undefined,
    createdBy: req.user._id,
    updatedBy: req.user._id
  });
  await recordAudit(req, "LIBRARY_ITEM_CREATED", "ContentItem", item._id, { type: item.type, title: item.title });
  res.status(201).json({ success: true, message: "Library material saved", data: serializeContentItem(item) });
});

export const updateMedia = asyncHandler(async (req, res) => {
  const item = await ContentItem.findOne({ _id: req.params.id, type: { $in: mediaTypes } });
  if (!item) throw new ApiError(404, "Library material not found");

  const payload = parseMediaPayload(req.body);
  for (const field of ["title", "summary", "category", "composer", "voicePart", "mediaGroup", "featured", "tags", "visibility", "published", "approvedForPublic", "consentConfirmed"]) {
    if (Object.prototype.hasOwnProperty.call(req.body, field)) item[field] = payload[field];
  }
  if (!item.title || item.title.length > 160) throw new ApiError(400, "A title of 160 characters or fewer is required");
  assertPublicMediaApproved(item);

  if (req.file) {
    if (!fileTypeByContentType[item.type](req.file.mimetype)) throw new ApiError(400, "The selected file type does not match this material");
    const storedFile = await storeFile(req.file, "library", { privateAsset: true });
    if (item.file?.publicId) {
      item.replacedFiles.push({
        file: { ...item.file.toObject(), version: item.file.version || 1 },
        replacedAt: new Date(),
        replacedBy: req.user._id
      });
    }
    item.file = { ...storedFile, size: req.file.size, version: (item.file?.version || 0) + 1 };
  }

  item.publishedAt = item.published ? item.publishedAt || new Date() : undefined;
  item.updatedBy = req.user._id;
  await item.save();
  await recordAudit(req, "LIBRARY_ITEM_UPDATED", "ContentItem", item._id, { type: item.type, title: item.title });
  res.json({ success: true, message: "Library material updated", data: serializeContentItem(item) });
});

export const deleteMedia = asyncHandler(async (req, res) => {
  const item = await ContentItem.findOne({ _id: req.params.id, type: { $in: mediaTypes } });
  if (!item) throw new ApiError(404, "Library material not found");
  const files = [item.file, ...item.replacedFiles.map((entry) => entry.file)].filter((file) => file?.publicId);
  for (const file of files) await deleteStoredFile(file);
  await item.deleteOne();
  await recordAudit(req, "LIBRARY_ITEM_DELETED", "ContentItem", item._id, { title: item.title });
  res.json({ success: true, message: "Library material removed" });
});

export const getContentFile = asyncHandler(async (req, res) => {
  const item = await ContentItem.findById(req.params.id);
  if (!item?.file?.publicId) throw new ApiError(404, "File not found");

  const publiclyReleased = item.published
    && item.visibility === "public"
    && item.approvedForPublic
    && item.consentConfirmed;
  const isLeader = ["admin", "super-admin"].includes(req.user?.role);
  const memberAccess = req.user?.status === "approved" && item.visibility === "members";
  if (!publiclyReleased && !isLeader && !memberAccess) {
    if (!req.user) throw new ApiError(401, "Authentication required");
    throw new ApiError(403, "You do not have access to this material");
  }

  await sendStoredFile(item.file, res, { fileName: item.title });
});

export const listAvailableContent = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const visibilityOptions = [{
    visibility: "public",
    approvedForPublic: true,
    consentConfirmed: true
  }];
  if (req.user?.status === "approved" && req.user.role === "member") {
    visibilityOptions.push({ visibility: "members" });
  }

  const filter = {
    type: { $in: mediaTypes },
    published: true,
    $and: [{ $or: visibilityOptions }]
  };
  if (req.query.type && mediaTypes.includes(req.query.type)) filter.type = req.query.type;
  if (req.query.category) filter.category = String(req.query.category).trim().slice(0, 80);
  if (req.query.voicePart) filter.voicePart = String(req.query.voicePart).trim().slice(0, 30);
  if (req.query.search) {
    const query = String(req.query.search).trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$and.push({
      $or: [
        { title: { $regex: query, $options: "i" } },
        { composer: { $regex: query, $options: "i" } },
        { category: { $regex: query, $options: "i" } },
        { tags: { $regex: query, $options: "i" } }
      ]
    });
  }

  const [items, total] = await Promise.all([
    ContentItem.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit),
    ContentItem.countDocuments(filter)
  ]);
  res.json({
    success: true,
    data: items.map(serializeContentItem),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
});
