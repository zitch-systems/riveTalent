// lib/rive/photos.ts — makes a phone's CV photos small enough to send (browser only).

const SIDE = 2000;
const SMALL_ENOUGH = 900_000;

/** The photo at a size that is still easy to read. The original when the browser can't open it. */
async function shrink(photo: File): Promise<File> {
  try {
    const image = await createImageBitmap(photo, { imageOrientation: 'from-image' });
    const scale = Math.min(1, SIDE / Math.max(image.width, image.height));
    if (scale === 1 && photo.size <= SMALL_ENOUGH) return photo;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const small = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', 0.85));
    return small ? new File([small], photo.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : photo;
  } catch { return photo; }
}

export const readyToSend = (files: File[]) =>
  Promise.all(files.map(file => file.type.startsWith('image/') ? shrink(file) : file));
