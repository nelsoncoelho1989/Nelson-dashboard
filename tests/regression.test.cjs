const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync("index.html", "utf8");

function between(start, end) {
  const a = html.indexOf(start);
  assert.notEqual(a, -1, `Não encontrei no index.html: ${start}`);
  const b = html.indexOf(end, a);
  assert.notEqual(b, -1, `Não encontrei o limite de ${start}: ${end}`);
  return html.slice(a, b);
}

const helpers = between("const hx = ", "function applyTextosRows(");
const dates = between("const isoOf = ", "const todayISO");
const week = between("function weekOf(", "/* km de uma semana");
const weekKm = between("function weekKm(", "const fmtPace");
const cell = between("const cellTxt = ", "function planoISO(");
const planoDate = between("function planoISO(", "function applyPlanoRows(");
const planoApply = between("function applyPlanoRows(", "/* ===== Provas da folha");

const sandbox = {
  PLAN: [],
  cut: (value, n) => value && value.length > n ? value.slice(0, n) : (value || ""),
  svgIcon: name => name,
};
vm.createContext(sandbox);
vm.runInContext([
  helpers,
  dates,
  week,
  weekKm,
  cell,
  planoDate,
  planoApply,
  "globalThis.api = { hx, hxDeep, unhx, isoOf, weekOf, weekKm, planoISO, applyPlanoRows };"
].join("\n"), sandbox);
const api = sandbox.api;

function cellValue(value) {
  return value == null ? { v: null } : { v: String(value) };
}
function planoRow({ date = "Date(2026,11,12)", day = "Sáb", status, code = "EASY 10K", type = "Fácil", plan = "10", pace = "4:50", hr = "145", real = "9.5", time = "46:00", realPace = "4:51", avgHr = "146", maxHr = "158", note = "" }) {
  const values = [date, day, status, code, type, plan, pace, hr, real, time, realPace, avgHr, maxHr, note];
  return { c: values.map(cellValue) };
}

test("hx escapa os cinco caracteres HTML e unhx recupera o texto", () => {
  const raw = `A&B <C> "D" 'E'`;
  assert.equal(api.hx(raw), "A&amp;B &lt;C&gt; &quot;D&quot; &#39;E&#39;");
  assert.equal(api.unhx(api.hx(raw)), raw);
});

test("hxDeep percorre objetos e listas sem alterar números, booleanos ou null", () => {
  const input = { nome: "<Nelson>", dados: ["A&B", { nota: "'ok'" }], n: 12, ativo: true, vazio: null };
  assert.deepEqual(JSON.parse(JSON.stringify(api.hxDeep(input))), {
    nome: "&lt;Nelson&gt;",
    dados: ["A&amp;B", { nota: "&#39;ok&#39;" }],
    n: 12,
    ativo: true,
    vazio: null
  });
});

test("weekOf devolve segunda a domingo e inclui o domingo na semana que termina nesse dia", () => {
  assert.deepEqual(Array.from(api.weekOf("2026-12-12")), [
    "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"
  ]);
  assert.deepEqual(Array.from(api.weekOf("2026-12-13")), [
    "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"
  ]);
});

test("weekOf mantém a sequência de datas na mudança para a hora de verão em Lisboa", () => {
  assert.deepEqual(Array.from(api.weekOf("2026-03-29")), [
    "2026-03-23", "2026-03-24", "2026-03-25", "2026-03-26", "2026-03-27", "2026-03-28", "2026-03-29"
  ]);
});

test("planoISO interpreta datas do Google Sheets e datas portuguesas", () => {
  assert.equal(api.planoISO({ v: "Date(2026,11,12)", f: "12/12/2026" }), "2026-12-12");
  assert.equal(api.planoISO({ v: "12/12/2026", f: null }), "2026-12-12");
  assert.equal(api.planoISO({ v: null }), null);
});

test("estados de execução distinguem feito, não realizado e planeado", () => {
  sandbox.PLAN.length = 0;
  api.applyPlanoRows([
    planoRow({ status: "Feito (não como prescrito)", code: "Q1", real: "8.2" }),
    planoRow({ date: "Date(2026,11,13)", day: "Dom", status: "Não realizado", code: "Q2", real: "0" }),
    planoRow({ date: "Date(2026,11,14)", day: "Seg", status: "Por fazer", code: "Q3", real: "0" })
  ]);
  assert.deepEqual(Array.from(sandbox.PLAN, x => x.status), ["done", "not_done", "planned"]);
  assert.equal(sandbox.PLAN[0].kmReal, 8.2);
  assert.equal(sandbox.PLAN[1].kmReal, null);
  assert.equal(sandbox.PLAN[2].kmReal, null);
});

test("weekKm soma quilómetros reais apenas dos treinos feitos e planeados de toda a semana", () => {
  sandbox.PLAN.length = 0;
  api.applyPlanoRows([
    planoRow({ date: "Date(2026,10,7)", status: "Feito", code: "A", plan: "10", real: "9" }),
    planoRow({ date: "Date(2026,10,8)", status: "Não feito", code: "B", plan: "8", real: "0" }),
    planoRow({ date: "Date(2026,10,6)", status: "Planeado", code: "C", plan: "6", real: "0" }),
    planoRow({ date: "Date(2026,9,30)", status: "Feito", code: "D", plan: "5", real: "5" })
  ]);
  const result = api.weekKm("2026-11-02");
  assert.equal(result.real, 9);
  assert.equal(result.plan, 24);
  assert.equal(result.has, true);
});

test("longo fácil conta como fácil; longo progressivo ou específico continua qualidade", () => {
  sandbox.PLAN.length = 0;
  api.applyPlanoRows([
    planoRow({ date: "Date(2026,11,26)", status: "Planeado", code: "LR16-FACIL", type: "Longo" }),
    planoRow({ date: "Date(2027,0,24)", status: "Planeado", code: "LR18-PROG-FC", type: "Longo" }),
    planoRow({ date: "Date(2027,1,28)", status: "Planeado", code: "LR20-MEIA-3x3K", type: "Longo específico" }),
  ]);
  assert.deepEqual(Array.from(sandbox.PLAN, x => x.mode), ["FÁCIL", "QUALIDADE", "QUALIDADE"]);
});

test("sessão trocada por descanso sai do alvo da semana e guarda a troca; não feita continua no alvo", () => {
  sandbox.PLAN.length = 0;
  api.applyPlanoRows([
    planoRow({ date: "Date(2026,11,21)", status: "Descanso", code: "REC35", plan: "6", real: null }),
    planoRow({ date: "Date(2026,11,22)", status: "Não feito", code: "EASY45-R", plan: "8.5", real: null }),
    planoRow({ date: "Date(2026,11,23)", status: "Feito", code: "EASY40", plan: "8", real: "8.3" }),
    planoRow({ date: "Date(2026,11,24)", status: "Descanso", code: "DESCANSO", type: "Descanso", plan: "0", real: "0" }),
  ]);
  const k = api.weekKm("2026-12-21");
  assert.equal(k.plan, 16.5);
  assert.equal(k.real, 8.3);
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.PLAN.map(x => x.swap))), [{ code: "REC35", km: 6 }, null, null, null]);
});
