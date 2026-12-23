// The invented café group. People, places and pay are all made up.
import { addDays, monday, hashRandom, conflicts, hoursOf, weekDates, SHUT } from './rules.js';


export const ROLES = ['barista', 'kitchen', 'floor'];

export const CAFES = [
  { id: 'kiln', en: 'Kiln Yard', zh: '窑院店', budget: 4850 },
  { id: 'arch', en: 'Station Arch', zh: '站拱店', budget: 2500 },
  { id: 'mill', en: 'Mill Bridge', zh: '磨坊桥店', budget: 3150 },
];

// What each café needs, written as the shifts that would fill it. Day 0 is Monday.
const B = (s, e) => ['barista', s, e], K = (s, e) => ['kitchen', s, e], F = (s, e) => ['floor', s, e];
const WEEKDAY = {
  kiln: [B(6.5, 14.5), B(7.5, 15.5), B(10.5, 18.5), K(7, 15), F(8, 16), F(11, 18.5)],
  arch: [B(6.5, 14.5), B(10.5, 18.5), K(7, 15), F(8, 16)],
  mill: [B(6.5, 14.5), B(10.5, 18.5), K(8, 16), F(10, 18)],
};
const WEEKEND = {
  kiln: [B(6.5, 14.5), B(8, 16), B(9, 15), B(10.5, 18.5), K(7, 15), K(10, 16), F(8, 16), F(11, 18.5)],
  mill: [B(6.5, 14.5), B(9, 15), B(10.5, 18.5), K(8, 16), F(10, 18)],
};
export function needed(cafe, date) {
  const d = (new Date(date + 'T12:00').getDay() + 6) % 7;
  if (date.endsWith('-12-25')) return []; // closed on Christmas Day
  if (d < 5) return WEEKDAY[cafe];
  if (cafe === 'arch') return d === 5 ? [B(7.5, 14.5), B(10.5, 18.5), F(9, 16)] : [];
  return WEEKEND[cafe];
}

// id, English name, Chinese name, home café, contracted hours, pay, roles, days they can't work, holds keys, holiday days left
const P = (id, en, zh, home, hours, rate, roles, off = [], keys = false, left = 14) => ({ id, en, zh, home, hours, rate, roles, off, keys, left });
const b = 'barista', k = 'kitchen', f = 'floor';
export const STAFF = [
  P('mina', 'Mina Okafor', '米娜', 'kiln', 32, 12.9, [b, f], [], true, 11),
  P('theo', 'Theo Lindqvist', '西奥', 'kiln', 40, 14.6, [b], [], true, 9),
  P('priya', 'Priya Raman', '普丽娅', 'kiln', 32, 13.2, [b, f], [1], true, 16),
  P('jun', 'Jun Watanabe', '渡边纯', 'kiln', 40, 14.8, [b, f], [], true, 13),
  P('elsie', 'Elsie Marsh', '艾尔西', 'kiln', 24, 12.6, [f, b], [0, 2], false, 18),
  P('kofi', 'Kofi Mensah', '科菲', 'kiln', 40, 15.1, [k], [], true, 7),
  P('lena', 'Lena Brandt', '莱娜', 'kiln', 24, 13.4, [k, f], [3], true, 15),
  P('oscar', 'Oscar Pine', '奥斯卡', 'kiln', 32, 12.6, [f], [6], false, 12),
  P('yan', 'Yan Zhao', '赵妍', 'kiln', 24, 12.9, [b], [4], false, 20),
  P('dev', 'Dev Shah', '德夫', 'kiln', 32, 12.8, [f, b], [], false, 10),
  P('nora', 'Nora Quill', '诺拉', 'arch', 40, 14.7, [b, f], [], true, 14),
  P('sami', 'Sami Haddad', '萨米', 'arch', 40, 13.1, [b, f], [6], true, 8),
  P('greta', 'Greta Voss', '格蕾塔', 'arch', 40, 14.9, [k], [6], true, 17),
  P('tomas', 'Tomás Rey', '托马斯', 'arch', 32, 12.7, [f, b], [6], true, 13),
  P('bea', 'Bea Collins', '比娅', 'arch', 24, 12.6, [f], [2], false, 19),
  P('hugo', 'Hugo Ferris', '雨果', 'mill', 40, 14.6, [b], [], true, 6),
  P('ling', 'Ling Chen', '陈玲', 'mill', 32, 13.3, [b, f], [], true, 15),
  P('ada', 'Ada Novak', '艾达', 'mill', 40, 14.9, [k], [], true, 12),
  P('rafi', 'Rafi Cohen', '拉菲', 'mill', 24, 12.6, [f, b], [4], false, 16),
  P('ivy', 'Ivy Sutton', '艾薇', 'mill', 32, 12.8, [f], [], true, 11),
  P('milo', 'Milo Grant', '米洛', 'mill', 24, 12.9, [b, k], [1], true, 21),
  P('sana', 'Sana Mirza', '萨娜', 'mill', 24, 13.5, [k, b], [], true, 17),
  P('alba', 'Alba Ruiz', '阿尔芭', 'mill', 24, 12.6, [f], [5], false, 18),
  P('finn', 'Finn Avery', '芬恩', 'kiln', 16, 12.4, [b, f], [0, 1, 2, 3], false, 22),
  P('zuri', 'Zuri Bello', '祖丽', 'kiln', 16, 12.4, [f, b], [0, 1, 2, 3], false, 22),
  P('max', 'Max Winter', '马克斯', 'mill', 16, 12.4, [b, f], [0, 1, 2, 3], false, 22),
];
export const person = (id) => STAFF.find((p) => p.id === id);
export const cafe = (id) => CAFES.find((c) => c.id === id);

