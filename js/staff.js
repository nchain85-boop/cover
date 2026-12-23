import { STAFF, CAFES, cafe, person } from './data.js';
import * as R from './rules.js';
import * as store from './store.js';
import { $, esc, plural, list, time, span, hrs, money, wd, day, dm, long, near, spanDays, ago, when, ROLE, WHY, TYPE, name, first, icon, logo, face, issue, summary, toast, paint } from './ui.js';

const { today, hourNow } = store, app = $('#app'), q = new URLSearchParams(location.search);
const memo = { get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch { /* fine */ } } };
let me = person(q.get('as')) ? q.get('as') : person(memo.get('cover-me')) ? memo.get('cover-me') : 'mina';
const V = { tab: 'shifts', open: null, step: null, why: '', pick: null, week: R.monday(today()), off: { a: null, b: null, month: today().slice(0, 7), why: 'away' } };
const TABS = [['shifts', 'My shifts', icon.cal], ['open', 'Open shifts', icon.hand], ['off', 'Time off', icon.sun], ['inbox', 'Inbox', icon.bell]];
const get = () => store.S, reqs = () => Object.values(get().reqs);
const seen = () => store.seen().sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
const mine = () => seen().filter((s) => s.staff === me);
const over = (s) => s.date < today() || (s.date === today() && s.end <= hourNow());
const soon = (s) => !over(s) && !(s.date === today() && s.start <= hourNow());
const with_ = (s) => seen().filter((o) => o.cafe === s.cafe && o.date === s.date && o.staff && o.staff !== me && o.start < s.end && o.end > s.start);
const talk = (s) => reqs().find((r) => ['asking', 'pending'].includes(r.status) && (r.shift === s.id || r.toShift === s.id) && (r.from === me || r.to === me) && r.type !== 'ask');
const forMe = () => reqs().filter((r) => r.to === me && r.status === 'asking' && !(r.type !== 'ask' && R.stale(get(), r)) && !(r.type === 'ask' && get().shifts[r.shift]?.staff)).sort((a, b) => when(b) - when(a));
const notes = () => Object.values(get().notes).filter((n) => n.to === me).sort((a, b) => (b.at < 1e6 ? 0 : b.at) - (a.at < 1e6 ? 0 : a.at));
const claimed = (s) => reqs().find((r) => r.type === 'claim' && r.shift === s.id && r.from === me && r.status === 'pending');
/** Shifts I could take: published, unfilled or offered, and nothing that rules me out. */
const openTo = () => seen().filter((s) => soon(s) && ((!s.staff && !get().shifts[s.id].staff) || (s.offered && s.staff !== me))).map((s) => ({ s, bad: R.conflicts(get(), me, s) })).filter((x) => !R.blocked(x.bad));

const row = (s, { who = '' } = {}) => { const t = talk(s); return `<button type="button" class="shift ${s.role}${over(s) ? ' past' : ''}" data-open="${s.id}" data-k="o${s.id}"><b>${span(s)}</b><span>${who || `${ROLE[s.role]}, ${cafe(s.cafe).en}`}</span>${t ? `<em>${t.status === 'asking' ? 'Waiting for ' + (t.from === me ? first(t.to) : 'you') : 'With the manager'}</em>` : s.offered && s.staff === me ? '<em>Offered to everyone</em>' : ''}</button>`; };

