const { test, expect } = require("@playwright/test");
const { openDashboard, openTab } = require("./helpers.cjs");

// Semana 7–13 Dez 2026 (hoje = sáb 12). Colunas: Data, Dia, Status, Sessao, Tipo, Km alvo, Ritmo, FC, Km real
const PLANO = [
  ["07/12/2026", "Seg", "Feito", "EASY40", "Rodagem fácil", "7", "", "", "7,5"],
  ["08/12/2026", "Ter", "Feito", "T-LIM", "Limiar", "10", "", "", "10"],
  ["09/12/2026", "Qua", "Feito", "EASY-STR-R", "Rodagem fácil", "9", "", "", "9,5"],
  ["10/12/2026", "Qui", "Feito", "EASY40", "Rodagem fácil", "7", "", "", "7,6"],
  ["11/12/2026", "Sex", "Feito", "EASY40-R", "Rodagem fácil", "7,5", "", "", "8,4"],
  ["12/12/2026", "Sáb", "Feito", "SHAKEOUT-147", "Rodagem fácil", "5", "", "", "7,8"],
  ["13/12/2026", "Dom", "Planeado", "PACER-10K-400", "Pacer / Compromisso", "10"],
];
const EASY_BASE = 7 + 9 + 7 + 7.5 + 5;      // sessões fáceis
const HARD_BASE = 10 + 10;                  // limiar + pacer
const num = s => parseFloat(s.replace(",", "."));

async function totais(page) {
  const semana = await openTab(page, "semana");
  const txt = (await semana.textContent()).replace(/\s+/g, " ");
  const total = txt.match(/(\d+(?:,\d+)?)\s*\/\s*(\d+(?:,\d+)?)\s*km/);
  const fac = txt.match(/dias fáceis\s*(\d+(?:,\d+)?)\s*km/);
  const forte = txt.match(/qualidade, prova e pacer\s*(\d+(?:,\d+)?)\s*km/);
  expect(total && fac && forte, "a Semana deve mostrar o total planeado e a divisão fácil/forte").toBeTruthy();
  return { plan: num(total[2]), easy: num(fac[1]), hard: num(forte[1]) };
}

test("linha de base: totais planeados batem com a folha Plano", async ({ page }) => {
  await openDashboard(page, { now: "2026-12-12T18:30:00", plano: PLANO });
  expect(await totais(page)).toEqual({ plan: EASY_BASE + HARD_BASE, easy: EASY_BASE, hard: HARD_BASE });
});

test("dia com duas sessões: o planeado soma as duas e cada uma conta na sua categoria", async ({ page }) => {
  await openDashboard(page, { now: "2026-12-12T18:30:00", plano: PLANO });
  // A folha só admite uma linha por dia; a 2.ª sessão é injetada no estado do painel (PLAN) para testar a soma.
  await page.evaluate(() => {
    PLAN.push({ day: "Dom 13", iso: "2026-12-13", code: "EXTRA-FACIL", km: "4", kmPlan: 4, kmReal: null, status: "planned", mode: "FÁCIL", ritmo: "", fc: "", nota: "", detail: {} });
    PLAN.push({ day: "Dom 13", iso: "2026-12-13", code: "EXTRA-QUAL", km: "3", kmPlan: 3, kmReal: null, status: "planned", mode: "QUALIDADE", ritmo: "", fc: "", nota: "", detail: {} });
    renderAll();
  });
  expect(await totais(page)).toEqual({ plan: EASY_BASE + HARD_BASE + 7, easy: EASY_BASE + 4, hard: HARD_BASE + 3 });
});
