import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SNAPSHOT_DIR = path.resolve(__dirname, '../../data');
const SNAPSHOT_FILE = path.join(SNAPSHOT_DIR, 'dev-mongodb-snapshot.ejson');

let memoryServer = null;
let dbMode = 'disconnected';
let saveTimer = null;

export function getDbStatus() {
  return {
    connected: mongoose.connection.readyState === 1,
    mode: dbMode,
    snapshotPath: dbMode === 'embedded_mongodb_dev' ? SNAPSHOT_FILE : null,
  };
}

export async function connectDatabase() {
  if (env.mongodbUri) {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 10000,
    });
    dbMode = 'external_mongodb';
    console.log('[DB] Connected to external MongoDB');
    return;
  }

  memoryServer = await MongoMemoryServer.create({
    binary: { version: '7.0.14' },
  });
  const uri = memoryServer.getUri('btlt_dev');
  await mongoose.connect(uri);
  dbMode = 'embedded_mongodb_dev';
  console.log(`[DB] Connected to embedded MongoDB 7.0 (${uri})`);

  await restoreSnapshotIfPresent();
}

async function restoreSnapshotIfPresent() {
  if (!fs.existsSync(SNAPSHOT_FILE)) return;
  try {
    const raw = fs.readFileSync(SNAPSHOT_FILE, 'utf-8');
    const { EJSON } = mongoose.mongo.BSON;
    const data = EJSON.parse(raw);
    const db = mongoose.connection.db;

    let restoredCollections = 0;
    for (const [colName, docs] of Object.entries(data)) {
      if (Array.isArray(docs) && docs.length > 0) {
        await db.collection(colName).deleteMany({});
        await db.collection(colName).insertMany(docs);
        restoredCollections++;
      }
    }
    console.log(`[DB] Restored embedded MongoDB snapshot (${restoredCollections} collections)`);
  } catch (err) {
    console.warn('[DB] Could not restore dev snapshot, starting clean:', err.message);
  }
}

export async function saveDevSnapshotNow() {
  if (dbMode !== 'embedded_mongodb_dev' || mongoose.connection.readyState !== 1) return;
  try {
    fs.mkdirSync(SNAPSHOT_DIR, { recursive: true });
    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();
    const payload = {};
    for (const col of collections) {
      if (col.name.startsWith('system.')) continue;
      payload[col.name] = await db.collection(col.name).find({}).toArray();
    }
    const { EJSON } = mongoose.mongo.BSON;
    const serialized = EJSON.stringify(payload, { relaxed: false });
    const tmpFile = `${SNAPSHOT_FILE}.tmp`;
    fs.writeFileSync(tmpFile, serialized, 'utf-8');
    fs.renameSync(tmpFile, SNAPSHOT_FILE);
  } catch (err) {
    console.warn('[DB] Failed writing dev snapshot:', err.message);
  }
}

export function scheduleSnapshotSave() {
  if (dbMode !== 'embedded_mongodb_dev') return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveDevSnapshotNow();
  }, 600);
}

export async function disconnectDatabase() {
  if (saveTimer) clearTimeout(saveTimer);
  await saveDevSnapshotNow();
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
