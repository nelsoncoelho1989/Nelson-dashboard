# Testes de regressão do RUNNING OS

Os testes usam o Node.js nativo (sem dependências externas) e executam as funções reais extraídas de `index.html`.

## Executar localmente

```bash
TZ=Europe/Lisbon node --test tests/regression.test.cjs
```

A GitHub Actions executa os mesmos testes em cada push e pull request.

Os testes cobrem escaping HTML, datas do Google Sheets, semanas ISO (incluindo a mudança de hora em Lisboa), estados de execução e agregação de quilómetros semanais.
