import { CAFES, STAFF, ROLES, cafe, person, needed } from './data.js';
import * as R from './rules.js';
import * as store from './store.js';
import { $, esc, plural, list, time, span, hrs, money, wd, day, dm, long, near, spanDays, ago, when, clock, ROLE, WHY, TYPE, name, first, icon, logo, face, issue, summary, chart, coverText, sumCover, pct, HOURS, toast, paint } from './ui.js';

const { today, hourNow } = store, app = $('#app');
const V = { page: 'today', cafe: 'all', week: R.monday(today()), view: 'week', day: today(), open: null, req: null, reqTab: 'waiting', team: 'people', person: null, fill: {} };
const PAGES = ['today', 'rota', 'requests', 'team'], TITLE = { today: 'Today', rota: 'Rota', requests: 'Requests', team: 'Team' };
const get = () => store.S;
const chosen = () => (V.cafe === 'all' ? CAFES : CAFES.filter((c) => c.id === V.cafe));
const ids = () => chosen().map((c) => c.id);
const waiting = () => Object.values(get().reqs).filter((r) => r.status === 'pending' && !R.stale(get(), r)).sort((a, b) => when(a) - when(b));

/* ---------- address: a refresh or the back button keeps your place ---------- */
function fromHash() {
  const [p, a, b] = location.hash.slice(1).split('/');
  V.page = PAGES.includes(p) ? p : 'today';
  if (p === 'rota') { if (/^\d{4}-\d\d-\d\d$/.test(a) && get().weeks[R.monday(a)]) { V.week = R.monday(a); V.day = a; } V.view = b === 'day' ? 'day' : 'week'; }
  if (p === 'requests') V.req = get().reqs[a] ? a : null;
  if (p === 'team') V.team = a === 'off' ? 'off' : 'people';
}
const go = (h) => { if (location.hash === '#' + h) { fromHash(); draw(); } else location.hash = h; };
addEventListener('hashchange', () => { fromHash(); V.open = null; V.person = null; draw(); scrollTo(0, 0); });

/* ---------- shift blocks ---------- */
const problems = (s) => (s.staff ? R.conflicts(get(), s.staff, s) : []);
function block(s, { showCafe = false } = {}) {
  const bad = problems(s), changed = store.dirty(s), label = `${s.staff ? name(s.staff) : 'Needs cover'}, ${near(s.date)} ${span(s)}, ${ROLE[s.role]}, ${cafe(s.cafe).en}${bad.length ? '. ' + bad.map((c) => issue(c, s.staff)).join('. ') : ''}${changed ? '. Not published yet' : ''}`;
  return `<button type="button" class="sh ${s.role}${s.staff ? '' : ' open'}${changed ? ' new' : ''}${V.open === s.id ? ' on' : ''}" data-shift="${s.id}" data-k="s${s.id}" aria-label="${esc(label)}"><b>${span(s)}</b><span>${ROLE[s.role]}${showCafe ? ' · ' + cafe(s.cafe).en : ''}</span>${bad.length ? `<em title="${esc(bad.map((c) => issue(c, s.staff)).join('. '))}">${icon.warn}</em>` : s.offered ? `<em title="Offered to the team">${icon.swap}</em>` : ''}</button>`;
}

/** Short stretches that no empty shift explains, for example after someone's hours were cut. */
function loose(date, c) {
  const S = get(), T = { ...S, shifts: Object.fromEntries(Object.entries(S.shifts).filter(([, s]) => s.date === date && s.cafe === c).map(([k, s]) => [k, s.staff ? s : { ...s, staff: '?' }])) };
  return R.gaps(T, c, date);
}
const openShifts = (dates, cafes = ids()) => Object.values(get().shifts).filter((s) => !s.staff && dates.includes(s.date) && cafes.includes(s.cafe)).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);

