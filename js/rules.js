// Every scheduling rule lives here, with no page code, so it can be tested on its own.
import { STAFF, CAFES, ROLES, needed, person } from './data.js';

export const OPEN = 6.5, SHUT = 18.5;

/* ---------- dates: plain YYYY-MM-DD text, read at noon so clock changes can't shift a day ---------- */
export const toDate = (d) => new Date(d + 'T12:00');
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (d, n) => { const x = toDate(d); x.setDate(x.getDate() + n); return iso(x); };
export const dayNo = (d) => (toDate(d).getDay() + 6) % 7;
export const monday = (d) => addDays(d, -dayNo(d));
export const weekDates = (m) => Array.from({ length: 7 }, (_, i) => addDays(m, i));
export const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
export const range = (a, b) => Array.from({ length: Math.max(0, daysBetween(a, b) + 1) }, (_, i) => addDays(a, i));
export const hashRandom = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

export const REST = 11, MAX_WEEK = 48, MAX_DAYS = 5;
export const length = (s) => s.end - s.start;
export const shiftsOf = (S, id) => Object.values(S.shifts).filter((s) => s.staff === id);
export const hoursOf = (S, id, week) => { const last = addDays(week, 6); return shiftsOf(S, id).filter((s) => s.date >= week && s.date <= last).reduce((n, s) => n + length(s), 0); };
export const onLeave = (S, id, date) => Object.values(S.reqs).find((r) => r.type === 'leave' && r.status === 'approved' && r.from === id && r.start <= date && r.end >= date);

/**
 * What stands in the way of this person working this shift.
 * `stop` can't be overridden. `warn` is the manager's call.
 * `without` lists shifts to ignore, for swaps and for moving a shift.
 */
export function conflicts(S, id, s, without = []) {
  const p = person(id), out = [];
  if (!p.roles.includes(s.role)) out.push({ level: 'stop', key: 'cTrained', role: s.role });
  if (onLeave(S, id, s.date)) out.push({ level: 'stop', key: 'cLeave' });
  if (Object.values(S.reqs).some((r) => r.type === 'sick' && r.from === id && r.date === s.date)) out.push({ level: 'stop', key: 'cSick' });
  const others = shiftsOf(S, id).filter((o) => o.id !== s.id && !without.includes(o.id));
  if (others.some((o) => o.date === s.date && o.start < s.end && o.end > s.start)) out.push({ level: 'stop', key: 'cClash' });
  if (p.off.includes(dayNo(s.date))) out.push({ level: 'warn', key: 'cDay' });
  const gaps = others.map((o) => { const d = daysBetween(o.date, s.date) * 24; return d + s.start - o.end >= 0 ? d + s.start - o.end : -(d + s.end - o.start); }).filter((g) => g >= 0);
  const rest = Math.min(99, ...gaps.filter((_, i) => true));
  if (rest < REST && !out.some((c) => c.key === 'cClash')) out.push({ level: 'warn', key: 'cRest', hours: rest });
  const wk = monday(s.date), end = addDays(wk, 6), week = others.filter((o) => o.date >= wk && o.date <= end), total = week.reduce((n, o) => n + length(o), 0) + length(s);
  if (total > MAX_WEEK) out.push({ level: 'stop', key: 'cMax', hours: total });
  else if (total > p.hours + 8) out.push({ level: 'warn', key: 'cOver', hours: total - p.hours });
  if (new Set([...week.map((o) => o.date), s.date]).size > MAX_DAYS) out.push({ level: 'warn', key: 'cDays', n: new Set([...week.map((o) => o.date), s.date]).size });
  return out;
}
export const blocked = (list) => list.some((c) => c.level === 'stop');

/** Who could take this shift, best first, with the reasons a manager would weigh up. */
export function candidates(S, s, skip = []) {
  const wk = monday(s.date);
  return STAFF.filter((p) => p.id !== s.staff && !skip.includes(p.id)).map((p) => {
    const issues = conflicts(S, p.id, s), hours = hoursOf(S, p.id, wk), under = p.hours - hours, after = under - length(s), home = p.home === s.cafe;
    const score = issues.length * 100 + (home ? 0 : 35) + (p.roles[0] === s.role ? 0 : 12) - Math.max(-16, Math.min(16, under)) * 2 + Math.max(0, -after) * 2 + p.rate;
    return { id: p.id, issues, hours, under, after, home, score, cost: p.rate * length(s) };
  }).filter((c) => !blocked(c.issues)).sort((a, b) => a.score - b.score);
}

