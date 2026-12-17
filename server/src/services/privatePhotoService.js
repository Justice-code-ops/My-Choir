import { ApiError } from "../utils/ApiError.js";
import { sendStoredFile } from "./mediaStorageService.js";

export const sendPrivateProfilePhoto = async (member, res) => {
  if (!member.profilePicture?.publicId) throw new ApiError(404, "Profile photo not found");
  const picture = member.profilePicture.toObject?.() || member.profilePicture;
  await sendStoredFile({
    ...picture,
    resourceType: "image"
  }, res, { fileName: "profile-photo" });
};
