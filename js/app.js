// =============================================================
// RAD REP '86 — screens & interactions
// =============================================================
import { EXERCISES, WORKOUTS, WORKOUT_ORDER, RANKS, ACHIEVEMENTS, MESSAGES, RECOVERY_IDEAS, BAND_LEVELS, DEFAULT_DB_WEIGHTS } from './data.js';
import * as S from './schedule.js';
import * as P from './progression.js';
import * as G from './game.js';
import { figureSVG } from './figures.js';
import * as Store from './store.js';
import { play, setSound, unlock } from './sound.js';

let state;
let calCursor = null; // { y, m }
let tickTimer = null;
let msgTimer = null;
let wakeLock = null;
let lastFreshDate = null;

const $app = document.getElementById('app');
const $nav = document.getElementById('nav');
const $layer = document.getElementById('layer');

// ---------------- utilities ----------------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const T = () => S.today();
const save = () => Store.save(state);
const reduced = () => state.settings.motion === 'reduced' || (state.settings.motion === 'system' && matchMedia('(prefers-reduced-motion: reduce)').matches);
const W = (type) => WORKOUTS[type];
const accent = (type) => (type ? `var(--${type})` : 'var(--purple)');

function applyMotionClass() {
  document.documentElement.classList.toggle('reduce-motion', state.settings.motion === 'reduced');
  document.documentElement.classList.toggle('force-motion', state.settings.motion === 'full');
}

function toast(msg, ms = 2400) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

function sheet(html, { onOpen } = {}) {
  closeSheet();
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.id = 'sheet';
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  wrap.addEventListener('click', (e) => { if (e.target === wrap) closeSheet(); });
  $layer.appendChild(wrap);
  onOpen?.(wrap);
  return wrap;
}
function closeSheet() { document.getElementById('sheet')?.remove(); }

function confirmSheet({ title, body, ok = 'CONFIRM', okClass = 'pink', cancel = 'CANCEL' }) {
  return new Promise((resolve) => {
    const w = sheet(`<h2>${title}</h2><div class="muted" style="margin-bottom:14px">${body}</div>
      <div class="stack"><button class="btn block ${okClass}" data-r="1">${ok}</button><button class="btn block ghost" data-r="0">${cancel}</button></div>`);
    w.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); closeSheet(); resolve(b.dataset.r === '1'); }));
  });
}

