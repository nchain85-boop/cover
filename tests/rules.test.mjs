import test from 'node:test';
import assert from 'node:assert/strict';
import { seed, STAFF, CAFES, person, needed } from '../js/data.js';
import * as R from '../js/rules.js';

const DAYS = Array.from({ length: 14 }, (_, i) => R.addDays('2027-01-11', i * 5)); // different weekdays, over ten weeks
const T = '2027-01-13';

test('dates survive the clocks changing', () => {
  assert.equal(R.addDays('2027-03-27', 2), '2027-03-29'); assert.equal(R.monday('2027-03-28'), '2027-03-22');
  assert.equal(R.addDays('2026-12-31', 1), '2027-01-01'); assert.equal(R.daysBetween('2027-10-30', '2027-11-01'), 2);
});
test('the starting rota breaks no hard rule, whatever day it is opened', () => {
  for (const d of DAYS) { const S = seed(d); for (const s of Object.values(S.shifts)) if (s.staff) assert.deepEqual(R.conflicts(S, s.staff, s).filter((c) => c.level === 'stop' || c.key === 'cRest'), [], d + ' ' + s.id); }
});
test('the starting rota is nearly full, with a few real gaps', () => {
  for (const d of DAYS) { const S = seed(d), w = R.weekDates(R.addDays(S.base, 7)), shifts = Object.values(S.shifts).filter((s) => w.includes(s.date)), open = shifts.filter((s) => !s.staff); assert.ok(open.length >= 1 && open.length <= 6, `${d}: ${open.length} of ${shifts.length} open`); }
});
test('every starting request can still be carried out', () => {
  for (const d of DAYS) { const S = seed(d); for (const r of Object.values(S.reqs)) { if (['pending', 'asking'].includes(r.status)) { assert.equal(R.stale(S, r), false, d + r.id); assert.equal(R.impact(S, r).issues.filter((i) => i.level === 'stop').length, 0, d + r.id); } } for (const id of ['L5', 'X1', 'X2', 'L6']) assert.ok(S.reqs[id], d + ' has ' + id); }
});
test('Mina always has a shift coming up', () => { for (const d of DAYS) { const S = seed(d); assert.ok(R.shiftsOf(S, 'mina').some((s) => s.date > d && s.date <= R.addDays(d, 6)), d); } });

