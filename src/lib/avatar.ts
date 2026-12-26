/** Largest profile photo accepted from the device. */
export const AVATAR_FILE_MAX_BYTES = 5 * 1024 * 1024;
const AVATAR_SIZE = 256;

/**
 * Turns a picked photo into a small square JPEG data URL (256×256) so it can
 * be saved in profiles.avatar_url without a separate storage bucket.
 */
export async function fileToAvatarDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("avatar-not-image");
  if (file.size > AVATAR_FILE_MAX_BYTES) throw new Error("avatar-too-large");
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const next = new Image();
      next.onload = () => resolve(next);
      next.onerror = () => reject(new Error("avatar-decode"));
      next.src = objectUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = AVATAR_SIZE;
    canvas.height = AVATAR_SIZE;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("avatar-canvas");
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side) throw new Error("avatar-decode");
    context.fillStyle = "#f5f5f7";
    context.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
    context.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      AVATAR_SIZE,
      AVATAR_SIZE,
    );
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