// pixel icons for the nav (12×12)
const PIXICONS = {
  home: ['.....##.....', '....####....', '...######...', '..########..', '.##########.', '############', '.##########.', '.###....###.', '.###....###.', '.###....###.', '.###....###.', '.##########.'],
  cal: ['..#......#..', '############', '############', '#..........#', '#.##.##.##.#', '#..........#', '#.##.##.##.#', '#..........#', '#.##.##.##.#', '#..........#', '############', '............'],
  dumb: ['............', '............', '##......##..', '##......##..', '###....###..', '##########..', '##########..', '###....###..', '##......##..', '##......##..', '............', '............'],
  prog: ['............', '..........##', '..........##', '.......##.##', '.......##.##', '....##.##.##', '....##.##.##', '.##.##.##.##', '.##.##.##.##', '.##.##.##.##', '############', '............'],
  gear: ['.....##.....', '..#.####.#..', '.##########.', '..###..###..', '.###....###.', '####....####', '####....####', '.###....###.', '..###..###..', '.##########.', '..#.####.#..', '.....##.....'],
};
const pixIcon = (name) => {
  let r = '';
  PIXICONS[name].forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') r += `<rect x="${x * 2}" y="${y * 2}" width="2" height="2"/>`; }));
  return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${r}</svg>`;
};
const ICON = {
  left: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"><path d="M15 4 L7 12 L15 20"/></svg>',
  right: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"><path d="M9 4 L17 12 L9 20"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="square"><path d="M4 12 L10 18 L20 6"/></svg>',
  close: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"><path d="M5 5 L19 19 M19 5 L5 19"/></svg>',
};

// ---------------- router ----------------
function route() {
  const h = location.hash.replace(/^#\/?/, '') || 'home';
  const [name, arg] = h.split('/');
  return { name, arg };
}
function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

function renderNav(active) {
  const tabs = [['home', 'HOME', 'home'], ['calendar', 'CALENDAR', 'cal'], ['workout', 'WORKOUT', 'dumb'], ['progress', 'PROGRESS', 'prog'], ['settings', 'SETTINGS', 'gear']];
  $nav.innerHTML = `<div class="nav-in">${tabs.map(([k, l, ic]) => `<a href="#/${k}" class="${active === k ? 'on' : ''} ${k === 'workout' && state.session ? 'live' : ''}" aria-label="${l}" ${active === k ? 'aria-current="page"' : ''}>${pixIcon(ic)}<span>${l}</span></a>`).join('')}</div>`;
}

function render() {
  clearInterval(tickTimer); clearInterval(msgTimer);
  if (!state.onboarded) { document.body.classList.add('focus'); $app.innerHTML = viewBoot(); $nav.innerHTML = ''; return; }
  const r = route();
  const inFocus = r.name === 'workout' && state.session && state.session.date === T() && !state.completions[state.session.date];
  document.body.classList.toggle('focus', !!inFocus);
  if (inFocus && state.session.paused && !document.getElementById('sheet')) { resumeRun(); }
  const tab = r.name === 'day' ? 'calendar' : r.name;
  renderNav(tab);
  let html = '';
  switch (r.name) {
    case 'calendar': html = viewCalendar(); break;
    case 'day': html = viewDay(r.arg); break;
    case 'workout': html = inFocus ? viewGuided() : viewWorkoutPreview(); break;
    case 'progress': html = viewProgress(); break;
    case 'settings': html = viewSettings(); break;
    default: html = viewHome();
  }
  $app.innerHTML = html;
  if (r.name === 'home' || r.name === '') startTicker();
  if (inFocus) startWorkoutTick(); else releaseWake();
  window.scrollTo(0, 0);
}

// =============================================================
// ONBOARDING
// =============================================================
function viewBoot() {
  const t = T();
  return `<div class="boot stack">
    <div class="vsun" style="margin-bottom:-6px"></div>
    <div class="bigtitle"><span class="chrome">RAD<br>REP</span> <span style="font-family:var(--font-cond);color:var(--pink);font-style:italic;text-shadow:0 0 12px rgba(255,45,149,.7)">'86</span></div>
    <p class="center pixel" style="color:var(--cyan)">PERSONAL FITNESS ARCADE</p>
    <div class="panel neon stack" style="--accent:var(--pink)">
      <div class="label">PLAYER SETUP</div>
      <label class="field"><span>First workout day</span><input class="input" type="date" id="bootStart" value="${t}"></label>
      <label class="field"><span>Start with</span>
        <select class="input" id="bootType">${WORKOUT_ORDER.map((k) => `<option value="${k}">Workout ${k} — ${W(k).name}</option>`).join('')}</select></label>
      <label class="field"><span>Elbow reload phase (weeks)</span>
        <select class="input" id="bootReload">${[0, 2, 3, 4, 6].map((n) => `<option value="${n}" ${n === 3 ? 'selected' : ''}>${n === 0 ? 'Skip' : n + ' weeks'}${n === 3 ? ' (recommended)' : ''}</option>`).join('')}</select></label>
      <p class="small muted">The reload phase starts elbow-heavy exercises (curls, rows, pulldowns) lighter and holds their load steady while your elbow settles. You can extend it later. If elbow pain or weakness persists, get it checked by a doctor or physical therapist.</p>
    </div>
    <button class="arcade" data-act="boot">PRESS START<small>WORKOUT EVERY OTHER DAY</small></button>
    <p class="center tiny muted">Everything stays on this device. Export a backup from Settings now and then.</p>
  </div>`;
}

// =============================================================
// HOME
// =============================================================
function viewHome() {
  const t = T();
  const st = G.computeStats(state, t);
  const ds = S.dayStatus(state, t);
  const next = S.nextSlot(state, t, false);
  const miss = S.pendingMiss(state, t);
  const sess = state.session;
  const parts = [];

  parts.push(`<header class="topbar">
    <div class="logo"><span class="chrome">RAD REP</span><span class="yr">'86</span></div>
    <div class="datebox"><div class="d1">${S.fmt.dow(t)}</div><div class="d2">${S.fmt.long(t).split(', ').slice(1).join(', ')}</div></div>
  </header>`);
  if (S.isTestDate()) parts.push(`<div class="note info small">TEST MODE: pretending today is ${t}. Remove “?today=” from the address to return to the real date.</div>`);

  if (P.painAdvisory(state, t)) {
    parts.push(`<div class="panel neon alert red"><h3>HEALTH CHECK</h3><p class="small" style="margin:6px 0 0">You've reported pain more than once in the last three weeks. Please don't train through it. If pain or weakness persists, get it evaluated by a doctor or physical therapist. Swap to elbow-friendly options in Settings in the meantime.</p></div>`);
  }

  if (miss) {
    const opts = S.shiftOptions(state, t);
    parts.push(`<section class="panel neon alert"><h3>MISSED: WORKOUT ${miss.type}</h3>
      <p class="small" style="margin:6px 0 10px">Scheduled ${S.fmt.rel(miss.date, t)}. Shift the rotation so ${miss.type} comes next? Recovery days stay every other day and you'll never get back-to-back workouts.</p>
      <div class="stack">${opts.map((d) => `<button class="btn block yellow" data-act="shift" data-to="${d}">DO ${miss.type} ${d === t ? 'TODAY' : 'TOMORROW'} &amp; SHIFT SCHEDULE</button>`).join('')}
      <button class="btn block ghost sm" data-act="dismiss-miss" data-date="${miss.date}">KEEP SCHEDULE AS IS</button></div></section>`);
  }

  // today's hero
  if (ds.type) {
    const wk = W(ds.type);
    const done = ds.status === 'done';
    const active = sess && sess.date === t && !done;
    const mins = P.estimateMinutes(state, ds.type, t);
    parts.push(`<section class="panel neon hero" style="--accent:${accent(ds.type)}"><span class="corner tl"></span><span class="corner br"></span>
      <div class="label">TODAY'S MISSION</div>
      <div class="row" style="margin-top:8px;align-items:flex-end">
        <div class="type-letter">${ds.type}</div>
        <div class="grow"><div class="wname">${wk.name}</div><div class="wtag">${wk.tag}</div></div>
      </div>
      <div class="meta"><span><b>~${mins}</b> MIN</span><span><b>${wk.exercises.length}</b> EXERCISES</span><span>WARM-UP <b>5</b> MIN</span></div>
      ${done
        ? `<button class="arcade done" data-act="open-day" data-date="${t}">${ICON.check} MISSION COMPLETE<small>+100 XP EARNED · REST UP</small></button>`
        : `<button class="arcade" data-act="${active ? 'resume' : 'start'}">${active ? 'RESUME WORKOUT' : 'START WORKOUT'}<small>${active ? `EXERCISE ${Math.min(sess.items.length, sess.idx + 1)} OF ${sess.items.length}` : 'INSERT EFFORT TO CONTINUE'}</small></button>`}
    </section>`);
  } else {
    parts.push(`<section class="panel neon hero" style="--accent:var(--purple)"><span class="corner tl"></span><span class="corner br"></span>
      <div class="label">TODAY</div>
      <div class="wname" style="margin-top:8px;font-size:28px">RECOVERY DAY</div>
      <p style="margin:6px 0 0">Rest is part of the program — this is when muscle actually gets built. No workout today, and no XP to chase.</p>
      ${next ? `<div class="meta"><span>NEXT: <b style="color:${accent(next.type)}">WORKOUT ${next.type}</b> · ${S.fmt.rel(next.date, t)}</span></div>` : ''}
      <details class="set" style="border:0;margin-top:6px"><summary class="small">OPTIONAL: LIGHT MOVEMENT</summary><div>
        <ul class="cues">${RECOVERY_IDEAS.map((r) => `<li><b>${r.name}</b> — ${r.detail}</li>`).join('')}</ul>
        <p class="tiny muted">Totally optional. Skip it if you'd rather fully rest.</p></div></details>
    </section>`);
  }

  // rank + xp
  parts.push(`<section class="panel rankcard" style="--rank:${st.rank.color}">
    ${G.emblemSVG(st.rankIdx, 84)}
    <div class="grow">
      <div class="label">ROAD TO LEGEND</div>
      <div class="rank-name">${st.rank.name}</div>
      <div class="xpbar" role="progressbar" aria-valuenow="${Math.round(st.frac * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.max(2, st.frac * 100)}%"></i></div>
      <div class="xpmeta"><span>${st.xp.toLocaleString()} XP</span><span>${st.next ? `${st.toNext} TO ${st.next.name}` : 'MAX RANK'}</span></div>
    </div></section>`);

  parts.push(`<div class="grid3">
    <div class="stat"><div class="v c">${st.total}</div><div class="k">Workouts</div></div>
    <div class="stat"><div class="v p">${st.streak}</div><div class="k">Streak</div></div>
    <div class="stat"><div class="v y">${st.week.done}/${st.week.scheduled}</div><div class="k">This week</div></div>
  </div>`);

  parts.push(`<section class="panel"><div class="panel-h"><span class="label">THIS WEEK</span><span class="label">${st.week.done} OF ${st.week.scheduled} DONE</span></div>
    <div class="week">${st.week.days.map((d) => {
      const cls = [d.type || '', d.type ? 'sched' : '', d.status === 'done' ? 'done' : '', d.status === 'missed' ? 'missed' : '', d.date === t ? 'today' : ''].join(' ');
      return `<button class="wd" data-act="open-day" data-date="${d.date}" aria-label="${S.fmt.long(d.date)}"><div class="dl">${S.fmt.dow(d.date)[0]}</div><div class="dot ${cls}">${d.status === 'done' ? ICON.check : d.type || '·'}</div></button>`;
    }).join('')}</div></section>`);

  if (next) {
    parts.push(`<section class="panel row" style="--accent:${accent(next.type)}">
      <div class="exnum" style="width:44px;height:44px;font-size:20px">${next.type}</div>
      <div class="grow"><div class="label">UP NEXT</div><div class="exname">${W(next.type).name}</div><div class="exsub">${S.fmt.long(next.date)}</div></div>
      <button class="iconbtn" data-act="open-day" data-date="${next.date}" aria-label="View next workout">${ICON.right}</button></section>`);
  }

  const msgIdx = S.dayNum(t) % MESSAGES.length;
  parts.push(`<div class="ticker" id="ticker"><span>${MESSAGES[msgIdx]}</span></div>`);
  return `<div class="stack">${parts.join('')}</div>`;
}

function startTicker() {
  if (reduced()) return;
  let i = S.dayNum(T()) % MESSAGES.length;
  msgTimer = setInterval(() => {
    const el = document.querySelector('#ticker span');
    if (!el) return clearInterval(msgTimer);
    el.style.opacity = 0;
    setTimeout(() => { i = (i + 1) % MESSAGES.length; el.textContent = MESSAGES[i]; el.style.opacity = 1; }, 500);
  }, 7000);
}

// =============================================================
// CALENDAR
// =============================================================
function viewCalendar() {
  const t = T();
  if (!calCursor) { const [y, m] = t.split('-').map(Number); calCursor = { y, m: m - 1 }; }
  const { y, m } = calCursor;
  const first = `${y}-${String(m + 1).padStart(2, '0')}-01`;
  const gridStart = S.addDays(first, -S.weekday(first));
  let cells = '';
  let sched = 0, done = 0;
  for (let i = 0; i < 42; i++) {
    const k = S.addDays(gridStart, i);
    const inMonth = Number(k.split('-')[1]) === m + 1;
    if (i >= 35 && !inMonth && i % 7 === 0) break;
    const ds = S.dayStatus(state, k, t);
    if (inMonth && ds.type) { sched++; if (ds.status === 'done') done++; }
    const cls = ['cell', inMonth ? '' : 'out', ds.type || '', ds.type ? 'sched' : '', ds.status, k === t ? 'today' : '', k === lastFreshDate ? 'fresh' : ''].join(' ');
    const label = ds.type ? (ds.status === 'rest' ? '' : ds.type) : (ds.status === 'rest' ? 'REST' : '');
    cells += `<button class="${cls}" data-act="open-day" data-date="${k}" aria-label="${S.fmt.long(k)}: ${ds.type ? 'Workout ' + ds.type + ', ' + ds.status : ds.status === 'rest' ? 'recovery' : ''}">
      ${ds.status === 'done' ? `<span class="ck">${ICON.check}</span>` : ''}<span class="n">${Number(k.slice(8))}</span><span class="t">${label}</span></button>`;
  }
  lastFreshDate = null;
  return `<div class="stack">
    <div class="row"><h1 class="h-screen grow">CALENDAR</h1><button class="btn sm ghost" data-act="cal-today">TODAY</button></div>
    <section class="panel">
      <div class="cal-head"><button class="iconbtn" data-act="cal-prev" aria-label="Previous month">${ICON.left}</button>
        <div><div class="m">${S.fmt.month(m)}</div><div class="y">${y} · ${done}/${sched} COMPLETE</div></div>
        <button class="iconbtn" data-act="cal-next" aria-label="Next month">${ICON.right}</button></div>
      <div class="cal" style="margin-top:12px">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<div class="dh">${d}</div>`).join('')}${cells}</div>
    </section>
    <section class="panel legend">
      <span><i class="sw" style="border-color:var(--A)"></i>Workout A · ${W('A').name}</span>
      <span><i class="sw" style="border-color:var(--B)"></i>Workout B · ${W('B').name}</span>
      <span><i class="sw" style="border-color:var(--C)"></i>Workout C · ${W('C').name}</span>
      <span><i class="sw" style="border-color:#4A4268"></i>Recovery day</span>
      <span><i class="sw" style="background:var(--cyan);border-color:var(--cyan);box-shadow:0 0 8px var(--cyan)"></i>Completed ✓</span>
      <span><i class="sw" style="border-color:var(--red);border-style:dashed"></i>Missed</span>
      <span><i class="sw" style="border-color:var(--white);outline:2px solid var(--white);outline-offset:1px"></i>Today</span>
    </section>
  </div>`;
}

// =============================================================
// DAY DETAIL
// =============================================================
function exerciseListHTML(type, opts = {}) {
  const plan = P.workoutPlan(state, type, opts.swaps || {}, T());
  const doneSet = opts.done ? new Set(opts.done) : null;
  return `<ol class="exlist" style="--accent:${accent(type)}">${plan.map((p, i) => {
    const r = p.rec;
    const isDone = doneSet && doneSet.has(p.id);
    return `<li class="exitem ${isDone ? 'done' : ''}"><div class="exnum">${isDone ? ICON.check : i + 1}</div><div class="grow">
      <div class="exname">${r.ex.name}</div>
      <div class="exsub">${r.sets} × ${r.reps}${r.unit === 'SEC' ? 's' : ''}${r.perSide ? ' /side' : ''} · ${esc(r.load)} · rest ${r.rest}s</div>
      <div class="exsub" style="color:var(--dim)">${r.ex.muscles.join(' · ')}${p.id !== p.base ? ` · <span style="color:var(--orange)">swapped</span>` : ''}${r.locked ? ' · <span style="color:var(--red)">pain lock</span>' : ''}</div>
    </div></li>`;
  }).join('')}</ol>`;
}

