import asyncio, os, sys, json
from playwright.async_api import async_playwright

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = os.environ.get("TARGET_URL") or ("file://" + os.path.join(BASE, "index.html"))
OUT = os.environ.get("OUT_DIR", "/workspace/attachments/2026-12-13")
os.makedirs(OUT, exist_ok=True)

UNIT_JS = r"""
() => {
  const C = window.MovingCost;
  const out = [];
  const eq = (name, got, want) => out.push({name, got, want, ok: JSON.stringify(got) === JSON.stringify(want)});
  const near = (name, got, lo, hi) => out.push({name, got, want: lo + '-' + hi, ok: got >= lo && got <= hi});

  eq('same state = 0 mi', C.distanceMiles('TX','TX'), 0);
  near('NY->FL miles', C.distanceMiles('NY','FL'), 1100, 1400);
  near('CA->TX miles', C.distanceMiles('CA','TX'), 1300, 1750);
  near('MA->CA miles', C.distanceMiles('MA','CA'), 2700, 3300);
  eq('band 49', C.band(49).key, 'local');
  eq('band 50', C.band(50).key, 'regional');
  eq('band 500', C.band(500).key, 'regional');
  eq('band 501', C.band(501).key, 'cross');
  eq('band 1500', C.band(1500).key, 'cross');
  eq('band 1501', C.band(1501).key, 'coast');

  // published 2026 anchor ranges (2-bedroom, ~5,000 lb, full service)
  const r1000 = C.estimate({origin:'X',dest:'Y',home:'2br',season:'off',options:{}});
  const f = (miles, home) => {
    // build using known state pairs is imprecise; use internal estimate via distance override not available,
    // so assert on bands we can reach and on ratios instead
    return null;
  };
  const a = C.estimate({origin:'IL',dest:'OH',home:'2br',season:'off',options:{}});
  near('IL->OH 2BR full mid', a.options.full.mid, 2500, 4200);
  const b = C.estimate({origin:'NY',dest:'FL',home:'2br',season:'off',options:{}});
  near('NY->FL 2BR full mid', b.options.full.mid, 3500, 6500);
  const c = C.estimate({origin:'MA',dest:'CA',home:'4br',season:'off',options:{}});
  near('MA->CA 4BR full mid', c.options.full.mid, 8000, 16000);
  const d = C.estimate({origin:'WA',dest:'OR',home:'studio',season:'off',options:{}});
  near('WA->OR studio full mid', d.options.full.mid, 800, 2200);

  // ordering: full service should not be cheaper than container or truck for a 2BR long haul
  const e = C.estimate({origin:'CA',dest:'NY',home:'2br',season:'off',options:{}});
  out.push({name:'full >= container (2BR coast)', got: e.options.full.mid, want: '>= ' + e.options.container.mid,
            ok: e.options.full.mid >= e.options.container.mid});
  out.push({name:'full > diy (2BR coast)', got: e.options.full.mid, want: '> ' + e.options.diy.mid,
            ok: e.options.full.mid > e.options.diy.mid});

  // peak costs more than off-peak
  const p = C.estimate({origin:'NY',dest:'FL',home:'2br',season:'peak',options:{}});
  const o = C.estimate({origin:'NY',dest:'FL',home:'2br',season:'off',options:{}});
  out.push({name:'peak > off-peak', got: p.options.full.mid, want: '> ' + o.options.full.mid, ok: p.options.full.mid > o.options.full.mid});

  // add-ons increase totals
  const base = C.estimate({origin:'NY',dest:'FL',home:'2br',season:'off',options:{}});
  const pack = C.estimate({origin:'NY',dest:'FL',home:'2br',season:'off',options:{packing:true}});
  const auto = C.estimate({origin:'NY',dest:'FL',home:'2br',season:'off',options:{auto:true}});
  const store = C.estimate({origin:'NY',dest:'FL',home:'2br',season:'off',options:{storage:true}});
  out.push({name:'packing adds cost', got: pack.options.full.mid, want: '> ' + base.options.full.mid, ok: pack.options.full.mid > base.options.full.mid});
  out.push({name:'car adds cost', got: auto.options.full.mid, want: '> ' + base.options.full.mid, ok: auto.options.full.mid > base.options.full.mid});
  out.push({name:'storage adds cost', got: store.options.full.mid, want: '> ' + base.options.full.mid, ok: store.options.full.mid > base.options.full.mid});

  // ranges are ordered low < mid < high everywhere
  ['diy','container','full'].forEach(k => {
    const x = e.options[k];
    out.push({name: k + ' range ordered', got: [x.low, x.mid, x.high], want: 'low<mid<high', ok: x.low < x.mid && x.mid < x.high});
  });

  // hidden fees present
  out.push({name:'10 hidden fees', got: e.hidden.length, want: 10, ok: e.hidden.length === 10});
  return out;
}
"""

async def overflow(page):
    return await page.evaluate("""() => {
      const de = document.documentElement;
      const wide = [];
      document.querySelectorAll('body *').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.right > de.clientWidth + 1) wide.push(el.tagName + '.' + el.className + ' ' + Math.round(r.right));
      });
      return {docW: de.clientWidth, scrollW: de.scrollWidth, wide: wide.slice(0, 8)};
    }""")

