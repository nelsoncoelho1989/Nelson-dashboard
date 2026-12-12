const { test, expect } = require("@playwright/test");
const { openDashboard, openTab } = require("./helpers.cjs");

// Texto vindo da folha com apóstrofo, aspas, & e HTML.
const ALERTA = `Aviso de teste: 15' "aspas" & <b>negrito</b> > fim`;

test("texto da folha aparece tal como foi escrito, sem entidades literais nem HTML injetado", async ({ page }) => {
  await openDashboard(page, { now: "2026-12-12T18:30:00", dash: { "D.alerts": [ALERTA] } });

  // 1) o texto legítimo é mostrado exatamente como escrito
  const hoje = await openTab(page, "hoje");
  await expect(hoje).toContainText(ALERTA);
  // 2) o HTML do texto não foi interpretado (nenhum <b> com «negrito» foi criado)
  await expect(hoje.locator("b", { hasText: "negrito" })).toHaveCount(0);

  // 3) em nenhum separador há entidades de escape (&#39; &quot; &amp; &lt; &gt;) visíveis como texto
  //    (cobre também o «Texto do check» da Saúde, onde a fixture tem apóstrofos)
  for (const tab of ["hoje", "semana", "provas", "progresso", "saude"]) {
    await openTab(page, tab);
    const offenders = await page.evaluate(() => {
      const out = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = walker.nextNode());) {
        if (n.parentElement.closest("script,style")) continue;
        const m = n.textContent.match(/.{0,30}(&#39;|&quot;|&amp;|&lt;|&gt;).{0,30}/);
        if (m) out.push(m[0]);
      }
      return out;
    });
    expect(offenders, `entidades literais em ${tab}`).toEqual([]);
  }
});