/* ---------- Today ---------- */
function todayPage() {
  const S = get(), t = today(), h = hourNow(), wk = R.monday(t), dates = R.weekDates(wk);
  const lanes = (c) => {
    const l = Object.values(S.shifts).filter((s) => s.date === t && s.cafe === c.id).sort((a, b) => !!a.staff - !!b.staff || ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || a.start - b.start);
    return l.map((s) => `<div class="lane"><button type="button" class="sh bar ${s.role}${s.staff ? '' : ' open'}${V.open === s.id ? ' on' : ''}${s.staff && s.end <= h ? ' past' : ''}" style="left:${pct(s.start)}%;width:${pct(s.end) - pct(s.start)}%" data-shift="${s.id}" data-k="s${s.id}" aria-label="${esc(`${s.staff ? name(s.staff) : 'Needs cover'}, ${span(s)}, ${ROLE[s.role]}`)}"><b>${s.staff ? esc(name(s.staff)) : s.sick ? 'Off sick, needs cover' : 'Needs cover'}</b><span>${ROLE[s.role]} ${span(s)}</span></button></div>`).join('');
  };
  const board = chosen().map((c) => {
    const on = Object.values(S.shifts).filter((s) => s.date === t && s.cafe === c.id && s.staff && s.start <= h && s.end > h), g = R.gaps(S, c.id, t).filter((x) => x.end > h);
    const need = needed(c.id, t); if (!need.length) return `<section class="site"><header><h3>${c.en}</h3><p>Closed today</p></header></section>`;
    return `<section class="site"><header><h3>${c.en}</h3><p>${plural(on.length, 'person', 'people')} on now</p><p class="${g.length ? 'bad' : 'good'}">${g.length ? icon.warn + 'Short ' + list(g.map((x) => `${time(Math.max(x.start, 0))}–${time(x.end)}`)) : icon.tick + 'Covered all day'}</p></header><div class="track"><div class="ticks" aria-hidden="true">${HOURS.map((x) => `<i style="left:${pct(x)}%"><span>${x}</span></i>`).join('')}${h > R.OPEN && h < R.SHUT ? `<i class="nowline" style="left:${pct(h)}%"><span>${clock()}</span></i>` : ''}</div>${lanes(c)}</div></section>`;
  }).join('');

  const todo = [];
  for (const s of openShifts(R.range(t, R.addDays(t, 9)))) if (s.date > t || s.end > h) {
    const best = R.candidates(S, s)[0], q = store.asked(s.id);
    todo.push({ at: s.date + s.start, hot: s.date === t, html: `<h4>${ROLE[s.role]} needed ${s.date === t ? 'today' : near(s.date)}</h4><p>${span(s)}, ${cafe(s.cafe).en}</p>${s.sick ? `<p>${first(Object.values(S.reqs).find((r) => r.type === 'sick' && r.shift === s.id)?.from)} is off sick.</p>` : ''}${q.length ? `<p class="wait">Waiting for ${list(q.map((r) => first(r.to)))} to answer</p>` : best ? `<p>${first(best.id)} is the best fit: ${fit(best)}.</p>` : '<p>Nobody trained is free.</p>'}<div class="acts">${best && !q.length ? `<button type="button" class="b main" data-ask="${s.id}|${best.id}" data-k="a${s.id}">Ask ${first(best.id)}</button>` : ''}<button type="button" class="b" data-shift="${s.id}" data-k="o${s.id}">${q.length ? 'Ask someone else' : 'See everyone'}</button></div>` });
  }
  for (const r of waiting()) todo.push({ at: 'r' + when(r), html: `<h4>${first(r.from)}: ${TYPE[r.type].toLowerCase()}</h4><p>${summary(r)}</p><div class="acts"><a class="b" href="#requests/${r.id}">Review</a></div>` });
  const by = (a, b) => a.at.localeCompare(b.at), hot = todo.filter((x) => x.hot).sort(by), rest = [...todo.filter((x) => x.at[0] === 'r').sort(by), ...todo.filter((x) => !x.hot && x.at[0] !== 'r').sort(by)];

  const glance = chosen().map((c) => {
    const cost = R.costOf(S, wk, [c.id]), over = cost > c.budget;
    return `<tr><th scope="row">${c.en}</th>${dates.map((d) => { const shut = !needed(c.id, d).length, g = shut ? [] : R.gaps(S, c.id, d); return `<td class="${d === t ? 'now' : ''}">${shut ? '<span class="shut">Closed</span>' : `<a href="#rota/${d}/day" aria-label="${c.en}, ${long(d)}: ${coverText(S, c.id, d)}">${chart(R.cover(S, c.id, d), { h: 34 })}${g.length ? `<small class="bad">${plural(g.length, 'gap')}</small>` : '<small>Covered</small>'}</a>`}</td>`; }).join('')}<td class="cost"><b>${money(cost)}</b><small class="${over ? 'bad' : ''}">${over ? money(cost - c.budget) + ' over' : money(c.budget - cost) + ' under'} budget</small><span class="meter"><i class="${over ? 'over' : ''}" style="width:${Math.min(100, (cost / c.budget) * 100)}%"></i></span></td></tr>`;
  }).join('');
  return `<div class="page two"><div><h1>${long(t)}</h1><div class="sheet board">${board}</div>
  <h2>This week</h2><div class="sheet wide" data-scroll="glance"><table class="glance"><thead><tr><th></th>${dates.map((d) => `<th scope="col" class="${d === t ? 'now' : ''}">${wd(d)} ${day(d)}</th>`).join('')}<th scope="col">Staff cost</th></tr></thead><tbody>${glance}</tbody></table></div><p class="key"><i class="k1"></i>People on<i class="k2"></i>People needed<i class="k3"></i>Short</p></div>
  <aside class="todo" aria-label="Needs you"><h2>Needs you${todo.length ? ` <span class="count">${todo.length}</span>` : ''}</h2>${todo.length ? `<ol>${[...hot, ...rest].map((x) => `<li class="${x.hot ? 'hot' : ''}">${x.html}</li>`).join('')}</ol>` : '<p class="empty">Nothing is waiting. Every shift for the next ten days is covered.</p>'}</aside></div>`;
}
const fit = (c) => { const p = person(c.id), out = []; out.push(c.home ? 'works there already' : `usually at ${cafe(p.home).en}`); out.push(c.under > 0 ? `${hrs(c.under)} under contract` : c.under === 0 ? 'at contract hours' : `${hrs(-c.under)} over contract`); return list(out); };

