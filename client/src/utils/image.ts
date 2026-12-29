/**
 * Shrinks a photo before upload: max 1280px on the long side, JPEG ~80%.
 * Phone cameras produce 3-8 MB photos; this makes uploads fast, keeps them under the
 * server's 5 MB limit, and is plenty of detail for recognising a plate of food.
 */
export async function prepareImageForUpload(file: File, maxSide = 1280, quality = 0.8): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob) return blob;
  } catch {
    /* fall through: the browser couldn't decode it (e.g. some HEIC files) */
  }
  if (file.size <= 5 * 1024 * 1024) return file;
  throw new Error("This photo is too large and couldn't be reduced. Please try a different one.");
}
