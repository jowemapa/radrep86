// =============================================================
// Local storage: IndexedDB (primary) + localStorage mirror (backup).
// Everything stays on your phone. Export/Import makes backup files.
// =============================================================
import { DEFAULT_DB_WEIGHTS } from './data.js';

const DB_NAME = 'radrep86';
const KEY = 'state';
const LS_KEY = 'radrep86-state';
export const SCHEMA = 1;

export function defaultState() {
  return {
    schema: SCHEMA,
    createdAt: new Date().toISOString(),
    savedAt: 0,
    onboarded: false,
    profile: { age: 46, height: '5\'9"', weight: 185, goals: 'Build muscle, increase strength, reduce body fat, improve overall appearance.' },
    settings: {
      programStart: null,
      interval: 2,
      reloadWeeks: 3,
      elbowMode: false,
      duration: 'standard', // 'standard' | 'express'
      restDefault: 0, // 0 = use each exercise's recommendation
      sound: false,
      motion: 'system', // 'system' | 'full' | 'reduced'
      wakeLock: true,
      dbWeights: [...DEFAULT_DB_WEIGHTS],
      subs: {},
      reminderTime: '07:00',
    },
    schedule: { segments: [] },
    completions: {}, // date -> { type, at, sec, exercises: [], source, legs }
    progress: {}, // exerciseId -> progression state
    appliedFeedback: {}, // date -> true (prevents applying a session's feedback twice)
    painLog: [],
    achievements: {}, // id -> first unlocked date
    session: null,
    dismissedMiss: null,
  };
}

let dbp = null;
function db() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('no idb'));
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  return dbp;
}
async function idbGet(k) {
  const d = await db();
  return new Promise((res, rej) => { const r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
async function idbSet(k, v) {
  const d = await db();
  return new Promise((res, rej) => { const tx = d.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
}

/** Fill in any fields added in newer versions so old backups still load. */
export function migrate(s) {
  const d = defaultState();
  const out = { ...d, ...s };
  out.profile = { ...d.profile, ...(s.profile || {}) };
  out.settings = { ...d.settings, ...(s.settings || {}) };
  out.schedule = s.schedule && Array.isArray(s.schedule.segments) ? s.schedule : d.schedule;
  for (const k of ['completions', 'progress', 'appliedFeedback', 'achievements']) out[k] = s[k] && typeof s[k] === 'object' ? s[k] : {};
  out.painLog = Array.isArray(s.painLog) ? s.painLog : [];
  out.schema = SCHEMA;
  return out;
}

export async function load() {
  let a = null, b = null;
  try { a = await idbGet(KEY); } catch { /* fall back */ }
  try { const raw = localStorage.getItem(LS_KEY); if (raw) b = JSON.parse(raw); } catch { /* ignore */ }
  const pick = a && b ? (a.savedAt >= b.savedAt ? a : b) : a || b;
  return pick ? migrate(pick) : defaultState();
}

export async function save(state) {
  state.savedAt = Date.now();
  const snapshot = JSON.parse(JSON.stringify(state));
  try { localStorage.setItem(LS_KEY, JSON.stringify(snapshot)); } catch { /* quota/private mode */ }
  try { await idbSet(KEY, snapshot); } catch { /* localStorage copy still exists */ }
}

/** Ask the browser not to evict our data (honored by Safari for home-screen apps). */
export async function requestPersistence() {
  try { if (navigator.storage?.persist) return await navigator.storage.persist(); } catch { /* ignore */ }
  return false;
}

export function exportBlob(state) {
  const payload = { app: 'RAD REP 86', exportedAt: new Date().toISOString(), schema: SCHEMA, state };
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
}

export function parseBackup(text) {
  const data = JSON.parse(text);
  if (!data || data.app !== 'RAD REP 86' || !data.state) throw new Error('This file is not a RAD REP \'86 backup.');
  return migrate(data.state);
}

export async function wipe() {
  try { localStorage.removeItem(LS_KEY); } catch { /* ignore */ }
  try { await idbSet(KEY, null); } catch { /* ignore */ }
}