const weekend = (s) => new Date(s.date + 'T12:00').getDay() % 6 === 0, edge = (s) => s.start <= 7 || s.end >= SHUT;
/** Build six weeks of rota around today: last week to four weeks ahead. */
export function seed(today) {
  const base = monday(today), S = { v: 3, base, shifts: {}, reqs: {}, notes: {}, weeks: {} };
  const leave = (id, from, start, end, status, note, created, extra = {}) => {
    S.reqs[id] = { id, type: 'leave', from, start, end, status, note, created, ...extra };
  };
  // Time off already agreed before the rota was written.
  leave('L1', 'yan', addDays(base, 7), addDays(base, 11), 'approved', 'family', -9);
  leave('L2', 'bea', addDays(base, 2), addDays(base, 4), 'approved', 'away', -12);
  leave('L3', 'kofi', addDays(base, 14), addDays(base, 20), 'approved', 'away', -20);
  leave('L4', 'ivy', addDays(base, -5), addDays(base, -3), 'approved', 'family', -25);

  let n = 0;
  for (let w = -1; w <= 4; w++) {
    const days = weekDates(addDays(base, w * 7));
    S.weeks[days[0]] = { published: w <= 1 };
    const open = [];
    for (const date of days) for (const c of CAFES) for (const [role, start, end] of needed(c.id, date)) open.push({ id: 's' + ++n, date, cafe: c.id, role, start, end, staff: null });
    // Hardest to fill first, so kitchens and early starts aren't left until last.
    const order = open.slice().sort((x, y) => (y.role === 'kitchen') - (x.role === 'kitchen') || weekend(y) - weekend(x) || edge(y) - edge(x) || x.date.localeCompare(y.date) || x.start - y.start);
    const all = S.shifts; S.shifts = Object.fromEntries(Object.entries(all).filter(([, x]) => x.date >= addDays(days[0], -2)));
    const keyed = (s, last) => Object.values(S.shifts).some((o) => o.staff && o.date === s.date && o.cafe === s.cafe && person(o.staff).keys && (last ? o.end >= SHUT : o.start <= 7));
    // This week Mina is a shift short and free today, so there is somebody good to ask.
    const most = (p) => (w === 0 && p.id === 'mina' ? p.hours - 8 : p.hours + 4), about = (p, s) => p.id !== 'mina' || s.date !== today;
    for (const s of order) {
      const wantKeys = (s.start <= 7 && !keyed(s, false)) || (s.end >= SHUT && !keyed(s, true));
      S.shifts[s.id] = s;
      const fit = STAFF.filter((p) => about(p, s) && !conflicts(S, p.id, s).length)
        .map((p) => ({ p, k: (p.home === s.cafe ? 0 : 60) + (hoursOf(S, p.id, days[0]) / p.hours) * 40 + (p.roles[0] === s.role ? 0 : 14) + (wantKeys && !p.keys ? 45 : 0) + hashRandom(p.id + s.id) * 9 }))
        .filter((x) => hoursOf(S, x.p.id, days[0]) + (s.end - s.start) <= most(x.p)).sort((x, y) => x.k - y.k)[0];
      if (fit) s.staff = fit.p.id;
    }
    // Second pass: free someone for a gap by moving one of their other shifts to a colleague.
    const room = (p, s) => about(p, s) && !conflicts(S, p.id, s).length && hoursOf(S, p.id, days[0]) + (s.end - s.start) <= most(p);
    for (const s of open.filter((x) => !x.staff)) {
      const direct = STAFF.find((p) => room(p, s)); if (direct) { s.staff = direct.id; continue; }
      find: for (const p of STAFF) for (const o of open.filter((x) => x.staff === p.id)) {
        o.staff = null;
        if (room(p, s)) { s.staff = p.id; const other = STAFF.find((r) => r.id !== p.id && room(r, o)); if (other) { o.staff = other.id; break find; } s.staff = null; }
        o.staff = p.id;
      }
    }
    // Then a few honest gaps, the kind that turn up every week.
    const holes = open.filter((s) => s.staff && s.staff !== 'mina' && s.date > today && s.end - s.start <= 8).sort((x, y) => hashRandom(x.id + 'gap') - hashRandom(y.id + 'gap'));
    if (w >= 0) for (const s of holes.slice(0, Math.max(0, (w === 0 ? 1 : 2) - open.filter((x) => !x.staff).length))) s.staff = null;
    S.shifts = Object.assign(all, S.shifts);
  }
  const mine = (id, from, to) => Object.values(S.shifts).filter((s) => s.staff === id && s.date >= from && s.date <= to).sort((x, y) => x.date.localeCompare(y.date));
  const settle = () => { for (const s of Object.values(S.shifts)) s.pub = S.weeks[monday(s.date)].published ? { staff: s.staff, start: s.start, end: s.end, cafe: s.cafe, role: s.role, date: s.date } : null; };

  // Someone rang in sick this morning, so today has a hole in it.
  const sick = Object.values(S.shifts).filter((s) => s.date === today && s.cafe === 'kiln' && s.staff && s.staff !== 'mina').sort((x, y) => y.start - x.start)[0];
  if (sick) { S.reqs.K1 = { id: 'K1', type: 'sick', from: sick.staff, shift: sick.id, date: today, status: 'approved', created: 0, note: '' }; sick.staff = null; sick.sick = true; }
  settle();

  // Requests waiting for the manager, each with a different answer hiding in it.
  const w1 = addDays(base, 7), w2 = addDays(base, 14);
  const free = mine('priya', addDays(w1, 3), addDays(w1, 6));
  if (free.length) leave('L5', 'priya', free[0].date, free[free.length - 1].date, 'pending', 'wedding', -1);
  leave('L6', 'hugo', addDays(w2, 21 - 14 + 0), addDays(w2, 21 - 14 + 4), 'pending', 'away', -2);
  const swap = findSwap(S, 'jun', w1, 6);
  if (swap) S.reqs.X1 = { id: 'X1', type: 'swap', from: 'jun', shift: swap[0].id, to: swap[1].staff, toShift: swap[1].id, status: 'pending', created: -1, note: 'class' };
  const gap = Object.values(S.shifts).filter((s) => !s.staff && s.date > today && s.date <= addDays(base, 13)).sort((x, y) => x.date.localeCompare(y.date));
  for (const s of gap) { const who = STAFF.find((p) => !['mina', 'priya', 'jun', 'hugo'].includes(p.id) && !conflicts(S, p.id, s).length); if (who) { S.reqs.C1 = { id: 'C1', type: 'claim', from: who.id, shift: s.id, status: 'pending', created: 0, note: '' }; break; } }
  // Something for Mina to answer on her phone.
  const ask = findSwap(S, 'dev', w1, 6, 'mina') || findSwap(S, 'elsie', w1, 6, 'mina') || findSwap(S, 'theo', w1, 6, 'mina');
  if (ask) S.reqs.X2 = { id: 'X2', type: 'swap', from: ask[0].staff, shift: ask[0].id, to: 'mina', toShift: ask[1].id, status: 'asking', created: 0, note: 'dentist' };
  S.notes.n1 = { id: 'n1', to: 'mina', key: 'nPublished', p: { week: w1 }, at: -1, read: true };
  return S;
}

/** The first pair of shifts two people could trade without breaking a rule. */
export function findSwap(S, a, from, span, only) {
  const to = addDays(from, span), all = Object.values(S.shifts).filter((s) => s.staff && s.date >= from && s.date <= to).sort((x, y) => x.date.localeCompare(y.date) || x.start - y.start);
  for (const x of all.filter((s) => s.staff === a)) for (const y of all) {
    if (y.staff === a || (only && y.staff !== only) || (!only && y.staff === 'mina') || x.date === y.date) continue;
    if (y.cafe !== x.cafe) continue;
    if (!conflicts(S, a, y, [x.id, y.id]).length && !conflicts(S, y.staff, x, [x.id, y.id]).length) return [x, y];
  }
  return null;
}
