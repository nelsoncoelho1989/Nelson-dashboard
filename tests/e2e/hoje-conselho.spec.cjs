// Cartão de hoje: conselho do dia à vista e nota do Plano no detalhe; carimbo com manhã e treino separados.
const { test, expect } = require("@playwright/test");
const { openDashboard } = require("./helpers.cjs");

const NOW = "2026-12-27T10:00:00";
const NOTA = "Nota de teste com histórico (era EASY75, 14 km; alterado a 15 Dez): degrau para uma distância maior e mais texto que passa dos noventa. Segunda frase da nota.";
const PLANO = [
  ["26/12/2026", "Sáb", "Feito", "EASY40-R", "Fácil", "8", "4:46/km", "teto 147", "8", "00:40:00", "5:00/km", "140", "147", ""],
  ["27/12/2026", "Dom", "Planeado", "LR16-FACIL", "Longo", "16", "sem alvo de ritmo", "teto 147", null, null, null, null, null, NOTA],
];
const HOJE = "Domingo 27 Dez, LR16-FACIL: arranca devagar; se as pernas pesarem, fica pelos 14 km.";
const OUTRO = "Terça 29 Dez, SHARP-4x1-RUA: ativação curta.";
const MANHA = { asOf: "2026-12-27", time: "09:08" };
const abre = (page, dash = {}) => openDashboard(page, { now: NOW, semSessoes: true, plano: PLANO, dash: { "D.stampISO": "2026-12-26", "D.stamp": "26 Dez · nota", "D.alerts": [HOJE, OUTRO], ...dash } });
const txt = async l => (await l.textContent()).replace(/\s+/g, " ");

test("conselho do dia no cartão de hoje; a nota do Plano só no detalhe; sem repetir nos avisos", async ({ page }) => {
  await abre(page);
  const card = page.locator("#pane-hoje details.q-plan").first();
  await expect(card.locator("summary .q-adv")).toHaveText("Arranca devagar; se as pernas pesarem, fica pelos 14 km.");
  expect(await txt(card.locator("summary").first())).not.toContain("era EASY75");
  expect(await txt(card.locator(".x-sbody"))).toContain(NOTA);
  const av = page.locator("#pane-hoje .av");
  await expect(av).toHaveCount(1);
  await expect(av).toContainText("SHARP-4x1-RUA");
});

for (const [nome, aviso] of [
  ["outro dia", "Segunda 28 Dez, LR16-FACIL: texto."],
  ["outro mês", "Quarta 27 Jan, LR16-FACIL: texto."],
  ["outra sessão", "Domingo 27 Dez, EASY75: texto."],
  ["sem formato", "Texto livre sem dia."],
]) test("sem conselho que bata certo (" + nome + "): fica a nota cortada e o aviso no sítio", async ({ page }) => {
  await abre(page, { "D.alerts": [aviso] });
  await expect(page.locator("#pane-hoje .q-adv")).toHaveCount(0);
  await expect(page.locator("#pane-hoje details.q-plan summary .x-detail").first()).toContainText("era EASY75");
  await expect(page.locator("#pane-hoje .av")).toHaveCount(1);
});

test("veredicto escrito no aviso: só sai se for igual ao do painel", async ({ page }) => {
  await abre(page, { "D.alerts": ["Domingo 27 Dez, LR16-FACIL: BAIXAR (dois sinais). Fica pelos 8 km."] });   // sem manhã de hoje, o painel não diz BAIXAR
  await expect(page.locator("#pane-hoje .q-adv")).toContainText("BAIXAR (dois sinais)");
});

test("carimbo: manhã de hoje e último treino com datas próprias; avisa só com registo de há 2 dias ou mais", async ({ page }) => {
  await abre(page, { "D.morning": MANHA });
  const s = page.locator("#stamp");
  expect(await txt(s)).toMatch(/^Manhã de hoje 09:08 · último treino 26 Dez/);
  expect(await txt(s)).not.toContain("⚠");
  await abre(page, { "D.morning": MANHA, "D.stampISO": "2026-12-24" });
  expect(await txt(s)).toContain("⚠ registo de há 3 dias");
  await abre(page, { "D.morning": { ...MANHA, asOf: "2026-12-26" } });
  expect(await txt(s)).toContain("⚠ dados de há 1 dia");
});
