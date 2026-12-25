"""모든 이야기·모든 문장의 넘침(클리핑) 검사 + 문장별 줄 수 기록"""
import asyncio
import json

from playwright.async_api import async_playwright

URL = os.environ.get("SOKSOK_URL", "http://127.0.0.1:4173/")


async def main():
    out = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--no-sandbox"])
        for vw, vh in ((390, 844), (360, 740)):
            ctx = await browser.new_context(
                viewport={"width": vw, "height": vh}, device_scale_factor=2, is_mobile=True, locale="ko-KR"
            )
            page = await ctx.new_page()
            await page.goto(URL, wait_until="networkidle")
            await page.wait_for_timeout(500)
            for s in range(3):
                await page.click(f".story-card >> nth={s}")
                await page.wait_for_selector(".reading-screen")
                await page.wait_for_timeout(350)
                title = await page.inner_text(".story-title")
                for i in range(6):
                    m = await page.evaluate(
                        """() => {
                            const sa = document.querySelector('.sentence-area');
                            const rc = document.querySelector('.reader-card');
                            const cur = document.querySelector('.sentence.current');
                            const nxt = document.querySelector('.sentence.next');
                            const lh = parseFloat(getComputedStyle(cur).lineHeight);
                            return {
                                areaSH: sa.scrollHeight, areaCH: sa.clientHeight,
                                cardSH: rc.scrollHeight, cardCH: rc.clientHeight,
                                curLines: Math.round(cur.getBoundingClientRect().height / lh),
                                nxtLines: nxt ? Math.round(nxt.getBoundingClientRect().height / lh) : 0,
                                pillW: (() => { const p = document.querySelector('.now-pill'); return p ? p.scrollWidth + '/' + p.clientWidth : null })(),
                            };
                        }"""
                    )
                    m.update({"w": vw, "story": s + 1, "sentence": i + 1, "title": title})
                    out.append(m)
                    if i < 5:
                        await page.click(".ctrl.next")
                        await page.wait_for_timeout(120)
                await page.click(".back-btn")
                await page.wait_for_timeout(200)
            await ctx.close()
        await browser.close()
    bad = [m for m in out if m["areaSH"] > m["areaCH"] + 1 or m["cardSH"] > m["cardCH"] + 1]
    print("clipped:", json.dumps(bad, ensure_ascii=False, indent=1))
    for m in out:
        if m["w"] == 390:
            print(m["story"], m["sentence"], "lines", m["curLines"], "/", m["nxtLines"], "area", m["areaSH"], m["areaCH"], "pill", m["pillW"])


asyncio.run(main())
