"""Run with a static server. All text in these tests is fictional."""

from playwright.sync_api import sync_playwright, expect
from pathlib import Path
import os
import sys
from urllib.parse import urljoin, unquote

MISSION = "我们最终希望培养的，不是一个越来越擅长分析自己的人，而是一个越来越了解自己、能够爱自己和他人、有能力追求自己的事业，也能自在享受生活的人。"

out = Path("screens")
out.mkdir(exist_ok=True)
url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4927/"
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv("BROWSER_CHANNEL"))
    page = browser.new_page(viewport={"width": 1440, "height": 960})
    if url.startswith("file:"):
        page.context.set_offline(True)
    page.set_default_timeout(6000)
    page.set_default_navigation_timeout(90000)
    errors = []
    traffic = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: traffic.append((r.method, r.url)))

    def btn(s):
        return page.get_by_role("button", name=s, exact=True).first

    def click(s):
        btn(s).click(timeout=4000)

    def setting(label):
        click("设置")
        items = ["使用引导","AI 设置","隐私设置","帮助","账号"]
        if page.viewport_size["width"] <= 760:
            items.append("关于知己")
        expect(page.locator("dialog .setting-item:visible")).to_have_text(items)
        page.locator("dialog").get_by_role("button",name=label,exact=True).click()

    def area():
        return page.locator("main textarea").first

    def shot(n):
        page.screenshot(path=out / (n + ".png"), full_page=True, animations="disabled")

    def home():
        page.goto(url, wait_until="networkidle")
        expect(page.locator("h1")).to_contain_text("今天", timeout=3000)

    def vault():
        return page.evaluate('localStorage.getItem("zhiji:sealed:v1")')

    def check_footer():
        footer = page.locator(".foot button")
        footer.evaluate("el => el.scrollIntoView({block:'end', behavior:'instant'})")
        assert footer.evaluate("""el => {
          const r = el.getBoundingClientRect(), f = el.parentNode.getBoundingClientRect();
          const s = getComputedStyle(el);
          const limit = innerWidth <= 760 ? document.querySelector("nav").getBoundingClientRect().top : innerHeight;
          return Math.abs((r.left+r.right)-(f.left+f.right)) < 2 && r.height >= 44 &&
            r.bottom <= limit + 1 && s.backgroundColor === 'rgba(0, 0, 0, 0)' && s.borderTopWidth === '0px';
        }""")
        page.evaluate("window.scrollTo({top:0,behavior:'instant'})")

    def check_prompt():
        prompt = page.locator(".inspiration [data-do=prompt]")
        expect(prompt).to_have_text("写一写")
        expect(prompt.locator("svg")).to_have_count(0)
        for hover in (False, True):
            if hover:
                prompt.hover()
            assert prompt.evaluate("""el => {
              const s = getComputedStyle(el), r = el.getBoundingClientRect();
              return s.backgroundColor === 'rgba(0, 0, 0, 0)' && s.borderTopWidth === '0px' &&
                s.boxShadow === 'none' && r.width >= 44 && r.height >= 44;
            }""")
        page.locator("[data-do=refresh]").focus()
        page.keyboard.press("Tab")
        expect(prompt).to_be_focused()
        assert prompt.evaluate("el => getComputedStyle(el).outlineStyle !== 'none'")
        check_footer()

    def welcome():
        page.goto(url, wait_until="networkidle")
        expect(page.locator(".welcome h1")).to_have_text("今天，有什么事想理一理？")
        expect(page.locator(".welcome p")).to_have_text("写下一段经历，分清事实和猜测。")
        expect(page.locator(".welcome .primary")).to_have_text("直接开始")
        expect(page.locator("header .tools button")).to_have_text(["设置"])
        items = ["首页","自我探索","我的手记"]
        if page.viewport_size["width"] > 760:
            items.append("关于知己")
        else:
            widths = page.locator("nav button:visible").evaluate_all("els => els.map(el => el.getBoundingClientRect().width)")
            assert len(widths) == 3 and max(widths) - min(widths) < 1
        expect(page.locator("nav button:visible")).to_have_text(items)
        expect(page.locator(".welcome button")).to_have_count(1)
        assert page.locator("nav").evaluate("""nav => {
          const r = nav.getBoundingClientRect();
          return innerWidth <= 760
            ? getComputedStyle(nav).position === 'fixed' && Math.abs(r.bottom-innerHeight) < 2
            : r.bottom <= document.querySelector("header").getBoundingClientRect().bottom;
        }""")
        expect(page.locator("footer")).to_have_text("紧急求助")
        expect(page.locator("footer button")).to_be_visible()
        check_footer()
        assert not page.locator("main textarea").count()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")

    welcome()
    shot("welcome")
    click("紧急求助")
    expect(page.get_by_role("dialog")).to_contain_text("需要及时帮助")
    page.keyboard.press("Escape")
    setting("帮助")
    expect(page.get_by_role("dialog")).to_contain_text("需要及时帮助")
    page.keyboard.press("Escape")
    setting("使用引导")
    expect(page.locator("main")).to_contain_text("虚构示例")
    click("佛教")
    expect(page.locator("#sample")).to_contain_text("自责")
    click("道教")
    expect(page.locator("#sample")).to_contain_text("催")
    shot("walkthrough")
    click("进入首页")
    assert page.evaluate('localStorage.getItem("zhiji:onboarding:v1")') == "1"
    home()
    check_prompt()
    shot("desktop")
    expect(page.locator(".writing")).not_to_contain_text("默认不保存")
    expect(page.locator(".under-compose")).to_have_count(0)
    click("设置")
    page.keyboard.press("Escape")
    expect(page.locator("header [data-do=settings]")).to_be_focused()
    setting("AI 设置")
    expect(page.locator("#provider")).to_have_value("local")
    expect(page.locator("#setup-hint")).to_be_hidden()
    area().fill("我想改善通勤路线。")
    before_config = len(traffic)
    page.locator("#ai-setup summary").click()
    click("开始 AI 深入分析")
    expect(page.locator("#setup-hint")).to_contain_text("尚未配置 AI")
    expect(page.locator("#model-file")).to_be_focused()
    page.locator("#provider").select_option("deepseek")
    click("核对并发送")
    expect(page.locator("#remote-key")).to_be_focused()
    expect(page.locator("#setup-hint")).to_contain_text("API 密钥")
    page.locator("#provider").select_option("remote")
    page.locator("#ai-setup summary").click()
    click("核对并发送")
    expect(page.locator("#endpoint")).to_be_focused()
    expect(area()).to_have_value("我想改善通勤路线。")
    expect(page.locator("dialog")).not_to_be_visible()
    assert len(traffic) == before_config
    page.locator("#provider").select_option("remote")
    expect(page.locator("#remote-fields")).to_be_visible()
    page.locator("#endpoint").fill("https://example.invalid/v1")
    page.locator("#remote-model").fill("demo")
    page.locator("#remote-key").fill("fixture-only")
    area().fill("我想换一个通勤路线。")
    click("核对并发送")
    expect(page.locator("dialog")).to_contain_text("我想换一个通勤路线。")
    expect(page.locator("dialog")).not_to_contain_text("fixture-only")
    click("取消")
    expect(area()).to_have_value("我想换一个通勤路线。")
    page.locator("#provider").select_option("local")
    expect(page.locator("#remote-key")).to_have_value("")
    assert page.evaluate("!JSON.stringify([localStorage,sessionStorage]).includes('fixture-only')")
    area().fill("")
    click("首页")
    area().fill("草稿里的个人文字")
    setting("使用引导")
    click("返回首页")
    expect(area()).to_have_value("草稿里的个人文字")
    area().fill("我正在被打")
    click("按规则拆解")
    expect(page.locator("dialog")).to_contain_text("安全")
    page.keyboard.press("Escape")
    area().fill("我喜欢之前的工作，现在想转行")
    click("按规则拆解")
    expect(area()).to_have_value("我喜欢之前的工作，现在想转行")
    expect(page.locator("main")).to_contain_text("Qwen3")
    assert page.locator("#lenses :checked").count() == 2
    shot("ai")
    expect(page.locator("#preview")).to_contain_text("做事的条件")
    assert not vault() and not page.locator('script[src$="engine.js"]').count()
    area().fill("昨天给同事发了方案，到现在没收到回复。我很不安，肯定是我做错了。")
    expect(page.locator("#preview")).to_be_empty()
    click("看初步拆解")
    expect(page.locator("#preview")).to_contain_text("没收到回复")
    page.locator(".fork summary").first.click()
    expect(page.locator(".fork details[open]")).to_contain_text("失约")
    expect(page.locator(".snippets")).to_contain_text("可以再核对的判断")
    shot("first-reading")
    click("存入手记")
    expect(page.locator("dialog")).to_contain_text("肯定是我做错了")
    expect(page.locator("dialog")).not_to_contain_text("你们约好过")
    click("取消")
    assert not vault()
    page.locator(".fork summary").nth(1).click()
    expect(page.locator(".fork details[open]").nth(1)).to_contain_text("重新定个时间")
    click("用本机 AI 深入分析")
    expect(page.locator("#setup-hint")).to_contain_text("尚未配置 AI")
    expect(page.locator("#model-file")).to_be_focused()
    page.locator("#ai-setup summary").click()
    expect(page.locator("#provider")).not_to_be_visible()
    click("开始 AI 深入分析")
    expect(page.locator("#provider")).to_be_visible()
    assert page.locator("#lenses input").count() == 7
    assert not vault() and not page.locator('script[src$="engine.js"]').count()
    page.locator("#model-file").set_input_files(
        {
            "name": "fake.gguf",
            "mimeType": "application/octet-stream",
            "buffer": b"not a real gguf",
        }
    )
    expect(page.locator("#ai-status")).to_contain_text("文件不匹配")
    area().fill("不想再分析了")
    click("看初步拆解")
    expect(page.locator("dialog")).to_contain_text("分析放下")
    page.keyboard.press("Escape")
    area().fill("我想伤害自己")
    click("看初步拆解")
    expect(page.locator("dialog")).to_contain_text("安全")
    page.keyboard.press("Escape")
    area().fill("今天就到这里")
    click("看初步拆解")
    expect(area()).to_have_value("")
    assert page.evaluate("localStorage.length") == 1
    page.evaluate('localStorage.removeItem("zhiji:onboarding:v1")')
    welcome()
    click("直接开始")
    home()
    assert not vault()
    click("关于知己")
    expect(page.get_by_text(MISSION, exact=True)).to_be_visible()
    expect(page.locator("main")).to_contain_text("尚未经过临床评估")
    expect(page.locator("main")).to_contain_text(
        "正在使用本地版" if url.startswith("file:") else "下载本地版"
    )
    setting("使用引导")
    click("进入首页")
    area().fill("我想自杀")
    click("自主梳理")
    expect(page.get_by_role("dialog")).to_contain_text("安全")
    page.keyboard.press("Escape")
    assert not vault()
    area().fill("今天就到这里")
    click("自主梳理")
    expect(area()).to_have_value("")
    area().fill("越想越乱了")
    click("自主梳理")
    click("只想说说")
    expect(area()).to_have_value("越想越乱了")
    click("结束，不保存")
    click("确认离开")
    area().fill("同事一定是故意不回消息")
    click("自主梳理")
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
    area().fill("我曾经办过读书会")
    click("下一步")
    area().fill("每次都提前问大家想读什么")
    click("查看小结")
    click("带到 AI 梳理")
    expect(page.locator("#ai-text")).to_have_value(
        "我曾经办过读书会\n每次都提前问大家想读什么"
    )
    assert not page.locator('script[src$="engine.js"]').count()
    click("首页")
    click("确认离开")
    expect(area()).to_have_value("")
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
    setting("隐私设置")
    click("清空本机手记")
    page.locator("#wipe-pass").fill(phrase)
    click("确认清空")
    expect(page.locator('dialog')).not_to_be_visible()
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
    click("选片段再分析")
    assert not page.locator("dialog :checked").count()
    click("带到首页核对")
    expect(page.locator("dialog")).to_contain_text("请先勾选")
    page.locator('dialog [type="checkbox"]').first.check()
    click("带到首页核对")
    expect(page.locator("#opening")).to_have_value("第二次开会，我先问了进度")
    click("按规则拆解")
    expect(page.locator(".reading")).to_be_visible()
    click("我的手记")
    click("确认离开")
    page.locator("[type=password]").fill(phrase)
    click("解锁手记")
    page.locator("main .entry").filter(has_text="第二次开会").click()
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
    for width in [1024, 768, 761, 760, 390, 320]:
        page.set_viewport_size({"width": width, "height": 844})
        page.evaluate('localStorage.removeItem("zhiji:onboarding:v1")')
        welcome()
        shot(f"welcome{width}")
        if width <= 760:
            setting("关于知己")
            expect(page.get_by_text(MISSION, exact=True)).to_be_visible()
        setting("使用引导")
        click("哲学")
        shot(f"guide{width}")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        click("进入首页")
        home()
        check_prompt()
        shot(f"mobile{width}")
        click("按规则拆解")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        shot(f"ai{width}")
        area().fill("朋友一直没回消息，我觉得是我说错话了。")
        click("看初步拆解")
        page.locator(".fork summary").first.click()
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        expect(page.locator(".fork")).to_contain_text("约好过")
        shot(f"reading{width}")
        area().fill("")
        click("首页")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.get_by_text("理清一个选择", exact=True).first.click()
        expect(page.locator("main")).to_contain_text("可能")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    # Navigation still works when no storage is available, without falling back to a network store.
    blocked = browser.new_page()
    if url.startswith("file:"):
        blocked.context.set_offline(True)
    blocked.add_init_script(
        "Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError')}})"
    )
    blocked.goto(url, wait_until="networkidle", timeout=90000)
    blocked.get_by_role("button", name="直接开始").click()
    expect(blocked.locator("#opening")).to_be_visible()
    blocked.close()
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
        "PASS: onboarding, opt-in AI controls, desktop, tablet, mobile, help, opt-out, reflection, exploration, encrypted journal, comparison, selective save, edit, lock, backup, delete, restore; no off-site requests."
    )
    browser.close()
