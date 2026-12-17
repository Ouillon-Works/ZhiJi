"""Run with a static server. All text in these tests is fictional."""

from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import sys
from urllib.parse import urljoin, unquote

out = Path("screens")
out.mkdir(exist_ok=True)
url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4927/"
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 1440, "height": 960})
    if url.startswith("file:"):
        page.context.set_offline(True)
    page.set_default_timeout(6000)
    errors = []
    traffic = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: traffic.append((r.method, r.url)))

    def btn(s):
        return page.get_by_role("button", name=s, exact=True).first

    def click(s):
        btn(s).click(timeout=4000)

    def area():
        return page.locator("main textarea").first

    def shot(n):
        page.screenshot(path=out / (n + ".png"), full_page=True, animations="disabled")

    def home():
        page.goto(url, wait_until="networkidle")
        expect(page.locator("h1")).to_contain_text("今天", timeout=3000)

    def vault():
        return page.evaluate('localStorage.getItem("zhiji:sealed:v1")')

    home()
    shot("desktop")
    assert not vault()
    click("关于知己")
    expect(page.locator("main")).to_contain_text("尚未经过临床评估")
    expect(page.locator("main")).to_contain_text(
        "正在使用本地版" if url.startswith("file:") else "下载本地版"
    )
    click("首页")
    area().fill("我想自杀")
    click("开始梳理")
    expect(page.get_by_role("dialog")).to_contain_text("安全")
    page.keyboard.press("Escape")
    assert not vault()
    area().fill("今天就到这里")
    click("开始梳理")
    expect(area()).to_have_value("")
    area().fill("越想越乱了")
    click("开始梳理")
    click("只想说说")
    expect(area()).to_have_value("越想越乱了")
    click("结束，不保存")
    click("确认离开")
    area().fill("同事一定是故意不回消息")
    click("开始梳理")
    expect(page.locator("main")).to_contain_text("看到或听到")
    shot("review")
    area().fill("昨天开会后没收到回复")
    click("下一步")
    click("上一步")
    expect(area()).to_have_value("昨天开会后没收到回复")
    click("查看小结")
    page.get_by_text("换个角度看看", exact=True).click()
    expect(page.locator("main")).to_contain_text("核对想法")
    shot("summary")
    assert not vault()
    click("结束，不保存")
    click("确认离开")
    expect(area()).to_have_value("")
    click("自我探索")
    shot("explore")
    page.get_by_text("事业与方向", exact=True).first.click()
    expect(page.locator("main")).to_contain_text("琢磨")
    click("首页")
    page.get_by_text("留住好时刻", exact=True).first.click()
    area().fill("芦苇边的风 <img src=x>")
    click("存入手记")
    assert not vault()
    phrase = "my fictional testing pass"
    page.locator("[type=password]").first.fill(phrase)
    page.locator("[type=password]").last.fill(phrase)
    click("加密保存")
    expect(page.locator("main")).to_contain_text("芦苇边的风")
    assert "芦苇" not in vault()
    shot("journal")
    click("立即锁定")
    expect(page.locator("body")).not_to_contain_text("芦苇")
    home()
    click("我的手记")
    page.locator("[type=password]").fill("incorrect test phrase")
    click("解锁手记")
    expect(page.locator("main")).to_contain_text("口令不正确")
    page.locator("[type=password]").fill(phrase)
    click("解锁手记")
    page.get_by_text("芦苇边的风", exact=False).first.click()
    click("编辑")
    area().fill("修改后的内容")
    click("保存修改")
    expect(page.locator("main")).to_contain_text("修改后的内容")
    click("返回手记")
    with page.expect_download() as download:
        click("导出加密备份")
    backup = download.value.path()
    assert "修改后" not in backup.read_text(encoding="utf-8")
    page.get_by_text("修改后的内容", exact=False).first.click()
    click("删除")
    click("确认删除")
    expect(page.locator("main")).not_to_contain_text("修改后的内容")
    click("隐私设置")
    click("清空本机手记")
    click("确认清空")
    assert not vault()
    click("我的手记")
    page.locator("input[type=file]").set_input_files(backup)
    page.locator("[type=password]").last.fill(phrase)
    click("恢复备份")
    expect(page.locator("main")).to_contain_text("修改后的内容")
    click("首页")
    page.get_by_text("复盘一件事", exact=True).first.click()
    area().fill("第二次开会，我先问了进度")
    click("下一步")
    area().fill("这句不想保存")
    click("查看小结")
    click("存入手记")
    page.locator("dialog input[type=checkbox]").last.uncheck()
    page.locator("input[type=password]").fill(phrase)
    click("加密保存")
    page.locator("main .entry").filter(has_text="第二次开会").click()
    expect(page.locator("main")).not_to_contain_text("这句不想保存")
    click("对照另一篇")
    page.locator("dialog .entry").first.click()
    expect(page.locator("main")).to_contain_text("修改后的内容")
    shot("compare")
    area().fill("先问清楚，再决定要不要等。")
    click("存入手记")
    expect(page.locator("dialog")).not_to_contain_text("第二次开会")
    click("加密保存")
    page.locator("main .entry").filter(has_text="先问清楚").click()
    expect(page.locator("main")).not_to_contain_text("修改后的内容")
    click("补记后续")
    page.locator("main textarea").last.fill("后续：澄清了时间")
    click("保存修改")
    expect(page.locator("main")).to_contain_text("澄清了时间")
    click("返回手记")
    page.get_by_text("修改后的内容", exact=False).first.click()
    page.reload(wait_until="networkidle")
    expect(page.locator("body")).not_to_contain_text("修改后的内容")
    for width in [1024, 768, 390, 320]:
        page.set_viewport_size({"width": width, "height": 844})
        home()
        shot(f"mobile{width}")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.get_by_text("理清一个选择", exact=True).first.click()
        expect(page.locator("main")).to_contain_text("可能")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert not errors, errors
    assert all(
        m == "GET"
        and unquote(u).startswith(unquote(urljoin(url, "./")))
        and "?" not in u
        and "<" not in u
        and not u.endswith("/x")
        for m, u in traffic
    ), traffic
    print(
        "PASS: desktop, tablet, mobile, help, opt-out, reflection, exploration, encrypted journal, comparison, selective save, edit, lock, backup, delete, restore; no off-site requests."
    )
    browser.close()