/* ---------- Rota ---------- */
function weekNav() {
  const weeks = Object.keys(get().weeks).sort(), i = weeks.indexOf(V.week), pub = get().weeks[V.week].published, here = R.monday(today());
  const label = V.week === here ? 'This week' : V.week === R.addDays(here, 7) ? 'Next week' : V.week === R.addDays(here, -7) ? 'Last week' : `In ${R.daysBetween(here, V.week) / 7} weeks`;
  return `<div class="bar"><div class="step"><button type="button" class="ib" data-week="${weeks[i - 1] ?? ''}" data-k="wprev" aria-label="Earlier week" ${i ? '' : 'disabled'}>${icon.left}</button><h1>${dm(V.week)} to ${dm(R.addDays(V.week, 6))} <small>${label}</small></h1><button type="button" class="ib" data-week="${weeks[i + 1] ?? ''}" data-k="wnext" aria-label="Later week" ${i < weeks.length - 1 ? '' : 'disabled'}>${icon.right}</button></div>
  <div class="seg" role="group" aria-label="View">${['week', 'day'].map((v) => `<button type="button" data-view="${v}" data-k="v${v}" aria-pressed="${V.view === v}">${v === 'week' ? 'Week' : 'Day'}</button>`).join('')}</div>
  ${pub ? '' : '<span class="tag">Draft: staff can’t see this week</span>'}</div>`;
}
function publishBar() {
  const n = store.pending(V.week).length, pub = get().weeks[V.week].published;
  if (pub && !n) return '';
  const g = R.allGaps(get(), R.weekDates(V.week)).length;
  return `<div class="publish" role="region" aria-label="Publish"><p>${pub ? `<b>${plural(n, 'change')}</b> staff haven’t seen yet` : `<b>Draft week.</b> ${g ? plural(g, 'gap') + ' left to fill' : 'Every shift is covered'}`}</p><button type="button" class="b main" data-act="publish" data-k="publish">${pub ? 'Publish changes' : 'Publish this week'}</button></div>`;
}
function rotaPage() {
  const S = get(), dates = R.weekDates(V.week), t = today();
  if (V.view === 'day') return `<div class="page rota">${weekNav()}${dayView(dates)}${publishBar()}</div>`;
  const head = dates.map((d) => { const shut = ids().every((c) => !needed(c, d).length), g = R.allGaps(S, [d], ids()).length, miss = ids().flatMap((c) => R.keysMissing(S, c, d).map((x) => `No keyholder to ${x} ${cafe(c).en}`)); return `<th scope="col" class="${d === t ? 'now' : ''}"><a href="#rota/${d}/day" data-k="d${d}"><span>${wd(d)} <b>${day(d)}</b></span>${miss.length ? `<em title="${esc(miss.join('. '))}">${icon.key}<span class="quiet">${esc(miss.join('. '))}</span></em>` : ''}</a>${chart(sumCover(S, ids(), d), { h: 26, label: g ? plural(g, 'gap') : 'Fully covered' })}<small class="${g ? 'bad' : ''}">${shut ? 'Closed' : g ? plural(g, 'gap') : 'Covered'}</small></th>`; }).join('');
  const holes = dates.map((d) => `<td data-cell="|${d}" class="${d === t ? 'now' : ''}">${openShifts([d]).map((s) => block(s, { showCafe: V.cafe === 'all' })).join('')}${ids().flatMap((c) => loose(d, c)).map((x) => `<button type="button" class="sh open bit" data-hole='${esc(JSON.stringify(x))}' data-k="h${x.cafe}${d}${x.role}${x.start}${x.end}"><b>${time(x.start)}–${time(x.end)}</b><span>${ROLE[x.role]} short${V.cafe === 'all' ? ' · ' + cafe(x.cafe).en : ''}</span></button>`).join('')}</td>`).join('');
  const rows = chosen().map((c) => {
    const team = STAFF.filter((p) => p.home === c.id || (V.cafe !== 'all' && Object.values(S.shifts).some((s) => s.staff === p.id && s.cafe === c.id && dates.includes(s.date))));
    return `<tbody><tr class="group"><th colspan="8" scope="colgroup">${c.en} team</th></tr>${team.map((p) => {
      const h = R.hoursOf(S, p.id, V.week), over = h > p.hours + 4;
      return `<tr><th scope="row"><button type="button" class="who" data-person="${p.id}" data-k="p${p.id}">${face(p.id)}<span><b>${esc(p.en)}</b><small>${hrs(h)} of ${p.hours}h</small></span></button><span class="meter"><i class="${over ? 'over' : ''}" style="width:${Math.min(100, (h / p.hours) * 100)}%"></i></span></th>${dates.map((d) => {
        const off = R.onLeave(S, p.id, d), can = !p.off.includes(R.dayNo(d)), sick = Object.values(S.reqs).some((r) => r.type === 'sick' && r.from === p.id && S.shifts[r.shift]?.date === d);
        return `<td data-cell="${p.id}|${d}" class="${d === t ? 'now' : ''}${off ? ' leave' : can ? '' : ' cant'}">${off ? '<span class="offlab">Time off</span>' : sick ? '<span class="offlab sick">Off sick</span>' : ''}${R.shiftsOf(S, p.id).filter((s) => s.date === d).sort((a, b) => a.start - b.start).map((s) => block(s, { showCafe: s.cafe !== p.home })).join('')}</td>`;
      }).join('')}</tr>`;
    }).join('')}</tbody>`;
  }).join('');
  return `<div class="page rota">${weekNav()}<div class="gridwrap sheet" data-scroll="grid"><table class="grid"><thead><tr><th class="corner"><span class="legend">${ROLES.map((r) => `<i class="${r}">${ROLE[r]}</i>`).join('')}</span></th>${head}</tr></thead><tbody class="needs"><tr><th scope="row"><b>Needs cover</b><small class="mouse">Drag a shift onto someone</small><small class="touch">Tap one to find cover</small></th>${holes}</tr></tbody>${rows}</table></div>${publishBar()}</div>`;
}
function dayView(dates) {
  const S = get(), d = dates.includes(V.day) ? V.day : dates[0], t = today(), h = hourNow();
  const tabs = dates.map((x) => { const g = R.allGaps(S, [x], ids()).length, shut = ids().every((c) => !needed(c, x).length); return `<a href="#rota/${x}/day" class="${x === d ? 'on' : ''}" ${x === d ? 'aria-current="date"' : ''} data-k="t${x}">${wd(x)} <b>${day(x)}</b>${g ? `<small class="bad">${plural(g, 'gap')}</small>` : `<small>${shut ? 'Closed' : 'Covered'}</small>`}</a>`; }).join('');
  const sites = chosen().map((c) => {
    if (!needed(c.id, d).length) return `<section class="site"><header><h3>${c.en}</h3><p>Closed</p></header></section>`;
    const cov = R.cover(S, c.id, d), miss = R.keysMissing(S, c.id, d), cost = Object.values(S.shifts).filter((s) => s.date === d && s.cafe === c.id && s.staff).reduce((n, s) => n + R.length(s) * person(s.staff).rate, 0);
    const list1 = Object.values(S.shifts).filter((s) => s.date === d && s.cafe === c.id).sort((a, b) => !!a.staff - !!b.staff || ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || a.start - b.start);
    return `<section class="site big"><header><h3>${c.en}</h3><p>${money(cost)} for the day</p>${miss.length ? `<p class="bad">${icon.key}No keyholder to ${list(miss)}</p>` : `<p>${icon.key}Keyholders at both ends</p>`}</header><div class="track"><div class="ticks" aria-hidden="true">${HOURS.map((x) => `<i style="left:${pct(x)}%"><span>${x}</span></i>`).join('')}${d === t ? `<i class="nowline" style="left:${pct(h)}%"><span>${clock()}</span></i>` : ''}</div>${ROLES.map((r) => (cov[r].some((x) => x.need || x.on) ? `<div class="curve"><span>${ROLE[r]}</span>${chart(cov, { w: 600, h: 34, role: r, label: ROLE[r] })}</div>` : '')).join('')}${list1.map((s) => { const bad = problems(s); return `<div class="lane"><div role="button" tabindex="0" class="sh bar ${s.role}${s.staff ? '' : ' open'}${store.dirty(s) ? ' new' : ''}${V.open === s.id ? ' on' : ''}" style="left:${pct(s.start)}%;width:${pct(s.end) - pct(s.start)}%" data-shift="${s.id}" data-k="s${s.id}" aria-label="${esc(`${s.staff ? name(s.staff) : 'Needs cover'}, ${span(s)}, ${ROLE[s.role]}`)}"><i class="grip l" data-grip="start"></i><b>${s.staff ? esc(name(s.staff)) : 'Needs cover'}</b><span>${span(s)}</span>${bad.length ? `<em title="${esc(bad.map((x) => issue(x, s.staff)).join('. '))}">${icon.warn}</em>` : ''}<i class="grip r" data-grip="end"></i></div></div>`; }).join('')}</div><button type="button" class="b" data-new="${c.id}|${d}" data-k="new${c.id}">${icon.plus}Add a shift</button></section>`;
  }).join('');
  return `<nav class="days" aria-label="Day">${tabs}</nav><p class="hint mouse">Drag either end of a shift to change its hours.</p><div class="sheet board">${sites}</div>`;
}

