"""Synthetic data only. Run against a local ZhiJi static server."""
import sys
from playwright.sync_api import sync_playwright, expect
url=sys.argv[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    ctx=browser.new_context(viewport={'width':390,'height':844})
    p=ctx.new_page();p.set_default_timeout(4500);errors=[];requests=[]
    p.on('pageerror',lambda e: errors.append(str(e)));p.on('request',lambda r:requests.append(r.url))
    p.goto(url,wait_until='networkidle')
    def click(label): p.get_by_role('button',name=label,exact=True).first.click()
    def select(name):
        click('设置');click('账号');p.locator('#account-name').fill(name);click('进入手记库');expect(p.locator('dialog')).not_to_be_visible()
    def create(name,secret,phrase):
        select(name);expect(p.locator('main')).to_contain_text('这里还没有手记');click('首页');p.get_by_text('留住好时刻',exact=True).first.click();p.locator('main textarea').first.fill(secret);click('存入手记');p.locator('#pass').fill(phrase);p.locator('#again').fill(phrase);click('加密保存');expect(p.locator('.entry').first).to_contain_text(secret)
    def unlock(phrase):
        p.locator('#pass').fill(phrase);click('解锁手记')
    A='synthetic-a-2026';B='synthetic-b-2026';a='样例甲独有的蒲公英';b='样例乙独有的风筝';click('直接开始');click('我的手记');create('alpha-demo',a,A)
    with p.expect_download() as event:click('导出加密备份')
    backup=event.value.path();create('beta-demo',b,B);expect(p.locator('body')).not_to_contain_text(a)
    store=p.evaluate('JSON.stringify(localStorage)');assert all(v not in store for v in (A,B,a,b,'alpha-demo','beta-demo'))
    select('alpha-demo');expect(p.locator('body')).not_to_contain_text(b);unlock(B);expect(p.locator('main')).to_contain_text('口令不正确');expect(p.locator('body')).not_to_contain_text(a);unlock(A);expect(p.locator('.entry')).to_contain_text(a)
    p.evaluate('''() => { Object.defineProperty(document, 'hidden', {configurable:true,value:true}); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; }''')
    expect(p.locator('body')).not_to_contain_text(a);expect(p.locator('#pass')).to_be_visible()
    select('gamma-demo');p.locator('#restore-file').set_input_files(backup);p.locator('#pass').fill(A);click('恢复备份');expect(p.locator('dialog')).to_contain_text('口令不正确');p.keyboard.press('Escape');assert p.evaluate('JSON.stringify(localStorage)')==store
    select('beta-demo');unlock(B);expect(p.locator('.entry')).to_contain_text(b);click('设置');click('隐私设置');click('清空本机手记');p.locator('#wipe-pass').fill(A);click('确认清空');expect(p.locator('dialog')).to_contain_text('口令不正确');assert p.evaluate('JSON.stringify(localStorage)')==store
    p.keyboard.press('Escape');click('设置');click('账号');click('退出账号');click('我的手记');expect(p.locator('main')).to_contain_text('默认手记');expect(p.locator('body')).not_to_contain_text(b)
    select('alpha-demo');unlock(A);expect(p.locator('.entry')).to_contain_text(a);p.reload();click('我的手记');expect(p.locator('body')).not_to_contain_text(a);expect(p.locator('main')).not_to_contain_text('alpha-demo');assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p2=browser.new_page();p2.goto(url);expect(p2.locator('body')).not_to_contain_text(a);assert not p2.evaluate('Object.keys(localStorage).some(x=>x.startsWith("zhiji:sealed"))')
    assert not errors,errors;assert all(x.startswith(url) or x.startswith('blob:') for x in requests),requests;browser.close();print('PASS: profile isolation, wrong password, cross-account backup rejection, protected wipe, logout, reload, separate browser, no external requests')