function viewDay(date) {
  const t = T();
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return viewCalendar();
  const ds = S.dayStatus(state, date, t);
  const comp = state.completions[date];
  const parts = [`<div class="row"><button class="iconbtn" data-act="back-cal" aria-label="Back to calendar">${ICON.left}</button>
    <div class="grow"><div class="label">${S.fmt.rel(date, t)}</div><div class="h-screen" style="font-size:18px">${S.fmt.long(date)}</div></div></div>`];

  if (!ds.type) {
    const start = S.programStart(state);
    parts.push(`<section class="panel neon" style="--accent:var(--purple)"><div class="wname display" style="font-size:22px">${start && date >= start ? 'RECOVERY DAY' : 'BEFORE PROGRAM START'}</div>
      <p class="muted">${start && date >= start ? 'Rest is part of the program. Optional light walking or mobility only.' : `Your program starts ${S.fmt.long(start)}.`}</p></section>`);
    return `<div class="stack">${parts.join('')}</div>`;
  }

  const wk = W(ds.type);
  const statusText = { done: 'COMPLETED', missed: ds.moved ? 'MISSED · RESCHEDULED' : 'MISSED', today: 'TODAY', upcoming: 'SCHEDULED' }[ds.status];
  const statusColor = { done: 'var(--cyan)', missed: 'var(--red)', today: 'var(--white)', upcoming: 'var(--muted)' }[ds.status];
  parts.push(`<section class="panel neon hero" style="--accent:${accent(ds.type)}"><span class="corner tl"></span><span class="corner br"></span>
    <div class="row" style="align-items:flex-end"><div class="type-letter">${ds.type}</div><div class="grow"><div class="wname">${wk.name}</div><div class="wtag">${wk.tag}</div></div></div>
    <div class="meta"><span style="color:${statusColor}">${ds.status === 'done' ? ICON.check : ''} ${statusText}</span><span><b>~${P.estimateMinutes(state, ds.type, t)}</b> MIN</span></div>
    ${comp ? `<p class="small muted" style="margin:8px 0 0">Logged ${comp.source === 'guided' ? `with guided mode · ${G.fmtDuration(comp.sec || 0)} · ${comp.exercises.length} exercises` : 'manually from the calendar'}.</p>` : ''}
  </section>`);

  // actions
  const acts = [];
  const sess = state.session;
  if (ds.status === 'today') {
    acts.push(`<button class="arcade" data-act="${sess && sess.date === date ? 'resume' : 'start'}">${sess && sess.date === date ? 'RESUME WORKOUT' : 'START WORKOUT'}</button>`);
    acts.push(`<button class="btn block cyan" data-act="mark-done" data-date="${date}">MARK COMPLETE (WITHOUT GUIDED MODE)</button>`);
  }
  if (ds.status === 'missed') {
    const miss = S.pendingMiss(state, t);
    if (miss && miss.date === date) S.shiftOptions(state, t).forEach((d) => acts.push(`<button class="btn block yellow" data-act="shift" data-to="${d}">RESCHEDULE: DO IT ${d === t ? 'TODAY' : 'TOMORROW'} &amp; SHIFT</button>`));
    acts.push(`<button class="btn block cyan" data-act="mark-done" data-date="${date}">I DID IT — MARK COMPLETE</button>`);
  }
  if (ds.status === 'done') acts.push(`<button class="btn block red" data-act="undo" data-date="${date}">UNDO COMPLETION</button>`);
  if (ds.status === 'upcoming') acts.push(`<p class="small muted center">Future workouts can be previewed but not started early — recovery days are part of the plan.</p>`);
  if (acts.length) parts.push(`<div class="stack">${acts.join('')}</div>`);

  parts.push(`<section class="panel"><div class="panel-h"><span class="label">WARM-UP · 5 MIN</span></div><ul class="cues small">${wk.warmup.map((w) => `<li>${w}</li>`).join('')}</ul></section>`);
  parts.push(`<section class="panel"><div class="panel-h"><span class="label">${comp ? 'PLAN (CURRENT RECOMMENDATIONS)' : 'EXERCISE PLAN'}</span></div>${exerciseListHTML(ds.type, { done: comp?.exercises })}</section>`);
  if (ds.status !== 'done' && ds.status !== 'upcoming' && ds.status !== 'today') parts.push(`<p class="tiny muted center">Loads shown are today's recommendations.</p>`);
  return `<div class="stack">${parts.join('')}</div>`;
}

// =============================================================
// WORKOUT TAB (no active session)
// =============================================================
function viewWorkoutPreview() {
  const t = T();
  const ds = S.dayStatus(state, t);
  if (ds.type && ds.status !== 'done') {
    return `<div class="stack"><h1 class="h-screen">TODAY'S WORKOUT</h1>
      <section class="panel neon hero" style="--accent:${accent(ds.type)}"><div class="row" style="align-items:flex-end"><div class="type-letter">${ds.type}</div><div class="grow"><div class="wname">${W(ds.type).name}</div><div class="wtag">${W(ds.type).tag}</div></div></div>
      <div class="meta"><span><b>~${P.estimateMinutes(state, ds.type, t)}</b> MIN</span></div>
      <button class="arcade" data-act="start">START WORKOUT</button></section>
      <section class="panel"><div class="label" style="margin-bottom:6px">WARM-UP · 5 MIN</div><ul class="cues small">${W(ds.type).warmup.map((w) => `<li>${w}</li>`).join('')}</ul></section>
      <section class="panel">${exerciseListHTML(ds.type)}</section></div>`;
  }
  const next = S.nextSlot(state, t);
  return `<div class="stack"><h1 class="h-screen">WORKOUT</h1>
    <section class="panel neon" style="--accent:${ds.status === 'done' ? 'var(--cyan)' : 'var(--purple)'}">
      <div class="wname display" style="font-size:22px">${ds.status === 'done' ? 'MISSION COMPLETE' : 'RECOVERY DAY'}</div>
      <p class="muted">${ds.status === 'done' ? 'Today\'s workout is in the books. Recover well.' : 'No workout today. Rest is when the gains happen.'} ${next ? `Next up: <b style="color:${accent(next.type)}">Workout ${next.type}</b> on ${S.fmt.long(next.date)}.` : ''}</p>
    </section>
    ${next ? `<section class="panel"><div class="label" style="margin-bottom:6px">PREVIEW · WORKOUT ${next.type} · ${W(next.type).name}</div>${exerciseListHTML(next.type)}</section>` : ''}</div>`;
}

// =============================================================
// GUIDED WORKOUT
// =============================================================
function elapsedMs(s = state.session) { return s.acc + (s.paused ? 0 : Date.now() - s.runFrom); }
const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

function startSession() {
  const t = T();
  const type = S.slotType(state, t);
  if (!type || state.completions[t]) return;
  if (state.session && state.session.date === t) return go('#/workout');
  const plan = P.workoutPlan(state, type, {}, t);
  state.session = {
    date: t, type, startedAt: Date.now(), acc: 0, runFrom: Date.now(), paused: false, lastActive: Date.now(),
    idx: -1, // -1 = warm-up card
    swaps: {}, items: plan.map((p) => ({ base: p.base, id: p.id, done: false, fb: null, sets: [], snap: null })),
    timer: { dur: null, endsAt: null, left: null },
  };
  save();
  unlock();
  go('#/workout');
}

function viewGuided() {
  const s = state.session;
  const wk = W(s.type);
  const n = s.items.length;
  const doneCount = s.items.filter((i) => i.done).length;
  const segs = s.items.map((it, i) => `<i class="${it.done ? 'done' : ''} ${i === s.idx ? 'cur' : ''}"></i>`).join('');
  const top = `<div class="wk-top"><button class="iconbtn" data-act="pause-menu" aria-label="Pause or exit">${ICON.close}</button>
    <div class="grow"><div class="wk-count">${s.idx < 0 ? 'WARM-UP' : `EXERCISE <b>${s.idx + 1}</b> OF ${n}`}</div><div class="tiny muted">${wk.name} · ${doneCount}/${n} DONE</div></div>
    <div class="wk-clock" id="clock">${s.paused ? 'PAUSED' : mmss(elapsedMs())}</div></div><div class="segs">${segs}</div>`;

  if (s.idx < 0) {
    return `<div class="stack" style="--accent:${accent(s.type)}">${top}
      <section class="panel neon"><div class="label">STAGE 0</div><div class="exname display" style="font-size:24px;margin:6px 0">WARM-UP · 5 MIN</div>
        <ul class="cues">${wk.warmup.map((w) => `<li>${w}</li>`).join('')}</ul>
        <p class="small muted">Easy pace. You should feel warm and loose, not tired.</p></section>
      ${reloadBanner()}
      <button class="markbtn" data-act="goto" data-i="0">WARM-UP DONE ▸</button>
      <button class="btn block ghost" data-act="goto" data-i="0">SKIP WARM-UP</button></div>`;
  }

  const it = s.items[s.idx];
  const r = P.recommend(state, it.id);
  const ex = r.ex;
  const sets = Array.from({ length: r.sets }, (_, i) => `<button class="setdot ${it.sets[i] ? 'on' : ''}" data-act="set" data-i="${i}" aria-pressed="${!!it.sets[i]}" aria-label="Set ${i + 1}">${it.sets[i] ? ICON.check : i + 1}</button>`).join('');
  const tm = s.timer;
  const timerDur = tm.dur || (state.settings.restDefault || r.rest);
  const presets = [30, 45, 60, 90, 120];
  if (!presets.includes(r.rest)) presets.push(r.rest);
  presets.sort((a, b) => a - b);

  return `<div class="stack" style="--accent:${accent(s.type)}">${top}
    <div class="figwrap">${figureSVG(ex.fig || it.id, { animate: !reduced() })}<span class="tagline label">${reduced() ? 'FAINT = START · BRIGHT = END' : 'FORM DEMO'}</span></div>
    <div class="exhead"><div class="exname">${ex.name}</div><div class="chips" style="margin-top:6px">${ex.muscles.map((m) => `<span class="chip">${m}</span>`).join('')}</div></div>
    <div class="rx">
      <div class="load"><div class="v">${r.badge.big}</div><div class="u">${r.badge.unit}</div></div>
      <div><div class="v">${r.sets}</div><div class="u">SETS</div></div>
      <div><div class="v">${r.reps}</div><div class="u">${r.unit}${r.perSide ? '/SIDE' : ''}</div></div>
      <div><div class="v">${r.rest}</div><div class="u">REST S</div></div>
    </div>
    <div class="row small"><div class="grow muted">${esc(r.load)}${r.anchor && r.anchor !== 'floor' ? ` · ${r.anchor.toUpperCase()} anchor` : r.anchor === 'floor' ? ' · stand on band' : ''} · range ${r.range[0]}–${r.range[1]}${r.unit === 'SEC' ? 's' : ''}</div>
      <button class="btn sm ghost" data-act="adjust-open">ADJUST</button></div>
    ${r.notes.map((nt) => `<div class="note ${nt.kind === 'pain' ? 'pain' : ''} small">${nt.text}</div>`).join('')}
    <section class="panel"><div class="label" style="margin-bottom:8px">TAP EACH SET AS YOU FINISH (OPTIONAL · STARTS REST TIMER)</div><div class="setdots">${sets}</div></section>
    <section class="panel timer ${tm.endsAt ? 'running' : ''}" id="timer"><div class="label">REST TIMER</div>
      <div class="digits" id="tdigits">${mmss(timerMs(timerDur))}</div>
      <div class="presets">${presets.map((p) => `<button class="preset ${p === timerDur ? 'on' : ''}" data-act="t-preset" data-s="${p}">${p}s</button>`).join('')}</div>
      <div class="tctrl"><button class="btn cyan" data-act="t-toggle" id="ttoggle">${tm.endsAt ? 'PAUSE' : tm.left != null ? 'RESUME' : 'START'}</button><button class="btn ghost sm" data-act="t-reset">RESET</button><button class="btn ghost sm" data-act="t-skip">SKIP</button></div>
    </section>
    <section class="panel"><div class="label" style="margin-bottom:6px">FORM</div><p class="small" style="margin:0 0 6px"><b>Setup:</b> ${ex.setup}</p><ul class="cues">${ex.cues.map((c) => `<li>${c}</li>`).join('')}</ul></section>
    ${it.done ? `<section class="panel"><div class="label" style="margin-bottom:8px">HOW DID THAT FEEL? (OPTIONAL)</div>${fbButtons(it.fb)}<p class="tiny muted" style="margin:8px 0 0">No answer = same recommendation next time. Tap again to clear.</p></section>` : ''}
    <div class="navrow"><button class="btn ghost sm" data-act="swap-open">SWAP EXERCISE</button><button class="btn ghost sm" data-act="finish-early">FINISH WORKOUT</button></div>
    <div class="wk-bar"><div class="wk-bar-in">
      <button class="iconbtn big" data-act="goto" data-i="${s.idx - 1}" aria-label="Previous">${ICON.left}</button>
      <button class="markbtn ${it.done ? 'is-done' : ''}" data-act="mark">${it.done ? '✓ DONE' : 'MARK COMPLETE'}</button>
      <button class="iconbtn big" data-act="goto" data-i="${s.idx + 1}" aria-label="Next" ${s.idx >= n - 1 ? 'disabled' : ''}>${ICON.right}</button>
    </div></div>
  </div>`;
}

