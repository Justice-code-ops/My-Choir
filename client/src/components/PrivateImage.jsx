import { useEffect, useState } from "react";
import api from "../api/client";
import { useAuthStore } from "../context/authStore";

export default function PrivateImage({ src, alt, className = "", fallback = null }) {
  const token = useAuthStore((state) => state.token);
  const [imageUrl, setImageUrl] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    const abortController = new AbortController();
    setImageUrl("");
    setFailed(false);

    if (!src) return () => abortController.abort();
    if (src.startsWith("data:")) {
      setImageUrl(src);
      return () => abortController.abort();
    }

    api.get(src, {
      responseType: "blob",
      signal: abortController.signal,
      headers: { Accept: "image/*" }
    }).then((response) => {
      if (!response.data.type.startsWith("image/")) throw new Error("Invalid image response");
      objectUrl = URL.createObjectURL(response.data);
      if (active) setImageUrl(objectUrl);
    }).catch(() => {
      if (active && !abortController.signal.aborted) setFailed(true);
    });

    return () => {
      active = false;
      abortController.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src, token]);

  if (!src || failed) return fallback;
  if (!imageUrl) {
    return <span className={`${className} animate-pulse bg-gray-200 dark:bg-dark-600`} aria-label="Loading image" />;
  }
  return <img src={imageUrl} alt={alt} className={className} />;
}
