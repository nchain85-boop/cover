// The start page: both apps, live, with Oscar's shift to fill.
import * as store from './store.js';
import { candidates } from './rules.js';
import { $, first, icon, esc } from './ui.js';

const desk = $('#desk'), phone = $('#phone');
let who = null, shift = null;
/** The shift someone called in sick for today, and who would be asked first. */
function find() {
  const r = Object.values(store.S.reqs).find((x) => x.id === 'K1'); if (!r) return;
  shift = r.shift; $('#who').textContent = first(r.from);
  const q = Object.values(store.S.reqs).filter((x) => x.type === 'ask' && x.shift === shift && ['asking', 'approved'].includes(x.status)).at(-1), s = store.S.shifts[shift];
  const next = q?.to ?? s?.staff ?? candidates(store.S, s)[0]?.id;
  if (next && next !== who) { who = next; phone.src = `staff.html?as=${who}`; }
}
function steps() {
  find(); const s = store.S.shifts[shift], q = Object.values(store.S.reqs).some((x) => x.type === 'ask' && x.shift === shift && ['asking', 'approved'].includes(x.status)), done = !!s?.staff, n = done ? 3 : q ? 1 : 0;
  const l = [`On the desktop, press “Ask ${first(who)}”`, `On ${first(who)}’s phone, open the message and say yes`, done ? `${first(s.staff)} has the shift, and the gap has gone` : 'Watch the gap close on the desktop'];
  $('#steps').innerHTML = l.map((t, i) => `<li class="${i < n ? 'done' : i === n ? 'on' : ''}"><i>${i < n ? icon.tick : i + 1}</i><span>${esc(t)}</span>${i === 2 && done ? '<button type="button" class="b" id="again">Start again</button>' : ''}</li>`).join('');
  $('#again')?.addEventListener('click', () => { store.reset(); who = null; steps(); });
}
/** The desktop is drawn at its real size, then scaled to fit the space. */
function fit() { const w = desk.parentElement.clientWidth, full = 1290, k = w / full, h = Math.round(750 / k); desk.style.width = full + 'px'; desk.style.height = h + 'px'; desk.style.transform = `scale(${k})`; desk.parentElement.style.setProperty('--dh', h * k + 'px'); }
if (matchMedia('(min-width: 1001px)').matches) { desk.src = 'manager.html'; } else phone.removeAttribute('src');
store.onChange(steps); steps(); fit(); addEventListener('resize', fit);
