// =============================================================
// Progressive overload — "double progression" driven by optional feedback.
//   reps climb inside the range → at the top, load steps up, reps reset.
// No feedback = no change. Pain = step down + lock automatic increases.
// =============================================================
import { EXERCISES, BAND_LEVELS, KB_WEIGHT, WORKOUTS } from './data.js';
import { addDays, today, programStart, diffDays } from './schedule.js';

export const FEEDBACK = {
  easy: { label: 'TOO EASY', color: 'var(--cyan)' },
  right: { label: 'JUST RIGHT', color: 'var(--yellow)' },
  hard: { label: 'TOO DIFFICULT', color: 'var(--orange)' },
  pain: { label: 'PAIN / DISCOMFORT', color: 'var(--red)' },
};

// ---------- elbow reload phase ----------
export function reloadInfo(state, t = today()) {
  const start = state.settings.programStart || programStart(state);
  const weeks = state.settings.reloadWeeks;
  if (!start || !weeks) return { active: false, week: 0, weeks: 0 };
  const end = addDays(start, weeks * 7);
  const active = t < end;
  const week = Math.min(weeks, Math.floor(Math.max(0, diffDays(start, t)) / 7) + 1);
  return { active, week, weeks, end };
}
export const elbowRestricted = (state, t) => reloadInfo(state, t).active || state.settings.elbowMode;

// ---------- weights ----------
const weights = (state) => [...state.settings.dbWeights].sort((a, b) => a - b);
function nearestDown(state, v) {
  const w = weights(state);
  let best = w[0];
  for (const x of w) if (x <= v + 0.01) best = x;
  return best;
}
const stepWeight = (state, v, dir) => {
  const w = weights(state);
  if (dir > 0) return w.find((x) => x > v + 0.01) ?? null;
  return [...w].reverse().find((x) => x < v - 0.01) ?? null;
};

// ---------- per-exercise state ----------
export function exState(state, id) {
  if (!state.progress[id]) {
    const ex = EXERCISES[id];
    let lv = ex.start;
    const rl = reloadInfo(state);
    if ((rl.active || state.settings.elbowMode) && ex.elbow >= 1 && ex.reload) {
      if (ex.equip === 'db1' || ex.equip === 'db2') lv = nearestDown(state, ex.start * (ex.reload.factor ?? 1));
      if (ex.equip === 'band' && ex.reloadStart != null) lv = ex.reloadStart;
    }
    state.progress[id] = { lv, reps: ex.reps[0], sets: ex.sets, lock: false, startLv: lv, log: [] };
  }
  return state.progress[id];
}

const repStep = (ex) => (ex.equip === 'hold' ? 5 : 1);

function canStepUp(state, ex, st) {
  if (ex.equip === 'hold') return false;
  if (ex.equip === 'kb') return st.sets < (ex.maxSets || ex.sets);
  if (ex.equip === 'band') return st.lv < BAND_LEVELS.length - 1;
  if (ex.equip === 'bw') return st.lv < ex.variations.length - 1;
  return stepWeight(state, st.lv, +1) != null;
}
function doStepUp(state, ex, st) {
  if (ex.equip === 'kb') st.sets += 1;
  else if (ex.equip === 'band' || ex.equip === 'bw') st.lv += 1;
  else st.lv = stepWeight(state, st.lv, +1);
  st.reps = ex.reps[0];
}
function doStepDown(state, ex, st, toBottom = false) {
  const mid = toBottom ? ex.reps[0] : Math.round((ex.reps[0] + ex.reps[1]) / 2 / repStep(ex)) * repStep(ex);
  if (ex.equip === 'hold') { st.reps = ex.reps[0]; return false; }
  if (ex.equip === 'kb') { if (st.sets > ex.sets) { st.sets -= 1; st.reps = mid; return true; } st.reps = ex.reps[0]; return false; }
  if (ex.equip === 'band' || ex.equip === 'bw') { if (st.lv > 0) { st.lv -= 1; st.reps = mid; return true; } st.reps = ex.reps[0]; return false; }
  const w = stepWeight(state, st.lv, -1);
  if (w != null) { st.lv = w; st.reps = mid; return true; }
  st.reps = ex.reps[0];
  return false;
}

/**
 * Apply one piece of feedback. Returns a short human message describing the change.
 */
export function applyFeedback(state, id, fb, date) {
  const ex = EXERCISES[id];
  const st = exState(state, id);
  const before = describeLoad(state, id) + ' × ' + st.reps;
  const top = ex.reps[1], bot = ex.reps[0], step = repStep(ex);
  const blocked = st.lock || (elbowRestricted(state, date) && ex.elbow >= 1);
  let note = '';

  if (fb === 'easy' || fb === 'right') {
    const add = fb === 'easy' ? 2 * step : step;
    if (st.reps < top) st.reps = Math.min(top, st.reps + add);
    else if (blocked) note = st.lock ? 'Increases paused after a pain report.' : 'Elbow reload: load stays put; reps only.';
    else if (canStepUp(state, ex, st)) doStepUp(state, ex, st);
    else note = 'Top of the range for this equipment — focus on slower reps and pauses.';
  } else if (fb === 'hard') {
    if (st.reps > bot) st.reps = Math.max(bot, st.reps - 2 * step);
    else doStepDown(state, ex, st);
  } else if (fb === 'pain') {
    doStepDown(state, ex, st, true);
    st.lock = true;
    state.painLog.push({ d: date, ex: id });
    note = 'Resistance lowered. Automatic increases are paused for this exercise.';
  }
  const after = describeLoad(state, id) + ' × ' + st.reps;
  st.log.push({ d: date, fb, from: before, to: after });
  if (st.log.length > 60) st.log.shift();
  return { before, after, note, changed: before !== after };
}

