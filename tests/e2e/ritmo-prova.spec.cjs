const { test, expect } = require("@playwright/test");
const { openDashboard } = require("./helpers.cjs");

const linha = (tipo, sessao, ritmo) => ["31/12/2026", "Qui", "Planeado", sessao, tipo, "10", ritmo, "", "", "", "", "", "", ""];
const cartao = async (page, tipo, sessao, ritmo) => {
  await openDashboard(page, { now: "2026-12-31T09:00:00", semSessoes: true, plano: [linha(tipo, sessao, ritmo)] });
  return page.locator("#pane-hoje details.x-sess").first();
};

for (const [ritmo, alvo] of [
  ["alvo 40:30 (ensaio): km 1 a 4:10–4:15", "40:30"],
  ["km 1 a 4:10–4:15 · alvo 40:30 (teto)", "40:30"],
  ["meta 39:35 (3:57,5/km): km 1–2 a 3:58–4:00", "39:35"],
  ["meta 1:27:00", "1:27:00"],
]) test(`prova: o tempo total não é lido como ritmo (${ritmo})`, async ({ page }) => {
  const c = await cartao(page, "Prova B", "PROVA DE TESTE", ritmo);
  const cel = c.locator(".x-mrow > div").nth(1);
  await expect(cel.locator("small")).toHaveText("Alvo");
  await expect(cel.locator("b")).toHaveText(alvo);
  await expect(c.locator(".x-gt b").first()).toHaveText(alvo);
});

for (const [tipo, sessao, ritmo, esperado] of [
  ["Prova B", "PROVA DE TESTE", "km 1 a 4:10–4:15, soltar no topo", "4:10–4:15/km"],
  ["Prova B", "PROVA DE TESTE", "alvo 4:05/km", "4:05/km"],
  ["Pacer / Compromisso", "PACER-10K-430", "meta 45:00, 4:30/km de média", "4:30/km"],
  ["Rodagem fácil", "EASY40-R", "4:46–4:50/km (teto 4:46)", "4:46–4:50/km"],
]) test(`ritmo por km continua a aparecer (${sessao}: ${ritmo})`, async ({ page }) => {
  const c = await cartao(page, tipo, sessao, ritmo);
  await expect(c.locator(".x-mrow > div", { hasText: "Ritmo" }).locator("b")).toHaveText(esperado);
});
