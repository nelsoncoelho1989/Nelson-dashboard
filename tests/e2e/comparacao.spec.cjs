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

test("um fácil mais forte não conta como pior nem melhor só por ter sido mais forte", async ({ page }) => {
  // antes 5:20 a FC 135, agora 4:55 a FC 143, sem voltas: ritmo + 3,2 × (FC − 140) − 8
  const p = await abre(page, [...seis(1, "00:39:20", 143), ...seis(30, "00:42:40", 135)]);
  await expect(p.locator(".q-a")).toHaveText("Igual.");
  await expect(p.locator(".cp-v b")).toHaveText(["4:56", "4:57"]);
  await expect(p.locator(".cp-t td:last-child").nth(1)).toHaveText("~4:57");
});

test("com voltas, aquecimento, strides, subida para casa e o que passa dos 45 minutos ficam de fora", async ({ page }) => {
  const iso = n => dia(n).split("/").reverse().join("-");
  const bom = [[900, 300, 118, 0, 0], [1000, 300, 139.2, 0, 0], [1000, 300, 140, 0, 0]]; // meio aos 7,5 e 12,5 min
  const voltas = {};
  [0, 1, 2, 3, 4, 5].forEach(i => { voltas[iso(1 + i * 3)] = bom; voltas[iso(30 + i * 3)] = bom.concat([[100, 20, 170, 0, 0], [1000, 340, 165, 30, 0], [14000, 4200, 170, 0, 0]]); });
  const { q, solto } = await (async () => {
    await abre(page, [...seis(1, "00:40:00", 134), ...seis(30, "00:40:00", 160)], {});
    return page.evaluate(v => { D.voltas = v; const c = cpHero(28, 28); return { q: [c.a, c.b, c.dir], solto: cpLaps([[1000, 300, 140, 0, 0]]) }; }, voltas);
  })();
  expect(q[0]).toBeCloseTo(q[1], 6);
  expect(q[1]).toBeCloseTo(300 + 2.5 * (139.6 - .16 * -10 - 140), 6);
  expect(q[2]).toBe(0);
  expect(solto).toBeNull();
});

test("o relevo é descontado e os longos só entram quando há voltas", async ({ page }) => {
  await abre(page, [facil(2, "01:20:00", 150, "LR16-FACIL"), ...seis(3, "00:40:00", 140)].map((r, i) => i ? r : Object.assign(r, { 8: "16,5" })));
  const r = await page.evaluate(d => { const sem = cpEasy().some(x => x.d === d); D["act.03"] = { d, k: [[1000, 320, 120, 0, 0, "Km 1"], [1000, 300, 140, 10, 10, "Km 2"], [1000, 300, 140, 0, 0, "Km 3"]] };
    return { sem, com: cpEasy().some(x => x.d === d), rp: cpLaps(D["act.03"].k).rp }; }, dia(2).split("/").reverse().join("-"));
  expect(r.sem).toBe(false);
  expect(r.com).toBe(true);
  expect(r.rp).toBeCloseTo(296, 6); // 10 m a subir e 10 a descer valem 8 s num dos dois km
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
  await p.locator('[data-cpk="2s"]').click();
  await expect(page.locator(".cp [data-cpp]:not([hidden]) .q-q").first()).toHaveText("Estou melhor que há 2 semanas?");
  await expect(page.locator(".cp [data-cpp]:not([hidden]) .cp-r")).toHaveCount(0);
});
