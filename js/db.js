// IndexedDB persistence layer for BioKinetics Companion.
// Stores exercises, workout logs, user-uploaded photo/video Blobs, and settings/drafts locally.

import { STARTER_EXERCISES, LEGACY_V1_SAMPLE_IDS, createStarterWorkouts } from './seed.js';

const DB_NAME = 'biokinetics_companion_db';
const DB_VERSION = 1;

const STORES = {
  EXERCISES: 'exercises',
  WORKOUTS: 'workouts',
  MEDIA: 'media',
  META: 'meta'
};

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORES.EXERCISES)) {
        const exStore = db.createObjectStore(STORES.EXERCISES, { keyPath: 'id' });
        exStore.createIndex('location', 'location', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.WORKOUTS)) {
        const woStore = db.createObjectStore(STORES.WORKOUTS, { keyPath: 'id' });
        woStore.createIndex('dateISO', 'dateISO', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.MEDIA)) {
        db.createObjectStore(STORES.MEDIA, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.META)) {
        db.createObjectStore(STORES.META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
  });
}

function reqPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getMeta(key, fallback = null) {
  const db = await openDB();
  const tx = db.transaction(STORES.META, 'readonly');
  const item = await reqPromise(tx.objectStore(STORES.META).get(key));
  return item ? item.value : fallback;
}

export async function setMeta(key, value) {
  const db = await openDB();
  const tx = db.transaction(STORES.META, 'readwrite');
  tx.objectStore(STORES.META).put({ key, value });
  await txDone(tx);
}

export async function ensureSeeded() {
  const seededV2 = await getMeta('seeded_v2', false);
  if (seededV2) return false;

  const db = await openDB();
  const existingExercises = await reqPromise(
    db.transaction(STORES.EXERCISES, 'readonly').objectStore(STORES.EXERCISES).getAll()
  );

  const now = new Date().toISOString();
  const tx = db.transaction([STORES.EXERCISES, STORES.WORKOUTS, STORES.META], 'readwrite');
  const exStore = tx.objectStore(STORES.EXERCISES);
  const woStore = tx.objectStore(STORES.WORKOUTS);
  const legacySet = new Set(LEGACY_V1_SAMPLE_IDS);

  if (existingExercises.length > 0) {
    // Remove legacy v1 sample items & sample workout, while preserving and migrating any user-created items.
    for (const ex of existingExercises) {
      if (legacySet.has(ex.id)) {
        exStore.delete(ex.id);
      } else {
        exStore.put({
          ...ex,
          exerciseType: ex.exerciseType || 'exercise',
          needsEquipment: typeof ex.needsEquipment === 'boolean' ? ex.needsEquipment : false,
          equipmentText: ex.equipmentText || (ex.needsEquipment ? 'Yes' : 'No'),
          targetMuscle: ex.targetMuscle || ex.category || '',
          musclesPrimary: Array.isArray(ex.musclesPrimary) ? ex.musclesPrimary : [],
          musclesSecondary: Array.isArray(ex.musclesSecondary) ? ex.musclesSecondary : [],
          updatedAt: now
        });
      }
    }
    woStore.delete('wo-sample-1');
  }

  for (const ex of STARTER_EXERCISES) {
    exStore.put({ ...ex, createdAt: now, updatedAt: now });
  }
  for (const wo of createStarterWorkouts()) {
    woStore.put(wo);
  }
  tx.objectStore(STORES.META).put({ key: 'active_workout_draft', value: null });
  tx.objectStore(STORES.META).put({ key: 'seeded_v2', value: true });
  await txDone(tx);
  return true;
}

export async function resetToStarterLibrary() {
  const db = await openDB();
  const tx = db.transaction([STORES.EXERCISES, STORES.WORKOUTS, STORES.MEDIA, STORES.META], 'readwrite');
  tx.objectStore(STORES.EXERCISES).clear();
  tx.objectStore(STORES.WORKOUTS).clear();
  tx.objectStore(STORES.MEDIA).clear();
  const now = new Date().toISOString();
  for (const ex of STARTER_EXERCISES) {
    tx.objectStore(STORES.EXERCISES).put({ ...ex, createdAt: now, updatedAt: now });
  }
  for (const wo of createStarterWorkouts()) {
    tx.objectStore(STORES.WORKOUTS).put(wo);
  }
  tx.objectStore(STORES.META).put({ key: 'active_workout_draft', value: null });
  tx.objectStore(STORES.META).put({ key: 'seeded_v2', value: true });
  await txDone(tx);
}