/* ---------- the side panel: one shift, or one person ---------- */
function shiftPanel(s) {
  const S = get(), bad = problems(s), q = store.asked(s.id), team = R.candidates(S, s), opts = (from, to, v) => Array.from({ length: (to - from) * 2 + 1 }, (_, i) => from + i / 2).map((x) => `<option value="${x}" ${x === v ? 'selected' : ''}>${time(x)}</option>`).join('');
  const past = s.date < today();
  return `<header><div><h2>${s.staff ? esc(name(s.staff)) : 'Needs cover'}</h2><p>${long(s.date)}</p></div><button type="button" class="ib" data-act="close" data-k="close" aria-label="Close">${icon.close}</button></header>
  <div class="scroll" data-scroll="panel"><div class="strip ${s.role}${s.staff ? '' : ' open'}"><b>${span(s)}</b><span>${ROLE[s.role]}, ${cafe(s.cafe).en}</span></div>
  ${bad.length ? `<ul class="issues">${bad.map((c) => `<li>${icon.warn}${issue(c, s.staff)}</li>`).join('')}</ul>` : ''}
  ${q.length ? `<p class="wait">Waiting for ${list(q.map((r) => first(r.to)))} to answer. Their yes fills this shift.</p>` : ''}
  <div class="fields"><label>Starts<select data-set="start" data-k="fs">${opts(R.OPEN, s.end - 1, s.start)}</select></label><label>Ends<select data-set="end" data-k="fe">${opts(s.start + 1, R.SHUT, s.end)}</select></label><label>Job<select data-set="role" data-k="fr">${ROLES.map((r) => `<option value="${r}" ${r === s.role ? 'selected' : ''}>${ROLE[r]}</option>`).join('')}</select></label><label>Café<select data-set="cafe" data-k="fc">${CAFES.map((c) => `<option value="${c.id}" ${c.id === s.cafe ? 'selected' : ''}>${c.en}</option>`).join('')}</select></label></div>
  <h3>${s.staff ? 'Give it to someone else' : 'Who could cover'}</h3>
  ${team.length ? `<ol class="cands">${team.slice(0, 8).map((c, i) => `<li><div>${face(c.id)}<span><b>${esc(name(c.id))}</b><small>${fit(c)}</small>${c.issues.map((x) => `<small class="bad">${issue(x, c.id)}</small>`).join('')}</span></div><div class="acts">${q.some((r) => r.to === c.id) ? '<small>Asked</small>' : s.staff || past ? '' : `<button type="button" class="b${i ? '' : ' main'}" data-ask="${s.id}|${c.id}" data-k="ask${c.id}">Ask</button>`}<button type="button" class="b" data-give="${s.id}|${c.id}" data-k="give${c.id}">Assign</button></div></li>`).join('')}</ol>` : '<p>Nobody trained for this job is free then. Try shorter hours, or split it in two.</p>'}
  <div class="acts end">${s.staff ? `<button type="button" class="b" data-act="empty" data-k="empty">Take ${first(s.staff)} off</button>` : ''}<button type="button" class="b danger" data-act="remove" data-k="remove">Remove this shift</button></div></div>`;
}
function personPanel(id) {
  const S = get(), p = person(id), t = today(), next = R.shiftsOf(S, id).filter((s) => s.date >= t && s.date <= R.addDays(t, 13)).sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start), away = Object.values(S.reqs).filter((r) => r.type === 'leave' && r.from === id && ['approved', 'pending'].includes(r.status) && r.end >= t), D = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return `<header><div><h2>${esc(p.en)}</h2><p>${cafe(p.home).en}, ${p.hours}h contract</p></div><button type="button" class="ib" data-act="close" data-k="close" aria-label="Close">${icon.close}</button></header><div class="scroll" data-scroll="panel">
  <dl class="facts"><div><dt>Trained for</dt><dd class="legend">${p.roles.map((r) => `<i class="${r}">${ROLE[r]}</i>`).join('')}</dd></div><div><dt>Holds keys</dt><dd>${p.keys ? 'Yes' : 'No'}</dd></div><div><dt>Can’t work</dt><dd>${p.off.length ? list(p.off.map((d) => D[d])) : 'Free any day'}</dd></div><div><dt>Holiday left</dt><dd>${plural(R.leaveLeft(S, id), 'day')}</dd></div><div><dt>Pay</dt><dd>${money(p.rate, 2)} an hour</dd></div></dl>
  ${away.length ? `<h3>Time off</h3><ul class="plain">${away.map((r) => `<li>${spanDays(r.start, r.end)}${r.status === 'pending' ? ' (waiting for you)' : ''}</li>`).join('')}</ul>` : ''}
  <h3>Next two weeks</h3><ul class="mini">${next.map((s) => `<li><span>${near(s.date)}</span>${block(s, { showCafe: s.cafe !== p.home })}</li>`).join('') || '<li>No shifts</li>'}</ul><div class="acts end"><a class="b" href="staff.html?as=${id}" target="_blank" rel="noopener">${icon.phone}See ${first(id)}’s phone</a></div></div>`;
}

