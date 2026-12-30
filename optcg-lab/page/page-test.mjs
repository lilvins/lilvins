// page-test.mjs sparring.html OUT_DIR [level]: plays a whole game on the built page (the person's seat plays at random), reads the review, tries again from the worst mistake.
import { createRequire } from "node:module"; const { chromium } = createRequire("/opt/")("playwright");
const [file, out, level = "3"] = process.argv.slice(2), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); }); p.on("dialog", (d) => { errs.push("dialog: " + d.message()); void d.accept(); });
await p.goto("file://" + file); await p.waitForFunction(() => !document.querySelector("#go").disabled, null, { timeout: 90000 }); await p.click(`.sp-levels label:nth-child(${level})`); await p.selectOption("#mine", "OP17-039"); await p.click("#go");
const play = () => p.evaluate(async () => { // moves of the person, and OK to every notice, until the end
  const t0 = performance.now(); let mine = 0, slow = 0, last = performance.now(); const { store, battle } = window.sparring, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  while (store.game && store.game.activeObservation.phase !== "finished" && performance.now() - t0 < 500000) {
    const o = store.game.activeObservation, notice = [...document.querySelectorAll("button")].find((x) => x.offsetParent && /^(OK|Continue|Got it|Done)$/i.test(x.textContent.trim()));
    if (o.activePlayer === "p1") { slow = Math.max(slow, performance.now() - last); const a = o.legalActions; store.game.act(a[Math.floor(Math.random() * a.length)].actionId); mine++; battle.render(); last = performance.now(); } else if (notice) { notice.click(); last = performance.now(); }
    await wait(15);
  }
  return { secs: Math.round((performance.now() - t0) / 1000), mine, slowest: Math.round(slow), phase: store.game?.activeObservation.phase, winner: store.game?.activeObservation.winner };
});
console.log("game", await play()); await p.waitForTimeout(500); await p.screenshot({ path: out + "/end.png" });
await p.evaluate(() => { for (let i = 0; i < 5; i++) [...document.querySelectorAll("button")].find((x) => x.offsetParent && /^OK$/i.test(x.textContent.trim()))?.click(); }); await p.waitForTimeout(500);
const t = Date.now(); await p.click("#result-new"); await p.waitForSelector(".sp-miss, .sp h2:has-text('Nessun errore')", { timeout: 600000 }); console.log("review after", Math.round((Date.now() - t) / 1000), "s"); await p.screenshot({ path: out + "/review.png", fullPage: true });
await p.waitForFunction(() => window.sparring.games()[0].report, null, { timeout: 2400000 }); /* the first results show before the end */ console.log("finished after", Math.round((Date.now() - t) / 1000), "s"); const r = await p.evaluate(() => window.sparring.games()[0].report.mistakes.slice(0, 5)); console.log(JSON.stringify(r, null, 1));
if (r.length) { await p.click("[data-retry]"); await p.waitForTimeout(800); console.log("again from move", r[0].index, "=", await p.evaluate(() => window.sparring.store.game.save().actions.length)); await p.screenshot({ path: out + "/retry.png" }); }
await p.setViewportSize({ width: 390, height: 800 }); await p.reload(); await p.waitForTimeout(1500); await p.screenshot({ path: out + "/phone.png", fullPage: true }); console.log("errors:", errs); await b.close(); process.exit(errs.length ? 1 : 0);
