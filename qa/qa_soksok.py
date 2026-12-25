"""쏙쏙(Soksok) MVP QA — 390×844 Playwright 스크린샷 + 인터랙션 검증"""
import asyncio
import json
import os

from playwright.async_api import async_playwright

OUT = os.path.dirname(os.path.abspath(__file__))
URL = os.environ.get("SOKSOK_URL", "http://127.0.0.1:4173/")
os.makedirs(OUT, exist_ok=True)

report = {"screens": {}, "checks": {}, "errors": []}


async def measure(page, selector):
    return await page.evaluate(
        """(sel) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height),
                     scrollH: el.scrollHeight, clientH: el.clientHeight,
                     scrollW: el.scrollWidth, clientW: el.clientWidth,
                     vh: window.innerHeight, vw: window.innerWidth };
        }""",
        selector,
    )


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--no-sandbox"])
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

        await page.goto(URL, wait_until="networkidle")
        await page.evaluate("document.fonts.ready")
        await page.wait_for_timeout(700)

        # ---------- 1. 홈 ----------
        fonts = await page.evaluate(
            "getComputedStyle(document.querySelector('.home-title')).fontFamily"
        )
        loaded = await page.evaluate(
            "document.fonts.check('800 20px \"Pretendard Variable\"') || document.fonts.check('800 20px Pretendard')"
        )
        report["checks"]["home_fontfamily"] = fonts
        report["checks"]["pretendard_loaded"] = loaded
        report["screens"]["home"] = await measure(page, ".home-screen")
        await page.screenshot(path=f"{OUT}/qa_home.png")

        # ---------- 2. DAY 1 읽기 · 색깔 읽기 ----------
        await page.click(".story-card >> nth=0")
        await page.wait_for_selector(".reading-screen")
        await page.wait_for_timeout(900)
        report["screens"]["read_color"] = {
            "screen": await measure(page, ".reading-screen"),
            "hero": await measure(page, ".hero"),
            "reader": await measure(page, ".reader-card"),
            "sentence": await measure(page, ".sentence.current"),
            "controls": await measure(page, ".controls"),
            "step": await page.inner_text(".step-pill"),
            "pill": await page.inner_text(".now-pill"),
            "title": await page.inner_text(".story-title"),
            "badge": await page.inner_text(".day-badge"),
        }
        await page.screenshot(path=f"{OUT}/qa_read_color.png")

        # 청크 탭 → 활성 이동 + pill 변경
        chunks = page.locator(".sentence.current .chunk")
        report["checks"]["chunk_count_s1"] = await chunks.count()
        await chunks.nth(1).click()
        await page.wait_for_timeout(250)
        report["checks"]["pill_after_chunk_tap"] = await page.inner_text(".now-pill")
        report["checks"]["active_after_tap"] = await page.inner_text(".chunk.is-active")

        # 듣기 토글 (정지 라벨 확인 후 정지)
        await page.click(".ctrl.listen")
        await page.wait_for_timeout(350)
        report["checks"]["listen_label_while_speaking"] = await page.inner_text(".ctrl.listen")
        await page.click(".ctrl.listen")
        await page.wait_for_timeout(250)
        report["checks"]["listen_label_stopped"] = await page.inner_text(".ctrl.listen")

        # 느리게 토글
        await page.click(".ctrl.slow")
        report["checks"]["slow_toggle_on"] = await page.inner_text(".ctrl.slow")
        await page.click(".ctrl.slow")
        report["checks"]["slow_toggle_off"] = await page.inner_text(".ctrl.slow")

        # 처음 덩어리로 다시 활성 (스크린샷용 상태 복원)
        await chunks.nth(0).click()
        await page.click(".ctrl.listen")
        await page.wait_for_timeout(200)
        await page.click(".ctrl.listen")

        # ---------- 3. DAY 1 직접 끊기 ----------
        await page.click('.tab:has-text("직접 끊기")')
        await page.wait_for_timeout(350)
        report["screens"]["read_cut"] = {
            "reader": await measure(page, ".reader-card"),
            "cut_sentence": await measure(page, ".cut-sentence"),
            "slots": await page.locator(".cut-slot").count(),
            "guide": await page.inner_text(".cut-guide"),
        }
        await page.screenshot(path=f"{OUT}/qa_read_cut.png")

        # 틀린 자리 클릭 → 흔들림 + 힌트
        slots = page.locator(".cut-slot")
        await slots.nth(0).click()
        await page.wait_for_timeout(150)
        report["checks"]["cut_wrong_hint"] = await page.inner_text(".cut-hint")
        report["checks"]["cut_wrong_class"] = await slots.nth(0).get_attribute("class")
        await page.wait_for_timeout(600)

        # 맞는 자리 클릭 (chunk 경계: 2, 4, 6)
        for idx in (2, 4, 6):
            await slots.nth(idx).click()
            await page.wait_for_timeout(160)
        await page.wait_for_timeout(400)
        report["checks"]["cut_success_badge"] = await page.locator(".cut-badge").count()
        report["checks"]["cut_count_pill"] = await page.inner_text(".cut-count")
        report["checks"]["cut_found_slots"] = await page.locator(".cut-slot.found").count()
        await page.screenshot(path=f"{OUT}/qa_read_cut_success.png")

        # ---------- 그냥 읽기 ----------
        await page.click('.tab:has-text("그냥 읽기")')
        await page.wait_for_timeout(300)
        report["checks"]["plain_slashes"] = await page.locator(".reader-card .slash").count()
        report["checks"]["plain_colored"] = await page.locator(".reader-card .chunk").count()
        await page.screenshot(path=f"{OUT}/qa_read_plain.png")

        # ---------- 다른 문장 전개: 넘침(무스크롤) 검사 ----------
        await page.click('.tab:has-text("색깔 읽기")')
        report["checks"]["sentence_overflow"] = []
        for i in range(6):
            m = await measure(page, ".reader-card")
            sa = await measure(page, ".sentence-area")
            if m["scrollH"] > m["clientH"] + 1 or (sa and sa["scrollH"] > sa["clientH"] + 1):
                report["checks"]["sentence_overflow"].append({"idx": i, "reader": m, "area": sa})
            if i < 5:
                await page.click(".ctrl.next")
                await page.wait_for_timeout(220)

        report["checks"]["last_step"] = await page.inner_text(".step-pill")
        report["checks"]["last_next_label"] = await page.inner_text(".ctrl.next")

        # ---------- 4. 확인 퀴즈 → 완료 ----------
        await page.click(".ctrl.next")
        await page.wait_for_selector(".quiz-screen")
        await page.wait_for_timeout(400)
        await page.screenshot(path=f"{OUT}/qa_quiz_q1.png")
        report["screens"]["quiz_q1"] = {
            "q": await measure(page, ".q-card"),
            "title": await page.inner_text(".q-title"),
            "options": await page.locator(".opt").all_inner_texts(),
            "hint": await page.inner_text(".q-hint"),
        }

        # Q1: 틀린 보기 → 힌트
        await page.click('.opt:has-text("박이 너무 작았기 때문이에요")')
        await page.wait_for_timeout(180)
        report["checks"]["quiz_wrong_hint"] = await page.inner_text(".q-hint")
        report["checks"]["quiz_wrong_class"] = await page.locator(".opt >> nth=0").get_attribute("class")
        await page.wait_for_timeout(600)

        # Q1: 정답
        await page.click('.opt:has-text("욕심을 부렸기 때문이에요")')
        await page.wait_for_timeout(300)
        report["checks"]["quiz_correct_class"] = await page.locator(".opt >> nth=1").get_attribute("class")
        await page.wait_for_timeout(900)

        report["checks"]["quiz_q2_step"] = await page.inner_text(".step-pill")
        report["checks"]["quiz_q2_kicker"] = await page.inner_text(".q-kicker")
        report["checks"]["quiz_q2_title"] = await page.inner_text(".q-title")
        report["checks"]["quiz_q2_options"] = await page.locator(".opt").all_inner_texts()
        report["screens"]["quiz_q2"] = await measure(page, ".q-card")
        await page.screenshot(path=f"{OUT}/qa_quiz_q2.png")

        # Q2: 정답
        await page.click('.opt:has-text("쏟아졌어요.")')
        await page.wait_for_selector(".done-screen", timeout=5000)
        await page.wait_for_timeout(450)
        await page.screenshot(path=f"{OUT}/qa_quiz.png")
        report["screens"]["done"] = {
            "screen": await measure(page, ".done-screen"),
            "actions": await measure(page, ".done-actions"),
            "title": await page.inner_text(".done-title"),
            "progress": await page.inner_text(".done-progress"),
            "buttons": await page.locator(".done-actions button").all_inner_texts(),
        }
        report["checks"]["localStorage_after_done"] = await page.evaluate(
            "localStorage.getItem('soksok.stamps.v1')"
        )
        await page.wait_for_timeout(1500)
        await page.screenshot(path=f"{OUT}/qa_quiz_done_late.png")

        report["checks"]["speech_voices"] = await page.evaluate(
            "'speechSynthesis' in window ? window.speechSynthesis.getVoices().map(v => v.lang + ':' + v.name) : null"
        )

        # ---------- 완료 → 다음 이야기 → 뒤로 → 홈 스탬프 반영 ----------
        await page.click('.done-actions button:has-text("다음 이야기")')
        await page.wait_for_selector(".reading-screen")
        await page.wait_for_timeout(500)
        report["checks"]["next_story_title"] = await page.inner_text(".story-title")
        report["checks"]["next_story_step"] = await page.inner_text(".step-pill")
        await page.click(".back-btn")
        await page.wait_for_timeout(400)
        report["checks"]["home_stamp_count"] = await page.inner_text(".stamp-count")
        report["checks"]["home_done_cards"] = await page.locator(".story-card.done").count()
        await page.screenshot(path=f"{OUT}/qa_home_after.png")

        # ---------- 다른 이야기(DAY 2, DAY 3) 전 문장 넘침·렌더 검사 ----------
        report["checks"]["other_stories"] = []
        for idx in (1, 2):
            await page.click(f".story-card >> nth={idx}")
            await page.wait_for_selector(".reading-screen")
            await page.wait_for_timeout(500)
            entry = {"idx": idx, "title": await page.inner_text(".story-title"), "overflow": []}
            for i in range(6):
                m = await measure(page, ".reader-card")
                if m["scrollH"] > m["clientH"] + 1:
                    entry["overflow"].append({"sentence": i, **m})
                if i < 5:
                    await page.click(".ctrl.next")
                    await page.wait_for_timeout(180)
            # 직접 끊기 화면이 이 이야기에서도 렌더되는지
            await page.click('.tab:has-text("직접 끊기")')
            await page.wait_for_timeout(250)
            entry["cut_slots"] = await page.locator(".cut-slot").count()
            entry["cut_reader"] = await measure(page, ".reader-card")
            await page.screenshot(path=f"{OUT}/qa_read_day{idx + 1}_cut.png")
            report["checks"]["other_stories"].append(entry)
            await page.click(".back-btn")
            await page.wait_for_timeout(300)

        # ---------- 데스크톱 프레임 ----------
        dctx = await browser.new_context(viewport={"width": 1280, "height": 900}, locale="ko-KR")
        dpage = await dctx.new_page()
        await dpage.goto(URL, wait_until="networkidle")
        await dpage.wait_for_timeout(700)
        report["screens"]["desktop_home"] = await measure(dpage, ".frame")
        await dpage.screenshot(path=f"{OUT}/qa_desktop_home.png")
        await dpage.click(".story-card >> nth=0")
        await dpage.wait_for_timeout(900)
        await dpage.screenshot(path=f"{OUT}/qa_desktop_read.png")
        await dctx.close()

        await browser.close()

    with open(f"{OUT}/qa_report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(json.dumps(report, ensure_ascii=False, indent=2))


asyncio.run(main())