/* ---------- Requests ---------- */
function requestsPage() {
  const S = get(), wait = waiting(), done = Object.values(S.reqs).filter((r) => ['approved', 'declined'].includes(r.status) && !(r.created < -5)).sort((a, b) => (b.decided ?? when(b)) - (a.decided ?? when(a)));
  const l = V.reqTab === 'waiting' ? wait : done; if (!l.some((r) => r.id === V.req)) V.req = l[0]?.id ?? null;
  return `<div class="page reqs"><div class="rlist"><h1>Requests</h1><div class="seg" role="group" aria-label="Show"><button type="button" data-rtab="waiting" data-k="rw" aria-pressed="${V.reqTab === 'waiting'}">Waiting ${wait.length}</button><button type="button" data-rtab="done" data-k="rd" aria-pressed="${V.reqTab === 'done'}">Decided</button></div>
  <ul>${l.map((r) => `<li><a href="#requests/${r.id}" class="${r.id === V.req ? 'on' : ''}" ${r.id === V.req ? 'aria-current="true"' : ''} data-k="r${r.id}">${face(r.type === 'ask' ? r.to : r.from)}<span><b>${esc(name(r.type === 'ask' ? r.to : r.from))}</b>${TYPE[r.type]}<small>${summary(r)}</small></span><small>${V.reqTab === 'done' ? (r.status === 'approved' ? 'Approved' : 'Declined') : ago(r.created)}</small></a></li>`).join('') || `<li class="empty">${V.reqTab === 'waiting' ? 'No requests are waiting. New ones appear here as soon as staff send them.' : 'Nothing decided yet.'}</li>`}</ul></div>
  <div class="rdetail" aria-live="polite">${V.req ? requestDetail(S.reqs[V.req]) : ''}</div></div>`;
}
const HEAD = { leave: (r) => `${first(r.from)} wants ${plural(R.leaveDays(r.from, r.start, r.end), 'day')} off`, swap: (r) => `${first(r.from)} and ${first(r.to)} want to swap shifts`, give: (r) => `${first(r.from)} wants to give a shift to ${first(r.to)}`, claim: (r) => `${first(r.from)} wants to pick up a shift`, sick: (r) => `${first(r.from)} called in sick`, ask: (r) => `${first(r.to)} agreed to cover` };
function requestDetail(r) {
  const S = get(), open = r.status === 'pending';
  const facts = `<h2 tabindex="-1">${HEAD[r.type](r)}</h2><p class="lead">${summary(r)}${r.note ? `. ${esc(WHY[r.note] ?? r.note)}.` : ''}</p>`;
  if (!open) return `<div class="sheet pad">${facts}<p class="stamp ${r.status}">${r.status === 'approved' ? 'Approved' : 'Declined'}</p>${r.reply ? `<p>You wrote: “${esc(r.reply)}”</p>` : ''}</div>`;
  const i = R.impact(S, r), dates = [...new Set(i.touched.map((s) => s.date))].sort(), pairs = dates.flatMap((d) => [...new Set(i.touched.filter((s) => s.date === d).map((s) => s.cafe))].map((c) => [d, c])), short = (g) => g.reduce((n, x) => n + x.end - x.start, 0), more = short(i.after) - short(i.before);
  const bal = r.type === 'leave' ? `<p>${first(r.from)} has <b>${plural(R.leaveLeft(S, r.from), 'day')}</b> of holiday left before this.</p>` : r.type === 'swap' ? `<p>${first(r.to)} has already agreed.</p>` : r.type === 'claim' ? `<p>${fit({ ...R.candidates(S, S.shifts[r.shift]).find((c) => c.id === r.from), id: r.from }).replace(/^./, (x) => x.toUpperCase())}.</p>` : '';
  const others = r.type === 'leave' ? Object.values(S.reqs).filter((o) => o.id !== r.id && o.type === 'leave' && o.status === 'approved' && o.start <= r.end && o.end >= r.start) : [];
  // For time off, line up the best cover for every shift it would empty, one at a time so nobody is booked twice.
  const plan = [];
  if (r.type === 'leave') for (const s of i.touched.slice().sort((a, b) => a.date.localeCompare(b.date))) {
    const real = i.T.shifts[s.id], c = R.candidates(i.T, real, [r.from]), pick = V.fill[s.id] !== undefined ? V.fill[s.id] : (c.find((x) => !x.issues.length)?.id ?? ''); plan.push({ s: real, c, pick }); if (pick) real.staff = pick;
  }
  const full = plan.filter((p) => p.pick).length, end = plan.length ? R.allGaps(i.T, dates, [...new Set(pairs.map((p) => p[1]))]) : i.after;
  return `<div class="sheet pad">${facts}${bal}${others.length ? `<p>Also off then: ${list(others.map((o) => `${first(o.from)} (${cafe(person(o.from).home).en})`))}.</p>` : ''}
  ${i.issues.length ? `<ul class="issues">${i.issues.map((c) => `<li>${icon.warn}${issue(c, c.who)}</li>`).join('')}</ul>` : ''}
  <h3>${!pairs.length ? 'No shifts affected' : more > 0 ? `Approving opens ${plural(i.touched.length, 'gap')}` : more < 0 ? 'Approving fills a gap' : 'Cover stays exactly the same'}</h3>
  ${pairs.length ? `<div class="ba" data-scroll="ba"><table><thead><tr><th></th>${pairs.map(([d, c]) => `<th scope="col">${wd(d)} ${day(d)}<small>${cafe(c).en}</small></th>`).join('')}</tr></thead><tbody><tr><th scope="row">Now</th>${pairs.map(([d, c]) => `<td>${chart(R.cover(S, c, d), { h: 40, label: coverText(S, c, d) })}</td>`).join('')}</tr><tr><th scope="row">${plan.length ? 'With this cover' : 'After'}</th>${pairs.map(([d, c]) => `<td>${chart(R.cover(i.T, c, d), { h: 40, label: coverText(i.T, c, d) })}</td>`).join('')}</tr></tbody></table></div><p class="key"><i class="k1"></i>People on<i class="k2"></i>People needed<i class="k3"></i>Short</p>` : ''}
  ${plan.length ? `<h3>Cover ${plural(plan.length, 'shift')}</h3><ul class="plan">${plan.map((p) => `<li><div class="strip ${p.s.role}"><b>${near(p.s.date)}</b><span>${span(p.s)}, ${ROLE[p.s.role]}, ${cafe(p.s.cafe).en}</span></div><label><span class="quiet">Cover for ${near(p.s.date)}</span><select data-fill="${p.s.id}" data-k="fill${p.s.id}"><option value="">Leave open</option>${p.c.slice(0, 10).map((c) => `<option value="${c.id}" ${c.id === p.pick ? 'selected' : ''}>${name(c.id)}${c.issues.length ? ' (check)' : ''}</option>`).join('')}</select></label><small>${p.pick ? (() => { const c = p.c.find((x) => x.id === p.pick); return c.issues.length ? `<span class="bad">${c.issues.map((x) => issue(x, c.id)).join('. ')}</span>` : fit(c); })() : 'Goes to the open shifts list for anyone to pick up'}</small></li>`).join('')}</ul>` : ''}
  <label class="reply">Reply to ${first(r.from)} (optional)<textarea id="reply" rows="2" maxlength="200"></textarea></label>
  <div class="acts"><button type="button" class="b main" data-approve="${r.id}" data-k="yes">${plan.length ? (full ? `Approve and cover ${full === plan.length ? (full === 1 ? 'it' : full === 2 ? 'both' : 'all ' + full) : full + ' of ' + plan.length}` : 'Approve and leave open') : 'Approve'}</button><button type="button" class="b" data-decline="${r.id}" data-k="no">Decline</button></div></div>`;
}

