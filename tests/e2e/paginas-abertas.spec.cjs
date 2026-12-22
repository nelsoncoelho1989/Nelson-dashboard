// Cartões e páginas que abrem: página do treino (cumpri? · tetos da folha Plano · separadores) e tabelas do Progresso.
const { test, expect } = require("@playwright/test");
const { openDashboard, openTab } = require("./helpers.cjs");

const DIA = "2026-12-12";
const X = Array.from({ length: 12 }, (_, i) => i * 40).join(",");
// valores fictícios: 4 km completos, dois deles mais rápidos do que o teto 4:46; 3 com FC média acima de 147
const ACT = { d: DIA, n: "EASY40-R", tipo: "Fácil", km: "4,80", t: "24:00", r: "4:50", gap: "~4:52", fc: 148, fcx: 160, dp: 10, dm: 12, pw: 400, cad: 170, nota: "Bloco acima do teto", z: [10, 40, 30, 20, 0],
  k: [[500, 170, 120, 0, 0, "Aquec.", 130], [1000, 290, 140, 0, 0, "Km 1", 146], [1000, 280, 149, 0, 0, "Km 2", 152], [1000, 279, 152, 0, 0, "Km 3", 156], [1000, 286, 155, 0, 0, "Km 4", 160], [300, 80, 158, 0, 0, "Fim", 160]],
  s: { x: X, a: "10,11,12,11,10,9,8,9,10,11,12,11", p: "340,300,290,285,280,279,281,284,286,288,290,270", g: "340,300,292,285,282,279,283,284,288,288,291,272", h: "110,125,135,140,146,149,151,152,154,155,157,160", c: "160,170,171,170,172,171,170,171,172,170,171,172", w: "350,390,400,402,405,410,404,401,399,400,402,420" } };
const linha = (ritmo = "4:46–4:50/km (teto 4:46)", fc = "travão 147") => ["12/12/2026", "Sáb", "Feito", "EASY40-R", "Rodagem fácil", "4,5", ritmo, fc, "4,8", "00:24:00", "4:50/km", "148", "160", "Acima do prescrito."];

async function abrirTreino(page, { plano = [linha()], ok = false } = {}) {
  await openDashboard(page, { now: "2026-12-12T20:00:00Z", semSessoes: true, plano, dash: { "D.act.12": ACT, "D.execLog": [{ d: DIA, s: "EASY40-R", t: "Detalhe da avaliação", ok }] } });
  await page.locator(`#pane-hoje [data-rlday="${DIA}"]`).first().click();
  return page.locator("#rl-page");
}

test("Página do treino: abre com o cumprimento e conta os km que passaram o teto do Plano", async ({ page }) => {
  const pg = await abrirTreino(page);
  await expect(pg.locator(".rl-ans .q-a")).toHaveText(/^Não/i);
  await expect(pg.locator(".rl-ans .q-p")).toHaveText("Bloco acima do teto");
  await expect(pg.locator(".rl-sec .q-a").first()).toHaveText(/^2 de 4/);
  await expect(pg.locator(".rl-sp.best")).toHaveCount(2);          // só os mais rápidos do que 4:46; 4:46 certo não conta
  await expect(pg.locator(".rl-sp small.hi")).toHaveCount(4);      // FC média acima de 147, incluindo o troço final
  await expect(pg.locator("line.rl-cap")).toHaveCount(2);          // linha do teto no ritmo e na FC
  await expect(pg.locator(".rl-zs")).toContainText("50% do tempo acima de 147");
  expect(await pg.textContent()).not.toContain("NaN");
});

test("Página do treino: sem teto de ritmo, quem marca os km é o teto de FC", async ({ page }) => {
  const pg = await abrirTreino(page, { plano: [linha("muito leve, sem alvo de ritmo", "teto 147")], ok: true });
  await expect(pg.locator(".rl-ans .q-a")).toHaveText(/^Sim/i);
  await expect(pg.locator(".rl-sec .q-a").first()).toHaveText(/^3 de 4/);
  await expect(pg.locator("line.rl-cap")).toHaveCount(1);
});

test("Página do treino: os gráficos secundários ficam em separadores e o «voltar» fecha a página", async ({ page }) => {
  const pg = await abrirTreino(page);
  await expect(pg.locator("[data-rltab]")).toHaveText(["Ajustado", "Potência", "Cadência", "Elevação"]);
  await pg.locator("[data-rltab]", { hasText: "Cadência" }).click();
  await expect(pg.locator("[data-rlpane]:visible")).toHaveCount(1);
  await expect(pg.locator("[data-rlpane]:visible")).toContainText("Cadência média");
  await page.goBack();
  await expect(pg).not.toHaveClass(/\bon\b/);
  await expect(page.locator("#pane-hoje")).toBeVisible();
});

test("Progresso: as tabelas dos cartões continuam visíveis depois de mudar de separador", async ({ page }) => {
  await openDashboard(page, { now: "2026-12-12T20:00:00Z" });
  const pane = await openTab(page, "progresso");
  await page.locator('[data-pgtab="te"]').click();
  await page.locator('[data-pgtab="ev"]').click();
  const card = pane.locator('.pg-tab[data-pgt="ev"] details.pg-card').first();
  await card.locator("summary").first().click();
  await expect(card.locator("table.pg-tab").first()).toBeVisible();
});
