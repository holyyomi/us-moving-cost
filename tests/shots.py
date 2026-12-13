import asyncio
from playwright.async_api import async_playwright
URL="https://holyyomi.github.io/us-moving-cost/"
OUT="/workspace/attachments/2026-12-13"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        # dark desktop
        ctx=await b.new_context(viewport={"width":1440,"height":900}, color_scheme="dark")
        pg=await ctx.new_page(); await pg.goto(URL); await pg.wait_for_timeout(1000)
        await pg.evaluate("window.scrollTo(0, document.querySelector('.calc').offsetTop-30)")
        await pg.wait_for_timeout(500)
        await pg.screenshot(path=f"{OUT}/us-moving-mvp-dark.png")
        await ctx.close()
        # mobile results
        ctx=await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2)
        pg=await ctx.new_page(); await pg.goto(URL); await pg.wait_for_timeout(900)
        await pg.evaluate("document.getElementById('results').scrollIntoView()")
        await pg.wait_for_timeout(600)
        await pg.screenshot(path=f"{OUT}/us-moving-mvp-mobile-results.png")
        await ctx.close()
        await b.close()
asyncio.run(main())