function shiftsTab() {
  const all = mine(), next = all.find((s) => !over(s)), S = get(), weeks = Object.keys(S.weeks).filter((w) => S.weeks[w].published).sort(); if (!weeks.includes(V.week)) V.week = weeks.at(-1);
  const i = weeks.indexOf(V.week), dates = R.weekDates(V.week), wk = all.filter((s) => dates.includes(s.date)), total = wk.reduce((n, s) => n + R.length(s), 0), asks = forMe(), on = next && !soon(next), crew = next ? with_(next) : [];
  const label = V.week === R.monday(today()) ? 'This week' : V.week === R.addDays(R.monday(today()), 7) ? 'Next week' : 'Last week';
  return `${asks.length ? `<button type="button" class="nudge" data-tab="inbox" data-k="nudge"><b>${asks[0].type === 'ask' ? 'Can you cover a shift?' : `${first(asks[0].from)} is asking you something`}</b><span>${asks[0].type === 'ask' ? summary(asks[0]) : TYPE[asks[0].type]}</span>${icon.right}</button>` : ''}
  <h1>Hello, ${first(me)}</h1>
  ${next ? `<button type="button" class="next ${next.role}" data-open="${next.id}" data-k="next"><small>${on ? 'You’re on now' : 'Your next shift'}</small><strong>${on ? 'Until ' + time(next.end) : near(next.date)}</strong><b>${span(next)}</b><span>${ROLE[next.role]}, ${cafe(next.cafe).en}</span>${crew.length ? `<span class="crew">${crew.slice(0, 3).map((s) => face(s.staff)).join('')}<i>with ${list([...crew.slice(0, 2).map((s) => first(s.staff)), ...(crew.length > 2 ? [`${crew.length - 2} more`] : [])])}</i></span>` : ''}</button>` : '<p class="empty">You have no shifts coming up.</p>'}
  <div class="wk"><button type="button" class="ib" data-week="${weeks[i - 1] ?? ''}" data-k="wp" ${i ? '' : 'disabled'} aria-label="Earlier week">${icon.left}</button><h2>${label}<small>${dm(V.week)} to ${dm(R.addDays(V.week, 6))}</small></h2><button type="button" class="ib" data-week="${weeks[i + 1] ?? ''}" data-k="wn" ${i < weeks.length - 1 ? '' : 'disabled'} aria-label="Later week">${icon.right}</button></div>
  <p class="sum"><b>${hrs(total)}</b> of ${person(me).hours}h, about <b>${money(store.pay(me, wk))}</b> before tax</p>
  <ol class="days">${dates.map((d) => { const l = wk.filter((s) => s.date === d), off = R.onLeave(S, me, d); return `<li class="${d === today() ? 'now' : ''}"><div class="date"><span>${wd(d)}</span><b>${day(d)}</b></div><div>${l.map((s) => row(s)).join('') || `<p class="free">${off ? 'Time off' : 'Not working'}</p>`}</div></li>`; }).join('')}</ol>`;
}
function openTab() {
  const l = openTo(), wait = reqs().filter((r) => r.type === 'claim' && r.from === me && r.status === 'pending' && get().shifts[r.shift]);
  return `<h1>Open shifts</h1><p class="intro">Shifts you’re trained for and free to work. The manager confirms each one.</p>${l.length ? `<ul class="cards">${l.map(({ s, bad }) => { const c = claimed(s); return `<li><div class="strip ${s.role}"><b>${near(s.date)}</b><span>${span(s)}, ${ROLE[s.role]}, ${cafe(s.cafe).en}</span></div><p>${hrs(R.length(s))}, about ${money(person(me).rate * R.length(s))}${s.offered && s.staff ? `. ${first(s.staff)} is offering it` : ''}${cafe(s.cafe).id !== person(me).home ? `. Not your usual café` : ''}</p>${bad.map((b) => `<p class="warnline">${icon.warn}${issue(b).replace('They have', 'You have').replace('They’re', 'You’re').replace(/^They/, 'You')}</p>`).join('')}${c ? `<p class="sent">${icon.tick}Asked for. Waiting for the manager.</p>` : `<button type="button" class="b main wide" data-claim="${s.id}" data-k="c${s.id}">I’ll take it</button>`}</li>`; }).join('')}</ul>` : `<p class="empty">${wait.length ? 'You’ve asked for everything that suits you.' : 'Nothing suits you right now. New shifts appear here as soon as they need someone.'}</p>`}`;
}