function fbButtons(cur) {
  return `<div class="fbgrid">${Object.entries(P.FEEDBACK).map(([k, f]) => `<button class="fb ${cur === k ? 'on' : ''}" style="--c:${f.color}" data-act="fb" data-fb="${k}">${f.label}</button>`).join('')}</div>`;
}

function reloadBanner() {
  const rl = P.reloadInfo(state);
  if (!rl.active) return '';
  return `<div class="note small"><b>ELBOW RELOAD · WEEK ${rl.week} OF ${rl.weeks}.</b> Elbow-heavy moves start lighter and their load won't increase yet. Pain means stop, not push through.</div>`;
}

// ----- rest timer -----
function timerMs(dur) {
  const tm = state.session.timer;
  if (tm.endsAt) return tm.endsAt - Date.now();
  if (tm.left != null) return tm.left;
  return dur * 1000;
}
function currentRest() {
  const s = state.session;
  if (s.idx < 0) return 60;
  return s.timer.dur || state.settings.restDefault || P.recommend(state, s.items[s.idx].id).rest;
}
function timerStart() {
  const tm = state.session.timer;
  const ms = tm.left != null ? tm.left : currentRest() * 1000;
  tm.endsAt = Date.now() + ms; tm.left = null;
  save(); updateTimerUI();
}
function timerPause() { const tm = state.session.timer; if (!tm.endsAt) return; tm.left = Math.max(0, tm.endsAt - Date.now()); tm.endsAt = null; save(); updateTimerUI(); }
function timerReset() { const tm = state.session.timer; tm.endsAt = null; tm.left = null; save(); updateTimerUI(); }
function updateTimerUI() {
  const el = document.getElementById('timer');
  if (!el || !state.session) return;
  const tm = state.session.timer;
  document.getElementById('tdigits').textContent = mmss(timerMs(currentRest()));
  document.getElementById('ttoggle').textContent = tm.endsAt ? 'PAUSE' : tm.left != null ? 'RESUME' : 'START';
  el.classList.toggle('running', !!tm.endsAt);
}

function startWorkoutTick() {
  requestWake();
  tickTimer = setInterval(() => {
    const s = state.session;
    if (!s) return clearInterval(tickTimer);
    const c = document.getElementById('clock');
    if (c) c.textContent = s.paused ? 'PAUSED' : mmss(elapsedMs());
    if (s.timer.endsAt) {
      if (s.timer.endsAt <= Date.now()) {
        s.timer.endsAt = null; s.timer.left = null; save();
        play('timer');
        try { navigator.vibrate?.([200, 100, 200]); } catch { /* not on iOS */ }
        const el = document.getElementById('timer');
        if (el) { el.classList.remove('ding'); void el.offsetWidth; el.classList.add('ding'); }
        toast('REST OVER — NEXT SET!');
      }
      updateTimerUI();
    }
    if (Date.now() - s.lastActive > 30000 && !s.paused) { s.lastActive = Date.now(); save(); }
  }, 250);
}

async function requestWake() {
  if (!state.settings.wakeLock || wakeLock || !('wakeLock' in navigator)) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } catch { wakeLock = null; }
}
function releaseWake() { try { wakeLock?.release(); } catch { /* ignore */ } wakeLock = null; }

// ----- session actions -----
function gotoExercise(i) {
  const s = state.session;
  s.idx = Math.max(-1, Math.min(s.items.length - 1, i));
  s.timer = { dur: null, endsAt: null, left: null };
  s.lastActive = Date.now();
  save(); render();
}

function markExercise() {
  const s = state.session;
  const it = s.items[s.idx];
  it.done = !it.done;
  if (!it.done && it.fb) revertFeedback(it);
  s.lastActive = Date.now();
  save();
  render();
  if (it.done) { play('check'); feedbackSheet(it); }
}

function feedbackSheet(it) {
  const last = state.session.items.every((x) => x.done);
  sheet(`<h2 style="color:var(--cyan)">✓ ${EXERCISES[it.id].name.toUpperCase()}</h2>
    <p style="margin:0 0 12px">How did that feel? <span class="muted">(optional)</span></p>
    <div class="fbgrid">${Object.entries(P.FEEDBACK).map(([k, f]) => `<button class="fb" style="--c:${f.color}" data-act="fb-sheet" data-fb="${k}">${f.label}</button>`).join('')}</div>
    <button class="btn block ghost" style="margin-top:12px" data-act="after-fb">${last ? 'SKIP · FINISH WORKOUT' : 'SKIP · NEXT EXERCISE ▸'}</button>
    <p class="tiny muted center" style="margin-bottom:0">Skipping keeps the same recommendation next time.</p>`);
}

/** After an exercise is wrapped up: go to the next unfinished one, or finish. */
function advanceOrFinish() {
  closeSheet();
  const s = state.session;
  if (!s) return;
  if (s.items.every((x) => x.done)) return finishWorkout();
  const n = s.items.length;
  for (let k = 1; k <= n; k++) { const j = (s.idx + k) % n; if (!s.items[j].done) return gotoExercise(j); }
}

function revertFeedback(it) {
  if (it.snap) {
    state.progress[it.id] = JSON.parse(it.snap.progress);
    state.painLog.length = it.snap.painLen;
  }
  it.fb = null; it.snap = null;
}

function giveFeedback(fb, { fromSheet = false } = {}) {
  const s = state.session;
  const it = s.items[s.idx];
  if (it.fb === fb && !fromSheet) { revertFeedback(it); save(); render(); toast('FEEDBACK CLEARED'); return; } // tap again to clear
  if (it.fb) revertFeedback(it);
  P.exState(state, it.id);
  it.snap = { progress: JSON.stringify(state.progress[it.id]), painLen: state.painLog.length };
  const res = P.applyFeedback(state, it.id, fb, s.date);
  it.fb = fb;
  save();
  if (fb === 'pain') return painSheet(it, res);
  toast(res.changed ? `NEXT TIME: ${res.after.toUpperCase()}` : (res.note || 'RECOMMENDATION UNCHANGED'), 2800);
  if (fromSheet) advanceOrFinish(); else render();
}

function painSheet(it, res) {
  const ex = EXERCISES[it.id];
  const alts = (ex.alts || []).filter((a) => EXERCISES[a].elbow <= ex.elbow).sort((a, b) => EXERCISES[a].elbow - EXERCISES[b].elbow);
  sheet(`<h2 style="color:var(--red)">PAIN REPORTED</h2>
    <p><b>Stop this exercise for today.</b> Don't push through pain.</p>
    <p class="small muted">Next time: <b>${esc(res.after)}</b>. Automatic increases are now paused for ${ex.name} until you unlock them in Settings › Exercises.</p>
    <p class="small muted">If pain or weakness persists or keeps coming back, please get it checked by a doctor or physical therapist.</p>
    ${alts.length ? `<div class="label" style="margin:12px 0 8px">OR TRY AN ALTERNATIVE TODAY (ONLY IF PAIN-FREE)</div><div class="stack">${alts.map((a) => `<button class="btn block cyan" data-act="swap-to" data-id="${a}" data-scope="session">${EXERCISES[a].name}</button>`).join('')}</div>` : ''}
    <div class="stack" style="margin-top:12px"><button class="btn block ghost" data-act="after-fb">OK · ${state.session.items.every((x) => x.done) ? 'FINISH WORKOUT' : 'NEXT EXERCISE'}</button></div>`);
}

