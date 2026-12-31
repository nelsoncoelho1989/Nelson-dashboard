const { test, expect } = require("@playwright/test");
const { openDashboard, openTab } = require("./helpers.cjs");

// Semana 7–13 Dez 2026, hoje = sáb 12 às 18:30. Colunas: Data, Dia, Status, Sessao, Tipo, Km alvo, Ritmo, FC, Km real
const PLANO = [
  ["07/12/2026", "Seg", "Feito", "EASY40", "Rodagem fácil", "7", "", "", "7,5"],
  // «Não feito» com Km real preenchido por engano: não pode contar como real
  ["08/12/2026", "Ter", "Não feito", "T-LIM", "Limiar", "10", "", "", "9"],
  ["09/12/2026", "Qua", "Feito (reduzido)", "EASY-STR-R", "Rodagem fácil", "9", "", "", "6"],
  ["10/12/2026", "Qui", "Alterado", "EASY40", "Rodagem fácil", "7", "", "", "5"],
  ["11/12/2026", "Sex", "Descanso", "DESCANSO", "Descanso", "0", "", "", ""],
  ["12/12/2026", "Sáb", "Feito", "SHAKEOUT-147", "Rodagem fácil", "5", "", "", "5,2"],
  ["13/12/2026", "Dom", "Planeado", "PACER-10K-400", "Pacer / Compromisso", "10"],
];
const REAL = 7.5 + 6 + 5 + 5.2;   // Ter (não feito) e Dom (por fazer) não entram
const PLANEADO = 7 + 10 + 9 + 7 + 0 + 5 + 10;
const f1c = n => String(n).replace(".", ",");
const abrir = page => openDashboard(page, { now: "2026-12-12T18:30:00", plano: PLANO, semSessoes: true });

test("estado de cada dia no Plano chega ao estado interno certo", async ({ page }) => {
  await abrir(page);
  const est = await page.evaluate(() => Object.fromEntries(PLAN.filter(x => x.iso >= "2026-12-07" && x.iso <= "2026-12-13").map(x => [x.iso, { s: x.status, r: x.kmReal, p: x.kmPlan }])));
  expect(est["2026-12-07"]).toEqual({ s: "done", r: 7.5, p: 7 });
  expect(est["2026-12-08"]).toEqual({ s: "not_done", r: null, p: 10 });   // continua no histórico, com o planeado, sem km reais
  expect(est["2026-12-09"]).toEqual({ s: "done", r: 6, p: 9 });           // feito (reduzido)
  expect(est["2026-12-10"]).toEqual({ s: "done", r: 5, p: 7 });           // alterado
  expect(est["2026-12-12"]).toEqual({ s: "done", r: 5.2, p: 5 });
  expect(est["2026-12-13"].s).toBe("planned");
  expect(est["2026-12-13"].r).toBeNull();
});

test("Semana › Calendário: feito, não realizado, folga, hoje e por fazer têm marca própria", async ({ page }) => {
  await abrir(page);
  const sem = await openTab(page, "semana");
  const dias = await sem.locator(".x-calday").evaluateAll(els => els.map(e => ({
    marca: e.querySelector("strong").textContent.trim(),
    km: e.querySelectorAll("small")[1].textContent.trim(),
    folga: e.classList.contains("rest"),
    feito: e.classList.contains("done"),
  })));
  expect(dias).toEqual([
    { marca: "✓", km: "7,5 km", folga: false, feito: true },    // Seg feito
    { marca: "!", km: "10 km", folga: false, feito: false },    // Ter não realizado: marca de alerta, sem estilo de feito
    { marca: "✓", km: "6 km", folga: false, feito: true },      // Qua feito (reduzido): mostra o real
    { marca: "✓", km: "5 km", folga: false, feito: true },      // Qui alterado
    { marca: "·", km: "—", folga: true, feito: false },         // Sex descanso
    { marca: "✓", km: "5,2 km", folga: false, feito: true },    // Sáb feito (hoje)
    { marca: "·", km: "10 km", folga: false, feito: false },    // Dom por fazer
  ]);
});