const STATE = { asking: 'Waiting for a colleague', pending: 'Waiting for the manager', approved: 'Approved', declined: 'Declined', refused: 'Your colleague said no', cancelled: 'Withdrawn' };
function offTab() {
  const S = get(), o = V.off, first1 = o.month + '-01', d0 = new Date(first1 + 'T12:00'), blanks = R.dayNo(first1), last = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate(), a = o.a, b = o.b ?? o.a;
  const cells = Array.from({ length: last }, (_, i) => { const d = `${o.month}-${String(i + 1).padStart(2, '0')}`, past = d <= today(), off = reqs().find((r) => r.type === 'leave' && r.from === me && ['approved', 'pending'].includes(r.status) && r.start <= d && r.end >= d), on = a && d >= a && d <= b, work = mine().some((s) => s.date === d); return `<button type="button" class="dc${on ? ' on' : ''}${on && d === a ? ' s' : ''}${on && d === b ? ' e' : ''}${off ? ' off' : ''}${work ? ' work' : ''}" data-day="${d}" data-k="d${d}" ${past || off ? 'disabled' : ''} aria-pressed="${!!on}" aria-label="${long(d)}${work ? ', you have a shift' : ''}${off ? ', already asked for' : ''}">${i + 1}</button>`; }).join('');
  const use = a ? R.leaveDays(me, a, b) : 0, left = R.leaveLeft(S, me), hit = a ? mine().filter((s) => s.date >= a && s.date <= b) : [], also = a ? [...new Set(reqs().filter((r) => r.type === 'leave' && r.status === 'approved' && r.from !== me && person(r.from).home === person(me).home && r.start <= b && r.end >= a).map((r) => first(r.from)))] : [];
  const past = reqs().filter((r) => r.type === 'leave' && r.from === me).sort((x, y) => y.start.localeCompare(x.start)), M = (n) => { const x = new Date(d0.getFullYear(), d0.getMonth() + n, 1, 12); return R.iso(x).slice(0, 7); }, min = today().slice(0, 7);
  return `<h1>Time off</h1><p class="intro"><b>${plural(left, 'day')}</b> of holiday left. Tap your first and last day.</p>
  <div class="cal"><div class="wk"><button type="button" class="ib" data-month="${M(-1)}" data-k="mp" aria-label="Earlier month" ${o.month > min ? '' : 'disabled'}>${icon.left}</button><h2>${d0.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2><button type="button" class="ib" data-month="${M(1)}" data-k="mn" aria-label="Later month">${icon.right}</button></div><div class="cells" role="group" aria-label="Choose days">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => `<i aria-hidden="true">${x}</i>`).join('')}${'<span></span>'.repeat(blanks)}${cells}</div><p class="ckey"><i></i>You have a shift</p></div>
  ${a ? `<div class="ask"><h3>${spanDays(a, b)}</h3><p>${use ? `Uses <b>${plural(use, 'day')}</b> of holiday, leaving ${plural(Math.max(0, left - use), 'day')}` : 'You never work these days, so this uses no holiday'}.</p>${use > left ? `<p class="warnline">${icon.warn}That’s ${plural(use - left, 'day')} more than you have left.</p>` : ''}${hit.length ? `<p>${plural(hit.length, 'shift')} would need cover.</p>` : ''}${also.length ? `<p>${list(also)} ${also.length > 1 ? 'are' : 'is'} off then too.</p>` : ''}<label>Reason<select id="offwhy" data-k="offwhy">${['away', 'family', 'rest', 'other'].map((w) => `<option value="${w}" ${o.why === w ? 'selected' : ''}>${WHY[w]}</option>`).join('')}</select></label><button type="button" class="b main wide" data-act="askoff" data-k="askoff" ${use > left ? 'disabled' : ''}>Ask for ${use ? plural(use, 'day') : 'this'} off</button></div>` : ''}
  ${past.length ? `<h2 class="sec">Your requests</h2><ul class="log">${past.map((r) => `<li><div><b>${spanDays(r.start, r.end)}</b><small>${STATE[r.status]}${r.reply ? `: “${esc(r.reply)}”` : ''}</small></div>${r.status === 'pending' ? `<button type="button" class="b" data-withdraw="${r.id}" data-k="w${r.id}">Withdraw</button>` : `<span class="st ${r.status}">${r.status === 'approved' ? icon.tick : icon.close}</span>`}</li>`).join('')}</ul>` : ''}`;
}
const NOTE = {
  nPublished: (p) => ['Your rota is out', `Week of ${dm(p.week)}`], nChanged: (p) => ['Your rota has changed', `Week of ${dm(p.week)}. Have a look at your shifts.`], nGiven: (p) => ['You have a new shift', `${near(p.date)}, ${span(p)}, ${cafe(p.cafe).en}`],
  nApproved: (p, r) => [`${TYPE[p.type]} approved`, (r ? summary(r, me) : '') + (p.reply ? `. “${esc(p.reply)}”` : '')], nDeclined: (p, r) => [`${TYPE[p.type]} declined`, (r ? summary(r, me) : '') + (p.reply ? `. “${esc(p.reply)}”` : '')], nAgreed: (p, r) => [`${r ? first(r.to) : 'Your colleague'} said yes`, 'The manager has the last word.'], nRefused: (p, r) => [`${r ? first(r.to) : 'Your colleague'} can’t do it`, r ? summary(r, me) : ''],
};
function inboxTab() {
  const S = get(), a = forMe(), out = reqs().filter((r) => r.from === me && ['swap', 'give', 'claim'].includes(r.type) && ['asking', 'pending'].includes(r.status) && !R.stale(S, r));
  const card = (r) => {
    const s = S.shifts[r.shift], t = S.shifts[r.toShift], bad = r.type === 'swap' ? R.conflicts(S, me, s, [s.id, t.id]) : R.conflicts(S, me, s), stop = R.blocked(bad);
    return `<li class="askcard"><h3>${r.type === 'ask' ? 'Can you cover this shift?' : r.type === 'swap' ? `${first(r.from)} would like to swap` : `Can you take ${first(r.from)}’s shift?`}</h3>${r.note ? `<p>${esc(WHY[r.note] ?? r.note)}</p>` : ''}
    <small>You’d work</small><div class="strip ${s.role}"><b>${near(s.date)}</b><span>${span(s)}, ${ROLE[s.role]}, ${cafe(s.cafe).en}</span></div>${t ? `<small>${first(r.from)} would work yours</small><div class="strip ${t.role} given"><b>${near(t.date)}</b><span>${span(t)}, ${ROLE[t.role]}, ${cafe(t.cafe).en}</span></div>` : `<p>About ${money(person(me).rate * R.length(s))} extra.</p>`}${bad.map((b) => `<p class="warnline">${icon.warn}${issue(b, me).replace(first(me) + ' is', 'You’re').replace(first(me) + ' has', 'You have').replace(first(me), 'You')}</p>`).join('')}
    <div class="acts two"><button type="button" class="b main" data-yes="${r.id}" data-k="y${r.id}" ${stop ? 'disabled' : ''}>${r.type === 'ask' ? 'Yes, I’ll do it' : r.type === 'swap' ? 'Yes, swap' : 'Yes, I’ll take it'}</button><button type="button" class="b" data-no="${r.id}" data-k="n${r.id}">No, sorry</button></div></li>`;
  };
  const l = notes();
  return `<h1>Inbox</h1>${a.length ? `<ul class="cards">${a.map(card).join('')}</ul>` : ''}${out.length ? `<h2 class="sec">You’re waiting on</h2><ul class="log">${out.map((r) => `<li><div><b>${TYPE[r.type]}</b><small>${summary(r, me)}. ${STATE[r.status]}.</small></div><button type="button" class="b" data-withdraw="${r.id}" data-k="w${r.id}">Withdraw</button></li>`).join('')}</ul>` : ''}${l.length ? `<h2 class="sec">Updates</h2><ul class="log">${l.map((n) => { const [h, p] = NOTE[n.key](n.p, S.reqs[n.p.req]); return `<li class="${n.read ? '' : 'unread'}"><div><b>${h}</b><small>${p}</small></div><small>${ago(n.at)}</small></li>`; }).join('')}</ul>` : ''}${!a.length && !out.length && !l.length ? '<p class="empty">Nothing here yet. Swaps, answers and rota changes will appear here.</p>' : ''}`;
}

