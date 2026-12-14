import { get, put } from '@vercel/blob';
import { initialNodes } from '../src/data.js';
import { isValidRamalakshmiFamily, ramalakshmiFamily } from '../src/ramalakshmiFamily.js';

const BLOB_PATH = 'familytree/db.json';
const initialDb = {
  tree: { name: 'Family Tree', createdAt: new Date().toISOString().slice(0, 10) },
  nodes: initialNodes,
  generations: [],
  ramalakshmiFamily,
};

async function readDb() {
  const blob = await get(BLOB_PATH, { access: 'private', useCache: false });
  if (!blob) {
    await put(BLOB_PATH, JSON.stringify(initialDb), {
      access: 'private',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
    });
    return structuredClone(initialDb);
  }

  return JSON.parse(await new Response(blob.stream).text());
}

async function writeDb(db) {
  await put(BLOB_PATH, JSON.stringify(db), {
    access: 'private',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json',
  });
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const db = await readDb();

    if (req.method === 'GET') {
      return res.status(200).json({
        nodes: Array.isArray(db.nodes) ? db.nodes : [],
        generations: Array.isArray(db.generations) ? db.generations : [],
        ramalakshmiFamily: isValidRamalakshmiFamily(db.ramalakshmiFamily)
          ? db.ramalakshmiFamily
          : null,
      });
    }

    const payload = req.body;
    const nodes = payload?.nodes || (Array.isArray(payload) ? payload : null);
    if (!Array.isArray(nodes)) {
      return res.status(400).json({ error: 'Expected a nodes array' });
    }
    if (
      payload?.ramalakshmiFamily !== undefined
      && !isValidRamalakshmiFamily(payload.ramalakshmiFamily)
    ) {
      return res.status(400).json({ error: 'Invalid Ramalakshmi family data.' });
    }

    const generations = Array.isArray(payload?.generations) ? payload.generations : [];
    const sorted = [...nodes].sort((a, b) => {
      if (a.isRoot && !b.isRoot) return -1;
      if (!a.isRoot && b.isRoot) return 1;
      if (a.parentId !== b.parentId) return (a.parentId || 0) - (b.parentId || 0);
      return a.id - b.id;
    });

    db.nodes = sorted;
    db.generations = generations;
    if (payload?.ramalakshmiFamily !== undefined) {
      db.ramalakshmiFamily = payload.ramalakshmiFamily;
    }
    db.tree = db.tree || { name: 'Family Tree', createdAt: new Date().toISOString().slice(0, 10) };
    db.tree.updatedAt = new Date().toISOString().slice(0, 10);
    await writeDb(db);

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error('Failed to access family-tree Blob data:', error);
    return res.status(500).json({ error: 'Could not load or save family-tree data.' });
  }
}