/** Manual adjustment from the workout screen or settings. dir = +1 / -1 */
export function adjustLoad(state, id, dir) {
  const ex = EXERCISES[id];
  const st = exState(state, id);
  if (ex.equip === 'hold') { st.reps = Math.max(5, st.reps + dir * 5); }
  else if (ex.equip === 'kb') { st.reps = Math.max(1, st.reps + dir); }
  else if (ex.equip === 'band') st.lv = Math.max(0, Math.min(BAND_LEVELS.length - 1, st.lv + dir));
  else if (ex.equip === 'bw') st.lv = Math.max(0, Math.min(ex.variations.length - 1, st.lv + dir));
  else { const w = stepWeight(state, st.lv, dir); if (w != null) st.lv = w; }
  st.log.push({ d: today(), fb: 'manual', to: describeLoad(state, id) + ' × ' + st.reps });
}
export function adjustReps(state, id, dir) {
  const ex = EXERCISES[id];
  const st = exState(state, id);
  const step = repStep(ex);
  st.reps = Math.max(ex.reps[0], Math.min(ex.reps[1], st.reps + dir * step));
}

export function describeLoad(state, id) {
  const ex = EXERCISES[id];
  const st = exState(state, id);
  switch (ex.equip) {
    case 'db2': return `${st.lv} lb each`;
    case 'db1': return `${st.lv} lb dumbbell`;
    case 'band': return BAND_LEVELS[st.lv].label;
    case 'bw': return ex.variations[st.lv];
    case 'kb': return `${KB_WEIGHT} lb kettlebell`;
    case 'hold': return 'Bodyweight';
    default: return '';
  }
}

/** Big-number version for the workout screen. */
export function loadBadge(state, id) {
  const ex = EXERCISES[id];
  const st = exState(state, id);
  switch (ex.equip) {
    case 'db2': return { big: String(st.lv), unit: 'LB EACH' };
    case 'db1': return { big: String(st.lv), unit: 'LB' };
    case 'band': return { big: BAND_LEVELS[st.lv].short, unit: 'LB BAND' + (BAND_LEVELS[st.lv].short.includes('+') || st.lv === 6 ? 'S' : '') };
    case 'bw': return { big: 'LVL ' + (st.lv + 1), unit: 'BODYWEIGHT' };
    case 'kb': return { big: String(KB_WEIGHT), unit: 'LB KB' };
    case 'hold': return { big: 'BW', unit: 'HOLD' };
    default: return { big: '-', unit: '' };
  }
}

/** Full recommendation for one exercise today. */
export function recommend(state, id, t = today()) {
  const ex = EXERCISES[id];
  const st = exState(state, id);
  const rl = reloadInfo(state, t);
  const restricted = rl.active || state.settings.elbowMode;
  let sets = ex.equip === 'kb' ? st.sets : ex.sets;
  let rest = ex.rest;
  const notes = [];
  if (restricted && ex.elbow >= 1) {
    if (ex.reload?.sets) sets = Math.min(sets, ex.reload.sets);
    notes.push({ kind: 'elbow', text: rl.active ? `ELBOW RELOAD · WEEK ${rl.week} OF ${rl.weeks}: keep this comfortable for your elbow. Reps can rise, load stays put. Any elbow pain → stop and tap PAIN.` : 'ELBOW-FRIENDLY MODE: load increases are paused for elbow-heavy moves. Any elbow pain → stop and tap PAIN.' });
  }
  if (state.settings.duration === 'express') { sets = Math.max(2, sets - 1); rest = Math.max(30, rest - 15); }
  if (st.lock) notes.push({ kind: 'pain', text: 'You reported pain on this exercise. Resistance was lowered and automatic increases are paused. Unlock in Settings › Exercises once it feels fine.' });
  const unit = ex.equip === 'hold' ? 'SEC' : 'REPS';
  return {
    id, ex, sets, rest, unit,
    reps: st.reps, range: ex.reps,
    load: describeLoad(state, id), badge: loadBadge(state, id),
    perSide: !!ex.perSide, anchor: ex.anchor, notes, locked: st.lock,
  };
}

/** Which exercise actually gets done for a slot, after substitutions. */
export function resolveExercise(state, baseId, sessionSwaps = {}, t = today()) {
  if (sessionSwaps[baseId]) return sessionSwaps[baseId];
  if (state.settings.subs[baseId]) return state.settings.subs[baseId];
  const ex = EXERCISES[baseId];
  if (ex.reload?.swap && elbowRestricted(state, t)) return ex.reload.swap;
  return baseId;
}

export function workoutPlan(state, type, sessionSwaps = {}, t = today()) {
  return WORKOUTS[type].exercises.map((base) => {
    const id = resolveExercise(state, base, sessionSwaps, t);
    return { base, id, rec: recommend(state, id, t) };
  });
}

/** Rough time estimate: warm-up + per set (work + rest) + transitions. */
export function estimateMinutes(state, type, t = today()) {
  let sec = 5 * 60;
  for (const { rec } of workoutPlan(state, type, {}, t)) {
    const sides = rec.perSide ? 2 : 1;
    const work = rec.unit === 'SEC' ? rec.reps * sides + 10 : rec.reps * 3.5 * sides + 10;
    sec += rec.sets * work + (rec.sets - 1) * rec.rest + 75;
  }
  return Math.round(sec / 60);
}

export function painAdvisory(state, t = today()) {
  const recent = state.painLog.filter((p) => diffDays(p.d, t) <= 21);
  return recent.length >= 2;
}