/* ---------- a shift, opened up from the bottom ---------- */
function swaps(s) {
  // Everyone else's shifts that would work both ways, nearest days first.
  const S = get(), end = store.seen().reduce((m, x) => (x.date > m ? x.date : m), today());
  return seen().filter((o) => o.staff && o.staff !== me && soon(o) && o.date <= end && o.date !== s.date && Math.abs(R.daysBetween(s.date, o.date)) <= 8 && !talkOf(o) && S.shifts[o.id].staff === o.staff).map((o) => ({ o, bad: [...R.conflicts(S, me, o, [s.id, o.id]), ...R.conflicts(S, o.staff, s, [s.id, o.id])] })).filter((x) => !x.bad.length).sort((a, b) => (a.o.cafe !== s.cafe) - (b.o.cafe !== s.cafe) || Math.abs(R.daysBetween(s.date, a.o.date)) - Math.abs(R.daysBetween(s.date, b.o.date)));
}
const talkOf = (o) => reqs().some((r) => ['asking', 'pending'].includes(r.status) && (r.shift === o.id || r.toShift === o.id));
function sheet() {
  const s = seen().find((x) => x.id === V.open); if (!s || s.staff !== me) { V.open = null; return ''; }
  const t = talk(s), crew = with_(s), can = soon(s) && !t, live = s.date === today() && !over(s);
  let body = '';
  if (V.step === 'swap') { const l = swaps(s); body = `<h3>Swap it for</h3>${l.length ? `<ul class="choose">${l.slice(0, 14).map(({ o }) => `<li><label><input type="radio" name="sw" value="${o.id}" data-k="r${o.id}" ${V.pick === o.id ? 'checked' : ''}><span class="shift ${o.role}"><b>${near(o.date)}, ${span(o)}</b><span>${name(o.staff)}, ${ROLE[o.role]}, ${cafe(o.cafe).en}</span></span></label></li>`).join('')}</ul>${foot('Ask to swap', 'doswap')}` : '<p class="empty">No swap works for both sides within a week of this shift. Try offering it instead.</p>'}`; }
  else if (V.step === 'give') { const l = R.candidates(get(), s).filter((c) => !c.issues.length); body = `<h3>Who could take it?</h3><ul class="choose"><li><label><input type="radio" name="sw" value="all" data-k="rall" ${V.pick === 'all' ? 'checked' : ''}><span class="shift all"><b>Offer it to everyone</b><span>It’s still yours until someone takes it</span></span></label></li>${l.slice(0, 12).map((c) => `<li><label><input type="radio" name="sw" value="${c.id}" data-k="r${c.id}" ${V.pick === c.id ? 'checked' : ''}><span class="shift plain">${face(c.id)}<span><b>${esc(name(c.id))}</b><span>${c.home ? 'Works at ' + cafe(s.cafe).en : 'Usually at ' + cafe(person(c.id).home).en}${c.under > 0 ? `, has ${hrs(c.under)} to spare` : ''}</span></span></span></label></li>`).join('')}</ul>${foot(V.pick === 'all' ? 'Offer to everyone' : 'Ask to take it', 'dogive')}`; }
  else if (V.step === 'sick') body = `<h3>Can’t come in today?</h3><p>Your manager sees this straight away and finds cover. You don’t need to ring anyone.</p><div class="acts two"><button type="button" class="b danger" data-act="dosick" data-k="dosick">I’m off sick today</button><button type="button" class="b" data-act="back" data-k="back">Go back</button></div>`;
  else body = `<h3>${over(s) ? 'You worked with' : 'On with you'}</h3>${crew.length ? `<ul class="team">${crew.map((o) => `<li>${face(o.staff)}<span><b>${esc(name(o.staff))}</b><small>${ROLE[o.role]}, ${span(o)}</small></span>${person(o.staff).keys ? `<span class="hk">${icon.key}Keys</span>` : ''}</li>`).join('')}</ul>` : '<p>Nobody else is on the rota then.</p>'}
    ${t ? `<p class="sent">${STATE[t.status === 'asking' && t.to === me ? 'asking' : t.status]}. ${TYPE[t.type]}: ${summary(t, me)}.</p>${t.from === me ? `<button type="button" class="b wide" data-withdraw="${t.id}" data-k="w${t.id}">Withdraw</button>` : `<button type="button" class="b main wide" data-tab="inbox" data-k="goin">Answer it</button>`}` : ''}
    ${can ? (s.offered ? `<p class="sent">Offered to everyone. It’s yours until someone takes it.</p><button type="button" class="b wide" data-act="unoffer" data-k="unoffer">Keep it after all</button>` : `<div class="acts two"><button type="button" class="b main" data-step="swap" data-k="swap">${icon.swap}Swap</button><button type="button" class="b main" data-step="give" data-k="give">${icon.hand}Give away</button></div>`) : ''}${live ? `<button type="button" class="b wide danger" data-step="sick" data-k="sick">I can’t make it today</button>` : ''}`;
  return `<div class="veil" data-act="shut"></div><section class="sheet" role="dialog" aria-modal="true" aria-label="${long(s.date)}, ${span(s)}"><header><button type="button" class="ib" data-act="${V.step ? 'back' : 'shut'}" data-k="shut" aria-label="${V.step ? 'Back' : 'Close'}">${V.step ? icon.left : icon.close}</button></header><div class="scroll" data-scroll="sheet"><div class="strip ${s.role}"><b>${near(s.date)}, ${span(s)}</b><span>${ROLE[s.role]}, ${cafe(s.cafe).en}, ${hrs(R.length(s))}</span></div>${body}</div></section>`;
}
const foot = (label, act) => `<div class="foot"><label>Reason (optional)<select id="why" data-k="why"><option value="">No reason</option>${['class', 'dentist', 'family', 'other'].map((w) => `<option value="${w}" ${V.why === w ? 'selected' : ''}>${WHY[w]}</option>`).join('')}</select></label><button type="button" class="b main wide" data-act="${act}" data-k="${act}" ${V.pick ? '' : 'disabled'}>${label}</button></div>`;

