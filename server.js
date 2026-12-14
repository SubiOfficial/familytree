import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { isValidFamilyDeityLocation } from './src/familyDeityLocation.js';
import { isValidRamalakshmiFamily } from './src/ramalakshmiFamily.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'data', 'db.json');
const PORT = process.env.PORT || 3000;
const FAMILY_DEITIES = new Set(['கொன்றையாண்டி அய்யனார்', 'கருப்பஞானியர்', 'பத்திரகாளி அம்மன்']);
const MAX_DATA_URL_LENGTH = 3_600_000;

function isValidFamilyDeityImage(image) {
  return image
    && typeof image.id === 'string'
    && image.id.length <= 100
    && typeof image.name === 'string'
    && image.name.length <= 200
    && typeof image.dataUrl === 'string'
    && image.dataUrl.length <= MAX_DATA_URL_LENGTH
    && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(image.dataUrl);
}

function readDb() {
  try {
    if (fs.existsSync(DB_PATH)) return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
  } catch {}
  return null;
}

function writeDb(db) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
}

const app = express();
app.use(express.json({ limit: '10mb' }));

function saveFamilyDeityImages(deity, images) {
  const db = readDb() || {};
  db.tree = db.tree || { name: 'Family Tree', createdAt: new Date().toISOString().slice(0, 10) };
  const imagesByDeity = db.familyDeityImages && typeof db.familyDeityImages === 'object'
    ? db.familyDeityImages
    : {};
  db.familyDeityImages = { ...imagesByDeity, [deity]: images };
  writeDb(db);
  return images;
}

app.get('/api/family-deities', (req, res) => {
  const db = readDb();
  res.json({
    imagesByDeity: db?.familyDeityImages && typeof db.familyDeityImages === 'object'
      ? db.familyDeityImages
      : {},
  });
});

app.post('/api/family-deities', (req, res) => {
  const { deity, image } = req.body || {};
  if (!FAMILY_DEITIES.has(deity) || !isValidFamilyDeityImage(image)) {
    return res.status(400).json({ error: 'Choose a supported family deity and a valid image.' });
  }

  try {
    const db = readDb() || {};
    const imagesByDeity = db.familyDeityImages && typeof db.familyDeityImages === 'object'
      ? db.familyDeityImages
      : {};
    const deityImages = Array.isArray(imagesByDeity[deity]) ? imagesByDeity[deity] : [];
    const images = saveFamilyDeityImages(deity, [
      ...deityImages,
      { id: image.id, name: image.name, dataUrl: image.dataUrl },
    ]);
    return res.json({ images });
  } catch (error) {
    console.error('Failed to save family deity image:', error);
    return res.status(500).json({ error: 'Could not save family deity image.' });
  }
});

app.patch('/api/family-deities', (req, res) => {
  const { deity, imageId, location } = req.body || {};
  if (!FAMILY_DEITIES.has(deity) || typeof imageId !== 'string' || imageId.length > 100 || !isValidFamilyDeityLocation(location)) {
    return res.status(400).json({ error: 'Choose a supported image and provide a valid location.' });
  }

  try {
    const db = readDb() || {};
    const imagesByDeity = db.familyDeityImages && typeof db.familyDeityImages === 'object'
      ? db.familyDeityImages
      : {};
    const deityImages = Array.isArray(imagesByDeity[deity]) ? imagesByDeity[deity] : [];
    if (!deityImages.some(image => image.id === imageId)) {
      return res.status(404).json({ error: 'The image was not found.' });
    }
    const images = saveFamilyDeityImages(deity, deityImages.map(image => (
      image.id === imageId ? { ...image, location: location || undefined } : image
    )));
    return res.json({ images });
  } catch (error) {
    console.error('Failed to update family deity image location:', error);
    return res.status(500).json({ error: 'Could not update image location.' });
  }
});

app.delete('/api/family-deities', (req, res) => {
  const { deity, imageId } = req.query;
  if (!FAMILY_DEITIES.has(deity) || typeof imageId !== 'string' || imageId.length > 100) {
    return res.status(400).json({ error: 'Choose a supported family deity and image.' });
  }

  try {
    const db = readDb() || {};
    const imagesByDeity = db.familyDeityImages && typeof db.familyDeityImages === 'object'
      ? db.familyDeityImages
      : {};
    const deityImages = Array.isArray(imagesByDeity[deity]) ? imagesByDeity[deity] : [];
    if (!deityImages.some(image => image.id === imageId)) {
      return res.status(404).json({ error: 'The image was not found.' });
    }
    const images = saveFamilyDeityImages(deity, deityImages.filter(image => image.id !== imageId));
    return res.json({ images });
  } catch (error) {
    console.error('Failed to delete family deity image:', error);
    return res.status(500).json({ error: 'Could not delete family deity image.' });
  }
});

app.get('/api/nodes', (req, res) => {
  const db = readDb();
  if (db && Array.isArray(db.nodes)) {
    res.json({
      nodes: db.nodes,
      generations: db.generations || [],
      ramalakshmiFamily: db.ramalakshmiFamily || null,
    });
  } else {
    res.status(404).json({ nodes: [], generations: [], ramalakshmiFamily: null });
  }
});

app.post('/api/nodes', (req, res) => {
  try {
    const payload = req.body;
    const nodes = payload.nodes || (Array.isArray(payload) ? payload : []);
    const generations = payload.generations || [];
    if (
      payload.ramalakshmiFamily !== undefined
      && !isValidRamalakshmiFamily(payload.ramalakshmiFamily)
    ) {
      return res.status(400).json({ error: 'Invalid Ramalakshmi family data.' });
    }
    const sorted = [...nodes].sort((a, b) => {
      if (a.isRoot && !b.isRoot) return -1;
      if (!a.isRoot && b.isRoot) return 1;
      if (a.parentId !== b.parentId) return (a.parentId || 0) - (b.parentId || 0);
      return a.id - b.id;
    });
    const db = readDb() || { tree: { name: 'Family Tree', createdAt: new Date().toISOString().slice(0, 10) } };
    db.nodes = sorted;
    db.generations = generations;
    if (payload.ramalakshmiFamily !== undefined) {
      db.ramalakshmiFamily = payload.ramalakshmiFamily;
    }
    db.tree.updatedAt = new Date().toISOString().slice(0, 10);
    writeDb(db);
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: 'invalid data' });
  }
});

app.get('/api/tree', (req, res) => {
  const db = readDb();
  res.json(db?.tree || {});
});

app.use(express.static(path.join(__dirname, 'dist')));

app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Family Tree app running at http://localhost:${PORT}`);
});
