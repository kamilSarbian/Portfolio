// Mirrors the backend upload rules (core/config.py: allowed_mime, max_upload_mb) so
// users get an immediate, translated message instead of a failed upload.
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export function getImageFileErrorKey(file) {
  if (!file) return null;
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return "apiErrors.unsupportedFileType";
  if (file.size > MAX_UPLOAD_BYTES) return "apiErrors.fileTooLarge";
  return null;
}
