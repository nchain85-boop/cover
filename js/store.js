// One shared rota. Both apps read and write it, and each hears about the other's changes at once.
import { seed, person } from './data.js';
import { apply, blocked, conflicts, iso, monday, stale, addDays, length } from './rules.js';

const KEY = 'cover-rota', q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
const fixed = q.get('now'); // ?now=2027-01-13T09:40 holds the clock still, for filming and tests
// The demo's day always starts at 09:40, so there is a live morning to manage whenever it is opened.
const opened = Date.now();
export const now = () => { const d = fixed ? new Date(fixed) : new Date(opened); if (!fixed) { d.setHours(9, 40, 0, 0); d.setTime(d.getTime() + Date.now() - opened); } return d; };
export const today = () => iso(now());
export const hourNow = () => { const d = now(); return d.getHours() + d.getMinutes() / 60; };

let memory = null;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return memory; } };
const save = (s) => { memory = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: this tab only */ } };

export let S = read();
if (!S || S.v !== 3 || S.base !== monday(today())) { S = seed(today()); save(S); }

const heard = new Set();
export const onChange = (f) => heard.add(f);
const tell = () => { for (const f of heard) f(); };
if (typeof addEventListener !== 'undefined') addEventListener('storage', (e) => { if (e.key === KEY) { const s = read(); if (s) { S = s; tell(); } } });

export const reset = () => { S = seed(today()); undoable.length = 0; save(S); tell(); };

/* ---------- changes, each with its own way back ---------- */
export const undoable = [];
let log = null;
/** Set one record, keeping what was there before. */
const put = (kind, id, value) => {
  if (log && !log.some(([k, i]) => k === kind && i === id)) log.push([kind, id, S[kind][id] ? JSON.parse(JSON.stringify(S[kind][id])) : null]);
  if (value === null) delete S[kind][id]; else S[kind][id] = value;
};
const edit = (kind, rec, change) => put(kind, rec.id, { ...S[kind][rec.id], ...change });
function change(label, f) {
  S = read() || S; log = [];
  const out = f();
  if (out !== false && log.length) { undoable.push({ label, log: log.map(([k, i, was]) => [k, i, was, JSON.stringify(S[k][i] ?? null)]) }); if (undoable.length > 30) undoable.shift(); }
  log = null; save(S); tell(); return out;
}
export function undo() {
  const u = undoable.pop(); if (!u) return null;
  S = read() || S;
  // If a colleague has since changed any of this, leave it alone.
  if (u.log.some(([k, i, , left]) => k !== 'notes' && JSON.stringify(S[k][i] ?? null) !== left)) { tell(); return false; }
  for (const [kind, id, was] of u.log) if (was) S[kind][id] = was; else delete S[kind][id];
  save(S); tell(); return u.label;
}

let n = 0;
const newId = (p) => p + Date.now().toString(36) + (n++).toString(36) + Math.floor(Math.random() * 1296).toString(36);
const stamp = () => now().getTime();
const note = (to, key, p = {}) => { const id = newId('n'); put('notes', id, { id, to, key, p, at: stamp(), read: false }); };
const snap = (s) => ({ staff: s.staff, start: s.start, end: s.end, cafe: s.cafe, role: s.role, date: s.date });
export const live = (s) => S.weeks[monday(s.date)]?.published;

/* ---------- the manager ---------- */
/** Changed since staff last saw it. */
export const dirty = (s) => live(s) && JSON.stringify(s.pub ?? null) !== JSON.stringify(s.gone ? null : snap(s));
export const pending = (week) => Object.values(S.shifts).filter((s) => monday(s.date) === week && dirty(s));

export const setShift = (id, v) => change('uShift', () => edit('shifts', { id }, v));
export const addShift = (v) => change('uAdd', () => { const id = newId('s'); put('shifts', id, { id, pub: null, staff: null, ...v }); return id; });
export const dropShift = (id) => change('uRemove', () => put('shifts', id, null));

export const publish = (week) => change('uPublish', () => {
  const last = addDays(week, 6), first = !S.weeks[week].published, told = new Set();
  if (first) put('weeks', week, { published: true });
  for (const s of Object.values(S.shifts).filter((x) => x.date >= week && x.date <= last)) {
    if (!first && JSON.stringify(s.pub ?? null) === JSON.stringify(snap(s))) continue;
    for (const who of [s.pub?.staff, s.staff]) if (who) told.add(who);
    edit('shifts', s, { pub: snap(s) });
  }
  for (const who of told) note(who, first ? 'nPublished' : 'nChanged', { week });
  return told.size;
});