async def main():
    results = {"units": [], "checks": [], "errors": []}
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        for label, vw, vh in [("desktop", 1440, 900), ("mobile", 390, 844)]:
            ctx = await browser.new_context(viewport={"width": vw, "height": vh}, device_scale_factor=2 if label == "mobile" else 1)
            page = await ctx.new_page()
            errs = []
            page.on("console", lambda m: errs.append(("console", m.type, m.text)) if m.type in ("error",) else None)
            page.on("pageerror", lambda e: errs.append(("pageerror", str(e))))
            await page.goto(URL, wait_until="load")
            await page.wait_for_timeout(500)

            if label == "desktop":
                results["units"] = await page.evaluate(UNIT_JS)

            ov = await overflow(page)
            results["checks"].append({"case": f"{label} overflow", "ok": ov["scrollW"] <= ov["docW"], "detail": ov})

            # default numbers visible
            low = await page.inner_text("#est-low")
            high = await page.inner_text("#est-high")
            results["checks"].append({"case": f"{label} default estimate", "ok": low.startswith("$") and high.startswith("$"), "detail": low + " - " + high})

            if label == "desktop":
                # interact: route change
                await page.select_option("#origin", "IL")
                await page.select_option("#dest", "OH")
                await page.wait_for_timeout(200)
                miles = await page.inner_text("#miles-out")
                results["checks"].append({"case": "route change updates miles", "ok": miles not in ("", "0"), "detail": miles})

                # home size + peak + add-ons
                before = await page.inner_text("#est-high")
                await page.click('[data-home="4br"]')
                await page.click('[data-season="peak"]')
                await page.locator("#opt-packing").check(force=True)
                await page.locator("#opt-auto").check(force=True)
                await page.wait_for_timeout(600)
                after = await page.inner_text("#est-high")
                results["checks"].append({"case": "4BR + peak + add-ons raises estimate", "ok": before != after, "detail": before + " -> " + after})

                # breakdown tabs
                await page.click("#breakdown > summary")
                await page.click('[data-tab="container"]')
                rows = await page.eval_on_selector_all("#parts-body tr", "els => els.length")
                results["checks"].append({"case": "breakdown table has rows", "ok": rows >= 3, "detail": rows})
                sums = await page.evaluate('''() => {
                  const rows = [...document.querySelectorAll('#parts-body tr')];
                  let total = null, sum = 0, items = 0;
                  const num = t => Number(t.replace(/[^0-9.]/g,''));
                  rows.forEach(tr => {
                    const cells = tr.querySelectorAll('td');
                    const v = num(cells[1].textContent);
                    const t = cells[1].textContent.trim();
                    if (tr.classList.contains('total')) total = v;
                    else if (/^[$][0-9,]+$/.test(t)) { sum += v; items++; }
                  });
                  return {sum, total, items};
                }''')
                results["checks"].append({"case": "parts sum equals typical total", "ok": abs(sums["sum"] - sums["total"]) <= 20, "detail": sums})

                # fees toggle
                await page.click("#fees > summary")
                total_before = await page.inner_text("#fee-total")
                await page.locator('#fee-list input[data-fee="shuttle"]').check(force=True)
                await page.wait_for_timeout(150)
                total_after = await page.inner_text("#fee-total")
                results["checks"].append({"case": "fee checkbox updates total", "ok": total_before != total_after, "detail": total_before + " -> " + total_after})

                # quote dialog
                await page.click('[data-quote-slot="primary"]')
                await page.wait_for_timeout(200)
                dlg = await page.evaluate("() => { const d = document.getElementById('quote-dialog'); return {open: d.open, title: d.querySelector('h2').textContent}; }")
                results["checks"].append({"case": "quote slot opens dialog when unset", "ok": dlg["open"], "detail": dlg["title"]})
                await page.click("#qd-close")

                # screenshot desktop: top + results area
                await page.screenshot(path=os.path.join(OUT, "us-moving-mvp-desktop-top.png"))
                await page.evaluate("window.scrollTo(0, document.querySelector('.calc').offsetTop - 20)")
                await page.wait_for_timeout(900)
                await page.screenshot(path=os.path.join(OUT, "us-moving-mvp.png"))
                full = os.path.join(OUT, "us-moving-mvp-full.png")
                await page.screenshot(path=full, full_page=True)

                # restore default state for the mobile pass screenshot
            else:
                await page.screenshot(path=os.path.join(OUT, "us-moving-mvp-mobile.png"))
                await page.evaluate("window.scrollTo(0, document.querySelector('.calc').offsetTop - 10)")
                await page.wait_for_timeout(300)
                await page.screenshot(path=os.path.join(OUT, "us-moving-mvp-mobile-calc.png"))

            results["errors"].extend([{"case": label, "kind": k, "msg": m} for k, t, m in [(a[0], a[1], a[2]) for a in errs] if t in ("error", "pageerror")])
            await ctx.close()
        await browser.close()

    fails = [u for u in results["units"] if not u["ok"]] + [c for c in results["checks"] if not c["ok"]]
    print(json.dumps({"fails": fails, "unitCount": len(results["units"]), "checkCount": len(results["checks"]), "errors": results["errors"]}, indent=1, ensure_ascii=False))
    print("RESULT:", "PASS" if not fails and not results["errors"] else "FAIL")
    return 0 if not fails and not results["errors"] else 1

sys.exit(asyncio.run(main()))
