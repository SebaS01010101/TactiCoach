import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const data = JSON.parse(await readFile("public/catalog.json", "utf8"));
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      deviceScaleFactor: 0.7,
    });
    page.on("pageerror", console.error);
    page.setDefaultTimeout(5000);
    await page.goto(process.argv[2] || "http://localhost:4173/");
    await page.waitForSelector(".board");
    const id = (await page.locator(".caption a").textContent())
      .split("#")[1]
      .trim();
    const p = data.puzzles.find((p) => p.id === id);
    console.log(p);
    if (process.env.TEMP)
      await page.screenshot({
        path: process.env.TEMP + "/tc" + width + ".png",
        fullPage: true,
      });
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
    for (let i = 0; i < p.moves.length; i += 2) {
      const u = p.moves[i];
      const click = (s) =>
        page.locator('.board [aria-label^="' + s + '"]').click();
      await click(u.slice(0, 2));
      await click(u.slice(2, 4));
      if (u.length > 4)
        await page
          .getByText(
            { q: "dama", r: "torre", b: "alfil", n: "caballo" }[u[4]],
            { exact: true },
          )
          .click();
      if (i + 1 < p.moves.length)
        await page
          .locator(".line span")
          .nth(i + 1)
          .waitFor();
    }
    await page.getByText("Siguiente ejercicio").click();
    await page.getByText("Pista", { exact: true }).click();
    await page.getByText("Ver solución", { exact: true }).click();
    await page.reload();
    await page.getByText("Progreso", { exact: true }).click();
    await page.getByText(/2 intentos · 50/).waitFor();
    await page.getByText("Perfiles", { exact: true }).click();
    await page.locator(".bar").last().click();
    await page.locator(".examples button").first().click();
    await page.waitForSelector(".board");
    console.log("OK", width);
  }
} finally {
  await browser.close();
}