/* ---------- Team ---------- */
function teamPage() {
  const S = get(), t = today(), wk = R.monday(t), nx = R.addDays(wk, 7);
  const tabs = `<div class="bar"><h1>Team</h1><div class="seg" role="group" aria-label="View"><button type="button" data-team="people" data-k="tp" aria-pressed="${V.team === 'people'}">People</button><button type="button" data-team="off" data-k="to" aria-pressed="${V.team === 'off'}">Time off</button></div></div>`;
  if (V.team === 'off') {
    const dates = R.range(wk, R.addDays(wk, 34)), off = (id, d) => Object.values(S.reqs).find((r) => r.type === 'leave' && ['approved', 'pending'].includes(r.status) && r.from === id && r.start <= d && r.end >= d);
    return `<div class="page">${tabs}<div class="sheet gridwrap" data-scroll="off"><table class="offcal"><thead><tr><th></th>${dates.map((d) => `<th scope="col" class="${R.dayNo(d) > 4 ? 'we ' : ''}${d === t ? 'now' : ''}">${R.dayNo(d) === 0 || d === dates[0] ? `<b>${dm(d)}</b>` : ''}<span>${wd(d)[0]}</span></th>`).join('')}</tr></thead>${chosen().map((c) => `<tbody><tr class="group"><th colspan="36" scope="colgroup">${c.en} team</th></tr>${STAFF.filter((p) => p.home === c.id).map((p) => `<tr><th scope="row">${esc(p.en)}<small>${R.leaveLeft(S, p.id)} left</small></th>${dates.map((d) => { const r = off(p.id, d); return `<td class="${R.dayNo(d) > 4 ? 'we ' : ''}${d === t ? 'now ' : ''}${r ? r.status : ''}">${r && (r.start === d || d === dates[0]) ? (r.status === 'pending' ? `<a href="#requests/${r.id}">Asked</a>` : '<span>Off</span>') : ''}</td>`; }).join('')}</tr>`).join('')}</tbody>`).join('')}</table></div><p class="key"><i class="koff"></i>Approved<i class="kask"></i>Waiting for you</p></div>`;
  }
  return `<div class="page">${tabs}<div class="sheet wide" data-scroll="team"><table class="people"><thead><tr><th scope="col">Name</th><th scope="col">Trained for</th><th scope="col">This week</th><th scope="col">Next week</th><th scope="col" class="n">Holiday left</th><th scope="col">Next shift</th></tr></thead>${chosen().map((c) => `<tbody><tr class="group"><th colspan="6" scope="colgroup">${c.en} team</th></tr>${STAFF.filter((p) => p.home === c.id).map((p) => { const n = R.shiftsOf(S, p.id).filter((s) => s.date > t || (s.date === t && s.end > hourNow())).sort((a, b) => a.date.localeCompare(b.date))[0], bar = (w) => { const h = R.hoursOf(S, p.id, w); return `<span class="hours"><span class="meter"><i class="${h > p.hours + 4 ? 'over' : ''}" style="width:${Math.min(100, (h / p.hours) * 100)}%"></i></span>${hrs(h)} of ${p.hours}h</span>`; }; return `<tr><th scope="row"><button type="button" class="who" data-person="${p.id}" data-k="p${p.id}">${face(p.id)}<b>${esc(p.en)}</b>${p.keys ? `<span class="keys" title="Holds keys">${icon.key}<span class="quiet">Holds keys</span></span>` : ''}</button></th><td class="legend">${p.roles.map((r) => `<i class="${r}">${ROLE[r]}</i>`).join('')}</td><td>${bar(wk)}</td><td>${bar(nx)}</td><td class="n">${plural(R.leaveLeft(S, p.id), 'day')}</td><td>${n ? `${near(n.date)}, ${time(n.start)}` : 'None planned'}</td></tr>`; }).join('')}</tbody>`).join('')}</table></div></div>`;
}

