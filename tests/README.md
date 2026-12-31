# Testes do painel

O site é estático; esta pasta é só de desenvolvimento (a Vercel serve o `index.html` na raiz).

## Fase 1 — lógica pura (Node, sem dependências)
```bash
TZ=Europe/Lisbon node --test tests/regression.test.cjs     # a partir da raiz do repositório
```
Extrai funções reais do `index.html` (escape, datas, semanas ISO, estados, km semanais).

## Fase 2 — browser (Playwright, 3 specs)
```bash
cd tests && npm ci && npx playwright install chromium && npx playwright test
```
O `index.html` abre por `file://`; a folha Google é simulada com `tests/e2e/fixtures/dashboard.json` (**fixture sanitizada, valores fictícios**; nunca pôr aqui dados reais do Dashboard). A data é fixada com `page.clock`.

| Spec | Regra testada |
|---|---|
| `escaping.spec.cjs` | texto da folha com `'`, `"`, `&`, `<` aparece tal como escrito, sem HTML injetado e sem entidades (`&#39;` …) em nenhum separador |
| `acwr-validade.spec.cjs` | o gráfico de carga só aparece se o último registo de `D.daily` tiver 0–2 dias; mostra o rácio atl/ctl do último registo a 2 casas; com 3+ dias ou data futura fica oculto |
| `soma-sessoes.spec.cjs` | o planeado semanal, a divisão fácil/forte e o total diário em Hoje (barras «Semana até agora») somam todas as sessões do dia |
| `estados.spec.cjs` | Feito, Feito (reduzido), Alterado, Descanso, Não feito e Por fazer no calendário, no «Dia a dia», no Hábitos e no estado interno; não realizadas não somam km reais e continuam no planeado; sessões trocadas por descanso saem do planeado e continuam à vista; `planKm` |
| `contexto-manha.spec.cjs` | ACWR, Bateria, Prontidão e Recuperar (Hoje e Saúde) só mostram valor com D.morning de hoje; senão «—» |
| `progresso-contexto-manha.spec.cjs` | Estado fisiológico (Prontidão, Body Battery, ACWR) e nota «Garmin pede N h» só usam contexto da manhã de hoje; relatórios antigos, futuros ou ausentes não reutilizam valores soltos |
| `atualidade.spec.cjs` | dados de hoje, antigos (4 dias), futuros e ausentes por separador; carimbo «dados de há N dias»; sem erros de JavaScript |
| `ritmo-prova.spec.cjs` | um tempo total no Ritmo alvo («alvo 40:30», «meta 39:35») aparece como Alvo nas provas e nunca é lido como ritmo («0:30/km») |

Não se testam dimensões nem alinhamentos. O spec das somas lê os totais da Semana por texto («dias fáceis … km», «qualidade, prova e pacer … km»): se esses rótulos mudarem, atualiza as expressões em `soma-sessoes.spec.cjs`.
