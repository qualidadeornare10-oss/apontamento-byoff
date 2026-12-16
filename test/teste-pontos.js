// Testa o cálculo do Pontos.gs fora do Apps Script.
// Rodar: docker run --rm --entrypoint node -v "<repo>:/app" -w /app n8nio/n8n:2.47.7 test/teste-pontos.js
var fs = require('fs'), vm = require('vm'), assert = require('assert');
var ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../Pontos.gs', 'utf8'), ctx);

function reg(data, registro, operador, turno) {
  return { data: data, registro: registro, operador: operador, turno: turno || 'Dia' };
}
function calc(regs, extra) {
  var o = { inicio: '2026-12-01', hoje: '2026-12-12', meta: 15, bonusCada: 5, noiteAteHora: 12, apelidos: {}, resgates: [] };
  Object.keys(extra || {}).forEach(function (k) { o[k] = extra[k]; });
  return ctx.calcularPontos_(regs, o);
}
function op(r, nome) { return r.operadores.filter(function (x) { return x.nome === nome; })[0]; }
var n = 0;
function t(nome, fn) { fn(); n++; console.log('ok - ' + nome); }

t('grafias diferentes juntam; 2 lançamentos no mesmo dia = 1 ponto', function () {
  var r = calc([
    reg('2026-12-02', '2026-12-02 15:00', 'João Silva'),
    reg('2026-12-02', '2026-12-02 16:00', '  joao  SILVA '),
    reg('2026-12-03', '2026-12-03 15:00', 'JOAO SILVA.')
  ]);
  assert.strictEqual(r.operadores.length, 1);
  assert.strictEqual(r.operadores[0].diasOk, 2);
  assert.strictEqual(r.operadores[0].grafias.length, 3);
});

t('atrasado não pontua; Noite vale até 12h do dia seguinte', function () {
  var r = calc([
    reg('2026-12-02', '2026-12-03 09:00', 'Ana'),            // dia, atrasado
    reg('2026-12-03', '2026-12-04 06:00', 'Ana', 'Noite'),   // noite, ok
    reg('2026-12-04', '2026-12-05 13:00', 'Ana', 'Noite'),   // noite, atrasado
    reg('2026-11-30', '2026-11-30 10:00', 'Ana')             // antes do início: ignorado
  ]);
  var a = op(r, 'Ana');
  assert.strictEqual(a.diasOk, 1);
  assert.strictEqual(a.atrasados, 2);
});

t('5 dias seguidos = +1 bônus; dia sem lançamento na fábrica não quebra', function () {
  var regs = [];
  ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']
    .forEach(function (d) { regs.push(reg(d, d + ' 14:00', 'Bia')); });
  var r = calc(regs);
  var b = op(r, 'Bia');
  assert.strictEqual(b.diasOk, 10);
  assert.strictEqual(b.bonus, 2);
  assert.strictEqual(b.saldo, 12);
  assert.strictEqual(b.sequencia, 10);
});

t('faltar num dia em que a fábrica lançou quebra a sequência', function () {
  var regs = [];
  ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']
    .forEach(function (d) {
      regs.push(reg(d, d + ' 14:00', 'Bia'));
      if (d !== '2026-12-04') regs.push(reg(d, d + ' 14:00', 'Caio'));
    });
  var c = op(calc(regs), 'Caio');
  assert.strictEqual(c.diasOk, 9);
  assert.strictEqual(c.bonus, 1);   // 12/05..12/11 = 6 seguidos
  assert.strictEqual(c.sequencia, 6);
});

t('hoje sem lançamento ainda não quebra a sequência', function () {
  var regs = [reg('2026-12-10', '2026-12-10 14:00', 'Bia'), reg('2026-12-11', '2026-12-11 14:00', 'Bia'),
              reg('2026-12-12', '2026-12-12 08:00', 'Caio')]; // hoje = 12/12: Caio já lançou, Bia ainda não
  var b = op(calc(regs), 'Bia');
  assert.strictEqual(b.sequencia, 2);
});

