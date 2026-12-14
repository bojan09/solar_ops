// Photos are shrunk in the browser (max 1600 px, JPEG 0.82) before upload, to save mobile data and storage.
export const MAX_SIDE = 1600;
export const MAX_BYTES = 10 * 1024 * 1024;

export async function shrink(file: File | Blob): Promise<Blob> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file;
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.82));
  return blob && blob.size < file.size ? blob : file;
}
