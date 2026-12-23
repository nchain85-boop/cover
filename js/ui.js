// Small pieces both apps share: words, dates, icons, shift blocks and the cover chart.
import { cafe, person } from './data.js';
import { toDate, daysBetween, OPEN, SHUT, SLOTS, cover, gaps, REST } from './rules.js';
import { S, today, now } from './store.js';

export const $ = (s, r = document) => r.querySelector(s);
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));

export const time = (t) => `${String(Math.floor(t)).padStart(2, '0')}:${t % 1 ? '30' : '00'}`;
export const span = (s) => `${time(s.start)}–${time(s.end)}`;
export const hrs = (n) => `${+n.toFixed(1)}h`;
export const money = (n, p = 0) => '£' + n.toLocaleString('en-GB', { minimumFractionDigits: p, maximumFractionDigits: p });
const f = (o) => new Intl.DateTimeFormat('en-GB', o), WD = f({ weekday: 'short' }), WL = f({ weekday: 'long' }), DM = f({ day: 'numeric', month: 'short' }), DL = f({ weekday: 'long', day: 'numeric', month: 'long' }), TM = f({ hour: '2-digit', minute: '2-digit' });
export const wd = (d) => WD.format(toDate(d)), day = (d) => toDate(d).getDate(), dm = (d) => DM.format(toDate(d)), long = (d) => DL.format(toDate(d)), clock = () => TM.format(now());
export const near = (d) => { const n = daysBetween(today(), d); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 1 && n < 7 ? WL.format(toDate(d)) : `${wd(d)} ${dm(d)}`; };
export const spanDays = (a, b) => (a === b ? `${wd(a)} ${dm(a)}` : `${wd(a)} ${dm(a)} to ${wd(b)} ${dm(b)}`);
export const ago = (t) => { if (typeof t !== 'number') return ''; if (t < 1e6) return t === 0 ? 'Today' : t === -1 ? 'Yesterday' : `${-t} days ago`; const m = Math.max(0, Math.round((now().getTime() - t) / 6e4)); return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? plural(Math.floor(m / 60), 'hour') + ' ago' : plural(Math.floor(m / 1440), 'day') + ' ago'; };
/** Order requests by age, whether they came with the demo or were made just now. */
export const when = (r) => (r.created < 1e6 ? now().getTime() + (r.created - 1) * 864e5 : r.created);

export const ROLE = { barista: 'Barista', kitchen: 'Kitchen', floor: 'Floor' };
export const WHY = { family: 'Family', away: 'Going away', wedding: 'A wedding', class: 'Evening class', dentist: 'Dentist appointment', other: 'Something else', rest: 'Rest' };
export const TYPE = { leave: 'Time off', swap: 'Shift swap', give: 'Giving a shift away', claim: 'Picking up a shift', sick: 'Off sick', ask: 'Asked to cover' };
export const name = (id) => person(id)?.en ?? 'Manager', first = (id) => name(id).split(' ')[0];

const I = (d) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const icon = {
  left: I('M15 5l-7 7 7 7'), right: I('M9 5l7 7-7 7'), close: I('M6 6l12 12M18 6L6 18'), tick: I('M5 12.5l4.5 4.5L19 7.5'), warn: I('M12 4L2.8 20h18.4zM12 10v4.5M12 17.2v.3'), swap: I('M4 8h14l-4-4M20 16H6l4 4'), plus: I('M12 5v14M5 12h14'),
  undo: I('M9 6L4 11l5 5M4 11h10a5 5 0 0 1 0 10h-3'), key: I('M14.5 9.500a4 4 0 1 0-3.4 3.95L13 15h2v2h2v2h3v-3l-5.700-5.600z'), phone: I('M7 2.500h10v19H7zM11 18.500h2'), sun: I('M12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9M12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M19 5l-1.700 1.700M6.700 17.300L5 19'),
  cal: I('M4 6h16v14H4zM4 10.500h16M8 3v4M16 3v4'), hand: I('M12 4v10M8 10l4 4 4-4M4 19h16'), bell: I('M6 17V11a6 6 0 0 1 12 0v6l1.500 2h-15zM10.500 21.500h3'), sick: I('M12 3v18M3 12h18'), user: I('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c.800-4.500 4-6.500 8-6.500s7.200 2 8 6.500'),
};
/** The name with a stroke of highlighter through it. */
export const logo = `<span class="logo"><b>Cover</b><i lang="zh">顶班</i></span>`;
export const face = (id, cls = '') => { const p = person(id); return `<span class="face ${cls}" aria-hidden="true">${esc(p.en.split(' ').map((w) => w[0]).join('').slice(0, 2))}</span>`; };