let wasOpen = false;
function draw() {
  const n = forMe().length + notes().filter((x) => !x.read).length, k = openTo().filter((x) => !claimed(x.s)).length, up = sheet();
  paint(app, `<header class="top">${logo}<label class="as"><span class="quiet">See the app as</span>${face(me)}<select id="me" data-k="me">${CAFES.map((c) => `<optgroup label="${c.en}">${STAFF.filter((p) => p.home === c.id).map((p) => `<option value="${p.id}" ${p.id === me ? 'selected' : ''}>${esc(p.en)}</option>`).join('')}</optgroup>`).join('')}</select></label></header>
  <main ${up ? 'inert' : ''}>${{ shifts: shiftsTab, open: openTab, off: offTab, inbox: inboxTab }[V.tab]()}<p class="fine">A concept app for Small Hours Coffee, an invented café group.</p></main>
  <nav aria-label="Main" ${up ? 'inert' : ''}>${TABS.map(([id, t, i]) => { const c = id === 'inbox' ? n : id === 'open' ? k : 0; return `<button type="button" data-tab="${id}" data-k="t${id}" ${V.tab === id ? 'aria-current="page"' : ''}>${i}<span>${t}</span>${c ? `<b class="dot" aria-label="${c} new">${c}</b>` : ''}</button>`; }).join('')}</nav>${up}`);
  if (up && !wasOpen) { app.querySelector('.sheet')?.classList.add('rise'); app.querySelector('.sheet .ib')?.focus({ preventScroll: true }); } wasOpen = !!up;
}
const shut = () => { const id = V.open; V.open = V.step = V.pick = null; draw(); app.querySelector(`[data-k="o${id}"], [data-k="next"]`)?.focus({ preventScroll: true }); };
app.addEventListener('click', (e) => {
  const b = e.target.closest('button, [data-act]'); if (!b || b.disabled) return; const d = b.dataset, s = get().shifts[V.open];
  if (d.tab) { if (V.tab === 'inbox' && d.tab !== 'inbox') store.readNotes(me); V.tab = d.tab; V.open = V.step = V.pick = null; draw(); $('main', app).scrollTop = 0; scrollTo(0, 0); }
  else if (d.open) { V.open = d.open; V.step = V.pick = null; draw(); }
  else if (d.week) { V.week = d.week; draw(); }
  else if (d.month) { V.off.month = d.month; draw(); }
  else if (d.day) { const o = V.off; if (!o.a || o.b || d.day < o.a) { o.a = d.day; o.b = null; } else o.b = d.day; draw(); }
  else if (d.step) { V.step = d.step; V.pick = null; V.why = ''; draw(); app.querySelector('.sheet .ib')?.focus(); }
  else if (d.claim) { store.claim(me, d.claim); toast('Asked for. You’ll hear when the manager confirms.'); }
  else if (d.withdraw) { store.withdraw(d.withdraw); toast('Withdrawn.'); }
  else if (d.yes) { const r = get().reqs[d.yes], ok = store.answer(d.yes, true); toast(!ok ? 'That one has already been sorted.' : r.type === 'ask' ? 'Thank you. It’s on your rota.' : 'Sent to the manager to confirm.'); }
  else if (d.no) { store.answer(d.no, false); toast('Told them you can’t.'); }
  else if (d.act === 'shut') shut();
  else if (d.act === 'back') { V.step = V.pick = null; draw(); }
  else if (d.act === 'doswap') { const to = first(get().shifts[V.pick].staff); store.askSwap(me, V.open, V.pick, V.why); shut(); toast(`Asked ${to}. If they say yes, it goes to the manager.`); }
  else if (d.act === 'dogive') { if (V.pick === 'all') { store.offer(V.open, true); shut(); toast('Offered to everyone who could take it.'); } else { const to = V.pick; store.giveTo(me, V.open, to, V.why); shut(); toast(`Asked ${first(to)}.`); } }
  else if (d.act === 'unoffer') { store.offer(V.open, false); toast('It’s off the open list.'); }
  else if (d.act === 'dosick') { store.sick(me, V.open); shut(); toast('Your manager knows. Rest up.'); }
  else if (d.act === 'askoff') { const o = V.off; store.askLeave(me, o.a, o.b ?? o.a, o.why); o.a = o.b = null; draw(); toast('Asked for. You’ll hear when it’s decided.'); }
});
app.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'me') { me = t.value; memo.set('cover-me', me); Object.assign(V, { open: null, step: null, week: R.monday(today()) }); V.off.a = V.off.b = null; draw(); }
  else if (t.name === 'sw') { V.pick = t.value; draw(); } else if (t.id === 'why') V.why = t.value; else if (t.id === 'offwhy') V.off.why = t.value;
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && V.open) { if (V.step) { V.step = V.pick = null; draw(); } else shut(); } });
store.onChange(draw); draw();
