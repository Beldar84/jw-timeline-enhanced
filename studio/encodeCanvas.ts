export type EncodedCard = { blob: Blob; extension: 'webp' | 'jpg' };

/** Returns the image format the browser actually encoded, with a JPEG fallback for Safari. */
export async function encodeCanvas(canvas: Pick<HTMLCanvasElement, 'toBlob'>): Promise<EncodedCard> {
  const toBlob = (type: string, quality: number) =>
    new Promise<Blob | null>((resolveBlob, reject) => {
      try {
        canvas.toBlob(resolveBlob, type, quality);
      } catch (error) {
        reject(error);
      }
    });

  const webp = await toBlob('image/webp', 0.84);
  if (webp?.type === 'image/webp') return { blob: webp, extension: 'webp' };

  const jpeg = await toBlob('image/jpeg', 0.88);
  if (jpeg?.type === 'image/jpeg') return { blob: jpeg, extension: 'jpg' };
  throw new Error('No se pudo generar la imagen de la carta.');
}
