const QUALITY = 0.85;

/**
 * A JPEG copy of an image whose longest side is `maxSide` pixels at most. Drawn anew, it leaves
 * behind what cameras write in their photos, such as where they were taken.
 */
export async function shrinkImage(image: Blob, maxSide: number): Promise<Blob> {
  const bitmap = await createImageBitmap(image);
  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (context === null) {
      throw new Error('This browser cannot draw images.');
    }
    // JPEG has no transparency, which would turn black.
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob === null) {
            reject(new Error('The image could not be encoded.'));
          } else {
            resolve(blob);
          }
        },
        'image/jpeg',
        QUALITY,
      );
    });
  } finally {
    bitmap.close();
  }
}