function swapSheet() {
  const s = state.session;
  const it = s.items[s.idx];
  const base = EXERCISES[it.base];
  const options = [it.base, ...(base.alts || [])].filter((v, i, a) => a.indexOf(v) === i);
  sheet(`<h2>SWAP EXERCISE</h2><p class="small muted">Each exercise keeps its own recommendation history.</p>
    <div class="stack">${options.map((id) => {
      const e = EXERCISES[id];
      return `<div class="panel" style="padding:12px;${id === it.id ? 'border-color:var(--cyan)' : ''}"><div class="exname">${e.name} ${id === it.id ? '<span class="chip">CURRENT</span>' : ''}</div>
        <div class="exsub">${e.muscles.join(' · ')}${e.elbow === 0 ? ' · elbow-friendly' : ''}</div>
        ${id === it.id ? '' : `<div class="row" style="margin-top:8px"><button class="btn sm cyan grow" data-act="swap-to" data-id="${id}" data-scope="session">TODAY ONLY</button><button class="btn sm pink grow" data-act="swap-to" data-id="${id}" data-scope="always">ALWAYS</button></div>`}</div>`;
    }).join('')}</div>`);
}

function doSwap(id, scope) {
  const s = state.session;
  const it = s.items[s.idx];
  if (scope === 'always') { if (id === it.base) delete state.settings.subs[it.base]; else state.settings.subs[it.base] = id; }
  s.swaps[it.base] = id;
  if (it.fb && it.fb !== 'pain') revertFeedback(it);
  Object.assign(it, { id, done: false, fb: it.fb === 'pain' ? null : it.fb, sets: [], snap: it.fb === 'pain' ? null : it.snap });
  P.exState(state, id);
  save(); closeSheet(); render();
  toast(`SWAPPED TO ${EXERCISES[id].name.toUpperCase()}`);
}

function adjustSheet() {
  const it = state.session.items[state.session.idx];
  const draw = () => {
    const r = P.recommend(state, it.id);
    return `<h2>ADJUST · ${r.ex.name}</h2>
      <p class="small muted">Changes the recommendation going forward. Use it whenever the suggested load doesn't fit.</p>
      <div class="panel"><div class="label">LOAD</div><div class="exname" style="margin:6px 0">${esc(r.load)}</div>
        <div class="adj"><button data-act="adj" data-k="load" data-d="-1" aria-label="Lighter">−</button><button data-act="adj" data-k="load" data-d="1" aria-label="Heavier">+</button></div></div>
      <div class="panel" style="margin-top:10px"><div class="label">TARGET ${r.unit} (RANGE ${r.range[0]}–${r.range[1]})</div><div class="exname" style="margin:6px 0">${r.reps}</div>
        <div class="adj"><button data-act="adj" data-k="reps" data-d="-1" aria-label="Fewer">−</button><button data-act="adj" data-k="reps" data-d="1" aria-label="More">+</button></div></div>
      <button class="btn block cyan" style="margin-top:12px" data-act="close-sheet-render">DONE</button>`;
  };
  const w = sheet(draw());
  w.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act="adj"]');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.k === 'load') P.adjustLoad(state, it.id, Number(b.dataset.d)); else P.adjustReps(state, it.id, Number(b.dataset.d));
    save();
    w.querySelector('.sheet').innerHTML = '<div class="grab"></div>' + draw();
  });
}

function pauseMenu() {
  const s = state.session;
  if (!s.paused) { s.acc += Date.now() - s.runFrom; s.paused = true; save(); }
  const done = s.items.filter((i) => i.done).length;
  sheet(`<h2>PAUSED</h2><p class="small muted">Your progress is saved. You can close the app and resume later today.</p>
    <div class="stack"><button class="btn block cyan" data-act="resume-run">RESUME</button>
    <button class="btn block" data-act="save-exit">SAVE &amp; EXIT TO HOME</button>
    ${done ? `<button class="btn block yellow" data-act="finish-early">FINISH NOW (${done}/${s.items.length} DONE)</button>` : ''}
    <button class="btn block red" data-act="discard">DISCARD THIS WORKOUT</button></div>`);
}

function resumeRun() {
  const s = state.session;
  if (s.paused) { s.paused = false; s.runFrom = Date.now(); s.lastActive = Date.now(); save(); }
}

// =============================================================
// COMPLETION
// =============================================================
function recordCompletion(date, { source, exercises, sec }) {
  if (state.completions[date]) return null; // duplicate protection
  const type = S.slotType(state, date);
  if (!type) return null;
  const before = G.computeStats(state);
  const exIds = exercises || P.workoutPlan(state, type, {}, date).map((p) => p.id);
  state.completions[date] = { type, at: new Date().toISOString(), sec: sec || 0, exercises: exIds, source, legs: exIds.some((id) => EXERCISES[id]?.lower) };
  const after = G.computeStats(state);
  const fresh = G.syncAchievements(state, after);
  lastFreshDate = date;
  return { before, after, fresh, type };
}

function finishWorkout() {
  const s = state.session;
  if (!s) return;
  const sec = Math.round(elapsedMs(s) / 1000);
  const doneIds = s.items.filter((i) => i.done).map((i) => i.id);
  const res = recordCompletion(s.date, { source: 'guided', exercises: doneIds.length ? doneIds : s.items.map((i) => i.id), sec });
  state.session = null;
  save();
  releaseWake();
  closeSheet();
  if (res) victory(res, { sec, count: doneIds.length, total: s.items.length });
  else go('#/home');
}

