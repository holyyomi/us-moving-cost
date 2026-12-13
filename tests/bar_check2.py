import asyncio
from playwright.async_api import async_playwright
URL="file:///workspace/work/us-moving-cost/index.html"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={"width":1440,"height":900})
        await pg.goto(URL); await pg.wait_for_timeout(800)
        await pg.select_option("#origin","IL"); await pg.select_option("#dest","OH")
        await pg.click('[data-home="4br"]'); await pg.click('[data-season="peak"]')
        await pg.locator("#opt-packing").check(force=True); await pg.locator("#opt-auto").check(force=True)
        await pg.wait_for_timeout(900)
        print(await pg.evaluate("""() => {
          const out={};
          document.querySelectorAll('.opt').forEach(c=>{
            const k=c.getAttribute('data-opt');
            const bar=c.querySelector('.bar'); const i=bar.querySelector('i');
            out[k]={w:i.style.width, iw:Math.round(i.getBoundingClientRect().width), bw:Math.round(bar.getBoundingClientRect().width)};
          });
          return out;
        }"""))
        await b.close()
asyncio.run(main())
