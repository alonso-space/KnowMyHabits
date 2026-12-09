import { HttpError } from "./httpError.ts";

// Igual que el CHECK de food_images.data; el frontend reduce la foto muy por debajo de este tope
export const MAX_IMAGE_BYTES = 300 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type ImageUpload = { content_type: string; data: Buffer };

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// El formato se deduce de los primeros bytes: el Content-Type que declara el cliente no es confiable
export function detectImageType(data: Buffer): string | null {
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "image/jpeg";
  if (data.length >= 8 && data.subarray(0, 8).equals(PNG_SIGNATURE)) return "image/png";
  if (data.length >= 12 && data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  return null;
}

// express.raw deja req.body sin tocar (undefined) si el Content-Type no es una imagen permitida
export function parseImageBody(body: unknown): ImageUpload {
  if (!Buffer.isBuffer(body)) throw new HttpError(415, "Sube una imagen JPEG, PNG o WebP.");
  const content_type = detectImageType(body);
  if (content_type === null || body.length > MAX_IMAGE_BYTES) throw new HttpError(400, "La imagen no es válida: usa un JPEG, PNG o WebP de hasta 300 KB.");
  return { content_type, data: body };
}
