// Uploaded images have unguessable filenames and are never executable content.
export const IMAGE_MAX_BYTES = 8 * 1024 * 1024;
export const UPLOADED_PHOTO_PATTERN = /^\/uploads\/bird-products\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:jpg|png|webp)$/i;

export function isUploadedProductPhoto(value) {
  return typeof value === 'string' && UPLOADED_PHOTO_PATTERN.test(value);
}

export function detectUploadedImageType(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 24 || bytes.length > IMAGE_MAX_BYTES) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return {extension: 'jpg', mime: 'image/jpeg'};
  if (bytes.subarray(0, 8).every((n, i) => n === [137,80,78,71,13,10,26,10][i]) &&
      bytes[12] === 73 && bytes[13] === 72 && bytes[14] === 68 && bytes[15] === 82) {
    return {extension: 'png', mime: 'image/png'};
  }
  if (String.fromCharCode(...bytes.subarray(0,4)) === 'RIFF' &&
      String.fromCharCode(...bytes.subarray(8,12)) === 'WEBP' &&
      ['VP8 ', 'VP8L', 'VP8X'].includes(String.fromCharCode(...bytes.subarray(12,16)))) {
    return {extension: 'webp', mime: 'image/webp'};
  }
  return null;
}
