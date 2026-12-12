const { test, expect } = require("@playwright/test");
const { openDashboard, openTab, fixtureValue } = require("./helpers.cjs");

// ACWR, Bateria, Prontidão e Recuperar são contexto da manhã: só se mostram como atuais se D.morning for de hoje.
const MORN = fixtureValue("D.morning");
const OVR = { "D.recoveryH": 6, "D.acwr": 0.67, "D.bodyBattery": 88, "D.readiness": 71 };   // valores soltos (sem data) que não podem aparecer como de hoje
const ROTULOS = ["ACWR", "Bateria", "Prontidão", "Recuperar"];

async function contextoHoje(page) {
  const hoje = await openTab(page, "hoje");
  const m = await hoje.locator(".x-ctx span").evaluateAll(els => Object.fromEntries(els.map(e => [e.firstChild.textContent.trim(), e.querySelector("b").textContent.trim()])));
  return ROTULOS.map(r => m[r]);
}
async function contextoSaude(page) {
  const saude = await openTab(page, "saude");
  const m = await saude.locator(".x-listrow").evaluateAll(els => Object.fromEntries(els.map(e => [e.querySelector("b").textContent.trim(), e.lastElementChild.textContent.trim()])));
  return [m["ACWR"], m["Recuperação Garmin"]];
}

test("pré-condição: a fixture tem D.morning de 12 Dez", () => expect(MORN.asOf).toBe("2026-12-12"));

test("D.morning de hoje: os quatro indicadores aparecem com valor", async ({ page }) => {
  await openDashboard(page, { now: "2026-12-12T18:30:00", semSessoes: true, dash: OVR });
  const [acwr, bat, pront, rec] = await contextoHoje(page);
  expect(acwr).toBe("0,67");
  expect(bat).toMatch(/^\d+$/);
  expect(pront).toMatch(/^\d+$/);
  expect(rec).toBe("6 h");
  expect(await contextoSaude(page)).toEqual(["0,67", "6 h"]);
});

for (const [rotulo, now] of [["dados de há 4 dias", "2026-12-16T09:00:00"], ["D.morning de data futura", "2026-12-07T09:00:00"]]) {
  test(`${rotulo}: os quatro indicadores mostram «—», no Hoje e na Saúde`, async ({ page }) => {
    await openDashboard(page, { now, semSessoes: true, dash: OVR });
    expect(await contextoHoje(page)).toEqual(["—", "—", "—", "—"]);
    expect(await contextoSaude(page)).toEqual(["—", "—"]);
  });
}

test("sem D.morning: os quatro indicadores mostram «—»", async ({ page }) => {
  await openDashboard(page, { now: "2026-12-12T18:30:00", semSessoes: true, dash: { ...OVR, "D.morning": null } });
  expect(await contextoHoje(page)).toEqual(["—", "—", "—", "—"]);
  expect(await contextoSaude(page)).toEqual(["—", "—"]);
});

// Saúde: Bateria (Body Battery) e Prontidão aparecem só no relatório da manhã (D.morning), nunca dos valores soltos D.bodyBattery / D.readiness.
// Esses valores soltos recebem números que não existem no resto da fixture, para se notar se aparecerem.
const SOLTOS = { "D.bodyBattery": 94, "D.readiness": 26 };
const saudeTxt = async page => (await (await openTab(page, "saude")).textContent()).replace(/\s+/g, " ");
const temNumero = (txt, n) => new RegExp(`(^|[^\\d,.])${n}([^\\d,.]|$)`).test(txt);

test("Saúde, manhã de hoje: Bateria e Prontidão vêm do relatório da manhã", async ({ page }) => {
  await openDashboard(page, { now: "2026-12-12T18:30:00", semSessoes: true, dash: SOLTOS });
  const t = await saudeTxt(page);
  expect(temNumero(t, MORN.bb.wake), "Body Battery ao acordar do D.morning").toBe(true);
  expect(temNumero(t, MORN.ready.score), "Prontidão do D.morning").toBe(true);
  expect(temNumero(t, 94) || temNumero(t, 26), "valores soltos não aparecem").toBe(false);
});

test("Saúde, manhã antiga ou futura: o relatório antigo vem datado e sem valores soltos", async ({ page }) => {
  for (const now of ["2026-12-16T09:00:00", "2026-12-07T09:00:00"]) {
    await openDashboard(page, { now, semSessoes: true, dash: SOLTOS });
    const t = await saudeTxt(page);
    expect(t, now).toMatch(/Relatório de 12\/12: o check matinal de hoje ainda não correu ou falhou/);
    expect(temNumero(t, 94) || temNumero(t, 26), `${now}: valores soltos não aparecem`).toBe(false);
  }
});

test("Saúde, sem D.morning: sem relatório e sem Bateria nem Prontidão", async ({ page }) => {
  await openDashboard(page, { now: "2026-12-12T18:30:00", semSessoes: true, dash: { ...SOLTOS, "D.morning": null } });
  const t = await saudeTxt(page);
  expect(t).toMatch(/Sem relatório da manhã/);
  expect(temNumero(t, 94) || temNumero(t, 26)).toBe(false);
  expect(temNumero(t, MORN.bb.wake)).toBe(false);
  expect(temNumero(t, MORN.ready.score), "Prontidão do relatório não aparece sem D.morning").toBe(false);
});