/* ---------- draw ---------- */
function draw() {
  const S = get(); if (V.open && !S.shifts[V.open]) V.open = null;
  const n = waiting().length, last = store.undoable.at(-1);
  paint(app, `<header class="top"><a class="brand" href="./" aria-label="Cover, start page">${logo}</a><nav aria-label="Main">${PAGES.map((p) => `<a href="#${p === 'rota' ? `rota/${V.week}/${V.view}` : p}" data-k="nav${p}" ${V.page === p ? 'aria-current="page"' : ''}>${TITLE[p]}${p === 'requests' && n ? `<span class="count" aria-label="${n} waiting">${n}</span>` : ''}</a>`).join('')}</nav><div class="tools"><label class="pickcafe"><span class="quiet">Café</span><select id="cafe" data-k="cafe"><option value="all">All cafés</option>${CAFES.map((c) => `<option value="${c.id}" ${V.cafe === c.id ? 'selected' : ''}>${c.en}</option>`).join('')}</select></label><button type="button" class="ib" data-act="undo" data-k="undo" ${last ? '' : 'disabled'} aria-label="Undo" title="Undo">${icon.undo}</button></div></header>
  <main id="main" class="${V.open || V.person ? 'split' : ''}">${{ today: todayPage, rota: rotaPage, requests: requestsPage, team: teamPage }[V.page]()}${V.open ? `<aside class="panel" aria-label="Shift">${shiftPanel(S.shifts[V.open])}</aside>` : V.person ? `<aside class="panel" aria-label="Person">${personPanel(V.person)}</aside>` : ''}</main>
  <footer><p>Small Hours Coffee is an invented café group. The people, pay and rota are made up, and the demo’s day starts at 09:40.</p><button type="button" class="link" data-act="reset" data-k="reset">Start the demo again</button></footer>`);
  document.title = `${TITLE[V.page]}, Cover`;
}

/* ---------- actions ---------- */
const undoIt = { label: 'Undo', run: () => { if (store.undo() === false) toast('That has changed since, so it can’t be undone.'); } };
const place = (id, who, date) => {
  const s = get().shifts[id], to = { ...s, staff: who || null, date }; if (s.staff === to.staff && s.date === date) return;
  if (who) { const bad = R.conflicts(get(), who, to), stop = bad.find((c) => c.level === 'stop'); if (stop) { toast(`Not moved. ${issue(stop, who)}.`); return; } store.setShift(id, { staff: who, date, sick: false }); toast(`${near(date)} ${span(s)} is now ${first(who)}’s.${bad.length ? ' ' + issue(bad[0], who) + '.' : ''}`, undoIt); } else { store.setShift(id, { staff: null, date }); toast('Shift needs cover.', undoIt); }
};
let justDragged = false;
app.addEventListener('click', (e) => {
  if (justDragged) { justDragged = false; return; }
  const b = e.target.closest('button, [data-shift], a'); if (!b) return; const d = b.dataset;
  if (d.ask) { const [s, w] = d.ask.split('|'); store.ask(s, w); toast(`Asked ${first(w)}. It’s on their phone now.`, undoIt); }
  else if (d.give) { const [s, w] = d.give.split('|'); place(s, w, get().shifts[s].date); }
  else if (d.shift) { V.open = V.open === d.shift && b.closest('.grid, .board') ? null : d.shift; V.person = null; draw(); }
  else if (d.hole) { const h = JSON.parse(d.hole); const id = store.addShift({ date: h.date, cafe: h.cafe, role: h.role, start: h.start, end: Math.max(h.end, h.start + 1) }); V.open = id; draw(); }
  else if (d.new) { const [c, date] = d.new.split('|'); V.open = store.addShift({ date, cafe: c, role: 'barista', start: 9, end: 15 }); draw(); }
  else if (d.person) { V.person = V.person === d.person ? null : d.person; V.open = null; draw(); }
  else if (d.week) go(`rota/${d.week}/${V.view}`);
  else if (d.view) go(`rota/${V.week === R.monday(today()) ? today() : V.week}/${d.view}`);
  else if (d.rtab) { V.reqTab = d.rtab; V.req = null; draw(); }
  else if (d.team) go(d.team === 'off' ? 'team/off' : 'team');
  else if (d.approve) { const r = get().reqs[d.approve], plan = {}; for (const sel of app.querySelectorAll('[data-fill]')) if (sel.value) plan[sel.dataset.fill] = sel.value; const ok = store.approve(d.approve, $('#reply').value.trim(), plan); V.fill = {}; toast(ok === false ? 'That request has changed. Have another look.' : `Approved. ${first(r.from)}${r.to ? ' and ' + first(r.to) + ' have' : ' has'} been told.`, ok === false ? null : undoIt); }
  else if (d.decline) { const r = get().reqs[d.decline]; store.decline(d.decline, $('#reply').value.trim()); V.fill = {}; toast(`Declined. ${first(r.from)} has been told.`, undoIt); }
  else if (d.act === 'close') { const k = V.open ? 's' + V.open : 'p' + V.person; V.open = V.person = null; draw(); app.querySelector(`[data-k="${k}"]`)?.focus(); }
  else if (d.act === 'publish') { const n = store.publish(V.week); toast(n ? `Published. ${plural(n, 'person', 'people')} told.` : 'Published.', undoIt); }
  else if (d.act === 'undo') toast(store.undo() === false ? 'That has changed since, so it can’t be undone.' : 'Undone.');
  else if (d.act === 'empty') place(V.open, null, get().shifts[V.open].date);
  else if (d.act === 'remove') { const id = V.open; V.open = null; store.dropShift(id); toast('Shift removed.', undoIt); }
  else if (d.act === 'reset') { store.reset(); V.open = V.person = null; go('today'); toast('The demo is back to its first morning.'); }
});
app.addEventListener('change', (e) => {
  const t = e.target, d = t.dataset;
  if (t.id === 'cafe') { V.cafe = t.value; draw(); }
  else if (d.set) store.setShift(V.open, { [d.set]: ['start', 'end'].includes(d.set) ? Number(t.value) : t.value });
  else if (d.fill) { V.fill[d.fill] = t.value; draw(); }
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && (V.open || V.person)) app.querySelector('[data-act=close]')?.click();
  if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !/TEXTAREA|INPUT/.test(e.target.tagName) && store.undoable.length) { e.preventDefault(); app.querySelector('[data-act=undo]').click(); }
  if (['Enter', ' '].includes(e.key) && e.target.matches?.('div[data-shift]')) { e.preventDefault(); e.target.click(); }
});

