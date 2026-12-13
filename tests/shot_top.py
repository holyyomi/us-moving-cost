import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch()
        pg=await b.new_page(viewport={"width":1440,"height":900})
        await pg.goto("https://holyyomi.github.io/us-moving-cost/", wait_until="networkidle")
        await pg.wait_for_timeout(900)
        await pg.screenshot(path="/workspace/attachments/2026-12-13/us-moving-mvp-hero.png")
        await b.close()
asyncio.run(main())
