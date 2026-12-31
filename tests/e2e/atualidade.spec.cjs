const { test, expect } = require("@playwright/test");
const { openDashboard, openTab, fixtureValue } = require("./helpers.cjs");

// A fixture tem D.morning.asOf = 2026-12-12 e D.daily até 2026-12-12 (ver fixture). O relógio fixo decide a idade dos dados.
const MORN = fixtureValue("D.morning");
const DAILY_LAST = fixtureValue("D.daily").map(x => x.d).sort().pop();
const TABS = ["hoje", "semana", "progresso", "provas", "saude"];

async function semErros(page, fn) {
  const erros = [];
  page.on("pageerror", e => erros.push(e.message));
  await fn();
  for (const t of TABS) await openTab(page, t);
  expect(erros, "nenhum erro de JavaScript em nenhum separador").toEqual([]);
}
const hojeTxt = async page => (await (await openTab(page, "hoje")).textContent()).replace(/\s+/g, " ");

test("pré-condição: a fixture tem a manhã e a carga de 12 Dez", () => {
  expect(MORN.asOf).toBe("2026-12-12");
  expect(DAILY_LAST).toBe("2026-12-12");
});

test("manhã de hoje: o painel decide pelos sinais e mostra confiança", async ({ page }) => {
  await semErros(page, () => openDashboard(page, { now: "2026-12-12T18:30:00", semSessoes: true }));
  const t = await hojeTxt(page);
  expect(t).not.toMatch(/Sem dados de hoje/i);
  expect(t).toMatch(/3 de 3 sinais/);
});

for (const [rotulo, now] of [["dados de há 4 dias", "2026-12-16T09:00:00"], ["dados de uma data futura (hoje antes da manhã guardada)", "2026-12-07T09:00:00"]]) {
  test(`${rotulo}: sem veredicto, 0 sinais, confiança baixa, e a Saúde não mostra valores antigos como de hoje`, async ({ page }) => {
    await semErros(page, () => openDashboard(page, { now, semSessoes: true }));
    const t = await hojeTxt(page);
    expect(t).toMatch(/Sem dados de hoje/i);
    expect(t).toMatch(/0 de 3 sinais/);
    expect(t).toMatch(/Baixa/);
    const s = (await (await openTab(page, "saude")).textContent()).replace(/\s+/g, " ");
    // os três sinais que decidem aparecem como "—", não com a HRV / sono / FC de outro dia
    expect(s).toMatch(/Os 3 sinais.*—\s*ms.*—\s*sono.*—\s*bpm/i);
  });
}

test("dados ausentes (sem D.morning, D.daily nem D.progress): sem erros e com mensagens de vazio", async ({ page }) => {
  await semErros(page, () => openDashboard(page, { now: "2026-12-12T18:30:00", semSessoes: true, dash: { "D.daily": [], "D.morning": null, "D.progress": null } }));
  expect(await hojeTxt(page)).toMatch(/Sem dados de hoje/i);
  const p = (await (await openTab(page, "progresso")).textContent()).replace(/\s+/g, " ");
  expect(p).toMatch(/Sem dados de progresso/);
});

// Sem manhã de hoje na folha; com ela, a regra está em hoje-conselho.spec.cjs.
test("carimbo: avisa a partir de 1 dia de atraso, não avisa no próprio dia nem com data futura", async ({ page }) => {
  const carimbo = async stampISO => {
    await openDashboard(page, { now: "2026-12-12T18:30:00", semSessoes: true, dash: { "D.stampISO": stampISO, "D.morning": null } });
    return (await page.locator("#stamp").textContent()).replace(/\s+/g, " ");
  };
  expect(await carimbo("2026-12-12")).not.toMatch(/dados de há/);
  expect(await carimbo("2026-12-11")).toMatch(/dados de há 1 dia\b/);
  expect(await carimbo("2026-12-09")).toMatch(/dados de há 3 dias/);
  expect(await carimbo("2026-12-20")).not.toMatch(/dados de há/);
});

// A folha real escreve D.stampISO com hora ("2026-12-12T12:40"): o aviso tem de funcionar com esse formato.
test("carimbo: D.stampISO com hora também avisa quando os dados são antigos", async ({ page }) => {
  const carimbo = async stampISO => {
    await openDashboard(page, { now: "2026-12-12T18:30:00", semSessoes: true, dash: { "D.stampISO": stampISO, "D.morning": null } });
    return (await page.locator("#stamp").textContent()).replace(/\s+/g, " ");
  };
  expect(await carimbo("2026-12-12T12:40")).not.toMatch(/dados de há/);
  expect(await carimbo("2026-12-11T12:40")).toMatch(/dados de há 1 dia\b/);
  expect(await carimbo("2026-12-09T12:40")).toMatch(/dados de há 3 dias/);
  expect(await carimbo("2026-12-20T12:40")).not.toMatch(/dados de há/);
});
