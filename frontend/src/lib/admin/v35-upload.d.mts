export const IMAGE_MAX_BYTES: number;
export const UPLOADED_PHOTO_PATTERN: RegExp;
export function isUploadedProductPhoto(value: unknown): boolean;
export function detectUploadedImageType(bytes: Uint8Array): {extension: 'jpg' | 'png' | 'webp'; mime: 'image/jpeg' | 'image/png' | 'image/webp'} | null;
