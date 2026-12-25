"""쏙쏙(Soksok) v3.1 QA — 선히(SunHi) TTS 교체 + 직접 끊기 성공 후 '다음 문장 ›' 버튼 UX 검증."""
import asyncio
import functools
import http.server
import json
import os
import subprocess
import threading
import urllib.request

from playwright.async_api import async_playwright

OUT = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(OUT)
DIST = os.path.join(ROOT, "dist")
PORT = int(os.environ.get("SOKSOK_PORT", "4173"))
BASE = os.environ.get("SOKSOK_URL", f"http://127.0.0.1:{PORT}").rstrip("/")
report = {"checks": {}, "errors": [], "mp3_http": {}}


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):  # noqa: D401
        pass


def start_static_server():
    handler = functools.partial(QuietHandler, directory=DIST)
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd


async def main():
    server = None
    external = os.environ.get("SOKSOK_URL") is not None
    if not external:
        server = start_static_server()
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(
                args=[
                    "--no-sandbox",
                    "--autoplay-policy=no-user-gesture-required",
                    "--use-fake-device-for-media-stream",
                ]
            )
            ctx = await browser.new_context(
                viewport={"width": 390, "height": 844},
                device_scale_factor=2,
                is_mobile=True,
                has_touch=True,
                locale="ko-KR",
            )
            page = await ctx.new_page()
            page.on(
                "console",
                lambda m: report["errors"].append(f"console.{m.type}: {m.text}")
                if m.type == "error"
                else None,
            )
            page.on("pageerror", lambda e: report["errors"].append(f"pageerror: {e}"))

            # ---------- 1. 홈 → DAY 1 흥부와 놀부 → 직접 끊기 ----------
            await page.goto(BASE + "/", wait_until="networkidle")
            await page.evaluate("localStorage.clear()")
            await page.reload(wait_until="networkidle")
            await page.evaluate("document.fonts.ready")
            await page.wait_for_timeout(500)
            await page.locator(".story-card").nth(0).click()
            await page.wait_for_selector(".reading-screen")
            await page.wait_for_timeout(500)
            report["checks"]["media_session_artist"] = await page.evaluate(
                "navigator.mediaSession && navigator.mediaSession.metadata ? navigator.mediaSession.metadata.artist : null"
            )
            await page.click('.tab:has-text("직접 끊기")')
            await page.wait_for_timeout(300)

            report["checks"]["s1_step"] = await page.inner_text(".step-pill")
            report["checks"]["s1_cut_sentence"] = (await page.inner_text(".cut-sentence")).replace("\n", " ")
            slots = page.locator(".cut-slot")
            report["checks"]["s1_slot_count"] = await slots.count()

            # s0: 옛날 옛적에, / 흥부와 놀부 형제가 / 한 마을에 / 살았어요.
            # 정답 슬롯: 1(옛적에,|흥부와), 4(형제가|한), 6(마을에|살았어요.)
            for idx in (1, 4, 6):
                await slots.nth(idx).click()
                await page.wait_for_timeout(220)
            await page.wait_for_timeout(500)

            report["checks"]["cut_success_panel"] = await page.locator(".cut-success").count()
            report["checks"]["cut_badge_text"] = (await page.inner_text(".cut-success .cut-badge")).replace(
                "\n", " "
            ).strip()
            report["checks"]["cut_accuracy_text"] = await page.inner_text(".cut-accuracy")
            report["checks"]["cut_slashes"] = await page.locator(".cut-slot.found .slash-mark").count()
            report["checks"]["cut_next_btn_text"] = await page.inner_text(".cut-next-btn")
            report["checks"]["cut_prev_btn_count_on_s1"] = await page.locator(".cut-prev-btn").count()
            report["checks"]["bottom_next_class"] = await page.get_attribute(".ctrl.next", "class")
            report["checks"]["bottom_next_text"] = await page.inner_text(".ctrl.next")
            report["checks"]["count_pill_hidden_on_success"] = (
                await page.locator(".cut-count").count() == 0
            )
            report["checks"]["success_overflow"] = await page.evaluate(
                """() => {
                  const s = document.querySelector('.reading-screen');
                  const c = document.querySelector('.reader-card');
                  return {
                    screenSH: s.scrollHeight, screenCH: s.clientHeight,
                    cardSH: c.scrollHeight, cardCH: c.clientHeight,
                    docSH: document.documentElement.scrollHeight, ih: window.innerHeight,
                  };
                }"""
            )
            await page.screenshot(path=f"{OUT}/qa_v31_cut_success.png")

            # ---------- 2. '다음 문장 ›' 클릭 → 2 / 14 · 직접 끊기 유지 ----------
            await page.click(".cut-next-btn")
            await page.wait_for_timeout(500)
            report["checks"]["after_next_step"] = await page.inner_text(".step-pill")
            report["checks"]["after_next_tab_selected"] = await page.get_attribute(
                '.tab[aria-selected="true"]', "class"
            )
            report["checks"]["after_next_tab_text"] = await page.inner_text(
                '.tab[aria-selected="true"]'
            )
            report["checks"]["after_next_cut_area"] = await page.locator(".cut-area").count()
            report["checks"]["after_next_success_reset"] = (
                await page.locator(".cut-success").count() == 0
            )
            report["checks"]["after_next_found_reset"] = await page.locator(
                ".cut-slot.found"
            ).count()
            report["checks"]["after_next_sentence"] = (await page.inner_text(
                ".cut-sentence"
            )).replace("\n", " ")
            report["checks"]["after_next_overflow"] = await page.evaluate(
                """() => {
                  const s = document.querySelector('.reading-screen');
                  return {
                    screenSH: s.scrollHeight, screenCH: s.clientHeight,
                    docSH: document.documentElement.scrollHeight, ih: window.innerHeight,
                  };
                }"""
            )
            await page.screenshot(path=f"{OUT}/qa_v31_after_next.png")

            # ---------- 3. 2번째 문장에서 성공 → '‹ 이전' 버튼 동작 확인 ----------
            # s1: 형 놀부는 / 욕심이 많았고, / 동생 흥부는 / 마음이 착했어요.
            # 정답 슬롯: 1(놀부는|욕심이), 3(많았고,|동생), 5(흥부는|마음이)
            slots2 = page.locator(".cut-slot")
            report["checks"]["s2_slot_count"] = await slots2.count()
            for idx in (1, 3, 5):
                await slots2.nth(idx).click()
                await page.wait_for_timeout(220)
            await page.wait_for_timeout(450)
            report["checks"]["s2_next_btn_text"] = await page.inner_text(".cut-next-btn")
            report["checks"]["s2_prev_btn_text"] = await page.inner_text(".cut-prev-btn")
            await page.click(".cut-prev-btn")
            await page.wait_for_timeout(450)
            report["checks"]["after_prev_step"] = await page.inner_text(".step-pill")
            report["checks"]["after_prev_mode"] = await page.inner_text(
                '.tab[aria-selected="true"]'
            )
            report["checks"]["after_prev_cut_area"] = await page.locator(".cut-area").count()

            # ---------- 4. 마지막 문장 성공 시 '확인 퀴즈 ›' 버튼 ----------
            # 1번 문장(다시 성공)에서 13번 다음으로 → 14/14
            await page.locator(".cut-slot").nth(1).click()
            await page.wait_for_timeout(200)
            await page.locator(".cut-slot").nth(4).click()
            await page.wait_for_timeout(200)
            await page.locator(".cut-slot").nth(6).click()
            await page.wait_for_timeout(400)
            for _ in range(13):
                await page.click(".ctrl.next")
                await page.wait_for_timeout(80)
            await page.wait_for_timeout(400)
            report["checks"]["last_step"] = await page.inner_text(".step-pill")
            report["checks"]["last_mode"] = await page.inner_text(
                '.tab[aria-selected="true"]'
            )
            # 마지막 문장: 착하게 살면 / 복이 오고, / 욕심을 부리면 / 탈이 나요. → 슬롯 1,3,5
            last_slots = page.locator(".cut-slot")
            report["checks"]["last_slot_count"] = await last_slots.count()
            for idx in (1, 3, 5):
                await last_slots.nth(idx).click()
                await page.wait_for_timeout(220)
            await page.wait_for_timeout(450)
            report["checks"]["last_cut_next_btn_text"] = await page.inner_text(".cut-next-btn")
            report["checks"]["last_bottom_next_text"] = await page.inner_text(".ctrl.next")
            await page.screenshot(path=f"{OUT}/qa_v31_cut_last.png")
            await page.click(".cut-next-btn")
            await page.wait_for_selector(".quiz-screen")
            report["checks"]["quiz_opened_from_cut_next_btn"] = True

            # ---------- 5. MP3 HTTP 200 (140개 전부) + SunHi 파일 크기 · 길이 ----------
            timings = json.loads(open(os.path.join(ROOT, "public", "audio", "timings.json"), encoding="utf-8").read())
            bad = []
            for sid, ss in timings.items():
                for k in ss:
                    url = f"{BASE}/audio/{sid}/{k}.mp3"
                    try:
                        with urllib.request.urlopen(url) as res:
                            if res.status != 200 or int(res.headers.get("Content-Length", "0")) == 0:
                                bad.append(url)
                    except Exception as err:  # noqa: BLE001
                        bad.append(f"{url} {err}")
            report["checks"]["mp3_total"] = sum(len(v) for v in timings.values())
            report["checks"]["mp3_bad"] = bad
            with urllib.request.urlopen(f"{BASE}/audio/heungbu-nolbu/s0.mp3") as res:
                report["checks"]["s0_mp3_status"] = res.status
                report["checks"]["s0_mp3_bytes"] = int(res.headers.get("Content-Length", "0"))
            report["checks"]["s0_timing_ms"] = timings["heungbu-nolbu"]["s0"]["durationMs"]
            # 선희 mp3 실제 길이 (ffprobe)
            probe = subprocess.check_output(
                [
                    "ffprobe", "-v", "error", "-show_entries", "format=duration",
                    "-of", "default=noprint_wrappers=1:nokey=1",
                    os.path.join(ROOT, "public", "audio", "heungbu-nolbu", "s0.mp3"),
                ],
                text=True,
            ).strip()
            report["checks"]["s0_ffprobe_sec"] = round(float(probe), 3)

            await browser.close()
    finally:
        if server is not None:
            server.shutdown()

    print(json.dumps(report, ensure_ascii=False, indent=2))
    with open(f"{OUT}/qa_v31_report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    asyncio.run(main())