/* ---------- drag a shift to another person or day, or stretch its hours ---------- */
let drag = null;
app.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('[data-shift]'); if (!el || e.button || e.pointerType === 'touch') return;
  const grip = e.target.closest('[data-grip]'), track = el.closest('.track');
  if (grip) { e.preventDefault(); const s = get().shifts[el.dataset.shift]; drag = { kind: 'size', el, s, side: grip.dataset.grip, x: e.clientX, w: track.clientWidth, v: s[grip.dataset.grip], on: true }; } else if (el.closest('.grid')) drag = { kind: 'move', el, s: get().shifts[el.dataset.shift], x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (drag.kind === 'size') {
    const step = Math.round(((e.clientX - drag.x) / drag.w) * (R.SHUT - R.OPEN) * 2) / 2, { s, side } = drag, v = Math.min(side === 'end' ? R.SHUT : s.end - 1, Math.max(side === 'end' ? s.start + 1 : R.OPEN, s[side] + step)); drag.v = v;
    const n = { ...s, [side]: v }; drag.el.style.left = pct(n.start) + '%'; drag.el.style.width = pct(n.end) - pct(n.start) + '%'; drag.el.querySelector('span').textContent = span(n); return;
  }
  if (!drag.on) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    drag.on = true; const r = drag.el.getBoundingClientRect(); drag.dx = drag.x - r.left; drag.dy = drag.y - r.top; const g = (drag.ghost = drag.el.cloneNode(true)); g.classList.add('ghost'); g.style.width = r.width + 'px'; document.body.append(g); drag.el.classList.add('lift'); document.body.classList.add('dragging');
    const S = get(); // Colour every square by whether this shift could go there.
    for (const c of app.querySelectorAll('.grid td[data-cell]')) { const [who, date] = c.dataset.cell.split('|'); if (!who) { c.classList.add('drop-ok'); continue; } const bad = R.conflicts(S, who, { ...drag.s, date }); c.classList.add(R.blocked(bad) ? 'drop-no' : bad.length ? 'drop-warn' : 'drop-ok'); }
    const tip = (drag.tip = document.createElement('div')); tip.className = 'dragtip'; document.body.append(tip);
  }
  drag.ghost.style.translate = `${e.clientX - drag.dx}px ${e.clientY - drag.dy}px`;
  const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest('td[data-cell]'); app.querySelector('td.over')?.classList.remove('over'); cell?.classList.add('over'); drag.cell = cell;
  let msg = ''; if (cell) { const [who, date] = cell.dataset.cell.split('|'); const bad = who ? R.conflicts(get(), who, { ...drag.s, date }) : []; msg = !who ? 'Leave it open' : bad.length ? issue(bad.find((c) => c.level === 'stop') ?? bad[0], who) : `${first(who)} is free`; }
  drag.tip.textContent = msg; drag.tip.hidden = !msg; drag.tip.style.translate = `${Math.min(innerWidth - 300, e.clientX + 14)}px ${e.clientY + 30}px`;
  const wrap = $('.gridwrap'); if (wrap) { const r = wrap.getBoundingClientRect(); if (e.clientY > r.bottom - 50) wrap.scrollTop += 12; else if (e.clientY < r.top + 130) wrap.scrollTop -= 12; }
});
const drop = (keep) => {
  const d = drag; drag = null; if (!d?.on) return; justDragged = true; setTimeout(() => (justDragged = false), 0); document.body.classList.remove('dragging'); d.ghost?.remove(); d.tip?.remove();
  if (d.kind === 'size') { if (keep && d.v !== d.s[d.side]) { store.setShift(d.s.id, { [d.side]: d.v }); toast(`Now ${span(get().shifts[d.s.id])}.`, undoIt); } else draw(); return; }
  const cell = d.cell; draw(); if (keep && cell) { const [who, date] = cell.dataset.cell.split('|'); place(d.s.id, who, date); }
};
addEventListener('pointerup', () => drop(true)); addEventListener('pointercancel', () => drop(false));

// Say so when an answer or a new request arrives from someone's phone.
const states = () => Object.fromEntries(Object.values(get().reqs).map((r) => [r.id, r.status]));
let known = states();
store.onChange(() => {
  const S = get(), now = states();
  for (const r of Object.values(S.reqs)) {
    if (known[r.id] === r.status) continue; const s = S.shifts[r.shift];
    if (r.type === 'ask' && r.status === 'approved') toast(`${first(r.to)} said yes. ${near(s.date)}, ${span(s)} is covered.`);
    else if (r.type === 'ask' && r.status === 'refused') toast(`${first(r.to)} can’t cover ${near(s.date)}, ${span(s)}.`);
    else if (r.status === 'pending') toast(`${first(r.from)}: ${TYPE[r.type].toLowerCase()}`, { label: 'Review', run: () => { V.reqTab = 'waiting'; go('requests/' + r.id); } });
    else if (r.type === 'sick' && !known[r.id]) toast(`${first(r.from)} is off sick. ${span(s)} needs cover.`, { label: 'Find cover', run: () => { V.open = s.id; draw(); } });
  }
  known = now; if (!drag?.on) draw();
});
setInterval(() => { if (V.page === 'today' && !drag && !app.querySelector('select:focus')) draw(); }, 60000);
fromHash(); draw();
