const fs = require("node:fs");
const path = require("node:path");

const INDEX = "file://" + path.resolve(__dirname, "../../index.html");
// Fixture sanitizada (valores fictícios): linhas [chave, JSON] da aba Dashboard.
const FIXTURE = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/dashboard.json"), "utf8")).values.filter(r => r.length >= 2);

const gviz = rows => "google.visualization.Query.setResponse(" + JSON.stringify({ status: "ok", table: { rows } }) + ");";
const sheetRow = (...cells) => ({ c: cells.map(v => (v == null ? null : { v: String(v) })) });

/** valor JSON de uma chave da fixture */
function fixtureValue(key) {
  const r = FIXTURE.find(x => x[0] === key);
  if (!r) throw new Error("Chave não existe na fixture: " + key);
  return JSON.parse(r[1]);
}

/**
 * Abre o painel com a folha simulada.
 *  - now: instante fixo (ISO) para new Date()/Date.now()
 *  - dash: substitui/acrescenta chaves da aba Dashboard { "D.alerts": [...] } (valores já como objeto JS)
 *  - semSessoes: ignora as linhas S.* da fixture
 *  - plano: linhas da folha Plano (arrays de 14 células: Data, Dia, Status, Sessao, Tipo, Km alvo, Ritmo alvo, FC alvo, Km real, ...)
 *  - provas, textos: linhas das folhas Provas (7 células) e Textos (3 células)
 */
async function openDashboard(page, { now, dash = {}, plano = [], provas = [], textos = [], semSessoes = false } = {}) {
  // semSessoes: remove as linhas S.<data>.<código> da fixture, para o estado de cada dia vir só do Plano simulado
  const rows = FIXTURE.filter(r => !(r[0] in dash) && !(semSessoes && /^S\./.test(r[0]))).map(r => sheetRow(r[0], r[1]));
  for (const [k, v] of Object.entries(dash)) rows.push(sheetRow(k, JSON.stringify(v)));
  await page.route("**/gviz/tq*", route => {
    const sheet = decodeURIComponent((route.request().url().match(/sheet=([^&]+)/) || [])[1] || "");
    const body = sheet === "Dashboard" ? rows : ({ Plano: plano, Provas: provas, Textos: textos }[sheet] || []).map(r => sheetRow(...r));
    route.fulfill({ status: 200, contentType: "text/plain", body: gviz(body) });
  });
  if (now) await page.clock.setFixedTime(new Date(now));
  await page.goto(INDEX);
  await page.waitForFunction(() => typeof SHEET_STATUS !== "undefined" && /folha/.test(SHEET_STATUS), null, { timeout: 10000 });
}

async function openTab(page, tab) {
  await page.locator(`button[data-tab="${tab}"]`).click();
  return page.locator(`#pane-${tab}`);
}

module.exports = { openDashboard, openTab, fixtureValue, sheetRow };
