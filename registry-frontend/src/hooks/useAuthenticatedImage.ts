import { useEffect, useState } from "react";
import { api } from "../api/axios";

export function useAuthenticatedImage(imageUrl?: string | null) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    setObjectUrl(null);
    if (!imageUrl) {
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;
    api.get<Blob>(imageUrl, { responseType: "blob" }).then(({ data }) => {
      createdUrl = URL.createObjectURL(data);
      if (cancelled) {
        URL.revokeObjectURL(createdUrl);
      } else {
        setObjectUrl(createdUrl);
      }
    }).catch(() => {
      if (!cancelled) setObjectUrl(null);
    });

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [imageUrl]);

  return objectUrl;
}