/** Say a rule problem in plain words. */
export const issue = (c, who) => {
  const n = who ? first(who) : 'They', be = who ? `${n} is` : 'They’re', has = who ? `${n} has` : 'They have';
  return { cTrained: `${be} not trained for ${(ROLE[c.role] || '').toLowerCase()}`, cLeave: `${be} on approved time off`, cSick: `${be} off sick that day`, cClash: `${has} another shift at that time`, cDay: `${n} can’t usually work this day`, cRest: `Only ${hrs(c.hours ?? 0)} rest before or after (needs ${REST}h)`, cMax: `That makes ${hrs(c.hours ?? 0)} in one week, over the 48h limit`, cOver: `${hrs(c.hours ?? 0)} over contract this week`, cDays: `That’s ${c.n} days in one week`, cBalance: `${plural(c.n, 'day')} more than ${who ? n + ' has' : 'they have'} left` }[c.key];
};
/** One line about a request, for lists and notes. */
export const summary = (r, me) => {
  const s = S.shifts[r.shift], t = S.shifts[r.toShift], who = (id) => (id === me ? 'you' : first(id)), at = (x) => (x ? `${wd(x.date)} ${span(x)}` : 'a shift since removed');
  if (r.type === 'leave') return spanDays(r.start, r.end);
  if (r.type === 'swap') return `${at(s)} for ${at(t)}`;
  if (r.type === 'give') return `${at(s)} to ${who(r.to)}`;
  return s ? `${near(s.date)}, ${span(s)}, ${cafe(s.cafe).en}` : 'a shift since removed';
};

/* ---------- the cover chart: people needed (line) against people on (fill), with shortfalls marked ---------- */
export function chart(c, { w = 120, h = 30, role = null, label = '' } = {}) {
  const roles = role ? [role] : Object.keys(c), sum = (i, k) => roles.reduce((n, r) => n + c[r][i][k], 0), top = Math.max(1, ...SLOTS.map((_, i) => Math.max(sum(i, 'need'), sum(i, 'on')))), bw = w / SLOTS.length, y = (n) => h - (n / top) * (h - 2);
  // Each role is counted on its own, so a spare barista never hides a missing cook.
  const have = (i) => roles.reduce((n, r) => n + Math.min(c[r][i].on, Math.max(c[r][i].need, c[r][i].on)), 0), short = (i) => roles.reduce((n, r) => n + Math.max(0, c[r][i].need - c[r][i].on), 0);
  let line = '', bars = '', holes = '';
  SLOTS.forEach((_, i) => {
    const need = sum(i, 'need'), x = i * bw;
    line += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y(need).toFixed(1)}H${(x + bw).toFixed(1)}`;
    if (have(i)) bars += `<rect x="${x.toFixed(1)}" y="${y(have(i)).toFixed(1)}" width="${(bw + 0.3).toFixed(1)}" height="${(h - y(have(i))).toFixed(1)}"/>`;
    if (short(i)) holes += `<rect x="${x.toFixed(1)}" y="${y(have(i) + short(i)).toFixed(1)}" width="${(bw + 0.3).toFixed(1)}" height="${(y(0) - y(short(i))).toFixed(1)}"/>`;
  });
  return `<svg class="chart" style="height:${h}px" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}><g class="on">${bars}</g><g class="short">${holes}</g><path class="need" d="${line}" vector-effect="non-scaling-stroke"/></svg>`;
}
export const coverText = (X, c, d) => { const g = gaps(X, c, d); return g.length ? list(g.map((x) => `${ROLE[x.role].toLowerCase()} short ${time(x.start)} to ${time(x.end)}`)) : 'fully covered'; };
export const sumCover = (X, cafes, d) => { const all = cafes.map((c) => cover(X, c, d)), out = {}; for (const r of Object.keys(ROLE)) out[r] = SLOTS.map((t, i) => ({ t, need: all.reduce((n, c) => n + c[r][i].need, 0), on: all.reduce((n, c) => n + c[r][i].on, 0) })); return out; };

export const pct = (t) => ((t - OPEN) / (SHUT - OPEN)) * 100;
export const HOURS = Array.from({ length: 12 }, (_, i) => 7 + i);

let off = 0;
export function toast(text, action) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  clearTimeout(off); t.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`; t.classList.add('on');
  if (action) $('button', t).onclick = () => { t.classList.remove('on'); action.run(); };
  off = setTimeout(() => t.classList.remove('on'), action ? 9000 : 4200);
}
/** Redraw without losing the keyboard's place or the scroll position. */
export function paint(el, html) {
  const a = document.activeElement, key = el.contains(a) ? a.dataset.k || a.id : null, val = key && 'value' in a ? [a.value, a.selectionStart] : null, scroll = [...el.querySelectorAll('[data-scroll]')].map((x) => [x.dataset.scroll, x.scrollTop, x.scrollLeft]);
  el.innerHTML = html;
  for (const [k, t, l] of scroll) { const x = el.querySelector(`[data-scroll="${k}"]`); if (x) { x.scrollTop = t; x.scrollLeft = l; } }
  if (key) { const b = el.querySelector(`[data-k="${CSS.escape(key)}"], #${CSS.escape(key)}`); if (b) { b.focus({ preventScroll: true }); if (val && b.tagName === 'TEXTAREA') { b.value = val[0]; b.setSelectionRange(val[1], val[1]); } } }
}
