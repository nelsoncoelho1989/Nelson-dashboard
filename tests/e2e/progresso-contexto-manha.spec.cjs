const { test, expect } = require("@playwright/test");
const { openDashboard, openTab, fixtureValue } = require("./helpers.cjs");

const MORN = fixtureValue("D.morning");
const STALE = { "D.bodyBattery": 94, "D.readiness": 26, "D.acwr": 1.77, "D.recoveryH": 48 };

async function estadoFisiologico(page) {
  const pane = await openTab(page, "progresso");
  const card = pane.locator("details.pg-card").filter({ hasText: "Estado fisiológico" });
  return card.locator("tr").evaluateAll(rows => Object.fromEntries(rows.map(row => {
    const cells = [...row.querySelectorAll("td")].map(td => td.textContent.trim());
    return [cells[0], cells[1]];
  })));
}

const hojeTxt = async page => (await (await openTab(page, "hoje")).textContent()).replace(/\\s+/g, " ");

test("pré-condição: fixture tem relatório da manhã de 12 Dez", () => {
  expect(MORN.asOf).toBe("2026-12-12");
});

test("manhã de hoje: Estado fisiológico usa o relatório de hoje", async ({ page }) => {
  await openDashboard(page, { now: "2026-12-12T18:30:00", semSessoes: true, dash: STALE });
  const fis = await estadoFisiologico(page);
  expect(fis["Prontidão"]).toBe(String(MORN.ready.score));
  expect(fis["Body Battery"]).toBe(String(MORN.bb.wake) + " ao acordar");
  expect(fis["ACWR"]).toBe("1,77");
});

for (const [label, now, morning] of [
  ["relatório antigo", "2026-12-16T09:00:00", { ...MORN, asOf: "2026-12-12" }],
  ["relatório futuro", "2026-12-12T09:00:00", { ...MORN, asOf: "2026-12-16" }]
]) {
  test(`${label}: Estado fisiológico não usa valores soltos`, async ({ page }) => {
    await openDashboard(page, { now, semSessoes: true, dash: { ...STALE, "D.morning": morning } });
    const fis = await estadoFisiologico(page);
    expect(fis["Prontidão"]).toBe("—");
    expect(fis["Body Battery"]).toBe("—");
    expect(fis["ACWR"]).toBe("—");
  });
}

test("sem D.morning: Estado fisiológico não usa valores soltos", async ({ page }) => {
  await openDashboard(page, { now: "2026-12-12T18:30:00", semSessoes: true, dash: { ...STALE, "D.morning": null } });
  const fis = await estadoFisiologico(page);
  expect(fis["Prontidão"]).toBe("—");
  expect(fis["Body Battery"]).toBe("—");
  expect(fis["ACWR"]).toBe("—");
});

test("nota Garmin: só aparece com relatório da manhã de hoje", async ({ page }) => {
  await openDashboard(page, { now: "2026-12-12T18:30:00", semSessoes: true, dash: STALE });
  expect(await hojeTxt(page)).toContain("Garmin pede 48 h de recuperação (readiness 26)");
});

for (const [label, now, morning] of [
  ["antigo", "2026-12-16T09:00:00", { ...MORN, asOf: "2026-12-12" }],
  ["futuro", "2026-12-12T09:00:00", { ...MORN, asOf: "2026-12-16" }],
  ["ausente", "2026-12-12T18:30:00", null]
]) {
  test(`nota Garmin: não aparece com relatório ${label}`, async ({ page }) => {
    await openDashboard(page, { now, semSessoes: true, dash: { ...STALE, "D.morning": morning } });
    expect(await hojeTxt(page)).not.toContain("Garmin pede");
  });
}