t('apelido junta nomes, "ignorar" descarta, resgate desconta do saldo', function () {
  var regs = [];
  for (var d = 1; d <= 12; d++) {
    var s = '2026-12-' + (d < 10 ? '0' + d : d);
    regs.push(reg(s, s + ' 10:00', d % 2 ? 'Zé' : 'José Pereira'));
    regs.push(reg(s, s + ' 10:00', 'teste'));
  }
  var r = calc(regs, {
    apelidos: { 'ze': 'José Pereira', 'teste': 'ignorar' },
    resgates: [{ operador: 'jose pereira', pontos: 10 }]
  });
  assert.strictEqual(r.operadores.length, 1);
  var j = op(r, 'José Pereira');
  assert.strictEqual(j.diasOk, 12);
  assert.strictEqual(j.bonus, 2);
  assert.strictEqual(j.total, 14);
  assert.strictEqual(j.resgatado, 10);
  assert.strictEqual(j.saldo, 4);
  assert.strictEqual(r.nomesNovos.join('|'), 'José Pereira'); // Zé e teste já estavam na aba de nomes
});

t('benefícios disponíveis e progresso', function () {
  var regs = [];
  for (var d = 1; d <= 12; d++) {
    var s = '2026-12-' + (d < 10 ? '0' + d : d);
    regs.push(reg(s, s + ' 10:00', 'Dani'));
  }
  var r = calc(regs, { meta: 5 });
  var x = op(r, 'Dani');
  assert.strictEqual(x.saldo, 14);  // 12 dias + 2 bônus
  assert.strictEqual(x.beneficios, 2);
  assert.strictEqual(x.progresso, 4);
  assert.strictEqual(x.pontosMes, 14);
});

t('nome já listado sem "Nome no programa" não entra de novo', function () {
  var r = calc([reg('2026-12-02', '2026-12-02 10:00', 'Edu'), reg('2026-12-02', '2026-12-02 10:00', 'Fabi')],
               { jaListados: ['edu'] });
  assert.strictEqual(r.nomesNovos.join('|'), 'Fabi');
  assert.strictEqual(r.operadores.length, 2);
});

t('rankingPublico_: acha quem lançou pelo apelido, esconde dados internos, usa cache', function () {
  var memo = {}, leituras = 0;
  ctx.CacheService = { getScriptCache: function () { return {
    get: function (k) { return memo[k] || null; }, put: function (k, v) { memo[k] = v; }, remove: function (k) { delete memo[k]; } }; } };
  ctx.SpreadsheetApp = { getActiveSpreadsheet: function () { return {}; } };
  ctx.Utilities = { formatDate: function () { return '09/12/2026 10:00'; } };
  ctx.TZ = 'America/Sao_Paulo';
  var regs = [reg('2026-12-02', '2026-12-02 10:00', 'Zé'), reg('2026-12-03', '2026-12-03 10:00', 'Ana'),
              reg('2026-12-04', '2026-12-04 10:00', 'Ana'), reg('2026-12-04', '2026-12-04 10:00', 'teste')];
  var apelidos = { 'ze': 'José Pereira', 'teste': 'ignorar' };
  ctx.lerPontos_ = function () { leituras++; return { r: calc(regs, { apelidos: apelidos }), apelidos: apelidos }; };
  var a = ctx.rankingPublico_('ZE');
  assert.strictEqual(a.ops[a.eu].nome, 'José Pereira');
  assert.strictEqual(Object.keys(a.ops[0]).join(','), 'nome,total,saldo,progresso,beneficios,pontosMes,sequencia');
  assert.strictEqual(a.ops.length, 2);
  var b = ctx.rankingPublico_('teste');
  assert.strictEqual(b.eu, -1);
  assert.strictEqual(leituras, 1); // 2ª chamada veio do cache
  assert.strictEqual(ctx.rankingPublico_('ana').ops[ctx.rankingPublico_('ana').eu].nome, 'Ana');
});

t('turno do operador: o mais lançado primeiro', function () {
  var r = calc([
    reg('2026-12-02', '2026-12-02 10:00', 'Gil'),
    reg('2026-12-03', '2026-12-04 02:00', 'Gil', 'Noite'),
    reg('2026-12-04', '2026-12-05 02:00', 'Gil', 'Noite'),
    reg('2026-12-02', '2026-12-02 10:00', 'Hugo')
  ]);
  assert.strictEqual(op(r, 'Gil').turno, 'Noite / Dia');
  assert.strictEqual(op(r, 'Hugo').turno, 'Dia');
});

console.log(n + ' testes passaram');