export async function clearAllData() {
  const db = await openDB();
  const tx = db.transaction([STORES.EXERCISES, STORES.WORKOUTS, STORES.MEDIA, STORES.META], 'readwrite');
  tx.objectStore(STORES.EXERCISES).clear();
  tx.objectStore(STORES.WORKOUTS).clear();
  tx.objectStore(STORES.MEDIA).clear();
  tx.objectStore(STORES.META).put({ key: 'active_workout_draft', value: null });
  tx.objectStore(STORES.META).put({ key: 'seeded_v2', value: true });
  await txDone(tx);
}

// Exercises CRUD
export async function getAllExercises() {
  const db = await openDB();
  const list = await reqPromise(
    db.transaction(STORES.EXERCISES, 'readonly').objectStore(STORES.EXERCISES).getAll()
  );
  return list.filter(e => !e.archived).sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveExercise(exercise) {
  const db = await openDB();
  const now = new Date().toISOString();
  const record = {
    ...exercise,
    id: exercise.id || `ex-${crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2, 7)}`,
    createdAt: exercise.createdAt || now,
    updatedAt: now,
    archived: Boolean(exercise.archived)
  };
  const tx = db.transaction(STORES.EXERCISES, 'readwrite');
  tx.objectStore(STORES.EXERCISES).put(record);
  await txDone(tx);
  return record;
}

export async function deleteExercise(id) {
  const db = await openDB();
  const ex = await reqPromise(db.transaction(STORES.EXERCISES, 'readonly').objectStore(STORES.EXERCISES).get(id));
  const tx = db.transaction([STORES.EXERCISES, STORES.MEDIA], 'readwrite');
  tx.objectStore(STORES.EXERCISES).delete(id);
  if (ex && ex.mediaId) {
    tx.objectStore(STORES.MEDIA).delete(ex.mediaId);
  }
  await txDone(tx);
}

// Workouts CRUD
export async function getAllWorkouts() {
  const db = await openDB();
  const list = await reqPromise(
    db.transaction(STORES.WORKOUTS, 'readonly').objectStore(STORES.WORKOUTS).getAll()
  );
  return list.sort((a, b) => new Date(b.dateISO) - new Date(a.dateISO));
}

export async function saveWorkout(workout) {
  const db = await openDB();
  const now = new Date().toISOString();
  const record = {
    ...workout,
    id: workout.id || `wo-${crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2, 7)}`,
    createdAt: workout.createdAt || now,
    updatedAt: now
  };
  const tx = db.transaction(STORES.WORKOUTS, 'readwrite');
  tx.objectStore(STORES.WORKOUTS).put(record);
  await txDone(tx);
  return record;
}

export async function deleteWorkout(id) {
  const db = await openDB();
  const tx = db.transaction(STORES.WORKOUTS, 'readwrite');
  tx.objectStore(STORES.WORKOUTS).delete(id);
  await txDone(tx);
}

// Media CRUD (stores compressed photos or videos locally in IndexedDB)
export async function saveMediaBlob(blob, name = 'upload', existingId = null) {
  const db = await openDB();
  const id = existingId || `med-${crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2, 7)}`;
  const record = {
    id,
    mimeType: blob.type || 'application/octet-stream',
    name,
    blob,
    size: blob.size,
    createdAt: new Date().toISOString()
  };
  const tx = db.transaction(STORES.MEDIA, 'readwrite');
  tx.objectStore(STORES.MEDIA).put(record);
  await txDone(tx);
  return record;
}

export async function getMediaRecord(id) {
  if (!id) return null;
  const db = await openDB();
  return reqPromise(db.transaction(STORES.MEDIA, 'readonly').objectStore(STORES.MEDIA).get(id));
}

export async function deleteMediaRecord(id) {
  if (!id) return;
  const db = await openDB();
  const tx = db.transaction(STORES.MEDIA, 'readwrite');
  tx.objectStore(STORES.MEDIA).delete(id);
  await txDone(tx);
}

export async function getStorageSummary() {
  const db = await openDB();
  const [exercises, workouts, media] = await Promise.all([
    reqPromise(db.transaction(STORES.EXERCISES, 'readonly').objectStore(STORES.EXERCISES).getAll()),
    reqPromise(db.transaction(STORES.WORKOUTS, 'readonly').objectStore(STORES.WORKOUTS).getAll()),
    reqPromise(db.transaction(STORES.MEDIA, 'readonly').objectStore(STORES.MEDIA).getAll())
  ]);
  const mediaBytes = media.reduce((sum, m) => sum + (m.size || (m.blob ? m.blob.size : 0)), 0);
  return {
    exerciseCount: exercises.filter(e => !e.archived).length,
    workoutCount: workouts.length,
    mediaCount: media.length,
    mediaBytes
  };
}

// Compress uploaded image files so phone camera shots stay fast and compact
export async function compressImageFile(file, maxDimension = 1280, quality = 0.82) {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.type === 'image/gif') {
    return file;
  }
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width <= maxDimension && height <= maxDimension && file.size < 350 * 1024) {
        resolve(file);
        return;
      }
      const scale = Math.min(1, maxDimension / Math.max(width, height));
      const targetW = Math.round(width * scale);
      const targetH = Math.round(height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, targetW, targetH);
      canvas.toBlob(
        (blob) => resolve(blob || file),
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function dataURLToBlob(dataURL) {
  const [header, base64] = dataURL.split(',');
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function exportBackupPayload() {
  const db = await openDB();
  const [exercises, workouts, mediaRecords, settings] = await Promise.all([
    reqPromise(db.transaction(STORES.EXERCISES, 'readonly').objectStore(STORES.EXERCISES).getAll()),
    reqPromise(db.transaction(STORES.WORKOUTS, 'readonly').objectStore(STORES.WORKOUTS).getAll()),
    reqPromise(db.transaction(STORES.MEDIA, 'readonly').objectStore(STORES.MEDIA).getAll()),
    getMeta('settings', {})
  ]);

  const encodedMedia = [];
  for (const rec of mediaRecords) {
    if (rec.blob) {
      const dataUrl = await blobToDataURL(rec.blob);
      encodedMedia.push({
        id: rec.id,
        name: rec.name,
        mimeType: rec.mimeType,
        createdAt: rec.createdAt,
        dataUrl
      });
    }
  }

  return {
    app: 'BioKinetics Companion',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    exercises,
    workouts,
    media: encodedMedia
  };
}

export async function importBackupPayload(payload, mode = 'replace') {
  if (!payload || !Array.isArray(payload.exercises) || !Array.isArray(payload.workouts)) {
    throw new Error('Invalid backup file format.');
  }
  const db = await openDB();
  const tx = db.transaction([STORES.EXERCISES, STORES.WORKOUTS, STORES.MEDIA, STORES.META], 'readwrite');
  const exStore = tx.objectStore(STORES.EXERCISES);
  const woStore = tx.objectStore(STORES.WORKOUTS);
  const medStore = tx.objectStore(STORES.MEDIA);

  if (mode === 'replace') {
    exStore.clear();
    woStore.clear();
    medStore.clear();
  }

  for (const ex of payload.exercises) {
    exStore.put(ex);
  }
  for (const wo of payload.workouts) {
    woStore.put(wo);
  }
  if (Array.isArray(payload.media)) {
    for (const m of payload.media) {
      if (m.dataUrl) {
        const blob = dataURLToBlob(m.dataUrl);
        medStore.put({
          id: m.id,
          name: m.name || 'imported-media',
          mimeType: m.mimeType || blob.type,
          size: blob.size,
          blob,
          createdAt: m.createdAt || new Date().toISOString()
        });
      }
    }
  }
  if (payload.settings && typeof payload.settings === 'object') {
    tx.objectStore(STORES.META).put({ key: 'settings', value: payload.settings });
  }
  tx.objectStore(STORES.META).put({ key: 'seeded_v2', value: true });
  await txDone(tx);
}
