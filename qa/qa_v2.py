"""쏙쏙 v2 QA — Hyunsu MP3 TTS, red slash, wrong shake, layout-shift 0px, auto-play."""
import asyncio
import json
import os
import urllib.request

from playwright.async_api import async_playwright

OUT = os.path.dirname(os.path.abspath(__file__))
BASE = os.environ.get("SOKSOK_URL", "http://127.0.0.1:4173").rstrip("/")
report = {"checks": {}, "errors": [], "mp3_http": {}}


async def main():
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
        audio_responses = []
        page.on(
            "response",
            lambda r: audio_responses.append((r.url, r.status))
            if "/audio/" in r.url and r.url.endswith(".mp3")
            else None,
        )

        await page.goto(BASE + "/", wait_until="networkidle")
        await page.evaluate("document.fonts.ready")
        await page.wait_for_timeout(600)

        # ---------- 1. 색깔 읽기 ----------
        await page.click(".story-card >> nth=0")
        await page.wait_for_selector(".reading-screen")
        await page.wait_for_timeout(600)
        report["checks"]["active_initial"] = await page.inner_text(".chunk.is-active")
        await page.screenshot(path=f"{OUT}/qa_v2_read_color.png")

        # ---------- 2. 레이아웃 시프트 0px 검증 (활성 0 vs 활성 1) ----------
        async def chunk_rects_and_styles():
            return await page.evaluate(
                """() => {
                  const chunks = [...document.querySelectorAll('.sentence.current .chunk')];
                  return chunks.map((el) => {
                    const r = el.getBoundingClientRect();
                    const cs = getComputedStyle(el);
                    return {
                      rect: { top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom, right: r.right },
                      style: {
                        fontSize: cs.fontSize, fontWeight: cs.fontWeight, letterSpacing: cs.letterSpacing,
                        paddingTop: cs.paddingTop, paddingRight: cs.paddingRight, paddingBottom: cs.paddingBottom,
                        paddingLeft: cs.paddingLeft, marginTop: cs.marginTop, marginBottom: cs.marginBottom,
                        borderBottomWidth: cs.borderBottomWidth, lineHeight: cs.lineHeight,
                      },
                    };
                  });
                }"""
            )

        before = await chunk_rects_and_styles()
        await page.locator(".sentence.current .chunk").nth(1).click()
        await page.wait_for_timeout(120)
        report["checks"]["active_after_chunk1"] = await page.inner_text(".chunk.is-active")
        report["checks"]["range_audio_after_chunk1"] = await page.evaluate(
            "(() => { const a = document.querySelector('audio'); return a ? {src:a.currentSrc||a.src, currentTime:a.currentTime, paused:a.paused} : null; })()"
        )
        after = await chunk_rects_and_styles()
        max_rect_diff = 0.0
        max_style_diff = 0
        per_chunk = []
        for i, (b, a) in enumerate(zip(before, after)):
            rect_diffs = {k: abs(a["rect"][k] - b["rect"][k]) for k in b["rect"]}
            style_diffs = {k: (a["style"][k] != b["style"][k]) for k in b["style"]}
            md = max(rect_diffs.values())
            max_rect_diff = max(max_rect_diff, md)
            max_style_diff += sum(1 for v in style_diffs.values() if v)
            per_chunk.append({"i": i, "maxRectDiff": md, "rectDiffs": rect_diffs, "styleChanged": [k for k, v in style_diffs.items() if v]})
        report["checks"]["layout_shift"] = {
            "max_rect_diff_px": max_rect_diff,
            "style_diff_count": max_style_diff,
            "per_chunk": per_chunk,
            "pass": max_rect_diff == 0.0 and max_style_diff == 0,
        }
        # 구간 재생 중지
        await page.click(".ctrl.listen")
        await page.wait_for_timeout(180)
        report["checks"]["stopped_label_after_range"] = await page.inner_text(".ctrl.listen")

        # ---------- 3. MP3 듣기 · 느리게 · 연속 자동 듣기 ----------
        await page.locator(".sentence.current .chunk").nth(0).click()
        await page.wait_for_timeout(120)
        await page.click(".ctrl.listen")  # range stop (if speaking)
        await page.wait_for_timeout(150)
        if (await page.inner_text(".ctrl.listen")).strip() != "듣기":
            await page.click(".ctrl.listen")
            await page.wait_for_timeout(120)

        await page.click(".ctrl.listen")
        await page.wait_for_timeout(500)
        audio_state = await page.evaluate(
            """() => { const a = document.querySelector('audio'); return a ? {
              src: a.currentSrc || a.src, paused: a.paused, rate: a.playbackRate,
              currentTime: a.currentTime, duration: a.duration, readyState: a.readyState
            } : null; }"""
        )
        report["checks"]["audio_after_listen"] = audio_state
        report["checks"]["listen_label"] = await page.inner_text(".ctrl.listen")

        # 느리게 토글 → 재생 중 rate 0.78
        await page.click(".ctrl.slow")
        await page.wait_for_timeout(120)
        report["checks"]["rate_slow"] = await page.evaluate("document.querySelector('audio').playbackRate")
        await page.click(".ctrl.slow")
        await page.wait_for_timeout(120)
        report["checks"]["rate_normal"] = await page.evaluate("document.querySelector('audio').playbackRate")

        # 현재 문장 끝으로 이동 → 450ms 호흡 후 다음 문장 자동 재생
        await page.evaluate(
            """() => { const a = document.querySelector('audio'); if (a && isFinite(a.duration)) a.currentTime = Math.max(0, a.duration - 0.25); }"""
        )
        await page.wait_for_timeout(1500)
        auto_state = await page.evaluate(
            """() => { const a = document.querySelector('audio'); return a ? {
              src: a.currentSrc || a.src, paused: a.paused, rate: a.playbackRate, currentTime: a.currentTime
            } : null; }"""
        )
        report["checks"]["auto_next_step"] = await page.inner_text(".step-pill")
        report["checks"]["auto_next_audio"] = auto_state
        report["checks"]["auto_next_label"] = await page.inner_text(".ctrl.listen")
        report["checks"]["auto_next_chunk"] = await page.inner_text(".chunk.is-active")
        report["checks"]["auto_chip_on"] = await page.locator(".auto-chip.on").count()

        # 정지
        await page.click(".ctrl.listen")
        await page.wait_for_timeout(150)
        report["checks"]["audio_paused_after_stop"] = await page.evaluate("document.querySelector('audio').paused")
        report["checks"]["label_after_stop"] = await page.inner_text(".ctrl.listen")

        # 연속 토글 OFF 확인
        await page.click(".auto-chip")
        report["checks"]["auto_chip_off"] = await page.locator(".auto-chip.on").count()
        await page.click(".auto-chip")

        # ---------- 4. 직접 끊기 ----------
        # 자동 이어듣기로 2번째 문장까지 넘어왔으므로 1번째 문장부터 다시 연다
        await page.goto(BASE + "/", wait_until="networkidle")
        await page.click(".story-card >> nth=0")
        await page.wait_for_selector(".reading-screen")
        await page.wait_for_timeout(400)
        report["checks"]["restart_step"] = await page.inner_text(".step-pill")
        await page.click('.tab:has-text("직접 끊기")')
        await page.wait_for_timeout(300)
        report["checks"]["cut_auto_chip_hidden"] = await page.locator(".auto-chip").count()
        report["checks"]["cut_sentence_rect_before"] = await page.evaluate(
            "(() => { const r = document.querySelector('.reader-card').getBoundingClientRect(); return {w:r.width,h:r.height}; })()"
        )

        slots = page.locator(".cut-slot")
        # 정답 2개: 슬롯 2, 4 (어느 따뜻한 봄날, / 착한 제비가 / 반짝이는 박씨를 / 물고 왔어요.)
        await slots.nth(2).click()
        await page.wait_for_timeout(200)
        await slots.nth(4).click()
        await page.wait_for_timeout(350)
        report["checks"]["cut_found_slash_count"] = await page.locator(".cut-slot.found .slash-mark").count()
        report["checks"]["cut_found_check_svg_count"] = await page.locator(".cut-slot.found svg").count()
        report["checks"]["cut_slash_color"] = await page.evaluate(
            "getComputedStyle(document.querySelector('.slash-mark')).color"
        )
        report["checks"]["cut_slash_font_weight"] = await page.evaluate(
            "getComputedStyle(document.querySelector('.slash-mark')).fontWeight"
        )
        report["checks"]["cut_counter"] = await page.inner_text(".cut-count")
        await page.screenshot(path=f"{OUT}/qa_v2_read_cut_right.png")

        # 오답: 슬롯 0 (어느 / 따뜻한 사이 — 붙여 읽는 곳)
        await slots.nth(0).click()
        await page.wait_for_timeout(140)
        report["checks"]["wrong_card_class"] = await page.locator(".reader-card").get_attribute("class")
        report["checks"]["wrong_hint"] = await page.inner_text(".cut-hint")
        report["checks"]["wrong_pill_class"] = await page.locator(".cut-count").get_attribute("class")
        report["checks"]["wrong_mark"] = await page.locator(".wrong-mark").count()
        report["checks"]["wrong_card_style"] = await page.evaluate(
            """() => { const el = document.querySelector('.reader-card'); const cs = getComputedStyle(el);
              return { borderColor: cs.borderColor, backgroundColor: cs.backgroundColor, animationName: cs.animationName, transform: cs.transform }; }"""
        )
        await page.screenshot(path=f"{OUT}/qa_v2_read_cut_wrong.png")

        await page.wait_for_timeout(1300)
        report["checks"]["wrong_hint_cleared"] = await page.locator(".cut-hint.show").count()
        report["checks"]["wrong_mark_cleared"] = await page.locator(".wrong-mark").count()
        report["checks"]["wrong_card_class_after"] = await page.locator(".reader-card").get_attribute("class")
        report["checks"]["cut_counter_after_wrong"] = await page.inner_text(".cut-count")

        # 마지막 정답 → 성공 배지
        await slots.nth(6).click()
        await page.wait_for_timeout(350)
        report["checks"]["cut_badge"] = await page.inner_text(".cut-badge")
        report["checks"]["cut_badge_svg_count"] = await page.locator(".cut-badge svg").count()
        report["checks"]["cut_found_total"] = await page.locator(".cut-slot.found .slash-mark").count()

        # 직접 끊기에서 듣기: 현재 문장만 재생 (자동 다음 문장 넘김 없음)
        await page.click(".ctrl.listen")
        await page.wait_for_timeout(400)
        cut_audio = await page.evaluate(
            "(() => { const a = document.querySelector('audio'); return a ? {src:a.currentSrc||a.src, paused:a.paused} : null; })()"
        )
        report["checks"]["cut_listen_audio"] = cut_audio
        await page.evaluate(
            """() => { const a = document.querySelector('audio'); if (a && isFinite(a.duration)) a.currentTime = Math.max(0, a.duration - 0.2); }"""
        )
        await page.wait_for_timeout(1100)
        report["checks"]["cut_step_after_end"] = await page.inner_text(".step-pill")
        report["checks"]["cut_label_after_end"] = await page.inner_text(".ctrl.listen")

        # ---------- 5. 그냥 읽기 · 마지막 문장 안내 ----------
        await page.click('.tab:has-text("그냥 읽기")')
        await page.wait_for_timeout(250)
        report["checks"]["plain_auto_chip"] = await page.locator(".auto-chip").count()
        report["checks"]["plain_now_pill"] = await page.inner_text(".now-pill")

        # 그냥 읽기에서도 연속 자동 듣기
        await page.click(".ctrl.listen")
        await page.wait_for_timeout(350)
        await page.evaluate(
            """() => { const a = document.querySelector('audio'); if (a && isFinite(a.duration)) a.currentTime = Math.max(0, a.duration - 0.2); }"""
        )
        await page.wait_for_timeout(1500)
        report["checks"]["plain_auto_next_step"] = await page.inner_text(".step-pill")
        report["checks"]["plain_auto_next_audio"] = await page.evaluate(
            "(() => { const a = document.querySelector('audio'); return a ? {src:a.currentSrc||a.src, paused:a.paused} : null; })()"
        )
        await page.click(".ctrl.listen")
        await page.wait_for_timeout(150)

        # 처음부터 다시 열어 마지막 문장으로 이동해 듣기 → 끝까지 다 들었어요!
        await page.goto(BASE + "/", wait_until="networkidle")
        await page.click(".story-card >> nth=0")
        await page.wait_for_selector(".reading-screen")
        await page.wait_for_timeout(350)
        await page.click('.tab:has-text("그냥 읽기")')
        await page.wait_for_timeout(200)
        for _ in range(5):
            await page.click(".ctrl.next")
            await page.wait_for_timeout(160)
        report["checks"]["last_step"] = await page.inner_text(".step-pill")
        await page.click(".ctrl.listen")
        await page.wait_for_timeout(400)
        await page.evaluate(
            """() => { const a = document.querySelector('audio'); if (a && isFinite(a.duration)) a.currentTime = Math.max(0, a.duration - 0.2); }"""
        )
        await page.wait_for_timeout(900)
        report["checks"]["all_done_pill"] = await page.inner_text(".now-pill")
        report["checks"]["all_done_next_class"] = await page.locator(".ctrl.next").get_attribute("class")

        # ---------- 6. 18개 MP3 HTTP 200 ----------
        stories = ["heungbu-nolbu", "sun-and-moon", "hare-and-tortoise"]
        for sid in stories:
            for i in range(6):
                url = f"{BASE}/audio/{sid}/s{i}.mp3"
                with urllib.request.urlopen(url) as res:
                    report["mp3_http"][f"{sid}/s{i}"] = res.status
        report["checks"]["mp3_200_count"] = sum(1 for v in report["mp3_http"].values() if v == 200)
        report["checks"]["audio_requests"] = audio_responses

        await browser.close()

    print(json.dumps(report, ensure_ascii=False, indent=2))
    with open(f"{OUT}/qa_v2_report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    asyncio.run(main())