const blank = () => ({ shifts: {}, reqs: {}, weeks: {} });
const put = (S, id, staff, date, start, end, role = 'barista', cafe = 'kiln') => (S.shifts[id] = { id, staff, date, start, end, role, cafe });
const keys = (l) => l.map((c) => c.key);
test('stops: training, leave, clashes and 48 hours', () => {
  const S = blank(), s = put(S, 'a', null, T, 9, 17, 'kitchen'); assert.deepEqual(keys(R.conflicts(S, 'theo', s)), ['cTrained']);
  const b = put(S, 'b', null, T, 9, 17); S.reqs.x = { type: 'leave', status: 'approved', from: 'theo', start: T, end: T }; assert.deepEqual(keys(R.conflicts(S, 'theo', b)), ['cLeave']); S.reqs = {};
  put(S, 'c', 'theo', T, 16, 18); assert.deepEqual(keys(R.conflicts(S, 'theo', b)), ['cClash']); delete S.shifts.c;
  for (let i = 0; i < 5; i++) put(S, 'd' + i, 'theo', R.addDays('2027-01-11', i === 2 ? 5 : i), 8, 17); assert.ok(keys(R.conflicts(S, 'theo', put(S, 'e', null, T, 9, 17))).includes('cMax'));
});
test('rest is measured both ways across midnight', () => {
  const S = blank(); put(S, 'a', 'theo', T, 10.5, 18.5); const n = put(S, 'b', null, R.addDays(T, 1), 5, 9); assert.deepEqual(keys(R.conflicts(S, 'theo', n)), ['cRest']);
  assert.deepEqual(keys(R.conflicts(S, 'theo', put(S, 'c', null, R.addDays(T, 1), 5.5, 9))), []);
  const S2 = blank(); put(S2, 'a', 'theo', T, 5, 9); assert.deepEqual(keys(R.conflicts(S2, 'theo', put(S2, 'b', null, R.addDays(T, -1), 10.5, 18.5))), ['cRest']);
});
test('two shifts that touch on one day are short on rest, not a clash', () => { const S = blank(); put(S, 'a', 'theo', T, 6.5, 10); assert.deepEqual(keys(R.conflicts(S, 'theo', put(S, 'b', null, T, 10, 14))), ['cRest']); });
test('gaps appear when a shift is shortened, and close when it is covered', () => {
  const S = blank(); let i = 0; for (const [r, a, b] of needed('mill', T)) put(S, 'm' + i++, r === 'barista' ? (a < 10 ? 'hugo' : 'ling') : r === 'kitchen' ? 'ada' : 'ivy', T, a, b, r, 'mill');
  assert.deepEqual(R.gaps(S, 'mill', T), []); S.shifts.m1.end = 16.5;
  assert.deepEqual(R.gaps(S, 'mill', T), [{ cafe: 'mill', date: T, role: 'barista', start: 16.5, end: 18.5 }]);
  put(S, 'x', 'milo', T, 16, 18.5, 'barista', 'mill'); assert.deepEqual(R.gaps(S, 'mill', T), []);
});
test('approving leave empties exactly the shifts inside it', () => {
  const S = seed(T), r = S.reqs.L5, had = R.shiftsOf(S, 'priya').filter((s) => s.date >= r.start && s.date <= r.end).length, i = R.impact(S, r);
  assert.equal(i.touched.length, had); assert.ok(i.after.length > i.before.length); assert.equal(R.shiftsOf(S, 'priya').filter((s) => s.date >= r.start && s.date <= r.end).length, had, 'the real rota is untouched');
});
test('a swap leaves cover exactly as it was', () => { for (const d of DAYS) { const S = seed(d), i = R.impact(S, S.reqs.X1); assert.deepEqual(i.after, i.before); } });
test('suggested cover never breaks a hard rule, and clean options come first', () => {
  const S = seed(T); for (const s of Object.values(S.shifts).filter((x) => !x.staff)) { const c = R.candidates(S, s); for (const x of c) assert.ok(!R.blocked(x.issues)); const firstBad = c.findIndex((x) => x.issues.length); if (firstBad >= 0) assert.ok(c.slice(firstBad).every((x) => x.issues.length)); }
});
test('holiday days skip days someone never works and stop at a normal week', () => { assert.equal(R.leaveDays('theo', '2027-01-11', '2027-01-17'), 5); assert.equal(R.leaveDays('elsie', '2027-01-11', '2027-01-12'), 1); assert.equal(R.leaveDays('elsie', '2027-01-11', '2027-01-24'), 6); });
test('the made-up team is consistent', () => { assert.equal(new Set(STAFF.map((p) => p.id)).size, STAFF.length); for (const p of STAFF) assert.ok(CAFES.some((c) => c.id === p.home) && p.roles.length && person(p.id) === p); });
test('whoever is off sick is never suggested for that day, but can work the next', () => {
  const S = seed(T), r = S.reqs.K1, s = S.shifts[r.shift]; assert.ok(!R.candidates(S, s).some((c) => c.id === r.from)); assert.ok(R.conflicts(S, r.from, { ...s, date: R.addDays(T, 6), id: 'z' }).every((c) => c.key !== 'cSick'));
});
test('swaps are between different days', () => { for (const d of DAYS) { const S = seed(d); for (const id of ['X1', 'X2']) assert.notEqual(S.shifts[S.reqs[id].shift].date, S.shifts[S.reqs[id].toShift].date); } });
test('one missing person is one gap, even when someone else is short too', () => { const S = blank(); put(S, 'a', 'theo', T, 7.5, 13.5); put(S, 'b', 'jun', T, 10.5, 18.5); assert.deepEqual(R.gaps(S, 'kiln', T).filter((g) => g.role === 'barista').map((g) => [g.start, g.end]), [[6.5, 15.5], [13.5, 14.5]].sort((x, y) => x[1] === 15.5 ? -1 : 1)); });