function victory(res, { sec, count, total }) {
  const { before, after, fresh } = res;
  const rankUp = after.rankIdx > before.rankIdx;
  const next = S.nextSlot(state, T());
  const anim = !reduced();
  play(rankUp ? 'rankup' : 'win');
  const title = 'WORKOUT COMPLETE!';
  let li = 0;
  const letters = title.split(' ').map((word) => `<span style="white-space:nowrap;display:inline-block">${[...word].map((c) => `<span class="chrome" style="animation-delay:${anim ? li++ * 0.04 : 0}s">${c}</span>`).join('')}</span>`).join(' ');
  const el = document.createElement('div');
  el.className = 'victory';
  el.setAttribute('role', 'dialog');
  el.innerHTML = `<div class="inner stack">
    <div class="vsun"></div>
    <div class="label" style="color:var(--cyan)">STAGE CLEAR · WORKOUT ${res.type}</div>
    <h1 class="vtitle">${letters}</h1>
    <div class="xpbig" id="xpcount">+${anim ? 0 : 100} XP</div>
    ${rankUp ? `<section class="panel neon rankup" style="--rank:${after.rank.color};--accent:${after.rank.color}"><div class="label">RANK UP!</div><div style="display:flex;justify-content:center;margin:6px 0">${G.emblemSVG(after.rankIdx, 120)}</div><div class="rank-name">${after.rank.name}</div></section>` : ''}
    <div class="grid2">
      <div class="stat"><div class="v c">${count}/${total}</div><div class="k">Exercises</div></div>
      <div class="stat"><div class="v">${G.fmtDuration(sec)}</div><div class="k">Workout time</div></div>
      <div class="stat"><div class="v p">${after.streak}</div><div class="k">Streak</div></div>
      <div class="stat"><div class="v y">${after.total}</div><div class="k">Lifetime</div></div>
    </div>
    <section class="panel" style="--rank:${after.rank.color};text-align:left"><div class="label">${after.rank.name} → ${after.next ? after.next.name : 'MAX'}</div>
      <div class="xpbar"><i id="vbar" style="width:${anim ? Math.max(2, before.rankIdx === after.rankIdx ? before.frac * 100 : 0) : Math.max(2, after.frac * 100)}%"></i></div>
      <div class="xpmeta"><span>${after.xp.toLocaleString()} XP</span><span>${after.next ? `${after.toNext} workout${after.toNext === 1 ? '' : 's'} to go` : 'MAX RANK'}</span></div></section>
    ${fresh.length ? `<section class="panel neon" style="--accent:var(--yellow)"><div class="label" style="color:var(--yellow)">ACHIEVEMENT UNLOCKED</div><div class="row wrap" style="margin-top:10px;justify-content:center;gap:16px">${fresh.map((a, i) => `<div class="badgecell newbadge" style="animation-delay:${1 + i * 0.25}s">${G.badgeSVG(a, true, 76)}<div class="bn">${a.name}</div></div>`).join('')}</div></section>` : ''}
    ${next ? `<p class="cond" style="font-size:17px">NEXT: <span style="color:${accent(next.type)}">WORKOUT ${next.type}</span> · ${S.fmt.long(next.date)}</p>` : ''}
    <button class="arcade cyan" data-act="victory-close">CONTINUE</button>
  </div>`;
  $layer.appendChild(el);
  if (anim) {
    let x = 0;
    const iv = setInterval(() => { x += 5; const c = document.getElementById('xpcount'); if (c) c.textContent = `+${x} XP`; if (x >= 100) clearInterval(iv); }, 20);
    setTimeout(() => { const b = document.getElementById('vbar'); if (b) b.style.width = `${Math.max(2, after.frac * 100)}%`; }, 400);
    const conf = document.createElement('div');
    conf.className = 'confetti';
    const cols = ['#00F5FF', '#FF2D95', '#FFE600', '#8B5CF6', '#FF783C'];
    conf.innerHTML = Array.from({ length: 36 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${cols[i % 5]};animation-duration:${2 + (i % 5) * 0.4}s;animation-delay:${(i % 7) * 0.12}s"></i>`).join('');
    el.appendChild(conf);
    setTimeout(() => conf.remove(), 5000);
  }
}

// =============================================================
// PROGRESS
// =============================================================
function viewProgress() {
  const t = T();
  const st = G.computeStats(state, t);
  const hist = S.weeklyHistory(state, 12, t);
  const maxS = Math.max(4, ...hist.map((h) => h.scheduled));
  const bw = 300 / hist.length;
  const chart = `<svg class="chart" viewBox="0 0 320 120" role="img" aria-label="Workouts per week, last 12 weeks">
    ${[0, 1, 2, 3, 4].filter((v) => v <= maxS).map((v) => `<line x1="20" x2="320" y1="${100 - (v / maxS) * 88}" y2="${100 - (v / maxS) * 88}" stroke="#2B2347" stroke-width="1"/><text x="14" y="${104 - (v / maxS) * 88}" font-size="8" fill="#6D6592" text-anchor="end" font-family="Orbitron">${v}</text>`).join('')}
    ${hist.map((h, i) => {
      const x = 22 + i * bw;
      const hs = (h.scheduled / maxS) * 88, hd = (h.done / maxS) * 88;
      return `<rect x="${x + 3}" y="${100 - hs}" width="${bw - 8}" height="${hs}" fill="none" stroke="#4A4268" stroke-dasharray="2 2"/>
        <rect x="${x + 3}" y="${100 - hd}" width="${bw - 8}" height="${hd}" fill="${h.done && h.done === h.scheduled ? '#FFE600' : '#FF2D95'}" opacity=".9"/>
        ${i % 3 === 2 || i === hist.length - 1 ? `<text x="${x + bw / 2}" y="114" font-size="7.5" fill="#A49CCB" text-anchor="middle" font-family="Barlow Condensed">${S.fmt.short(h.start)}</text>` : ''}`;
    }).join('')}</svg>`;

  const rows = WORKOUT_ORDER.map((k) => {
    const plan = P.workoutPlan(state, k, {}, t);
    return `<tr><td colspan="2" class="wl" style="color:${accent(k)}">WORKOUT ${k} · ${W(k).name}</td></tr>` + plan.map((p) => {
      const ps = state.progress[p.id];
      const startTxt = ps && ps.startLv !== undefined && ps.startLv !== ps.lv ? `<div class="tiny muted">started: ${startLabel(p.id, ps.startLv)}</div>` : '';
      return `<tr><td>${p.rec.ex.name}${p.rec.locked ? ' <span style="color:var(--red)" class="tiny">PAIN LOCK</span>' : ''}${startTxt}</td><td>${esc(p.rec.load)}<div class="tiny muted">${p.rec.sets} × ${p.rec.reps}${p.rec.unit === 'SEC' ? 's' : ''}</div></td></tr>`;
    }).join('');
  }).join('');

  return `<div class="stack">
    <h1 class="h-screen">PROGRESS</h1>
    <section class="panel neon center" style="--accent:${st.rank.color};--rank:${st.rank.color}"><span class="corner tl"></span><span class="corner br"></span>
      <div style="display:flex;justify-content:center">${G.emblemSVG(st.rankIdx, 130)}</div>
      <div class="rank-name" style="font-size:26px">${st.rank.name}</div>
      <div class="xpbar"><i style="width:${Math.max(2, st.frac * 100)}%"></i></div>
      <div class="xpmeta"><span>${st.xp.toLocaleString()} XP</span><span>${st.next ? `${st.toNext} TO ${st.next.name}` : 'MAX RANK'}</span></div>
    </section>
    <div class="grid3">
      <div class="stat"><div class="v c">${st.total}</div><div class="k">Lifetime</div></div>
      <div class="stat"><div class="v">${st.thisMonth}</div><div class="k">This month</div></div>
      <div class="stat"><div class="v y">${st.pct}%</div><div class="k">On schedule</div></div>
      <div class="stat"><div class="v p">${st.streak}</div><div class="k">Streak</div></div>
      <div class="stat"><div class="v o">${st.longest}</div><div class="k">Best streak</div></div>
      <div class="stat"><div class="v">${G.fmtDuration(st.totalSec)}</div><div class="k">Time${st.untimed ? '*' : ''}</div></div>
    </div>
    ${st.untimed ? `<p class="tiny muted" style="margin-top:6px">* ${st.untimed} workout${st.untimed > 1 ? 's were' : ' was'} marked complete without the timer and ${st.untimed > 1 ? 'aren\'t' : 'isn\'t'} included in total time.</p>` : ''}

    <section class="panel"><div class="panel-h"><span class="label">THE NEON HIGHWAY</span><span class="label">${st.total} MILES</span></div>
      ${G.highwaySVG(st.total, { animate: !reduced() })}
      <div class="milestones">${RANKS.map((r) => `<div class="ms ${st.total >= r.min ? 'on' : ''}" style="--c:${r.color}"><i></i><span>${r.min}</span></div>`).join('')}</div>
      <ul class="unlocks">${G.HIGHWAY_UNLOCKS.map((u) => `<li class="${st.total >= u.at ? 'on' : ''}"><b>${u.at}</b>${st.total >= u.at ? '' : '🔒 '}${u.text}</li>`).join('')}</ul>
    </section>

    <section class="panel"><div class="panel-h"><span class="label">CONSISTENCY · LAST 12 WEEKS</span></div>${chart}
      <p class="tiny muted" style="margin:4px 0 0">Dashed = scheduled so far, filled = completed, yellow = every scheduled workout done.</p></section>

    <section class="panel"><div class="panel-h"><span class="label">ACHIEVEMENTS</span><span class="label">${Object.values(st.unlocked).filter(Boolean).length}/${ACHIEVEMENTS.length}</span></div>
      <div class="badges">${ACHIEVEMENTS.map((a) => `<button class="badgecell ${st.unlocked[a.id] ? 'on' : 'off'}" data-act="badge" data-id="${a.id}">${G.badgeSVG(a, st.unlocked[a.id], 72)}<div class="bn">${a.name}</div></button>`).join('')}</div></section>

    <section class="panel"><div class="panel-h"><span class="label">CURRENT RECOMMENDATIONS</span></div>
      <div class="note info small" style="margin-bottom:8px">These are the app's <b>recommended</b> loads, adjusted from your feedback. They aren't measured lifts or verified strength gains — you don't log weights, so the app can't know exactly what you lifted.</div>
      <table class="rectable">${rows}</table></section>
  </div>`;
}

function startLabel(id, lv) {
  const ex = EXERCISES[id];
  if (ex.equip === 'db2') return `${lv} lb each`;
  if (ex.equip === 'db1') return `${lv} lb`;
  if (ex.equip === 'band') return BAND_LEVELS[lv]?.label;
  if (ex.equip === 'bw') return ex.variations[lv];
  return '';
}

// =============================================================
// SETTINGS
// =============================================================
const sw = (key, on, label, sub = '') => `<div class="toggle"><div><div class="exname" style="font-size:16px">${label}</div>${sub ? `<div class="exsub">${sub}</div>` : ''}</div><button class="switch ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="${label}" data-act="toggle" data-key="${key}"></button></div>`;
const segc = (key, val, opts) => `<div class="seg">${opts.map(([v, l]) => `<button class="${String(val) === String(v) ? 'on' : ''}" data-act="seg" data-key="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;

function viewSettings() {
  const t = T();
  const s = state.settings;
  const rl = P.reloadInfo(state, t);
  const hasDone = Object.keys(state.completions).length > 0;
  const nextType = S.nextSlot(state, t, true)?.type || 'A';

  const exRows = WORKOUT_ORDER.map((k) => `<div class="label" style="margin:14px 0 4px;color:${accent(k)}">WORKOUT ${k} · ${W(k).name}</div>` + W(k).exercises.map((base) => {
    const id = P.resolveExercise(state, base, {}, t);
    const r = P.recommend(state, id, t);
    const opts = [base, ...(EXERCISES[base].alts || [])];
    return `<div class="exrow"><div class="grow"><b>${r.ex.name}</b><div class="exsub">${esc(r.load)} · ${r.reps}${r.unit === 'SEC' ? 's' : ' reps'}${r.locked ? ' · <span style="color:var(--red)">increases paused (pain)</span>' : ''}</div></div>
      <div class="adj" style="margin:0;width:96px"><button data-act="s-adj" data-id="${id}" data-d="-1" aria-label="Lighter">−</button><button data-act="s-adj" data-id="${id}" data-d="1" aria-label="Heavier">+</button></div>
      <select class="input" style="flex-basis:100%;min-height:40px;font-size:15px" data-change="sub" data-base="${base}" aria-label="Substitute for ${EXERCISES[base].name}">
        ${opts.map((o) => `<option value="${o}" ${o === (s.subs[base] || base) ? 'selected' : ''}>${o === base ? 'Default: ' : 'Swap: '}${EXERCISES[o].name}${EXERCISES[o].elbow === 0 && EXERCISES[base].elbow > 0 ? ' (elbow-friendly)' : ''}</option>`).join('')}</select>
      ${r.locked ? `<button class="btn sm yellow" data-act="unlock" data-id="${id}">UNLOCK INCREASES</button>` : ''}
      <button class="btn sm ghost" data-act="reset-ex" data-id="${id}">RESET TO START</button></div>`;
  }).join('')).join('');

  return `<div class="stack">
    <h1 class="h-screen">SETTINGS</h1>
    <section class="panel">
    <details class="set" open><summary>SCHEDULE</summary><div>
      <p class="small muted" style="margin-top:0">Program started ${S.fmt.long(S.programStart(state))}. Workouts rotate A → B → C with recovery days in between, regardless of weekday.</p>
      ${!hasDone ? `<label class="field"><span>Program start date (no workouts logged yet)</span><input class="input" type="date" data-change="start" value="${S.programStart(state)}"></label>` : ''}
      <div class="field"><span class="cond muted" style="font-size:14px;letter-spacing:.06em">RECOVERY DAYS BETWEEN WORKOUTS</span>${segc('interval', s.interval, [[2, '1 DAY (EVERY OTHER)'], [3, '2 DAYS']])}</div>
      <div class="label" style="margin-top:14px">RESTART THE ROTATION</div>
      <div class="row" style="margin-top:6px"><input class="input grow" type="date" id="rsDate" value="${t}" min="${t}"><select class="input" id="rsType" style="width:96px">${WORKOUT_ORDER.map((k) => `<option ${k === nextType ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
      <button class="btn block sm" style="margin-top:8px" data-act="restart">APPLY FROM THIS DATE</button>
      <p class="tiny muted">Past history is never changed. A restart can't be placed the day right after a completed workout.</p>
    </div></details>

    <details class="set"><summary>WORKOUT LENGTH</summary><div>
      ${segc('duration', s.duration, [['standard', 'STANDARD ~40–45'], ['express', 'EXPRESS ~30']])}
      <p class="small muted">Express removes one set from each exercise (minimum 2) and trims 15 s from rests. Current estimates: A ~${P.estimateMinutes(state, 'A', t)} min · B ~${P.estimateMinutes(state, 'B', t)} min · C ~${P.estimateMinutes(state, 'C', t)} min.</p>
    </div></details>

    <details class="set"><summary>ELBOW CARE</summary><div>
      <p class="small" style="margin-top:0">${rl.active ? `<b style="color:var(--orange)">Reload phase active — week ${rl.week} of ${rl.weeks}</b> (ends ${S.fmt.long(rl.end)}).` : rl.weeks ? `Reload phase finished ${S.fmt.long(rl.end)}.` : 'Reload phase is off.'}</p>
      <div class="row wrap"><button class="btn sm yellow" data-act="reload-extend">+1 WEEK</button>${rl.active ? '<button class="btn sm ghost" data-act="reload-end">END RELOAD NOW</button>' : ''}</div>
      ${sw('elbowMode', s.elbowMode, 'Elbow-friendly mode', 'Keeps reload rules on: curls swapped/capped, no load increases on elbow-heavy moves.')}
      <p class="tiny muted">This app doesn't diagnose injuries. If elbow pain or weakness persists, see a doctor or physical therapist. Never train through pain.</p>
    </div></details>

    <details class="set"><summary>EXERCISES &amp; WEIGHTS</summary><div>
      <p class="small muted" style="margin-top:0">− / + changes the recommended load. Swaps apply to every future workout.</p>
      ${exRows}
      <label class="field" style="margin-top:16px"><span>Your dumbbell dial weights (lbs, comma-separated)</span><input class="input" data-change="weights" value="${s.dbWeights.join(', ')}"></label>
      <button class="btn sm ghost" data-act="weights-default">RESTORE DEFAULT WEIGHTS</button>
    </div></details>

    <details class="set"><summary>TIMER, SOUND &amp; MOTION</summary><div>
      <div class="field"><span class="cond muted" style="font-size:14px;letter-spacing:.06em">DEFAULT REST TIMER</span>${segc('restDefault', s.restDefault, [[0, 'PER EXERCISE'], [45, '45s'], [60, '60s'], [90, '90s'], [120, '120s']])}</div>
      ${sw('sound', s.sound, 'Sound effects', 'Retro beeps for timer, completion and rank-ups. Off by default.')}
      ${sw('wakeLock', s.wakeLock, 'Keep screen awake during workouts', 'Works on recent iOS versions; otherwise use Auto-Lock settings.')}
      <div class="field"><span class="cond muted" style="font-size:14px;letter-spacing:.06em">ANIMATIONS</span>${segc('motion', s.motion, [['system', 'MATCH IPHONE'], ['full', 'FULL'], ['reduced', 'REDUCED']])}</div>
    </div></details>

    <details class="set"><summary>REMINDERS</summary><div>
      <p class="small" style="margin-top:0">Web apps on iPhone can't schedule local notifications without a push server, so the reliable free option is to add your upcoming workouts to the iPhone Calendar app, with an alert.</p>
      <label class="field"><span>Reminder time</span><input class="input" type="time" data-change="reminderTime" value="${s.reminderTime}"></label>
      <button class="btn block cyan" data-act="ics">ADD NEXT 60 WORKOUTS TO CALENDAR (.ICS)</button>
      <p class="tiny muted">Calendar events don't move by themselves. If you reschedule, delete the old RAD REP events and add a fresh set.</p>
    </div></details>

    <details class="set"><summary>FITNESS PROFILE</summary><div>
      <div class="grid2"><label class="field"><span>Age</span><input class="input" inputmode="numeric" data-change="profile.age" value="${esc(state.profile.age)}"></label>
      <label class="field"><span>Height</span><input class="input" data-change="profile.height" value="${esc(state.profile.height)}"></label></div>
      <label class="field"><span>Starting weight (lbs)</span><input class="input" inputmode="decimal" data-change="profile.weight" value="${esc(state.profile.weight)}"></label>
      <label class="field"><span>Goals</span><textarea class="input" rows="3" data-change="profile.goals">${esc(state.profile.goals)}</textarea></label>
    </div></details>

    <details class="set"><summary>BACKUP &amp; DATA</summary><div>
      <p class="small" style="margin-top:0">Your data lives only on this phone. iOS can clear website data, so <b>export a backup regularly</b> (save it to Files or iCloud Drive).</p>
      <div class="stack"><button class="btn block cyan" data-act="export">EXPORT BACKUP FILE</button>
      <label class="btn block">IMPORT BACKUP FILE<input type="file" accept=".json,application/json" data-change="import" class="sr"></label>
      <button class="btn block red" data-act="reset">RESET ALL DATA</button></div>
    </div></details>

    <details class="set"><summary>ABOUT &amp; IPHONE LIMITS</summary><div class="small">
      <ul class="cues">
        <li><b>Offline:</b> after the first load, the app works with no connection.</li>
        <li><b>Storage:</b> saved on-device. Home-screen apps are rarely cleared, but deleting the app icon or clearing Safari data erases it. Back up.</li>
        <li><b>Notifications:</b> not supported without a server. Use the calendar reminders above.</li>
        <li><b>Rest timer:</b> uses real clock time, so it stays accurate if you switch apps, but iOS won't play a sound while the app is in the background.</li>
        <li><b>Screen awake:</b> uses the Wake Lock feature where iOS supports it.</li>
      </ul>
      <p class="tiny muted">RAD REP '86 · all graphics original · fonts: Orbitron, Barlow Condensed, Press Start 2P (SIL Open Font License).</p>
    </div></details>
    </section>
  </div>`;
}

// ---------- ICS reminders ----------
function makeICS() {
  const t = T();
  const [hh, mm] = (state.settings.reminderTime || '07:00').split(':');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//RAD REP 86//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  let k = t, count = 0;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  while (count < 60) {
    const ty = S.slotType(state, k);
    if (ty) {
      const d = k.replace(/-/g, '');
      const endH = String(Math.min(23, Number(hh) + 1)).padStart(2, '0');
      lines.push('BEGIN:VEVENT', `UID:radrep86-${d}@local`, `DTSTAMP:${stamp}`, `DTSTART:${d}T${hh}${mm}00`, `DTEND:${d}T${endH}${mm}00`,
        `SUMMARY:RAD REP '86 · Workout ${ty} — ${W(ty).name}`, `DESCRIPTION:${W(ty).tag}. Open RAD REP '86 and press START.`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Workout time!', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
      count++;
    }
    k = S.addDays(k, 1);
  }
  lines.push('END:VCALENDAR');
  return new Blob([lines.join('\r\n')], { type: 'text/calendar' });
}

async function shareOrDownload(blob, filename) {
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}

// =============================================================
// EVENTS
// =============================================================
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const t = T();
  if (state.settings.sound) play('tap');

  switch (act) {
    case 'boot': {
      const start = document.getElementById('bootStart').value || t;
      const type = document.getElementById('bootType').value;
      state.settings.programStart = start;
      state.settings.reloadWeeks = Number(document.getElementById('bootReload').value);
      state.schedule.segments = [{ from: start, type, interval: state.settings.interval }];
      state.onboarded = true;
      await save();
      Store.requestPersistence();
      go('#/home');
      break;
    }
    case 'start': startSession(); break;
    case 'resume': resumeRun(); save(); go('#/workout'); break;
    case 'open-day': go(`#/day/${el.dataset.date}`); break;
    case 'back-cal': history.length > 1 ? history.back() : go('#/calendar'); break;
    case 'cal-prev': calCursor.m--; if (calCursor.m < 0) { calCursor.m = 11; calCursor.y--; } render(); break;
    case 'cal-next': calCursor.m++; if (calCursor.m > 11) { calCursor.m = 0; calCursor.y++; } render(); break;
    case 'cal-today': calCursor = null; render(); break;

    case 'shift': {
      const miss = S.pendingMiss(state, t);
      if (!miss) break;
      S.shiftSchedule(state, miss, el.dataset.to);
      await save();
      toast(`WORKOUT ${miss.type} MOVED TO ${S.fmt.rel(el.dataset.to, t)}`);
      go('#/home');
      break;
    }
    case 'dismiss-miss': state.dismissedMiss = el.dataset.date; await save(); render(); break;

    case 'mark-done': {
      const date = el.dataset.date;
      const ok = await confirmSheet({ title: 'MARK COMPLETE?', body: `Log Workout ${S.slotType(state, date)} on ${S.fmt.long(date)} as done. Use this if you trained without guided mode.`, ok: 'YES, I DID IT', okClass: 'cyan' });
      if (!ok) break;
      if (state.session?.date === date) state.session = null;
      const res = recordCompletion(date, { source: 'manual' });
      await save();
      if (res) { play('win'); toast(`+100 XP · ${res.after.rank.name}${res.fresh.length ? ' · ' + res.fresh.map((a) => a.name).join(', ') + ' UNLOCKED' : ''}`, 3200); if (res.after.rankIdx > res.before.rankIdx) { const n = state.completions[date].exercises.length; victory(res, { sec: 0, count: n, total: n }); } }
      else toast('ALREADY COMPLETED — NO DUPLICATE XP');
      render();
      break;
    }
    case 'undo': {
      const date = el.dataset.date;
      const ok = await confirmSheet({ title: 'UNDO COMPLETION?', body: `Removes Workout ${state.completions[date]?.type} on ${S.fmt.long(date)} from your history, along with its 100 XP. Any feedback you gave during that workout stays applied to your recommendations; adjust them in Settings if needed.`, ok: 'UNDO IT', okClass: 'red' });
      if (!ok) break;
      delete state.completions[date];
      G.syncAchievements(state, G.computeStats(state));
      await save();
      toast('COMPLETION REMOVED');
      render();
      break;
    }

    // guided workout
    case 'goto': gotoExercise(Number(el.dataset.i)); break;
    case 'mark': markExercise(); break;
    case 'fb': giveFeedback(el.dataset.fb); break;
    case 'fb-sheet': giveFeedback(el.dataset.fb, { fromSheet: true }); break;
    case 'after-fb': advanceOrFinish(); break;
    case 'set': {
      const s = state.session; const it = s.items[s.idx]; const i = Number(el.dataset.i);
      it.sets[i] = !it.sets[i];
      if (it.sets[i]) {
        play('tap');
        const r = P.recommend(state, it.id);
        const allSets = Array.from({ length: r.sets }, (_, j) => it.sets[j]).every(Boolean);
        if (!allSets) { s.timer.left = null; s.timer.endsAt = null; timerStart(); }
      }
      save();
      el.classList.toggle('on', !!it.sets[i]); el.innerHTML = it.sets[i] ? ICON.check : String(i + 1);
      break;
    }
    case 't-preset': state.session.timer = { dur: Number(el.dataset.s), endsAt: null, left: null }; save(); render(); break;
    case 't-toggle': state.session.timer.endsAt ? timerPause() : timerStart(); break;
    case 't-reset': timerReset(); break;
    case 't-skip': timerReset(); toast('REST SKIPPED'); break;
    case 'swap-open': swapSheet(); break;
    case 'swap-to': doSwap(el.dataset.id, el.dataset.scope); break;
    case 'adjust-open': adjustSheet(); break;
    case 'pause-menu': pauseMenu(); break;
    case 'resume-run': resumeRun(); closeSheet(); render(); break;
    case 'save-exit': closeSheet(); releaseWake(); go('#/home'); toast('PROGRESS SAVED — RESUME ANYTIME TODAY'); break;
    case 'finish-early': {
      const s = state.session;
      const done = s.items.filter((i) => i.done).length;
      if (!done) { toast('MARK AT LEAST ONE EXERCISE COMPLETE FIRST'); break; }
      closeSheet();
      const ok = await confirmSheet({ title: 'FINISH WORKOUT?', body: `${done} of ${s.items.length} exercises done. It counts as today's completed workout (100 XP).`, ok: 'FINISH', okClass: 'cyan' });
      if (ok) finishWorkout(); else resumeRun();
      break;
    }
    case 'discard': {
      closeSheet();
      const ok = await confirmSheet({ title: 'DISCARD WORKOUT?', body: 'Clears today\'s in-progress workout. No XP is awarded. Feedback you already gave stays applied.', ok: 'DISCARD', okClass: 'red' });
      if (ok) { state.session = null; await save(); releaseWake(); go('#/home'); } else { resumeRun(); render(); }
      break;
    }
    case 'close-sheet-render': closeSheet(); render(); break;
    case 'victory-close': document.querySelector('.victory')?.remove(); go('#/home'); break;
    case 'badge': {
      const a = ACHIEVEMENTS.find((x) => x.id === el.dataset.id);
      const on = state.achievements[a.id];
      sheet(`<div class="center"><div style="display:flex;justify-content:center">${G.badgeSVG(a, !!on, 120)}</div><h2 style="margin-top:10px">${a.name}</h2><p>${a.desc}</p><p class="label">${on ? `UNLOCKED ${S.fmt.long(on)}` : 'LOCKED'}</p></div>`);
      break;
    }

    // settings
    case 'toggle': {
      const k = el.dataset.key;
      state.settings[k] = !state.settings[k];
      if (k === 'sound') { setSound(state.settings.sound); if (state.settings.sound) play('check'); }
      await save(); render();
      break;
    }
    case 'seg': {
      const k = el.dataset.key; let v = el.dataset.v;
      if (k === 'interval' || k === 'restDefault') v = Number(v);
      if (k === 'interval') {
        if (v === state.settings.interval) break;
        const from = S.shiftOptions(state, t)[0] || S.addDays(t, 1);
        const nx = S.nextSlot(state, from, true);
        state.settings.interval = v;
        S.restartFrom(state, nx ? nx.date : from, nx ? nx.type : 'A', v);
      } else state.settings[k] = v;
      if (k === 'motion') applyMotionClass();
      await save(); render();
      break;
    }
    case 'restart': {
      const d = document.getElementById('rsDate').value;
      const ty = document.getElementById('rsType').value;
      if (!d || d < t) { toast('PICK TODAY OR A FUTURE DATE'); break; }
      if (state.completions[d]) { toast('THAT DAY ALREADY HAS A COMPLETED WORKOUT'); break; }
      if (state.completions[S.addDays(d, -1)]) { toast('THAT WOULD MAKE BACK-TO-BACK WORKOUTS'); break; }
      S.restartFrom(state, d, ty, state.settings.interval);
      await save(); toast(`ROTATION RESTARTS ${S.fmt.rel(d, t)} WITH ${ty}`); render();
      break;
    }
    case 'reload-extend': {
      const rl = P.reloadInfo(state, t);
      const start = state.settings.programStart || S.programStart(state);
      if (!rl.active) state.settings.reloadWeeks = Math.ceil((S.diffDays(start, t) + 1) / 7) + 1; else state.settings.reloadWeeks += 1;
      await save(); toast('RELOAD EXTENDED'); render();
      break;
    }
    case 'reload-end': {
      const start = state.settings.programStart || S.programStart(state);
      state.settings.reloadWeeks = Math.max(0, Math.floor(S.diffDays(start, t) / 7));
      if (P.reloadInfo(state, t).active) state.settings.reloadWeeks = 0;
      await save(); render();
      break;
    }
    case 's-adj': P.adjustLoad(state, el.dataset.id, Number(el.dataset.d)); await save(); render(); break;
    case 'unlock': P.exState(state, el.dataset.id).lock = false; await save(); toast('INCREASES UNLOCKED'); render(); break;
    case 'reset-ex': {
      const ok = await confirmSheet({ title: 'RESET EXERCISE?', body: `Puts ${EXERCISES[el.dataset.id].name} back to its starting recommendation.`, ok: 'RESET' });
      if (ok) { delete state.progress[el.dataset.id]; P.exState(state, el.dataset.id); await save(); render(); }
      break;
    }
    case 'weights-default': state.settings.dbWeights = [...DEFAULT_DB_WEIGHTS]; await save(); render(); break;
    case 'ics': await shareOrDownload(makeICS(), 'radrep86-workouts.ics'); break;
    case 'export': {
      const ok = await shareOrDownload(Store.exportBlob(state), `radrep86-backup-${t}.json`);
      if (ok) toast('BACKUP CREATED');
      break;
    }
    case 'reset': {
      const w = sheet(`<h2 style="color:var(--red)">RESET ALL DATA</h2><p>This permanently erases your workout history, XP, achievements, recommendations and settings on this device. It can't be undone.</p>
        <p class="small muted">Export a backup first if you might want it back.</p>
        <label class="field"><span>Type RESET to confirm</span><input class="input" id="resetTxt" autocomplete="off" autocapitalize="characters"></label>
        <div class="stack"><button class="btn block red" id="resetGo">ERASE EVERYTHING</button><button class="btn block ghost" data-act="close-sheet-render">CANCEL</button></div>`);
      w.querySelector('#resetGo').addEventListener('click', async (ev) => {
        ev.stopPropagation();
        if (w.querySelector('#resetTxt').value.trim().toUpperCase() !== 'RESET') { toast('TYPE RESET TO CONFIRM'); return; }
        await Store.wipe();
        state = Store.defaultState();
        await save();
        closeSheet(); calCursor = null; location.hash = '#/home'; render();
      });
      break;
    }
  }
});

document.addEventListener('change', async (e) => {
  const el = e.target.closest('[data-change]');
  if (!el) return;
  const k = el.dataset.change;
  const t = T();
  if (k === 'sub') {
    const base = el.dataset.base;
    if (el.value === base) delete state.settings.subs[base]; else state.settings.subs[base] = el.value;
    P.exState(state, el.value);
    await save(); render();
  } else if (k === 'start') {
    if (Object.keys(state.completions).length || !el.value) return;
    const type = state.schedule.segments[0]?.type || 'A';
    state.schedule.segments = [{ from: el.value, type, interval: state.settings.interval }];
    state.settings.programStart = el.value;
    await save(); render();
  } else if (k === 'weights') {
    const list = el.value.split(/[,\s]+/).map(Number).filter((n) => n > 0 && n < 500);
    if (list.length < 2) { toast('ENTER AT LEAST TWO WEIGHTS'); return; }
    state.settings.dbWeights = [...new Set(list)].sort((a, b) => a - b);
    await save(); toast('WEIGHTS SAVED');
  } else if (k === 'reminderTime') {
    state.settings.reminderTime = el.value || '07:00'; await save();
  } else if (k.startsWith('profile.')) {
    state.profile[k.split('.')[1]] = el.value; await save(); toast('PROFILE SAVED');
  } else if (k === 'import') {
    const file = el.files?.[0];
    if (!file) return;
    try {
      const next = Store.parseBackup(await file.text());
      const n = Object.keys(next.completions).length;
      const ok = await confirmSheet({ title: 'RESTORE BACKUP?', body: `This replaces everything on this device with the backup (${n} completed workout${n === 1 ? '' : 's'}).`, ok: 'RESTORE', okClass: 'cyan' });
      if (ok) { state = next; await save(); setSound(state.settings.sound); applyMotionClass(); toast('BACKUP RESTORED'); calCursor = null; render(); }
    } catch (err) { toast(err.message || 'COULD NOT READ THAT FILE', 3500); }
    el.value = '';
  }
  void t;
});

window.addEventListener('hashchange', () => { closeSheet(); document.querySelector('.victory')?.remove(); render(); });
document.addEventListener('visibilitychange', () => {
  if (!state) return;
  if (document.visibilityState === 'visible') {
    if (state.session && route().name === 'workout') requestWake();
    // a new day may have started while the app sat in the background
    render();
  }
});

// =============================================================
// BOOT
// =============================================================
async function boot() {
  state = await Store.load();
  setSound(state.settings.sound);
  applyMotionClass();
  // stale session housekeeping
  const s = state.session;
  if (s) {
    if (s.date !== T() || state.completions[s.date]) state.session = null; // workouts belong to their own day
    else if (!s.paused && Date.now() - s.lastActive > 20 * 60 * 1000) { s.acc += Math.max(0, s.lastActive - s.runFrom); s.paused = true; }
  }
  G.syncAchievements(state, G.computeStats(state));
  await save();
  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline support unavailable */ });
  }
}
boot();

// for console debugging
window.__radrep = { get state() { return state; }, save, render };
