import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { isValidFamilyDeityLocation } from './src/familyDeityLocation.js';
import { isValidRamalakshmiFamily } from './src/ramalakshmiFamily.js';

const DB_PATH = path.resolve('data/db.json');
const FAMILY_DEITIES = new Set(['கொன்றையாண்டி அய்யனார்', 'கருப்பஞானியர்']);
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

function nodesApiPlugin() {
  return {
    name: 'nodes-api',
    configureServer(server) {
      server.middlewares.use('/api/family-deities', (req, res) => {
        const sendJson = (statusCode, data) => {
          res.statusCode = statusCode;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(data));
        };

        if (req.method === 'GET') {
          const db = readDb();
          return sendJson(200, {
            imagesByDeity: db?.familyDeityImages && typeof db.familyDeityImages === 'object'
              ? db.familyDeityImages
              : {},
          });
        }

        if (req.method === 'DELETE') {
          const query = new URL(req.url, 'http://localhost').searchParams;
          const deity = query.get('deity');
          const imageId = query.get('imageId');
          if (!FAMILY_DEITIES.has(deity) || !imageId || imageId.length > 100) {
            return sendJson(400, { error: 'Choose a supported family deity and image.' });
          }
          try {
            const db = readDb() || {};
            const imagesByDeity = db.familyDeityImages && typeof db.familyDeityImages === 'object'
              ? db.familyDeityImages
              : {};
            const deityImages = Array.isArray(imagesByDeity[deity]) ? imagesByDeity[deity] : [];
            if (!deityImages.some(image => image.id === imageId)) {
              return sendJson(404, { error: 'The image was not found.' });
            }
            const images = deityImages.filter(image => image.id !== imageId);
            db.tree = db.tree || { name: 'Family Tree', createdAt: new Date().toISOString().slice(0, 10) };
            db.familyDeityImages = { ...imagesByDeity, [deity]: images };
            writeDb(db);
            return sendJson(200, { images });
          } catch (error) {
            console.error('Failed to delete family deity image:', error);
            return sendJson(500, { error: 'Could not delete family deity image.' });
          }
        }

        if (req.method !== 'POST' && req.method !== 'PATCH') {
          res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
          return sendJson(405, { error: 'Method not allowed' });
        }

        let body = '';
        let oversized = false;
        req.on('data', chunk => {
          if (oversized) return;
          body += chunk;
          if (body.length > MAX_DATA_URL_LENGTH + 10000) {
            oversized = true;
            body = '';
          }
        });
        req.on('end', () => {
          if (oversized) {
            return sendJson(413, { error: 'This image is too large to save.' });
          }

          let payload;
          try {
            payload = JSON.parse(body);
          } catch {
            return sendJson(400, { error: 'Invalid family deity image request.' });
          }
          const { deity, image, imageId, location } = payload || {};
          if (!FAMILY_DEITIES.has(deity)) {
            return sendJson(400, { error: 'Choose a supported family deity and a valid image.' });
          }

          try {
            const db = readDb() || {};
            db.tree = db.tree || { name: 'Family Tree', createdAt: new Date().toISOString().slice(0, 10) };
            const imagesByDeity = db.familyDeityImages && typeof db.familyDeityImages === 'object'
              ? db.familyDeityImages
              : {};
            const deityImages = Array.isArray(imagesByDeity[deity]) ? imagesByDeity[deity] : [];
            let updatedImages;
            if (req.method === 'POST') {
              if (!isValidFamilyDeityImage(image)) {
                return sendJson(400, { error: 'Choose a supported family deity and a valid image.' });
              }
              updatedImages = [...deityImages, { id: image.id, name: image.name, dataUrl: image.dataUrl }];
            } else {
              if (typeof imageId !== 'string' || imageId.length > 100 || !isValidFamilyDeityLocation(location)) {
                return sendJson(400, { error: 'Choose a supported image and provide a valid location.' });
              }
              if (!deityImages.some(savedImage => savedImage.id === imageId)) {
                return sendJson(404, { error: 'The image was not found.' });
              }
              updatedImages = deityImages.map(savedImage => (
                savedImage.id === imageId ? { ...savedImage, location: location || undefined } : savedImage
              ));
            }
            db.familyDeityImages = { ...imagesByDeity, [deity]: updatedImages };
            writeDb(db);
            return sendJson(200, { images: updatedImages });
          } catch (error) {
            console.error('Failed to save family deity image:', error);
            return sendJson(500, { error: 'Could not save family deity image.' });
          }
        });
      });

      server.middlewares.use('/api/nodes', (req, res) => {
        if (req.method === 'GET') {
          const db = readDb();
          if (db && Array.isArray(db.nodes)) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              nodes: db.nodes,
              generations: db.generations || [],
              ramalakshmiFamily: isValidRamalakshmiFamily(db.ramalakshmiFamily)
                ? db.ramalakshmiFamily
                : null,
            }));
          } else {
            res.statusCode = 404;
            res.end('{"nodes":[],"generations":[],"ramalakshmiFamily":null}');
          }
        } else if (req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', () => {
            try {
              const payload = JSON.parse(body);
              const nodes = payload.nodes || (Array.isArray(payload) ? payload : []);
              const generations = payload.generations || [];
              if (
                payload.ramalakshmiFamily !== undefined
                && !isValidRamalakshmiFamily(payload.ramalakshmiFamily)
              ) {
                res.statusCode = 400;
                res.end('{"error":"Invalid Ramalakshmi family data."}');
                return;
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
              res.setHeader('Content-Type', 'application/json');
              res.end('{"ok":true}');
            } catch {
              res.statusCode = 400;
              res.end('{"error":"invalid data"}');
            }
          });
        } else {
          res.statusCode = 405;
          res.end('');
        }
      });

      server.middlewares.use('/api/tree', (req, res) => {
        if (req.method === 'GET') {
          const db = readDb();
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(db?.tree || {}));
        } else {
          res.statusCode = 405;
          res.end('');
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), nodesApiPlugin()],
});
