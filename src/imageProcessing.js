const MAX_IMAGE_BYTES = 2_500_000;

export async function prepareImage(file, { maxDimension = 1400, maxBytes = MAX_IMAGE_BYTES, quality = 0.82 } = {}) {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose an image file.');
  }

  const image = new Image();
  await new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve();
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image.'));
    };
    image.src = objectUrl;
  });

  const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Image processing is unavailable in this browser.');
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
  if (!blob) throw new Error('Could not prepare the selected image.');
  if (blob.size > maxBytes) {
    throw new Error('This image is still too large after compression. Choose a smaller image.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the prepared image.'));
    reader.readAsDataURL(blob);
  });
}