test("Semana: os km reais só somam sessões feitas; o não realizado fica no planeado", async ({ page }) => {
  await abrir(page);
  const sem = await openTab(page, "semana");
  const txt = (await sem.textContent()).replace(/\s+/g, " ");
  expect(txt).toContain(`Feitos${f1c(REAL)}de ${f1c(PLANEADO)} km`);
  // sessões feitas / planeadas (descanso fora do denominador): Seg, Qua, Qui, Sáb de 6
  expect(txt).toMatch(/Sessões\s*4\/6\s*feitas/i);
});

test("Semana › Dia a dia: cada sessão diz o seu estado", async ({ page }) => {
  await abrir(page);
  const sem = await openTab(page, "semana");
  const linhas = await sem.locator("details.tlr").evaluateAll(els => els.map(e => ({
    cod: e.querySelector(".t").textContent.trim().split(/\s+/).pop(),
    estado: e.querySelector(".s").textContent.replace(/\s+/g, " ").trim(),
  })));
  const estado = cod => (linhas.find(l => l.cod === cod) || {}).estado || "";
  expect(estado("T-LIM")).toMatch(/não realizado/);
  expect(estado("T-LIM")).not.toMatch(/\bfeito\b/);
  expect(estado("EASY-STR-R")).toMatch(/\bfeito\b/);
  expect(estado("SHAKEOUT-147")).toMatch(/\bfeito\b/);
  expect(estado("PACER-10K-400")).toMatch(/planeado/);
});

test("Progresso › Hábitos: não realizadas são contadas e listadas, não somem", async ({ page }) => {
  await abrir(page);
  await openTab(page, "progresso");
  const hab = await page.locator('.pg-tab[data-pgt="ha"]').textContent();
  const txt = hab.replace(/\s+/g, " ");
  expect(txt).toMatch(/1 não realizadas/);
  expect(txt).toMatch(/T-LIM\s*não realizado/);
  expect(txt).toMatch(/EASY40\s*✓/);
});

test("Semana › Calendário: o km planeado de um dia soma todas as sessões (planKm)", async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => {
    PLAN.push({ day: "Dom 13", iso: "2026-12-13", code: "EXTRA-FACIL", km: "4", kmPlan: 4, kmReal: null, status: "planned", mode: "FÁCIL", ritmo: "", fc: "", nota: "", detail: {} });
    PLAN.push({ day: "Dom 13", iso: "2026-12-13", code: "EXTRA-QUAL", km: "3", kmPlan: 3, kmReal: null, status: "planned", mode: "QUALIDADE", ritmo: "", fc: "", nota: "", detail: {} });
    renderAll();
  });
  const sem = await openTab(page, "semana");
  const kms = await sem.locator(".x-calday").evaluateAll(els => els.map(e => e.querySelectorAll("small")[1].textContent.trim()));
  expect(kms[6]).toBe("17 km");
  expect(kms[1]).toBe("10 km");   // um dia com uma só sessão não muda
});

test("sessão trocada por descanso: sai do alvo e o dia continua à vista em Hoje e na Semana", async ({ page }) => {
  const plano = PLANO.map(r => r[1] === "Seg" ? ["07/12/2026", "Seg", "Descanso", "REC35", "Rodagem fácil", "6", "", "", ""] : r);
  await openDashboard(page, { now: "2026-12-12T18:30:00", plano, semSessoes: true });
  const hoje = await openTab(page, "hoje");
  await expect(hoje).toContainText("Fora do alvo: REC35 (6 km), trocado por descanso.");
  await expect(hoje.locator(".x-daybar").first().locator("s")).toHaveText("6");
  const sem = await openTab(page, "semana");
  expect((await sem.textContent()).replace(/\s+/g, " ")).toContain(`de ${f1c(PLANEADO - 7)} km`);
  await expect(sem.locator(".x-calday").first()).toContainText("Troca");
  await expect(sem.locator(".x-calday").first().locator("s")).toHaveText("6 km");
  await expect(sem.locator("details.tlr .t").first()).toContainText("REC35 → descanso");
});
