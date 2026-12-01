// =============================================================
// Schedule: every-other-day A → B → C rotation, independent of weekday.
// The schedule is a list of "segments". Each segment starts on a date
// with a workout letter and repeats every `interval` days until the next
// segment begins. Rescheduling a missed workout simply adds a new segment
// starting today/tomorrow with the missed letter — the past is never rewritten.
// =============================================================
import { WORKOUT_ORDER } from './data.js';

// ---------- date helpers (local dates as 'YYYY-MM-DD') ----------
const pad = (n) => String(n).padStart(2, '0');
export const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function dayNum(key) { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); }
export function fromNum(n) { const d = new Date(n * 86400000); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; }
export const addDays = (key, n) => fromNum(dayNum(key) + n);
export const weekday = (key) => new Date(dayNum(key) * 86400000).getUTCDay(); // 0 = Sunday
export const diffDays = (a, b) => dayNum(b) - dayNum(a);

// Testing aid: append ?today=2026-12-05 to the URL to pretend it's another day.
let override = null;
try {
  const q = new URLSearchParams(location.search).get('today');
  if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) override = q;
} catch { /* ignore */ }
export const today = () => override || toKey(new Date());
export const isTestDate = () => !!override;

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
export const fmt = {
  dow: (k) => DAYS[weekday(k)],
  dowLong: (k) => DAYS_LONG[weekday(k)],
  month: (m) => MONTHS[m],
  short: (k) => { const [, m, d] = k.split('-').map(Number); return `${MONTHS[m - 1].slice(0, 3)} ${d}`; },
  long: (k) => { const [y, m, d] = k.split('-').map(Number); return `${DAYS_LONG[weekday(k)]}, ${MONTHS[m - 1][0]}${MONTHS[m - 1].slice(1).toLowerCase()} ${d}, ${y}`; },
  rel: (k, t = today()) => {
    const d = diffDays(t, k);
    if (d === 0) return 'TODAY';
    if (d === 1) return 'TOMORROW';
    if (d === -1) return 'YESTERDAY';
    return `${DAYS[weekday(k)]} ${fmt.short(k)}`;
  },
};

// ---------- core schedule ----------
function segmentFor(state, key) {
  const segs = state.schedule.segments;
  let seg = null;
  for (const s of segs) { if (s.from <= key) seg = s; else break; }
  return seg;
}

/** Workout letter scheduled on a date, or null for recovery / before the program. */
export function slotType(state, key) {
  const seg = segmentFor(state, key);
  if (!seg) return null;
  const d = diffDays(seg.from, key);
  const iv = seg.interval || 2;
  if (d % iv !== 0) return null;
  const i = (WORKOUT_ORDER.indexOf(seg.type) + d / iv) % WORKOUT_ORDER.length;
  return WORKOUT_ORDER[i];
}

export const programStart = (state) => state.schedule.segments[0]?.from || null;

/** All scheduled workout dates from program start through `until` (inclusive). */
export function slotsUntil(state, until) {
  const start = programStart(state);
  if (!start || until < start) return [];
  const out = [];
  for (let n = dayNum(start), end = dayNum(until); n <= end; n++) {
    const k = fromNum(n);
    const t = slotType(state, k);
    if (t) out.push({ date: k, type: t });
  }
  return out;
}

export function nextSlot(state, after, inclusive = false) {
  let k = inclusive ? after : addDays(after, 1);
  for (let i = 0; i < 30; i++) { const t = slotType(state, k); if (t) return { date: k, type: t }; k = addDays(k, 1); }
  return null;
}

/** Status for one calendar day. */
export function dayStatus(state, key, t = today()) {
  const type = slotType(state, key);
  const done = !!state.completions[key];
  if (!type) return { type: null, status: done ? 'done' : (programStart(state) && key >= programStart(state) ? 'rest' : 'none') };
  if (done) return { type, status: 'done' };
  if (key < t) return { type, status: 'missed', moved: state.schedule.segments.some((s) => s.movedFrom === key) };
  if (key === t) return { type, status: 'today' };
  return { type, status: 'upcoming' };
}

// ---------- missed workouts & rescheduling ----------
/** Most recent missed workout that can still be shifted forward (no completion since). */
export function pendingMiss(state, t = today()) {
  const slots = slotsUntil(state, addDays(t, -1));
  if (!slots.length) return null;
  const last = slots[slots.length - 1];
  if (state.completions[last.date]) return null;
  if (state.schedule.segments.some((s) => s.movedFrom === last.date)) return null;
  if (state.dismissedMiss === last.date) return null;
  // any completion after it? then the sequence has moved on
  if (Object.keys(state.completions).some((d) => d > last.date)) return null;
  // if today is already scheduled and done, nothing to offer
  return last;
}

/** Dates the missed workout may move to. Never directly after a completed workout. */
export function shiftOptions(state, t = today()) {
  return [t, addDays(t, 1)].filter((d) => !state.completions[addDays(d, -1)] && !state.completions[d]);
}

export function shiftSchedule(state, missed, toDate) {
  const iv = state.settings.interval || 2;
  state.schedule.segments = state.schedule.segments.filter((s) => s.from < toDate);
  state.schedule.segments.push({ from: toDate, type: missed.type, interval: iv, movedFrom: missed.date });
  state.schedule.segments.sort((x, y) => (x.from < y.from ? -1 : 1));
}

/** Restart the rotation from a date (today or later) with a chosen letter. */
export function restartFrom(state, fromDate, type, interval) {
  state.schedule.segments = state.schedule.segments.filter((s) => s.from < fromDate);
  state.schedule.segments.push({ from: fromDate, type, interval });
  state.schedule.segments.sort((x, y) => (x.from < y.from ? -1 : 1));
}

// ---------- streaks & consistency ----------
export function streaks(state, t = today()) {
  const slots = slotsUntil(state, t);
  let run = 0, longest = 0;
  const seq = [];
  for (const s of slots) {
    const done = !!state.completions[s.date];
    if (s.date === t && !done) continue; // today still in play
    seq.push(done);
  }
  for (const d of seq) { run = d ? run + 1 : 0; longest = Math.max(longest, run); }
  return { current: run, longest };
}

export function hadComeback(state, t = today()) {
  let missed = false;
  for (const s of slotsUntil(state, t)) {
    const done = !!state.completions[s.date];
    if (done && missed) return true;
    if (!done && s.date < t) missed = true;
  }
  return false;
}

export const weekStart = (key) => addDays(key, -weekday(key));

export function weekInfo(state, key = today()) {
  const ws = weekStart(key);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const k = addDays(ws, i);
    const st = dayStatus(state, k);
    days.push({ date: k, ...st });
  }
  const slots = days.filter((d) => d.type);
  return { start: ws, days, scheduled: slots.length, done: slots.filter((d) => d.status === 'done').length };
}

export function hasPerfectWeek(state, t = today()) {
  const start = programStart(state);
  if (!start) return false;
  for (let ws = weekStart(start); ws <= t; ws = addDays(ws, 7)) {
    const w = weekInfo(state, ws);
    if (w.scheduled >= 3 && w.done === w.scheduled) return true;
  }
  return false;
}

/** Completed / scheduled per week for the last n weeks. */
export function weeklyHistory(state, n = 12, t = today()) {
  const out = [];
  let ws = weekStart(t);
  for (let i = 0; i < n; i++) {
    const w = weekInfo(state, ws);
    out.unshift({ start: ws, scheduled: w.days.filter((d) => d.type && d.date <= t).length, done: w.done });
    ws = addDays(ws, -7);
  }
  return out;
}
