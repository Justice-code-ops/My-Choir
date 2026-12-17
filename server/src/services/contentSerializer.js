export const serializeContentItem = (item) => {
  const result = item.toObject();
  const fileUrl = item.file?.publicId ? `/content/${item._id}/file` : null;
  result.file = fileUrl
    ? { url: fileUrl, mimeType: item.file.mimeType, size: item.file.size, version: item.file.version }
    : null;
  if (item.coverImage?.publicId) {
    result.coverImage = { url: fileUrl || `/content/${item._id}/file` };
  } else if (item.coverImage) {
    result.coverImage = { url: item.coverImage.url || null };
  }
  result.replacedFiles = (item.replacedFiles || []).map((entry) => ({
    version: entry.file?.version,
    mimeType: entry.file?.mimeType,
    size: entry.file?.size,
    replacedAt: entry.replacedAt,
    replacedBy: entry.replacedBy
  }));
  return result;
};
