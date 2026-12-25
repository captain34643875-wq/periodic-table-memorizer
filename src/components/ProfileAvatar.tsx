import { useState } from "react";

/**
 * Default profile picture, like a fresh social profile: a person silhouette
 * on a soft circle. Shows the uploaded image when avatar_url is available.
 */
export function ProfileAvatar({ src, className = "" }: { src?: string | null; className?: string }) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  return (
    <span className={`profile-avatar ${className}`.trim()} aria-hidden="true">
      {showImage ? (
        <img src={src ?? ""} alt="" onError={() => setFailed(true)} />
      ) : (
        <svg viewBox="0 0 40 40" focusable="false">
          <circle cx="20" cy="15" r="6.5" />
          <path d="M6.5 40c0-8 5.8-12.5 13.5-12.5S33.5 32 33.5 40Z" />
        </svg>
      )}
    </span>
  );
}
