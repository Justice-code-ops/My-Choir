export const serializeMember = (member) => {
  const result = member.toObject();
  if (member.user?.email !== undefined || member.user?.role !== undefined) {
    result.user = {
      _id: member.user._id,
      email: member.user.email,
      role: member.user.role,
      status: member.user.status
    };
  } else {
    result.user = member.user?._id || member.user;
  }
  result.profilePicture = member.profilePicture?.publicId
    ? { url: `/members/${member._id}/photo?v=${new Date(member.updatedAt || 0).getTime()}` }
    : null;
  if (result.applicationDetails?.auditionRecording) {
    result.applicationDetails.auditionRecording = {
      available: Boolean(member.applicationDetails.auditionRecording.publicId),
      mimeType: member.applicationDetails.auditionRecording.mimeType,
      size: member.applicationDetails.auditionRecording.size
    };
  }
  return result;
};

export const serializeAuthMember = (member) => {
  if (!member?._id) return null;
  return {
    _id: member._id,
    fullName: member.fullName,
    voicePart: member.voicePart,
    choirPost: member.choirPost,
    choirId: member.choirId,
    status: member.status,
    profilePicture: member.profilePicture?.publicId
      ? { url: `/members/${member._id}/photo?v=${new Date(member.updatedAt || 0).getTime()}` }
      : null,
    createdAt: member.createdAt
  };
};
