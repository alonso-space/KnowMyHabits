// Mismo tope que backend/src/utils/images.ts (no comparten código)
const MAX_IMAGE_BYTES = 300 * 1024
const MAX_SIDE = 800

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.8))
}

// Reduce la foto en el navegador: sube rápido, pesa poco y se pierden los metadatos del celular (GPS incluido).
// El servidor igual valida todo: esto no es una medida de seguridad, es comodidad.
export async function resizeImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null)
  if (!bitmap) throw new Error('No se pudo leer la imagen. Prueba con un JPEG, PNG o WebP.')
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No se pudo procesar la imagen.')
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  // Si el navegador no sabe codificar WebP devuelve PNG, que pesa mucho más: en ese caso se usa JPEG
  const webp = await toBlob(canvas, 'image/webp')
  const blob = webp?.type === 'image/webp' ? webp : await toBlob(canvas, 'image/jpeg')
  if (!blob) throw new Error('No se pudo procesar la imagen.')
  if (blob.size > MAX_IMAGE_BYTES) throw new Error('La imagen sigue siendo muy pesada. Prueba con otra.')
  return blob
}
