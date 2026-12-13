import asyncio, json
from playwright.async_api import async_playwright
BASE = "/workspace/work/us-moving-cost"
JS = r"""
() => {
  const C = window.MovingCost;
  const cases = [
    ['CA','TX','2br','off',{}],
    ['NY','FL','2br','peak',{}],
    ['IL','OH','1br','off',{}],
    ['TX','TX','3br','off',{}],
    ['WA','OR','studio','off',{}],
    ['MA','CA','4br','peak',{packing:true,auto:true,storage:true}],
    ['GA','NC','2br','off',{packing:true}],
  ];
  return cases.map(c => {
    const r = C.estimate({origin:c[0],dest:c[1],home:c[2],season:c[3],options:c[4]});
    const o = r.options;
    return {route:c[0]+'>'+c[1], home:c[2], season:c[3], miles:r.miles, band:r.band.key,
      diy:[o.diy.low,o.diy.mid,o.diy.high], container:[o.container.low,o.container.mid,o.container.high], full:[o.full.low,o.full.mid,o.full.high], cheapest:r.cheapest};
  });
}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        await pg.goto("about:blank")
        await pg.add_script_tag(path=BASE + "/calc.js")
        print(json.dumps(await pg.evaluate(JS), indent=1))
        await b.close()
asyncio.run(main())