export const approve = (id, reply = '', giveTo = {}) => change('uApprove', () => {
  const r = S.reqs[id]; if (!r || r.status !== 'pending' || stale(S, r)) return false;
  const touched = apply(S, r, (s, v) => edit('shifts', s, v)).map((s) => S.shifts[s.id]);
  for (const s of touched) {
    if (giveTo[s.id] && !blocked(conflicts(S, giveTo[s.id], s))) { edit('shifts', s, { staff: giveTo[s.id] }); if (live(s)) note(giveTo[s.id], 'nGiven', { date: s.date, start: s.start, end: s.end, cafe: s.cafe }); }
    if (live(s)) edit('shifts', s, { pub: snap(S.shifts[s.id]) });
  }
  edit('reqs', r, { status: 'approved', reply, decided: stamp(), used: r.type === 'leave' });
  note(r.from, 'nApproved', { type: r.type, req: id, reply }); if (r.to) note(r.to, 'nApproved', { type: r.type, req: id });
  return touched.length;
});
export const decline = (id, reply = '') => change('uDecline', () => {
  const r = S.reqs[id]; if (!r || r.status !== 'pending') return false;
  edit('reqs', r, { status: 'declined', reply, decided: stamp() });
  note(r.from, 'nDeclined', { type: r.type, req: id, reply }); if (r.to) note(r.to, 'nDeclined', { type: r.type, req: id });
});
/** Ask someone to cover. Their yes fills the shift there and then. */
export const ask = (shift, to) => change('uAsk', () => {
  const id = newId('r'); put('reqs', id, { id, type: 'ask', from: 'manager', to, shift, status: 'asking', created: stamp(), note: '' });
});
export const asked = (shift) => Object.values(S.reqs).filter((r) => r.type === 'ask' && r.shift === shift && r.status === 'asking');

/* ---------- staff ---------- */
const request = (r, status) => change('uRequest', () => { const id = newId('r'); put('reqs', id, { id, status, created: stamp(), note: '', ...r }); return id; });
export const askLeave = (from, start, end, why) => request({ type: 'leave', from, start, end, note: why }, 'pending');
export const askSwap = (from, shift, toShift, why) => request({ type: 'swap', from, shift, to: S.shifts[toShift].staff, toShift, note: why }, 'asking');
export const giveTo = (from, shift, to, why) => request({ type: 'give', from, shift, to, note: why }, 'asking');
export const claim = (from, shift) => request({ type: 'claim', from, shift }, 'pending');
export const offer = (id, on) => change('uOffer', () => edit('shifts', { id }, { offered: on }));
export const withdraw = (id) => change('uWithdraw', () => edit('reqs', { id }, { status: 'cancelled' }));
export const sick = (from, shift) => change('uSick', () => {
  const s = S.shifts[shift]; if (s.staff !== from) return false;
  const id = newId('r'); put('reqs', id, { id, type: 'sick', from, shift, date: s.date, status: 'approved', created: stamp(), note: '' });
  edit('shifts', s, { staff: null, sick: true, offered: false }); edit('shifts', s, { pub: snap(S.shifts[shift]) });
});
/** A colleague answers. Yes to a swap goes on to the manager; yes to a manager's ask is final. */
export const answer = (id, yes) => change('uAnswer', () => {
  const r = S.reqs[id]; if (!r || r.status !== 'asking') return false;
  if (!yes) { edit('reqs', r, { status: 'refused', decided: stamp() }); if (r.from !== 'manager') note(r.from, 'nRefused', { type: r.type, req: id }); return true; }
  if (r.type !== 'ask') { if (stale(S, r)) { edit('reqs', r, { status: 'cancelled' }); return false; } edit('reqs', r, { status: 'pending', agreed: stamp() }); note(r.from, 'nAgreed', { type: r.type, req: id }); return true; }
  const s = S.shifts[r.shift];
  if (!s || s.staff || blocked(conflicts(S, r.to, s))) { edit('reqs', r, { status: 'cancelled' }); return false; }
  edit('shifts', s, { staff: r.to, sick: false }); edit('shifts', s, { pub: snap(S.shifts[s.id]) });
  edit('reqs', r, { status: 'approved', decided: stamp() });
  for (const o of Object.values(S.reqs)) if (o.id !== id && o.type === 'ask' && o.shift === s.id && o.status === 'asking') edit('reqs', o, { status: 'cancelled' });
  return true;
});
export const readNotes = (who) => { if (Object.values(S.notes).some((x) => x.to === who && !x.read)) change('', () => { for (const x of Object.values(S.notes)) if (x.to === who && !x.read) edit('notes', x, { read: true }); }); };

/** What a member of staff is allowed to see: only the published version of the rota. */
export const seen = () => Object.values(S.shifts).filter((s) => s.pub).map((s) => ({ ...s, ...s.pub }));
export const pay = (id, list) => list.reduce((t, s) => t + length(s) * person(id).rate, 0);
