// No telemóvel e no PC, nada pode sair para fora do cartão onde está (31 Dez 2026: o anel da FC de repouso saía no PC).
const { test, expect } = require("@playwright/test");
const { openDashboard, openTab } = require("./helpers.cjs");

for (const width of [360, 701, 1920]) test("nada sai dos cartões a " + width + " px", async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await openDashboard(page, { now: "2026-12-12T18:30:00" });
  for (const tab of ["hoje", "saude"]) {
    const pane = await openTab(page, tab);
    await expect(pane.locator(".x-ring").first()).toBeVisible();
    const fora = await pane.locator(".x-card").evaluateAll(cs => cs.flatMap(c => {
      const r = c.getBoundingClientRect();
      return [...c.querySelectorAll(".x-ring, .x-ringlabel, .x-ctx span, .q-a, .x-mrow b")].filter(e => e.getClientRects().length && e.getBoundingClientRect().right > r.right + 0.5).map(e => e.className + " " + e.textContent.trim().slice(0, 20));
    }));
    expect(fora, tab).toEqual([]);
  }
});
