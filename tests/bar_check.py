import asyncio, os
from playwright.async_api import async_playwright
URL="file:///workspace/work/us-moving-cost/index.html"
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={"width":1440,"height":900})
        await pg.goto(URL); await pg.wait_for_timeout(1200)
        print(await pg.evaluate("""() => {
          const out={};
          document.querySelectorAll('.opt').forEach(c=>{
            const k=c.getAttribute('data-opt');
            const bar=c.querySelector('.bar'); const i=bar.querySelector('i');
            out[k]={style:i.getAttribute('style'), iw:i.getBoundingClientRect().width, bw:bar.getBoundingClientRect().width, color:getComputedStyle(i).backgroundColor, mid:c.querySelector('.range').textContent};
          });
          return out;
        }"""))
        await b.close()
asyncio.run(main())
