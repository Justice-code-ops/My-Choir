import mongoose from "mongoose";
import { CONTENT_TYPES } from "../constants/index.js";

const contentItemSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: CONTENT_TYPES,
      required: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      index: "text"
    },
    slug: {
      type: String,
      trim: true,
      index: true
    },
    summary: String,
    body: String,
    category: String,
    tags: [String],
    composer: { type: String, trim: true, maxlength: 120 },
    voicePart: {
      type: String,
      enum: ["Soprano", "Alto", "Tenor", "Bass", "All", "Not Sure"]
    },
    featured: { type: Boolean, default: false },
    approvedForPublic: { type: Boolean, default: false, index: true },
    consentConfirmed: { type: Boolean, default: false },
    mediaGroup: { type: String, trim: true, index: true },
    file: {
      url: String,
      publicId: String,
      provider: String,
      mimeType: String,
      accessType: String,
      resourceType: String,
      size: Number,
      version: Number
    },
    coverImage: {
      url: String,
      publicId: String,
      provider: String
    },
    durationSeconds: Number,
    published: {
      type: Boolean,
      default: false,
      index: true
    },
    publishedAt: Date,
    visibility: {
      type: String,
      enum: ["public", "members", "admins"],
      default: "admins"
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    replacedFiles: [{
      file: {
        url: String,
        publicId: String,
        provider: String,
        mimeType: String,
        accessType: String,
        resourceType: String,
        size: Number,
        version: Number
      },
      replacedAt: Date,
      replacedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" }
    }]
  },
  { timestamps: true }
);

contentItemSchema.index({ type: 1, publishedAt: -1 });

export const ContentItem = mongoose.model("ContentItem", contentItemSchema);