/* ---------- cover: is every half hour staffed? ---------- */
export const SLOTS = Array.from({ length: (SHUT - OPEN) * 2 }, (_, i) => OPEN + i / 2);
/** For one café and day: people needed and people on, per role and half hour. */
export function cover(S, cafe, date) {
  const need = needed(cafe, date), on = Object.values(S.shifts).filter((s) => s.cafe === cafe && s.date === date && s.staff), out = {};
  for (const r of ROLES) out[r] = SLOTS.map((t) => ({ t, need: need.filter(([q, a, b]) => q === r && a <= t && b > t).length, on: on.filter((s) => s.role === r && s.start <= t && s.end > t).length }));
  return out;
}
/** Runs of time when a café is short. */
export function gaps(S, cafe, date) {
  const c = cover(S, cafe, date), out = [];
  // One gap for each person missing, over the whole time they're missing.
  for (const r of ROLES) for (let k = 1, most = Math.max(...c[r].map((x) => x.need - x.on)); k <= most; k++) {
    let run = null;
    for (const x of [...c[r], { t: SHUT, need: 0, on: 0 }]) {
      const short = x.need - x.on >= k;
      if (short && !run) run = { cafe, date, role: r, start: x.t };
      if (!short && run) { out.push({ ...run, end: x.t }); run = null; }
    }
  }
  return out;
}
export const allGaps = (S, dates, cafes = CAFES.map((c) => c.id)) => dates.flatMap((d) => cafes.flatMap((c) => gaps(S, c, d)));
/** A keyholder has to be there at opening and at closing. */
export function keysMissing(S, cafe, date) {
  const need = needed(cafe, date); if (!need.length) return [];
  const on = Object.values(S.shifts).filter((s) => s.cafe === cafe && s.date === date && s.staff && person(s.staff).keys);
  const first = Math.min(...need.map((n) => n[1])), last = Math.max(...need.map((n) => n[2]));
  return [on.some((s) => s.start <= first + 0.5) ? null : 'open', on.some((s) => s.end >= last) ? null : 'close'].filter(Boolean);
}

export const costOf = (S, week, cafes = CAFES.map((c) => c.id)) => { const end = addDays(week, 6); return Object.values(S.shifts).filter((s) => s.staff && cafes.includes(s.cafe) && s.date >= week && s.date <= end).reduce((n, s) => n + length(s) * person(s.staff).rate, 0); };

/** Days of holiday a request would use: days this person normally could work, up to their usual working week. */
export function leaveDays(id, start, end) {
  const p = person(id), perWeek = Math.min(5, Math.round(p.hours / 8)), weeks = {};
  for (const d of range(start, end)) if (!p.off.includes(dayNo(d))) weeks[monday(d)] = Math.min(perWeek, (weeks[monday(d)] || 0) + 1);
  return Object.values(weeks).reduce((a, b) => a + b, 0);
}
export const leaveLeft = (S, id) => person(id).left - Object.values(S.reqs).filter((r) => r.type === 'leave' && r.from === id && r.used).reduce((n, r) => n + leaveDays(id, r.start, r.end), 0);

/** What would change if a request were approved, worked out on a copy. */
export function impact(S, r) {
  const T = { ...S, shifts: Object.fromEntries(Object.entries(S.shifts).map(([k, v]) => [k, { ...v }])), reqs: { ...S.reqs } };
  const touched = apply(T, r), dates = [...new Set(touched.map((s) => s.date))].sort(), cafes = [...new Set(touched.map((s) => s.cafe))];
  const count = (X) => dates.flatMap((d) => cafes.flatMap((c) => gaps(X, c, d)));
  const issues = [];
  if (r.type === 'swap') { const a = S.shifts[r.shift], b = S.shifts[r.toShift]; issues.push(...conflicts(S, r.to, a, [a.id, b.id]).map((c) => ({ ...c, who: r.to })), ...conflicts(S, r.from, b, [a.id, b.id]).map((c) => ({ ...c, who: r.from }))); }
  if (r.type === 'give') issues.push(...conflicts(S, r.to, S.shifts[r.shift]).map((c) => ({ ...c, who: r.to })));
  if (r.type === 'claim') issues.push(...conflicts(S, r.from, S.shifts[r.shift]).map((c) => ({ ...c, who: r.from })));
  if (r.type === 'leave') { const left = leaveLeft(S, r.from) - leaveDays(r.from, r.start, r.end); if (left < 0) issues.push({ level: 'warn', key: 'cBalance', n: -left, who: r.from }); }
  return { touched, before: count(S), after: count(T), issues, T };
}

/** Carry out a request on a rota. Returns the shifts it changed. `write` lets the store record each change. */
export function apply(S, r, write = (s, v) => Object.assign(s, v)) {
  const a = S.shifts[r.shift], b = S.shifts[r.toShift];
  if (r.type === 'swap') { write(a, { staff: r.to }); write(b, { staff: r.from }); return [a, b]; }
  if (r.type === 'give') { write(a, { staff: r.to, offered: false }); return [a]; }
  if (r.type === 'claim') { write(a, { staff: r.from, offered: false, sick: false }); return [a]; }
  if (r.type === 'leave') { const list = shiftsOf(S, r.from).filter((s) => s.date >= r.start && s.date <= r.end); for (const s of list) write(s, { staff: null }); return list; }
  if (r.type === 'sick') { write(a, { staff: null, sick: true }); return [a]; }
  return [];
}

/** Is a request still possible? Shifts may have moved on since it was made. */
export function stale(S, r) {
  if (r.type === 'swap') return S.shifts[r.shift]?.staff !== r.from || S.shifts[r.toShift]?.staff !== r.to;
  if (r.type === 'give') return S.shifts[r.shift]?.staff !== r.from;
  if (r.type === 'claim') { const s = S.shifts[r.shift]; return !s || (s.staff && !s.offered) || s.staff === r.from; }
  return false;
}
