"""Drives the real pages: manager on a desktop, staff on a phone, one shared rota. Run a server on :8123 first."""
import sys, json, re
from playwright.sync_api import sync_playwright
U = 'http://127.0.0.1:8123/'; bad = []
def ok(name, v, extra=''):
    print('pass' if v else 'FAIL', name, extra if not v else '');  bad.append(name) if not v else None
NOW = sys.argv[1] if len(sys.argv) > 1 else '2027-01-13T09:40'
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 1440, 'height': 900}); c.add_init_script("window.__e=[];addEventListener('error',e=>__e.push(e.message))")
    m = c.new_page(); s = c.new_page(); s.set_viewport_size({'width': 390, 'height': 844}); errs = []
    for g in (m, s): g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda x: errs.append(x.text) if x.type == 'error' else 0)
    St = lambda: json.loads(m.evaluate("localStorage['cover-rota']")); toast = lambda g: g.locator('#toast').inner_text()
    m.goto(U + f'manager.html?now={NOW}'); s.goto(U + f'staff.html?now={NOW}&as=mina')
    def person(id): s.select_option('#me', id)
    def tab(t): s.click(f'nav >> text={t}')
    # 1. sick cover, refused then accepted
    first = m.locator('.todo .hot .b.main'); who = first.get_attribute('data-ask').split('|'); first.click(); person(who[1]); tab('Inbox'); s.locator('[data-no]').first.click(); m.wait_for_timeout(200)
    ok('a no reaches the desktop', 'can’t cover' in toast(m), toast(m))
    m.locator('.todo .hot [data-shift]').click(); m.wait_for_timeout(100); b2 = m.locator('.panel [data-ask]').nth(1); w2 = b2.get_attribute('data-ask').split('|')[1]; b2.click(); person(w2); tab('Inbox'); s.locator('[data-yes]').first.click(); m.wait_for_timeout(200)
    st = St(); ok('a yes fills the shift', st['shifts'][who[0]]['staff'] == w2); ok('today is covered', m.locator('.site .bad').count() == 0); ok('manager is told', 'said yes' in toast(m), toast(m))
    tab('My shifts'); ok('it is on their phone', s.locator('.next, .days .now .shift').first.is_visible() and s.locator(f'[data-open="{who[0]}"]').count() > 0)
    m.keyboard.press('Escape')
    # 2. swap: offered on one phone, agreed on another, approved on the desktop
    person('mina'); tab('My shifts'); s.click('[data-k=wn]'); s.locator('.days .shift').first.click(); A = s.evaluate("document.querySelector('[data-step=swap]')&&1"); s.click('[data-step=swap]'); r = s.locator('.choose input').first; B = r.get_attribute('value'); r.check(); s.click('[data-act=doswap]')
    q = [x for x in St()['reqs'].values() if x['type'] == 'swap' and x['from'] == 'mina'][-1]; ok('swap waits for the colleague', q['status'] == 'asking' and q['toShift'] == B)
    person(q['to']); tab('Inbox'); s.locator(f'[data-yes="{q["id"]}"]').click(); m.wait_for_timeout(200); ok('then for the manager', St()['reqs'][q['id']]['status'] == 'pending'); m.click('#toast button'); m.wait_for_timeout(150)
    ok('review opens the right request', 'Mina' in m.locator('.rdetail h2').inner_text(), m.locator('.rdetail h2').inner_text()); ok('swap leaves cover the same', 'exactly the same' in m.locator('.rdetail').inner_text())
    m.fill('#reply', 'Fine by me'); m.click('[data-approve]'); m.wait_for_timeout(150); st = St(); ok('both shifts changed hands', st['shifts'][q['shift']]['staff'] == q['to'] and st['shifts'][q['toShift']]['staff'] == 'mina')
    person('mina'); tab('Inbox'); ok('Mina reads the reply', 'Fine by me' in s.locator('main').inner_text()); m.click('[data-act=undo]'); m.wait_for_timeout(100); st = St()
    ok('undo puts both back', st['shifts'][q['shift']]['staff'] == 'mina' and st['reqs'][q['id']]['status'] == 'pending', toast(m))
    # 3. time off with cover lined up
    m.click('nav >> text=Requests'); m.locator('.rlist a', has_text='Priya').click(); m.wait_for_timeout(100); n = m.locator('.plan li').count(); lab = m.locator('[data-approve]').inner_text(); picks = m.eval_on_selector_all('[data-fill]', 'l=>l.map(x=>[x.dataset.fill,x.value])'); m.click('[data-approve]'); m.wait_for_timeout(100); st = St()
    ok('time off empties and refills', n > 0 and all((st['shifts'][a]['staff'] or '') == v for a, v in picks) and all(v != 'priya' for _, v in picks), str(picks) + lab)
    # 4. asking for time off on the phone, and taking it back
    person('dev'); tab('Time off'); s.click('[data-k=mn]'); d = s.locator('.dc:not([disabled])'); d.nth(9).click(); d.nth(11).click(); t = s.locator('.ask').inner_text(); s.click('[data-act=askoff]'); m.wait_for_timeout(150); L = [x for x in St()['reqs'].values() if x['from'] == 'dev' and x['type'] == 'leave'][-1]; ok('request arrives', L['status'] == 'pending' and 'time off' in toast(m)); s.locator(f'[data-withdraw="{L["id"]}"]').click(); ok('and can be withdrawn', St()['reqs'][L['id']]['status'] == 'cancelled')
    # 5. picking up an open shift
    for who3 in ('mina', 'theo', 'nora', 'max', 'zuri', 'tomas'):
        person(who3); tab('Open shifts')
        if s.locator('[data-claim]').count(): break
    k = s.locator('[data-claim]').first; sid = k.get_attribute('data-claim'); k.click(); m.wait_for_timeout(200); m.click('#toast button'); m.wait_for_timeout(100); m.click('[data-approve]'); ok('open shift picked up', St()['shifts'][sid]['staff'] == who3)
    # 6. calling in sick
    st = St(); T = NOW[:10]; on = [x for x in st['shifts'].values() if x['date'] == T and x['staff'] and x['end'] > 12][0]; person(on['staff']); tab('My shifts'); s.locator(f'[data-open="{on["id"]}"]').first.click(); s.click('[data-step=sick]'); s.click('[data-act=dosick]'); m.wait_for_timeout(200); ok('sick call opens the shift', St()['shifts'][on['id']]['staff'] is None and 'off sick' in toast(m), toast(m))
    # 7. the rota: drag, refuse, stretch, publish
    m.click('nav >> text=Rota'); m.click('[data-k=wnext]'); m.wait_for_timeout(200); st = St()
    def drag(a, z): x = a.bounding_box(); y = z.bounding_box(); m.mouse.move(x['x'] + 20, x['y'] + 15); m.mouse.down(); m.mouse.move(x['x'] + 40, x['y'] + 25, steps=3); m.mouse.move(y['x'] + y['width'] / 2, y['y'] + y['height'] / 2, steps=6)
    cell = m.locator('tbody:not(.needs) .grid td').first; sh = m.locator('.grid tbody:not(.needs) .sh.barista').first; i = sh.get_attribute('data-shift'); o = st['shifts'][i]
    drag(sh, m.locator('.grid .corner')); no = m.locator('td.drop-no'); yes = m.locator('.grid tbody:not(.needs) td.drop-ok'); ok('dragging colours the grid', no.count() > 5 and yes.count() > 5, f'{no.count()} {yes.count()}'); tgt = next(x for x in yes.evaluate_all('l=>l.map(e=>e.dataset.cell)') if x != f"{o['staff']}|{o['date']}"); y = m.locator(f'[data-cell="{tgt}"]').bounding_box(); m.mouse.move(y['x'] + 30, y['y'] + 20, steps=4); m.wait_for_timeout(50); m.screenshot(path='/tmp/cover-drag.png'); m.mouse.up(); m.wait_for_timeout(100); z = St()['shifts'][i]; ok('drop moves the shift', f"{z['staff']}|{z['date']}" == tgt, tgt)
    ok('staff still see the old rota', z['pub']['staff'] == o['staff']); ok('publish bar shows', m.locator('.publish').is_visible()); 
    sh = m.locator(f'[data-shift="{i}"]'); drag(sh, m.locator('.grid .corner')); x = m.locator('td.drop-no').first; x.scroll_into_view_if_needed(); y = x.bounding_box(); m.mouse.move(y['x'] + 20, y['y'] + 20, steps=4); m.mouse.up(); m.wait_for_timeout(100); ok('a forbidden drop is refused, with a reason', St()['shifts'][i]['staff'] == z['staff'] and 'Not moved' in toast(m), toast(m))
    m.click('[data-act=publish]'); m.wait_for_timeout(100); ok('publishing tells people', 'told' in toast(m) and St()['shifts'][i]['pub']['staff'] == z['staff']); person(z['staff']); tab('Inbox'); ok('their phone says the rota changed', 'changed' in s.locator('main').inner_text())
    m.click('[data-view=day]'); m.wait_for_timeout(200); g = m.locator('.sh.bar:not(.open) .grip.r').first; e = m.locator('.sh.bar:not(.open)').first; j = e.get_attribute('data-shift'); was = St()['shifts'][j]['end']; x = g.bounding_box(); w = m.locator('.track').first.bounding_box()['width'] / 24; m.mouse.move(x['x'] + 5, x['y'] + 8); m.mouse.down(); m.mouse.move(x['x'] + 5 - 4 * w, x['y'] + 8, steps=6); m.mouse.up(); m.wait_for_timeout(100); ok('stretching changes the hours', St()['shifts'][j]['end'] == was - 2, str(St()['shifts'][j]['end']) + ' ' + str(was)); m.screenshot(path='/tmp/cover-day.png')
    m.click('[data-view=week]'); m.wait_for_timeout(100); ok('a shortened shift leaves a visible gap', m.locator('.sh.bit').count() >= 1); m.screenshot(path='/tmp/cover-week2.png')
    # 8. keyboard: open a shift, change its hours, close, focus returns
    f = m.locator('.grid tbody:not(.needs) .sh').nth(3); f.focus(); kk = f.get_attribute('data-k'); m.keyboard.press('Enter'); ok('Enter opens a shift', m.locator('.panel').is_visible()); m.locator('[data-set=end]').focus(); m.keyboard.press('Escape'); ok('Escape closes it and focus returns', m.evaluate('document.activeElement.dataset.k') == kk)
    m.reload(); m.wait_for_timeout(300); ok('a refresh keeps the week', m.locator('h1').inner_text().startswith(str(int(m.evaluate("location.hash").split('/')[1][8:]))))
    ok('no errors', not errs, str(errs[:3])); m.click('nav >> text=Today'); m.click('[data-act=reset]'); ok('reset', len(St()['reqs']) < 13)
print(len(bad), 'failed', bad)
