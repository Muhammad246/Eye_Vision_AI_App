import { useEffect, useState } from "react";
import { Leaf } from "lucide-react";
import { fetchImage } from "../services/api";

export default function AnalysisImage({
  imageUrl,
  alt = "Crop leaf specimen",
  className = "h-12 w-12 rounded-xl object-cover",
}) {
  const [failed, setFailed] = useState(false);
  const [image, setImage] = useState(null);
  const src = image?.path === imageUrl && image?.url;
  useEffect(() => {
    let active = true;
    let url;
    setFailed(false);
    if (imageUrl) fetchImage(imageUrl).then(blob => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setImage({ path: imageUrl, url });
    }).catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [imageUrl]);

  if (!src || failed) {
    return (
      <div
        className={`flex items-center justify-center bg-emerald-50 text-emerald-700 ${className}`}
      >
        <Leaf className="h-5 w-5 opacity-75" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
