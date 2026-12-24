// Progresso › "Estou melhor que há…": janelas móveis, ritmo à mesma FC e pares do mesmo teste/prova. Dados fictícios.
const { test, expect } = require("@playwright/test");
const { openDashboard, openTab, fixtureValue } = require("./helpers.cjs");

const NOW = "2027-02-20T12:00:00";
const dia = n => { const d = new Date("2027-02-20T12:00:00Z"); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10).split("-").reverse().join("/"); };
// 8 km em "t" com FC "fc", há n dias
const facil = (n, t, fc, code = "EASY40-R", st = "Feito") => [dia(n), "", st, code, "Rodagem fácil", "8", "", "", "8,0", t, "", String(fc), "160", ""];
const abre = async (page, plano, extra = {}) => {
  const P = Object.assign({}, fixtureValue("D.progress"), { testeA: [], calib: [] }, extra);
  await openDashboard(page, { now: NOW, plano, semSessoes: true, dash: { "D.progress": P, "D.raceLog": [] } });
  await openTab(page, "progresso");
  return page.locator(".cp [data-cpp]:not([hidden])");
};
const seis = (n0, t, fc) => [0, 1, 2, 3, 4, 5].map(i => facil(n0 + i * 3, t, fc));

test("treinos na mesma reta de FC dão o mesmo ritmo a FC 140, mesmo corridos mais depressa", async ({ page }) => {
  // antes 5:20 a FC 135, agora 4:48 a FC 143: com FC = 60 + k·v é a mesma forma
  const p = await abre(page, [...seis(1, "00:38:24", 143), ...seis(30, "00:42:40", 135)]);
  await expect(p.locator(".q-a")).toHaveText("Igual.");
  await expect(p.locator(".cp-v b")).toHaveText(["5:00", "4:59"]);
});

test("menos FC ao mesmo ritmo é evolução; a mais FC é pior", async ({ page }) => {
  let p = await abre(page, [...seis(1, "00:40:00", 134), ...seis(30, "00:40:00", 142)]);
  await expect(p.locator(".q-a")).toHaveText("Sim.");
  await page.unrouteAll();
  p = await abre(page, [...seis(1, "00:40:00", 142), ...seis(30, "00:40:00", 134)]);
  await expect(p.locator(".q-a")).toHaveText("Não, pior.");
});

test("passadeira, treinos por fazer e poucos dados não entram na conta", async ({ page }) => {
  const p = await abre(page, [...seis(1, "00:40:00", 140), facil(30, "00:40:00", 140), facil(32, "00:40:00", 120, "EASY40-PASSADEIRA"), facil(34, "00:40:00", 120, "EASY40", "Não feito")]);
  await expect(p.locator(".q-a")).toHaveText("Sem dados.");
  await expect(p).toContainText("1 antes, 6 agora");
});

test("Teste A só conta a partir de 15 s/km e o período escolhido muda a comparação", async ({ page }) => {
  const A = pace => ({ testeA: [{ d: "2027-01-18", pace: 300, hr: "~138" }, { d: "2027-02-15", pace, hr: "~138" }] });
  let p = await abre(page, [], A(290));
  await expect(p.locator(".cp-r .cp-e")).toHaveText("Igual");
  await page.unrouteAll();
  p = await abre(page, [], A(284));
  await expect(p.locator(".cp-r .cp-e")).toHaveText("−16 s/km");
  await expect(p.locator(".q-a")).toHaveText("Sim.");
  await p.locator('[data-cpk="1s"]').click();
  await expect(page.locator(".cp [data-cpp]:not([hidden]) .q-q").first()).toHaveText("Estou melhor que há 1 semana?");
  await expect(page.locator(".cp [data-cpp]:not([hidden]) .cp-r")).toHaveCount(0);
});
