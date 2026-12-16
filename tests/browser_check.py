"""Optional end-to-end checks. Run after installing Playwright and Chromium."""
from pathlib import Path
import json
import os

from playwright.sync_api import sync_playwright

ENTRY = (Path(__file__).resolve().parents[1] / "docs" / "index.html").as_uri()


def check(browser, width, locale):
    errors = []
    context = browser.new_context(offline=True, locale=locale, accept_downloads=True,
                                  viewport={"width": width, "height": 850})
    page = context.new_page()
    page.set_default_timeout(5000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda req: errors.append(req.url) if req.url.startswith("http") else None)
    page.goto(ENTRY + "?view=roadmaps")
    page.wait_for_selector("#catalog[open] .official-link")
    assert page.evaluate("language") == ("zh" if locale == "zh-CN" else "en")
    assert page.locator(".reference-local").count() == 75
    for category, total in [("role", 31), ("skill", 62), ("beginner", 4), ("practice", 5), ("*", 102)]:
        page.select_option("#find-scope", category)
        assert page.locator(".official-link").count() == total
        assert page.evaluate("""[...results.querySelectorAll('.reference-row')].every(el =>
            el.scrollWidth <= el.clientWidth + 2 && el.querySelector('.caption').clientHeight < 32)""")
    page.fill("#query", "数据分析")
    page.click('[data-local="python-data-analysis"]')
    assert page.evaluate("currentMap") == "python-data-analysis"
    page.go_back()
    page.wait_for_selector("#catalog[open]")
    assert page.input_value("#query") == "数据分析"
    page.click("#dismiss")
    page.evaluate("switchLanguage('zh')")
    page.evaluate("openSearch({kind:'nodes',scope:'python'})")
    title = page.evaluate("Object.values(atlas.python.en)[0].title")
    page.fill("#query", title)
    page.locator('#results .result[data-map="python"]').first.click()
    page.wait_for_selector("#reader[open]")
    assert page.evaluate("language==='both' && preferredLanguage()==='zh'")
    page.evaluate("""() => {
        window.originalSet = Storage.prototype.setItem;
        Storage.prototype.setItem = () => { throw new DOMException('Quota', 'QuotaExceededError') };
    }""")
    page.fill("#lesson-notes", "Check unique IDs")
    key = page.evaluate("noteKey(currentMap,activeId)")
    assert page.evaluate("k => memorySettings.has(k) && readSetting(k)==='Check unique IDs'", key)
    page.evaluate("goHome()")
    page.click(".ov-backup")
    with page.expect_download() as download:
        page.locator(".backup .strong-action:visible").first.click()
    saved = json.loads(download.value.path().read_text(encoding="utf8"))
    assert dict(saved["entries"])[key] == "Check unique IDs"
    page.evaluate("Storage.prototype.setItem = window.originalSet; retryPendingSettings()")
    assert page.evaluate("k => !memorySettings.size && localStorage.getItem(k)==='Check unique IDs'", key)
    assert not errors, errors
    context.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel=os.getenv("BROWSER_CHANNEL") or None, headless=True)
        for width, locale in [(320, "zh-CN"), (390, "en-US"), (1280, "zh-CN"), (1440, "en-US")]:
            check(browser, width, locale)
            print(f"OK {width} {locale}")
        browser.close()
