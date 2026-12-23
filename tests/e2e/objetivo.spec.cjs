const { test, expect } = require("@playwright/test");
const { openDashboard, openTab } = require("./helpers.cjs");

const PROVAS = [
  ["16/01/2027", "Nacional de teste", "10 km", "plano", "Prova A", "", "Partida 15h26 · meta 39:35 (3:57,5/km, VDOT 52,6); extra 39:19"],
  ["31/01/2027", "Prova B de teste", "17 km", "relevo", "Prova B", "", "meta 1:17:00"],
  ["14/03/2027", "Meia de teste", "21,1 km", "plana", "Prova A", "", "INSCRITO"],
];
const PREP = { "D.prep": { race: "Meia de teste", date: "2027-03-14", goal: "sub-1:27", pace: "4:07", vdotGoal: 53 } };

async function objetivo(page, opts) {
  await openDashboard(page, { dash: PREP, provas: PROVAS, ...opts });
  const provas = await openTab(page, "provas");
  await provas.locator('[data-pvtab="ob"]').click();
  return provas.locator('[data-pvt="ob"]');
}

test("Objetivo mostra as provas A da folha por data, com a meta da Observação", async ({ page }) => {
  const ob = await objetivo(page, { now: "2026-12-22T09:00:00" });
  const heroes = ob.locator(".og-hero");
  await expect(heroes).toHaveCount(2);
  await expect(heroes.nth(0)).toContainText("Nacional de teste");
  await expect(heroes.nth(0)).toContainText("39:35");
  await expect(heroes.nth(0)).toContainText("3:57,5/km");
  await expect(heroes.nth(1)).toContainText("Meia de teste");
  await expect(heroes.nth(1)).toContainText("sub-1:27");
});

test("depois da prova A, o Objetivo passa para a seguinte", async ({ page }) => {
  const ob = await objetivo(page, { now: "2027-01-17T09:00:00" });
  await expect(ob.locator(".og-hero")).toHaveCount(1);
  await expect(ob.locator(".og-hero")).toContainText("Meia de teste");
});

test("sem a folha Provas, fica a prova de D.prep", async ({ page }) => {
  const ob = await objetivo(page, { now: "2026-12-22T09:00:00", provas: [], dash: { ...PREP, "D.races": [] } });
  await expect(ob.locator(".og-hero")).toHaveCount(1);
  await expect(ob.locator(".og-hero")).toContainText("sub-1:27");
});

test("os textos por distância vêm da aba Textos", async ({ page }) => {
  const ob = await objetivo(page, { now: "2026-12-22T09:00:00", textos: [["Objetivo · por distância", "5 km", "sub-19 | Texto <b>da</b> folha"]] });
  await expect(ob.locator(".og-r")).toHaveCount(1);
  await expect(ob.locator(".og-r .t")).toHaveText("sub-19");
  const nota = ob.locator(".og-d > .s");
  await expect(nota).toBeHidden(); // a explicação abre a um toque
  await ob.locator(".og-d > summary").click();
  await expect(nota).toBeVisible();
  await expect(nota).toHaveText("Texto <b>da</b> folha");
});

test("o gráfico do VDOT aceita duas provas com o mesmo tempo em dias diferentes", async ({ page }) => {
  const hist = [["Santo António 7 Jun", "40:05", 51.8], ["Volkswagen 25 Out", "39:46", 52.3], ["GP Natal 20 Dez", "40:05", 51.8]];
  await openDashboard(page, { now: "2026-12-22T09:00:00", dash: { "D.progress": { vdot: { official: 52.3, hist } } } });
  const xs = await page.evaluate(() => raceTrendData().map(d => d.x));
  expect(xs.filter(x => x === "7 Jun")).toHaveLength(1);
  expect(xs.filter(x => x === "25 Out")).toHaveLength(1);
  expect(xs.at(-1)).toBe("20 Dez");
});
