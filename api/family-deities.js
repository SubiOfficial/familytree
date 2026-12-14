import { get, put } from '@vercel/blob';
import { isValidFamilyDeityLocation } from '../src/familyDeityLocation.js';

const BLOB_PATH = 'familytree/family-deities.json';
const DEITIES = new Set(['கொன்றையாண்டி அய்யனார்', 'கருப்பஞானியர்', 'பத்திரகாளி அம்மன்']);
const MAX_DATA_URL_LENGTH = 3_600_000;

async function readImagesByDeity() {
  const blob = await get(BLOB_PATH, { access: 'private', useCache: false });
  if (!blob) return {};
  const data = JSON.parse(await new Response(blob.stream).text());
  return data && typeof data.imagesByDeity === 'object' && data.imagesByDeity
    ? data.imagesByDeity
    : {};
}

async function writeImagesByDeity(imagesByDeity) {
  await put(BLOB_PATH, JSON.stringify({ imagesByDeity }), {
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
  });
}

function isValidImage(image) {
  return image
    && typeof image.id === 'string'
    && image.id.length <= 100
    && typeof image.name === 'string'
    && image.name.length <= 200
    && typeof image.dataUrl === 'string'
    && image.dataUrl.length <= MAX_DATA_URL_LENGTH
    && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(image.dataUrl);
}

export default async function handler(req, res) {
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const imagesByDeity = await readImagesByDeity();
    if (req.method === 'GET') {
      return res.status(200).json({ imagesByDeity });
    }

    const { deity, image, imageId, location } = req.method === 'DELETE'
      ? { deity: req.query.deity, imageId: req.query.imageId }
      : req.body || {};
    if (!DEITIES.has(deity)) {
      return res.status(400).json({ error: 'Choose a supported family deity.' });
    }

    const deityImages = Array.isArray(imagesByDeity[deity]) ? imagesByDeity[deity] : [];
    let updatedImages;
    if (req.method === 'POST') {
      if (!isValidImage(image)) {
        return res.status(400).json({ error: 'Choose a valid family deity image.' });
      }
      updatedImages = [
        ...deityImages,
        { id: image.id, name: image.name, dataUrl: image.dataUrl },
      ];
    } else if (req.method === 'PATCH') {
      if (typeof imageId !== 'string' || imageId.length > 100 || !isValidFamilyDeityLocation(location)) {
        return res.status(400).json({ error: 'Choose a supported image and provide a valid location.' });
      }
      if (!deityImages.some(savedImage => savedImage.id === imageId)) {
        return res.status(404).json({ error: 'The image was not found.' });
      }
      updatedImages = deityImages.map(savedImage => (
        savedImage.id === imageId ? { ...savedImage, location: location || undefined } : savedImage
      ));
    } else {
      if (typeof imageId !== 'string' || imageId.length > 100) {
        return res.status(400).json({ error: 'Choose a supported family deity image.' });
      }
      if (!deityImages.some(savedImage => savedImage.id === imageId)) {
        return res.status(404).json({ error: 'The image was not found.' });
      }
      updatedImages = deityImages.filter(savedImage => savedImage.id !== imageId);
    }

    const updatedImagesByDeity = { ...imagesByDeity, [deity]: updatedImages };
    await writeImagesByDeity(updatedImagesByDeity);
    return res.status(200).json({ images: updatedImages });
  } catch (error) {
    console.error('Failed to access family deity Blob data:', error);
    return res.status(500).json({ error: 'Could not load or save family deity images.' });
  }
}
