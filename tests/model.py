"""Slow integration test: supply an official local GGUF and the URL to test. Fictional text only."""

from pathlib import Path
import sys
from urllib.parse import urljoin
from playwright.sync_api import sync_playwright, expect

model = Path(sys.argv[1]).resolve(strict=True)
url = sys.argv[-1] if len(sys.argv) > 2 else "http://127.0.0.1:4928/"
account = (
    "昨天下午我给同事发了方案，到今天还没收到回复。我有些不安，觉得肯定是我做错了。"
)
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={"width": 1440, "height": 960})
    if url.startswith("file:"):
        page.context.set_offline(True)
    errors, traffic = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: traffic.append((r.method, r.url)))
    page.goto(url, wait_until="networkidle", timeout=120000)

    def click(name):
        page.get_by_role("button", name=name, exact=True).first.click(timeout=7000)

    click("直接开始")
    page.locator("#opening").fill(account)
    click("按规则拆解")
    for lens in ["佛教", "道教"]:
        page.get_by_label(lens, exact=True).check()
    page.locator("#model-file").set_input_files(str(model))
    traffic.clear()
    click("开始 AI 深入分析")
    status = page.locator("#ai-status")
    expect(status).to_contain_text("正在核对", timeout=120000)
    click("停止分析")
    expect(status).to_contain_text("已停止")
    expect(page.locator("#ai-text")).to_have_value(account)
    print("Cancellation passed. Running local model…", flush=True)
    click("开始 AI 深入分析")
    page.locator(".result, #ai-status.error").first.wait_for(timeout=360000)
    assert page.locator(".result").count(), status.inner_text()
    notes = page.locator(".result .note")
    assert notes.count() in (10, 11)
    for label in ["另一种解释", "怎么分辨", "你的做法与代价"]:
        expect(page.locator(".result .note b", has_text=label)).to_have_count(1)
    for lens in ["心理学", "哲学", "佛教", "道教"]:
        expect(page.locator(".result .note b", has_text=lens)).to_have_count(1)
    print(notes.all_text_contents(), flush=True)
    page.screenshot(path="screens/ai-result.png", full_page=True)
    assert page.evaluate("localStorage.length") == 1
    assert all(
        m == "GET" and (u.startswith("blob:") or u == urljoin(url, "./engine.js"))
        for m, u in traffic
    ), traffic
    if "--follow" in sys.argv:
        page.locator("#ai-text").fill(
            "我说错了。我刚看了草稿箱，是我没点发送，同事还没有收到。"
        )
        click("结合补充再分析")
        page.locator(".result .last p", has_text="草稿箱").or_(
            page.locator("#ai-status.error")
        ).wait_for(state="attached", timeout=360000)
        assert not page.locator("#ai-status.error").count(), status.inner_text()
        print("After correction:", notes.all_text_contents(), flush=True)
        expect(page.locator(".result .fork")).to_contain_text("还需要对方处理")
        page.locator(".result .fork summary").first.click()
        expect(page.locator(".result .fork details[open]")).to_contain_text("补发")
        expect(page.locator(".result .note b", has_text="已经确认的事")).to_have_count(
            1
        )
        assert not any(
            bad in "".join(notes.all_text_contents())
            for bad in ["已经收到", "是否收到", "系统延迟", "对方没回"]
        )
    click("存入手记")
    judgment = "我想先核对发送记录，不用急着改方案。"
    page.locator("#own-take").fill(judgment)
    page.locator("dialog [type=password]").first.fill("fictional test only")
    page.locator("dialog [type=password]").last.fill("fictional test only")
    click("加密保存")
    expect(page.locator("#journal .entry")).to_contain_text(account)
    page.locator("#journal .entry").click()
    expect(page.locator("#journal .note p")).to_have_count(
        3 if "--follow" in sys.argv else 2
    )
    expect(page.locator("#journal .note p").first).to_have_text(account)
    expect(page.locator("#journal .note p").last).to_have_text(judgment)
    assert "有待核实的想法" not in page.locator("main").inner_text()
    click("选片段再分析")
    expect(page.locator("dialog")).not_to_contain_text(judgment)
    click("取消")
    assert "方案" not in page.evaluate("JSON.stringify(localStorage)")
    assert not errors, errors
    print("PASS: model loaded, four lenses, no outbound data, manual save", flush=True)
    browser.close()
