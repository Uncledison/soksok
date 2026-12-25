"""쏙쏙(Soksok) v3 QA — 전래동화 10편, 장면 삽화 크로스페이드, 슬립 타이머, Media Session,
직접 끊기 정답률 통계, 390×844 무스크롤·레이아웃 시프트 0px 검증."""
import asyncio
import functools
import http.server
import json
import os
import subprocess
import sys
import time
import urllib.request

from playwright.async_api import async_playwright

OUT = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(OUT)
DIST = os.path.join(ROOT, "dist")
PORT = int(os.environ.get("SOKSOK_PORT", "4173"))
BASE = os.environ.get("SOKSOK_URL", f"http://127.0.0.1:{PORT}").rstrip("/")
report = {"checks": {}, "errors": [], "mp3_http": {}}


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):  # noqa: D401 - 조용히
        pass


def start_static_server():
    handler = functools.partial(QuietHandler, directory=DIST)
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    import threading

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
            requests = []

            def on_req(r):
                if r.url.endswith(".mp3"):
                    requests.append(r.url)

            page.on("request", on_req)

            # ---------- 1. 홈 화면 (10편 · 0 / 10) ----------
            await page.goto(BASE + "/", wait_until="networkidle")
            await page.evaluate("document.fonts.ready")
            await page.wait_for_timeout(600)
            report["checks"]["home_cards"] = await page.locator(".story-card").count()
            report["checks"]["home_titles"] = await page.locator(".story-name").all_inner_texts()
            report["checks"]["home_stamp_count"] = await page.inner_text(".stamp-count")
            report["checks"]["home_stamp_dots"] = await page.locator(".stamp-dot").count()
            report["checks"]["home_page_overflow"] = await page.evaluate(
                "({sh: document.documentElement.scrollHeight, ih: window.innerHeight, listScrollable: (() => { const l = document.querySelector('.story-list'); return l.scrollHeight > l.clientHeight; })()})"
            )
            await page.screenshot(path=f"{OUT}/qa_v3_home.png")

            # ---------- 2. DAY 4 선녀와 나무꾼 ----------
            await page.locator(".story-card").nth(3).click()
            await page.wait_for_selector(".reading-screen")
            await page.wait_for_timeout(700)
            report["checks"]["day4_title"] = await page.inner_text(".story-title")
            report["checks"]["day4_step"] = await page.inner_text(".step-pill")
            report["checks"]["day4_hero_top"] = await page.evaluate(
                "document.querySelector('.hero-layer.top').getAttribute('src')"
            )
            report["checks"]["day4_hero_chip"] = await page.inner_text(".hero-chip")
            report["checks"]["day4_reading_overflow"] = await page.evaluate(
                "({screenSH: document.querySelector('.reading-screen').scrollHeight, screenCH: document.querySelector('.reading-screen').clientHeight, bodySH: document.documentElement.scrollHeight, ih: window.innerHeight})"
            )

            # 레이아웃 시프트 0px 검증 (활성 덩어리 0 → 1)
            async def chunk_rects_and_styles():
                return await page.evaluate(
                    """() => {
                      const chunks = [...document.querySelectorAll('.sentence.current .chunk')];
                      return chunks.map((el) => {
                        const r = el.getBoundingClientRect();
                        const cs = getComputedStyle(el);
                        return {
                          rect: { top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom, right: r.right },
                          style: { fontSize: cs.fontSize, fontWeight: cs.fontWeight, letterSpacing: cs.letterSpacing,
                            paddingTop: cs.paddingTop, paddingRight: cs.paddingRight, paddingBottom: cs.paddingBottom,
                            paddingLeft: cs.paddingLeft, marginTop: cs.marginTop, marginBottom: cs.marginBottom,
                            borderBottomWidth: cs.borderBottomWidth, lineHeight: cs.lineHeight },
                        };
                      });
                    }"""
                )

            before = await chunk_rects_and_styles()
            await page.locator(".sentence.current .chunk").nth(1).click()
            await page.wait_for_timeout(140)
            report["checks"]["day4_active_after_chunk1"] = await page.inner_text(".chunk.is-active")
            after = await chunk_rects_and_styles()
            max_rect_diff = 0.0
            max_style_diff = 0
            for b, a in zip(before, after):
                for k in b["rect"]:
                    max_rect_diff = max(max_rect_diff, abs(a["rect"][k] - b["rect"][k]))
                for k in b["style"]:
                    if a["style"][k] != b["style"][k]:
                        max_style_diff += 1
            report["checks"]["day4_layout_shift"] = {
                "max_rect_diff_px": max_rect_diff,
                "style_diff_count": max_style_diff,
                "pass": max_rect_diff == 0.0 and max_style_diff == 0,
            }
            await page.screenshot(path=f"{OUT}/qa_v3_read_day4.png")

            # Media Session 메타데이터
            report["checks"]["media_session_meta"] = await page.evaluate(
                """() => {
                  if (!('mediaSession' in navigator) || !navigator.mediaSession.metadata) return null;
                  const m = navigator.mediaSession.metadata;
                  return { title: m.title, artist: m.artist, album: m.album, artwork: m.artwork.map(a => ({src: a.src, sizes: a.sizes, type: a.type})) };
                }"""
            )

            # 시간 정지
            await page.click(".ctrl.listen")
            await page.wait_for_timeout(150)
            if (await page.inner_text(".ctrl.listen")).strip() != "듣기":
                await page.click(".ctrl.listen")
                await page.wait_for_timeout(150)

            # ---------- 3. 슬립 타이머 팝오버 + 동작 검증 ----------
            await page.click(".sleep-btn")
            await page.wait_for_timeout(300)
            report["checks"]["sleep_pop_open"] = await page.locator(".sleep-pop").count()
            report["checks"]["sleep_options"] = await page.locator(".sleep-opt").all_inner_texts()
            await page.screenshot(path=f"{OUT}/qa_v3_read_timer.png")

            # Date.now를 앞으로 밀어 페이드아웃 → 종료 → 토스트 → 볼륨 복구까지 확인
            await page.evaluate(
                """() => {
                  window.__realNow = Date.now.bind(Date);
                  window.__offset = 0;
                  Date.now = () => window.__realNow() + window.__offset;
                }"""
            )
            await page.click('.sleep-opt:has-text("10분")')
            await page.wait_for_timeout(300)
            report["checks"]["sleep_active_label"] = await page.inner_text(".sleep-btn")
            report["checks"]["sleep_remain_initial"] = await page.evaluate(
                "document.querySelector('.sleep-time')?.textContent"
            )
            # 듣기 시작 → 5초 전까지 이동해 페이드 확인
            await page.click(".ctrl.listen")
            await page.wait_for_timeout(500)
            report["checks"]["speaking_before_fade"] = (await page.inner_text(".ctrl.listen")).strip()
            report["checks"]["volume_before_fade"] = await page.evaluate(
                "document.querySelector('audio').volume"
            )
            await page.evaluate("window.__offset = 10 * 60 * 1000 - 2500")  # 남은 시간 2.5초
            await page.wait_for_timeout(500)
            report["checks"]["volume_during_fade"] = await page.evaluate(
                "document.querySelector('audio').volume"
            )
            report["checks"]["sleep_remain_fading"] = await page.evaluate(
                "document.querySelector('.sleep-time')?.textContent"
            )
            await page.evaluate("window.__offset = 10 * 60 * 1000 + 500")  # 종료 시점 지남
            await page.wait_for_timeout(500)
            report["checks"]["toast_after_finish"] = await page.inner_text(".sleep-toast")
            report["checks"]["toast_visible"] = await page.locator(".sleep-toast.show").count()
            report["checks"]["volume_restored"] = await page.evaluate(
                "document.querySelector('audio').volume"
            )
            report["checks"]["audio_paused_after_finish"] = await page.evaluate(
                "document.querySelector('audio').paused"
            )
            report["checks"]["listen_label_after_finish"] = (
                await page.inner_text(".ctrl.listen")
            ).strip()
            report["checks"]["sleep_btn_after_finish"] = await page.inner_text(".sleep-btn")
            await page.evaluate("Date.now = window.__realNow")

            # '이 이야기 끝나면' 옵션 선택 → 마지막 문장 듣기 종료 시 자동 해제
            await page.click(".sleep-btn")
            await page.wait_for_timeout(200)
            await page.click('.sleep-opt:has-text("이야기 끝나면")')
            await page.wait_for_timeout(200)
            report["checks"]["sleep_end_label"] = await page.inner_text(".sleep-btn")
            # 마지막 문장(14번째)으로 이동
            for _ in range(13):
                await page.click(".ctrl.next")
                await page.wait_for_timeout(90)
            report["checks"]["day4_last_step"] = await page.inner_text(".step-pill")
            report["checks"]["day4_last_hero_top"] = await page.evaluate(
                "document.querySelector('.hero-layer.top').getAttribute('src')"
            )
            report["checks"]["day4_hero_layer_count_at_last"] = await page.locator(".hero-layer").count()
            await page.click(".ctrl.listen")
            await page.wait_for_timeout(400)
            await page.evaluate(
                "(() => { const a = document.querySelector('audio'); if (a && isFinite(a.duration)) a.currentTime = Math.max(0, a.duration - 0.2); })()"
            )
            await page.wait_for_timeout(900)
            report["checks"]["end_timer_toast"] = await page.inner_text(".sleep-toast")
            report["checks"]["end_timer_cleared_label"] = await page.inner_text(".sleep-btn")
            report["checks"]["end_timer_all_done"] = await page.inner_text(".now-pill")

            # 장면 크로스페이드 중간 확인: 7번째 문장(index 6)에서 장면이 fairy-sky로 바뀌는지
            await page.goto(BASE + "/", wait_until="networkidle")
            await page.evaluate("localStorage.removeItem('soksok.progress.v1')")
            await page.reload(wait_until="networkidle")
            await page.wait_for_timeout(300)
            await page.locator(".story-card").nth(3).click()
            await page.wait_for_selector(".reading-screen")
            await page.wait_for_timeout(500)
            for _ in range(6):
                await page.click(".ctrl.next")
                await page.wait_for_timeout(120)
            await page.wait_for_timeout(300)
            report["checks"]["day4_scene2_step"] = await page.inner_text(".step-pill")
            report["checks"]["day4_scene2_hero_top"] = await page.evaluate(
                "document.querySelector('.hero-layer.top').getAttribute('src')"
            )
            report["checks"]["day4_scene2_chip"] = await page.inner_text(".hero-chip")
            report["checks"]["day4_scene2_layers"] = await page.locator(".hero-layer").count()

            # ---------- 4. DAY 10 별주부전 ----------
            await page.goto(BASE + "/", wait_until="networkidle")
            await page.wait_for_timeout(400)
            report["checks"]["home_progress_after_day4"] = await page.locator(".thumb-resume").count()
            await page.locator(".story-card").nth(9).click()
            await page.wait_for_selector(".reading-screen")
            await page.wait_for_timeout(700)
            report["checks"]["day10_title"] = await page.inner_text(".story-title")
            report["checks"]["day10_hero_top"] = await page.evaluate(
                "document.querySelector('.hero-layer.top').getAttribute('src')"
            )
            report["checks"]["day10_hero_chip"] = await page.inner_text(".hero-chip")
            report["checks"]["day10_reading_overflow"] = await page.evaluate(
                "({screenSH: document.querySelector('.reading-screen').scrollHeight, screenCH: document.querySelector('.reading-screen').clientHeight})"
            )
            await page.screenshot(path=f"{OUT}/qa_v3_read_day10.png")
            for _ in range(7):
                await page.click(".ctrl.next")
                await page.wait_for_timeout(110)
            await page.wait_for_timeout(400)
            report["checks"]["day10_scene2_hero_top"] = await page.evaluate(
                "document.querySelector('.hero-layer.top').getAttribute('src')"
            )
            report["checks"]["day10_scene2_chip"] = await page.inner_text(".hero-chip")

            # ---------- 5. 직접 끊기 정답률 · 완료 화면 ----------
            await page.goto(BASE + "/", wait_until="networkidle")
            await page.evaluate("localStorage.clear()")
            await page.reload(wait_until="networkidle")
            await page.wait_for_timeout(400)
            await page.locator(".story-card").nth(0).click()
            await page.wait_for_selector(".reading-screen")
            await page.wait_for_timeout(400)
            await page.click('.tab:has-text("직접 끊기")')
            await page.wait_for_timeout(300)
            slots = page.locator(".cut-slot")
            report["checks"]["cut_slot_count"] = await slots.count()
            # s1: 옛날 / 옛적에, / 흥부와 놀부 형제가 / 한 마을에 / 살았어요.
            # 정답 슬롯: 1(옛적에,|흥부와), 4(형제가|한), 6(마을에|살았어요.)
            await slots.nth(0).click()  # 오답
            await page.wait_for_timeout(250)
            report["checks"]["cut_wrong_class"] = await page.locator(".reader-card").get_attribute("class")
            await page.wait_for_timeout(1300)
            await slots.nth(1).click()  # 정답
            await page.wait_for_timeout(200)
            # 2번째 문장은 자동 넘김 없이 그대로 — 나머지 정답
            await slots.nth(4).click()
            await page.wait_for_timeout(200)
            await slots.nth(6).click()
            await page.wait_for_timeout(400)
            report["checks"]["cut_badge"] = await page.inner_text(".cut-badge")
            report["checks"]["cut_slashes"] = await page.locator(".cut-slot.found .slash-mark").count()
            stats = await page.evaluate("JSON.parse(localStorage.getItem('soksok.stats.v1') || 'null')")
            report["checks"]["stats_after_sentence"] = stats

            # 홈 카드 정확도 배지
            await page.click(".back-btn")
            await page.wait_for_timeout(400)
            report["checks"]["home_accuracy_badge"] = await page.locator(".accuracy-badge").all_inner_texts()
            report["checks"]["home_resume_chip"] = await page.locator(".resume-chip").all_inner_texts()

            # 완료 화면까지: DAY1 다시 열어 마지막 문장 → 확인 퀴즈 정답 2개
            await page.locator(".story-card").nth(0).click()
            await page.wait_for_selector(".reading-screen")
            await page.wait_for_timeout(300)
            for _ in range(13):
                await page.click(".ctrl.next")
                await page.wait_for_timeout(70)
            await page.click(".ctrl.next")  # 확인 퀴즈 ›
            await page.wait_for_selector(".quiz-screen")
            await page.wait_for_timeout(300)
            report["checks"]["quiz1_prompt"] = await page.inner_text(".q-title")
            await page.locator(".opt").nth(1).click()  # 정답 (욕심을 부렸기 때문이에요)
            await page.wait_for_timeout(1100)
            report["checks"]["quiz2_prompt"] = await page.inner_text(".q-title")
            await page.locator(".opt").nth(0).click()  # 정답 (쏟아져 나왔어요.)
            await page.wait_for_selector(".done-screen")
            await page.wait_for_timeout(700)
            report["checks"]["done_progress"] = await page.inner_text(".done-progress")
            report["checks"]["done_mini_stamps"] = await page.locator(".mini-stamp").count()
            report["checks"]["done_accuracy"] = await page.inner_text(".done-accuracy")
            report["checks"]["done_overflow"] = await page.evaluate(
                "({sh: document.querySelector('.done-screen').scrollHeight, ch: document.querySelector('.done-screen').clientHeight})"
            )
            await page.screenshot(path=f"{OUT}/qa_v3_done.png")

            # ---------- 6. MP3 · 이미지 HTTP 200 ----------
            sample = [
                ("heungbu-nolbu", 0),
                ("heungbu-nolbu", 13),
                ("sun-and-moon", 13),
                ("hare-and-tortoise", 13),
                ("fairy-and-woodcutter", 0),
                ("fairy-and-woodcutter", 13),
                ("kongjwi-patjwi", 7),
                ("lump-old-man", 13),
                ("gold-axe", 12),
                ("kind-brothers", 13),
                ("shim-cheong", 13),
                ("rabbit-and-dragon", 0),
                ("rabbit-and-dragon", 13),
            ]
            for sid, i in sample:
                url = f"{BASE}/audio/{sid}/s{i}.mp3"
                with urllib.request.urlopen(url) as res:
                    report["mp3_http"][f"{sid}/s{i}"] = res.status
            report["checks"]["mp3_200_count"] = sum(1 for v in report["mp3_http"].values() if v == 200)
            for img in ["heungbu.webp", "fairy-bath.webp", "fairy-sky.webp", "rabbit-moon-cliff.webp", "shimcheong-sea.webp"]:
                with urllib.request.urlopen(f"{BASE}/images/{img}") as res:
                    report["checks"][f"img_{img}"] = res.status
            report["checks"]["mp3_request_count"] = len(requests)
            report["checks"]["preload_next_requested"] = any(
                "/audio/fairy-and-woodcutter/s1.mp3" in u for u in requests
            )

            await browser.close()
    finally:
        if server is not None:
            server.shutdown()

    print(json.dumps(report, ensure_ascii=False, indent=2))
    with open(f"{OUT}/qa_v3_report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    asyncio.run(main())
