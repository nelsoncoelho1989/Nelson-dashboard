const { test, expect } = require("@playwright/test");
const { openDashboard, openTab, fixtureValue } = require("./helpers.cjs");

// Regra: o gráfico de carga (ACWR por D.daily) só se mostra se o último registo diário tiver
// no máximo 2 dias (hoje, ontem ou anteontem). Com mais, ou com data futura, fica oculto.
const daily = fixtureValue("D.daily");
const last = daily.reduce((a, b) => (b.d > a.d ? b : a));
const ratio = (last.atl / last.ctl).toFixed(2).replace(".", ",");   // valor esperado, calculado da fixture

const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const chartTag = pane => pane.locator(".pg-tag", { hasText: /^ACWR/ });

for (const [age, visible] of [[0, true], [1, true], [2, true], [3, false], [10, false], [-1, false]]) {
  test(`D.daily com ${age} dia(s) de idade: gráfico ACWR ${visible ? "visível" : "oculto"}`, async ({ page }) => {
    const today = addDays(last.d, age);
    await openDashboard(page, { now: today + "T18:30:00" });
    const progresso = await openTab(page, "progresso");
    if (visible) {
      await expect(chartTag(progresso)).toHaveCount(1);
      await expect(chartTag(progresso)).toHaveText("ACWR " + ratio);   // razão do último registo, a 2 casas
    } else {
      await expect(chartTag(progresso)).toHaveCount(0);
      // o rácio antigo não pode aparecer como valor do gráfico de carga
      await expect(progresso.locator(".pg-card", { hasText: "Carga de treino" })).toHaveCount(0);
    }
  });
}
