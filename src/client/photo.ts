import type { Bytes } from '../core/bytes.ts';

/** Makes a photo small and square, and leaves out where and when it was taken. */
export const shrinkPhoto = async (file: Blob, size = 640): Promise<Bytes> => {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(size, side);
  const pen = canvas.getContext('2d')!;
  // Tall photos keep their upper part, because faces are rarely at the bottom.
  const top = (image.height - side) * 0.3;
  pen.drawImage(
    image,
    (image.width - side) / 2,
    top,
    side,
    side,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  image.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.8));
  if (!blob) throw new Error('This photo cannot be read.');
  return new Uint8Array(await blob.arrayBuffer());
};

export const saveFile = (name: string, text: string, type: string) => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
};

/** Prints only one part of the page. */
export const printPart = (part: string) => {
  document.body.dataset.print = part;
  print();
  delete document.body.dataset.print;
};
