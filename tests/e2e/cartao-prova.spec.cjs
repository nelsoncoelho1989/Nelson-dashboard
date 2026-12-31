// Cartão de hoje em dia de prova: aberto, mostra só o que o cartão fechado não disse.
const { test, expect } = require("@playwright/test");
const { openDashboard } = require("./helpers.cjs");

const RITMO = "km 1 a 4:10–4:15, soltar no topo · alvo 40:30 (teto)";
const NOTA = "Classe B. Nota longa do Plano com o porquê da prova, a referência do ano passado e mais texto para passar dos noventa caracteres.";
const PLANO = [["31/12/2026", "Qui", "Planeado", "PROVA DA CIDADE", "Prova B", "10", RITMO, "por esforço", "", "", "", "", "", NOTA]];
const PROVAS = [
  ["31/12/2026", "Prova da Cidade", "10 km", "-", "Prova B", "Ensaio.", "INSCRITO · dorsal 123 · bloco Sub45 (partida) · partida 18h00, Praça Central; portas fecham às 18h00 · alvo 40:30 · PacePro: 4:13 / 4:22 / 3:51 / 3:58 (4 km) · referência 2025: 42:19 · levantar o dorsal: 31 Dez 10h00–16h00, Pavilhão · água ao km 5"],
  ["10/01/2027", "Pacer · Outra Prova", "pacer 5:30/km", "-", "Compromisso (C)", "", "partida 10h00, Praia"],
];
const AVISO = "Quinta 31 Dez, Prova da Cidade: corre como ensaio; 40:30 é teto.";
const abre = async (page, provas = PROVAS) => {
  await openDashboard(page, { now: "2026-12-31T09:00:00", semSessoes: true, plano: PLANO, provas, dash: { "D.alerts": [AVISO] } });
  return page.locator("#pane-hoje details.q-plan").first();
};

test("aberto: plano, dorsal e partida, sem repetir alvo, conselho nem nota", async ({ page }) => {
  const c = await abre(page);
  await expect(c.locator(".x-mrow > div")).toHaveText([/10km.*Distância/, /40:30.*Alvo/, /18h00.*Partida/]);
  await c.locator("summary").first().click();
  const b = c.locator(".x-sbody");
  await expect(b.locator(".rx-g > div")).toHaveText(["Em 202542:19", "Dorsal123", "BlocoSub45"]);
  await expect(b.locator(".cs-c")).toHaveCount(4);
  await expect(b.locator(".rx-l > div")).toHaveText(["PartidaPraça Central; portas fecham às 18h00", "Dorsal31 Dez 10h00–16h00, Pavilhão", "ÁguaAo km 5"]);
  const vis = await b.innerText();
  for (const t of ["40:30", "Corre como ensaio", "Nota longa"]) expect(vis).not.toContain(t);
  await b.locator("details.nt > summary").click();
  await expect(b).toContainText(NOTA);
  await expect(b).toContainText(RITMO);
});

test("a prova de hoje não se repete em «próxima prova»", async ({ page }) => {
  await abre(page);
  await expect(page.locator("#pane-hoje .x-racehero")).toContainText("Outra Prova");
});

test("sem dados na folha Provas, o cartão aberto fica como antes", async ({ page }) => {
  const c = await abre(page, [["31/12/2026", "Prova da Cidade", "10 km", "-", "Prova B", "", ""]]);
  await expect(c.locator(".x-gts")).toHaveCount(1);
  await expect(c.locator(".x-sbody")).toContainText(NOTA);
});
