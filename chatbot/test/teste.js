// Testes do núcleo do chatbot. Rode: node chatbot/test/teste.js
var assert = require('assert');
var n = require('../src/nucleo.js');
var dados = require('./dados-exemplo.js');

var HOJE = '2026-11-17'; // terça
var falhas = 0, ok = 0;
function t(nome, fn) {
  try { fn(); ok++; } catch (e) { falhas++; console.error('✗ ' + nome + '\n  ' + e.message); }
}
function cmd(txt) { return n.interpretar(txt, HOJE); }

// ---- interpretação --------------------------------------------------------
t('hoje', function () { var c = cmd('hoje'); assert.deepStrictEqual([c.tipo, c.ini, c.fim, c.setor], ['resumo', HOJE, HOJE, null]); });
t('barra e maiúsculas', function () { assert.strictEqual(cmd('/HOJE').ini, HOJE); });
t('ontem', function () { var c = cmd('ontem'); assert.strictEqual(c.ini, '2026-11-16'); assert.strictEqual(c.fim, '2026-11-16'); });
t('semana', function () { var c = cmd('semana'); assert.deepStrictEqual([c.ini, c.fim], ['2026-11-16', HOJE]); assert.ok(/Semana 47/.test(c.rotulo)); });
t('semana passada', function () { var c = cmd('semana passada'); assert.deepStrictEqual([c.ini, c.fim], ['2026-11-09', '2026-11-15']); });
t('mês com acento', function () { var c = cmd('mês'); assert.deepStrictEqual([c.ini, c.fim], ['2026-11-01', HOJE]); });
t('mes passado', function () { var c = cmd('mes passado'); assert.deepStrictEqual([c.ini, c.fim], ['2026-10-01', '2026-10-31']); });
t('mes passado em janeiro', function () { var c = n.interpretar('mes passado', '2027-01-10'); assert.deepStrictEqual([c.ini, c.fim], ['2026-12-01', '2026-12-31']); });
t('data dd/mm', function () { var c = cmd('13/11'); assert.deepStrictEqual([c.ini, c.fim], ['2026-11-13', '2026-11-13']); });
t('data sem ano no futuro vira ano anterior', function () { assert.strictEqual(n.interpretar('28/12', '2027-01-05').ini, '2026-12-28'); });
t('data inválida', function () { assert.strictEqual(cmd('31/02').tipo, 'erro'); });
t('período', function () { var c = cmd('10/11 a 16/11'); assert.deepStrictEqual([c.ini, c.fim], ['2026-11-10', '2026-11-16']); });
t('período invertido', function () { var c = cmd('16/11/2026 - 10/11/2026'); assert.deepStrictEqual([c.ini, c.fim], ['2026-11-10', '2026-11-16']); });
t('período grande demais', function () { assert.strictEqual(cmd('01/01/2026 a 16/11/2026').tipo, 'erro'); });
t('data futura', function () { assert.strictEqual(cmd('18/11/2026').tipo, 'erro'); });
t('setor', function () { var c = cmd('semana ibotic'); assert.strictEqual(c.setor, 'ibotic'); assert.strictEqual(c.ini, '2026-11-16'); });
t('setor sozinho = hoje', function () { var c = cmd('polimento'); assert.deepStrictEqual([c.ini, c.setor], [HOJE, 'polimento']); });
t('madeirado uv ganha de uv', function () { assert.strictEqual(cmd('ontem madeirado uv').setor, 'madeirado-uv'); });
t('uv', function () { assert.strictEqual(cmd('hoje uv').setor, 'madeirado-uv'); });
t('colorido', function () { assert.strictEqual(cmd('Madeirado Colorido semana').setor, 'madeirado-colorido'); });
t('uv 1 e uv 2', function () {
  assert.strictEqual(cmd('hoje uv 1').setor, 'madeirado-uv');
  assert.strictEqual(cmd('semana UV2').setor, 'madeirado-colorido');
  var c = cmd('uv 2 semana passada');
  assert.deepStrictEqual([c.setor, c.ini], ['madeirado-colorido', '2026-11-09']);
});
t('uv antes de uma data não come o dia', function () {
  var c = cmd('uv 10/11');
  assert.deepStrictEqual([c.setor, c.ini], ['madeirado-uv', '2026-11-10']);
});
t('defeitos', function () { var c = cmd('defeitos semana'); assert.deepStrictEqual([c.tipo, c.ini], ['defeitos', '2026-11-16']); });
t('pendentes', function () { var c = cmd('pendentes'); assert.deepStrictEqual([c.tipo, c.ini], ['pendentes', HOJE]); });
t('pendentes ontem', function () { assert.strictEqual(cmd('faltando ontem').ini, '2026-11-16'); });
t('ajuda', function () { assert.strictEqual(cmd('ajuda').tipo, 'ajuda'); assert.strictEqual(cmd('bom dia').tipo, 'ajuda'); });
t('não entendi', function () { var c = cmd('qual a previsão do tempo'); assert.strictEqual(c.tipo, 'ajuda'); assert.ok(c.naoEntendi); });
t('rótulos curtos', function () {
  assert.strictEqual(cmd('hoje').rotulo, 'ter, 17/11');
  assert.strictEqual(cmd('semana').rotulo, 'Semana 47 · 16/11 a 17/11');
  assert.strictEqual(cmd('mes').rotulo, 'Novembro · 01/11 a 17/11');
  assert.strictEqual(n.interpretar('28/12', '2027-01-05').rotulo, 'seg, 28/12/2026');
});

// ---- menu principal ------------------------------------------------------------
t('menu principal com as 4 áreas', function () {
  assert.strictEqual(n.menu(false, false), 'O que você deseja?\n\n' +
    '1️⃣ Relatório Buy Off\n2️⃣ Plano de ação\n3️⃣ Demandas\n4️⃣ Processos\n\n' +
    'Responda só com o número\n\n' +
    '💬 Se quiser ir direto ao ponto, pode mandar sua mensagem também (ex.: *semana uv 1*)\n\n' +
    '_Digite *sair* para encerrar_');
});
t('1 relatórios, 3 demandas, 4 processos; 2 em desenvolvimento', function () {
  assert.deepStrictEqual(cmd('1'), { tipo: 'relatorios' });
  assert.deepStrictEqual(cmd('/1'), { tipo: 'relatorios' });
  assert.deepStrictEqual(cmd('2️⃣'), { tipo: 'emBreve', area: 2 });
  assert.deepStrictEqual(cmd('3'), { tipo: 'escolherPessoa' });
  assert.deepStrictEqual(cmd('4.'), { tipo: 'processos' });
  assert.deepStrictEqual(cmd('processos'), { tipo: 'processos' });
  assert.deepStrictEqual(cmd('/procedimento'), { tipo: 'processos' });
});
t('processos manda o link do site', function () {
  var s = n.responder({ tipo: 'processos', grupo: false }, dados, HOJE);
  assert.ok(/^📘 \*Processos\*\n/.test(s), s);
  assert.ok(s.indexOf('https://qualidadeornare10-oss.github.io/Processos-Internos/') >= 0, s);
  assert.ok(/_\*0\* volta ao menu · \*sair\* encerra_$/.test(s), s);
  assert.ok(/\*\/0\* volta ao menu_$/.test(n.responder({ tipo: 'processos', grupo: true }, dados, HOJE)));
});
t('0 é o menu e número fora do menu não é entendido', function () {
  assert.deepStrictEqual(cmd('0'), { tipo: 'ajuda' });
  assert.ok(cmd('5').naoEntendi && cmd('99').naoEntendi && cmd('5').tipo === 'ajuda');
});
t('tela em desenvolvimento', function () {
  var s = n.responder({ tipo: 'emBreve', area: 2, grupo: false }, dados, HOJE);
  assert.ok(/^🚀 \*Plano de ação\*\n🚧 Em desenvolvimento/.test(s), s);
  assert.ok(/_\*0\* volta ao menu · \*sair\* encerra_$/.test(s), s);
  assert.ok(/\*\/0\* volta ao menu_$/.test(n.responder({ tipo: 'emBreve', area: 2, grupo: true }, dados, HOJE)));
});

// ---- submenu "Relatório Buy Off" -------------------------------------------------
// O submenu pergunta o setor antes do relatório: p() confere a pergunta e devolve o relatório que vem depois.
function p(c) { assert.strictEqual(c.tipo, 'escolherSetor', JSON.stringify(c)); return c.pendente; }
function rel(txt) { return n.interpretar(txt, HOJE, 'relatorios'); }
t('submenu com as 3 opções', function () {
  assert.strictEqual(n.responder({ tipo: 'relatorios', grupo: false }, dados, HOJE), '📊 *Relatório Buy Off*\nEscolha uma opção:\n\n' +
    '1️⃣ Resumo de hoje\n2️⃣ Resumo semanal\n3️⃣ Quem ainda não lançou\n\n' +
    'Responda só com o número · *0* volta ao menu');
});
t('números do submenu', function () {
  var c1 = p(rel('1')), c3 = rel('3');
  assert.deepStrictEqual([c1.tipo, c1.ini, c1.fim], ['resumo', HOJE, HOJE]);
  assert.deepStrictEqual(rel('2'), { tipo: 'escolherSemana' });
  assert.deepStrictEqual([c3.tipo, c3.ini], ['pendentes', HOJE]);
});
t('número com barra, ponto ou emoji', function () {
  assert.strictEqual(p(rel('/1')).quando, 'de hoje');
  assert.strictEqual(rel('3.').tipo, 'pendentes');
  assert.strictEqual(rel('2️⃣').tipo, 'escolherSemana');
  assert.strictEqual(rel(' 3 ').tipo, 'pendentes');
});
t('no submenu: 0 volta ao menu, número inválido repergunta, texto segue normal', function () {
  assert.deepStrictEqual(rel('0'), { tipo: 'ajuda' });
  assert.deepStrictEqual(rel('4'), { tipo: 'relatorios', naoEntendi: true });
  assert.strictEqual(rel('semana').quando, 'da semana');
});

// ---- "Qual semana?" ----------------------------------------------------------------
function semana(txt) { return n.interpretar(txt, HOJE, 'semana'); }
t('pergunta qual semana com as datas', function () {
  var s = n.responder({ tipo: 'escolherSemana', grupo: false }, dados, HOJE);
  assert.strictEqual(s, '📅 *Resumo semanal*\nQual semana?\n\n' +
    '1️⃣ Esta semana · 16/11 até hoje\n2️⃣ Semana passada · 09/11 a 15/11\n3️⃣ Escolher outra semana\n\n' +
    'Responda só com o número · *0* volta ao menu');
});
t('resposta da semana', function () {
  var c = p(semana('1')); assert.deepStrictEqual([c.tipo, c.ini, c.fim, c.quando], ['resumo', '2026-11-16', HOJE, 'da semana']);
  c = p(semana('2')); assert.deepStrictEqual([c.ini, c.fim, c.quando, c.rotulo], ['2026-11-09', '2026-11-15', 'da semana passada', 'Semana 46 · 09/11 a 15/11']);
  assert.deepStrictEqual(semana('3️⃣'), { tipo: 'pedirSemana' });
});
t('na pergunta da semana: 0 volta ao menu, número inválido repergunta, texto segue normal', function () {
  assert.deepStrictEqual(semana('0'), { tipo: 'ajuda' });
  assert.deepStrictEqual(semana('4'), { tipo: 'escolherSemana', naoEntendi: true });
  assert.strictEqual(semana('hoje').quando, 'de hoje');
});

// ---- "Escolher outra semana" -----------------------------------------------------
function outra(txt) { return n.interpretar(txt, HOJE, 'qualSemana'); }
t('pede o número da semana ou um dia', function () {
  var s = n.responder({ tipo: 'pedirSemana', grupo: false }, dados, HOJE);
  assert.strictEqual(s, '📅 *Escolher semana*\nDigite o número da semana (ex.: *45*)\nou um dia dela (ex.: *04/11*)\n\n' +
    '_Esta é a semana 47_ · *0* volta ao menu');
});
t('semana pelo número', function () {
  var c = p(outra('45')); assert.deepStrictEqual([c.tipo, c.ini, c.fim, c.quando], ['resumo', '2026-11-02', '2026-11-08', 'da semana 45']);
  assert.strictEqual(p(outra('S44')).ini, '2026-10-26');
  assert.strictEqual(p(outra('semana 47')).quando, 'da semana');
  assert.strictEqual(p(outra('46')).quando, 'da semana passada');
  assert.strictEqual(p(outra('48')).ini, '2025-11-24');      // semana 48 deste ano ainda não chegou: a do ano passado
});
t('semana pelo dia', function () {
  var c = p(outra('04/11')); assert.deepStrictEqual([c.ini, c.fim], ['2026-11-02', '2026-11-08']);
  assert.strictEqual(p(outra('17/11')).quando, 'da semana');
});
t('semana inválida pergunta de novo', function () {
  assert.ok(/Não existe semana 60/.test(outra('60').erro));
  assert.ok(/ainda não chegou/.test(outra('25/12/2026').erro));
  assert.strictEqual(p(outra('25/12')).ini, '2025-12-22');  // sem ano: o 25/12 mais recente
  assert.ok(/Data inválida/.test(outra('31/02').erro));
  assert.deepStrictEqual(outra('0'), { tipo: 'ajuda' });
  assert.strictEqual(outra('hoje').quando, 'de hoje');  // não é resposta: segue normal
});
t('semana escolhida tem gráfico e título certo', function () {
  var g = n.graficoRelatorio(p(semana('2')), dados);
  assert.ok(g && g.html.indexOf('Resumo da semana passada') >= 0);
  assert.ok(/^📊 \*Resumo da semana passada\*\n_Semana 46 · 09\/11 a 15\/11_/.test(n.responder(p(semana('2')), dados, HOJE)));
});
t('menu em grupo e pergunta em grupo pedem barra', function () {
  assert.ok(/\*\/1\*/.test(n.responder({ tipo: 'escolherSemana', grupo: true }, dados, HOJE)));
});

// ---- "Qual setor?" ----------------------------------------------------------------
var PEND_HOJE = p(rel('1'));
function setor(txt) { return n.interpretar(txt, HOJE, { qual: 'setor', pendente: PEND_HOJE }); }
t('pergunta qual setor', function () {
  assert.strictEqual(n.responder({ tipo: 'escolherSetor', pendente: PEND_HOJE, grupo: false }, dados, HOJE),
    '🏭 *Qual setor?*\n_Resumo de hoje · ter, 17/11_\n\n' +
    '0️⃣ Todos\n1️⃣ Tagliabue   2️⃣ IBOTIC\n3️⃣ Polimento   4️⃣ UV 1\n5️⃣ UV 2   6️⃣ Aspersul\n' +
    '7️⃣ Aspersul Primer   8️⃣ Lixação Colorido\n9️⃣ Lixação Madeirado   🔟 Sputzza\n\n' +
    'Pode escolher mais de um (ex.: *1 3*)\n*menu* volta ao início');
});
t('0 ou todos = todos os setores', function () {
  ['0', '0️⃣', 'todos', 'Todos', '1 2 3 4 5 6 7 8 9 10', '123456789 10'].forEach(function (x) {
    var c = setor(x); assert.deepStrictEqual([c.tipo, c.ini, c.setores], ['resumo', HOJE, null], x);
  });
});
t('um ou vários setores', function () {
  assert.deepStrictEqual(setor('2').setores, ['ibotic']);
  ['1 3', '1,3', '1, 3', '1 e 3', '13', '3 1', '1️⃣ 3️⃣', '/1 3'].forEach(function (x) {
    assert.deepStrictEqual(setor(x).setores, ['tagliabue', 'polimento'], x);
  });
  ['10', '🔟', '/10'].forEach(function (x) { assert.deepStrictEqual(setor(x).setores, ['sputzza'], x); });
  assert.deepStrictEqual(setor('1 10').setores, ['tagliabue', 'sputzza']);
  assert.deepStrictEqual(setor('6').setores, ['aspersul']);
});
t('novos setores pelo nome', function () {
  assert.strictEqual(cmd('hoje aspersul').setor, 'aspersul');
  assert.strictEqual(cmd('semana aspersul primer').setor, 'aspersul-primer');
  assert.strictEqual(cmd('ontem primer').setor, 'aspersul-primer');
  assert.strictEqual(cmd('semana lixação colorido').setor, 'lixacao-colorido');
  assert.strictEqual(cmd('hoje lixa madeirado').setor, 'lixacao-madeirado');
  assert.strictEqual(cmd('mes sputzza').setor, 'sputzza');
  assert.strictEqual(cmd('ontem colorido').setor, 'madeirado-colorido');
});
t('texto que não é resposta segue normal', function () {
  assert.strictEqual(setor('menu').tipo, 'ajuda');
  assert.strictEqual(setor('semana').quando, 'da semana');
});
t('semana escolhida e depois o setor', function () {
  var pend = p(n.interpretar('46', HOJE, 'qualSemana'));
  var c = n.interpretar('2', HOJE, { qual: 'setor', pendente: pend });
  assert.deepStrictEqual([c.ini, c.fim, c.setores], ['2026-11-09', '2026-11-15', ['ibotic']]);
  assert.ok(/^📊 \*IBOTIC · Resumo da semana passada\*/.test(n.responder(c, dados, HOJE)));
});
t('vários setores: só eles no texto e no gráfico', function () {
  var c = setor('1 3'), s = n.responder(c, dados, HOJE);
  assert.ok(s.indexOf('📊 *Tagliabue e Polimento · Resumo de hoje*') === 0, s);
  assert.ok(/• Tagliabue · 1\.200 peças · 22 ruins\n• Polimento · _sem lançamento_\n/.test(s), s);
  assert.ok(!/IBOTIC|Madeirado/.test(s), s);
  var w = n.interpretar('1', HOJE, 'semana').pendente; w.setores = ['tagliabue', 'polimento'];
  var g = n.graficoRelatorio(w, dados);
  assert.ok(g.html.indexOf('>Resumo da semana<') >= 0 && g.html.indexOf('Tagliabue e Polimento') >= 0, 'título');
  assert.ok(g.html.indexOf('>IBOTIC<') < 0 && g.html.indexOf('>Polimento<') >= 0, 'colunas só dos escolhidos');
});
t('menu em grupo pede barra', function () { assert.ok(/\*\/1\*/.test(n.menu(false, true)) && !/sair/.test(n.menu(false, true))); });
t('outros comandos', function () { assert.strictEqual(cmd('comandos').tipo, 'comandos'); assert.ok(/semana passada/.test(n.responder(cmd('mais'), [], HOJE))); });
t('rodapé só na conversa, não no agendado', function () {
  var c = cmd('ontem');
  assert.ok(!/menu/.test(n.responder(c, dados, HOJE)));                                   // agendado (sem grupo)
  c.grupo = false; assert.ok(/\*0\* menu · \*sair\* encerra_$/.test(n.responder(c, dados, HOJE)));
  c.grupo = true; assert.ok(/\*\/0\* menu_$/.test(n.responder(c, dados, HOJE)));
});

// ---- cálculo ---------------------------------------------------------------
t('agrega hoje', function () {
  var a = n.agrega(n.filtrar(dados, cmd('hoje')));
  assert.strictEqual(a.n, 3);
  assert.strictEqual(a.pecas, 2000);
  assert.strictEqual(a.pilhas, 15);
  assert.strictEqual(a.ruins, 38);
  assert.strictEqual(a.ruinsPeca, 34);          // só o contado peça a peça
  assert.strictEqual(a.pecasEst, 2000 + 15 * 125); // pilhas viram peças estimadas
  assert.strictEqual(a.estimado, true);
  assert.ok(Math.abs(a.refugo - 38 / 3875) < 1e-9);       // refugo com as peças estimadas
  assert.ok(Math.abs(a.refugoContado - 34 / 2000) < 1e-9);
});
t('usa as peças da planilha quando vierem (coluna Peças (estim.))', function () {
  var regs = [{ data: HOJE, setor: 'madeirado-uv', turno: 'Dia', producao: 10, unidade: 'Pilha', pecas: 1300, ruins: 13, defeitos: {} },
              { data: HOJE, setor: 'madeirado-uv', turno: 'Noite', producao: 2, unidade: 'Pilha', ruins: 0, defeitos: {} }];
  var a = n.agrega(regs);
  assert.strictEqual(a.pecasEst, 1300 + 2 * 125); // a 2ª é linha antiga: calcula
  assert.ok(Math.abs(a.refugo - 13 / 1550) < 1e-9);
});
t('produção não contada não entra no refugo', function () {
  var a = n.agrega(n.filtrar(dados, cmd('12/11')));
  assert.strictEqual(a.ruins, 3); assert.strictEqual(a.pecas, 0); assert.strictEqual(a.refugo, null);
});
t('faltando hoje', function () {
  var f = n.faltando(dados, HOJE);
  var m = {}; f.forEach(function (x) { m[x.setor] = x.turnos.join('+'); });
  assert.deepStrictEqual(m, { 'tagliabue': 'Noite', 'ibotic': 'Noite', 'polimento': 'Dia+Noite',
    'madeirado-uv': 'Noite', 'madeirado-colorido': 'Dia+Noite', 'aspersul': 'Dia+Noite', 'aspersul-primer': 'Dia+Noite',
    'lixacao-colorido': 'Dia+Noite', 'lixacao-madeirado': 'Dia+Noite', 'sputzza': 'Dia+Noite' });
});
t('ninguém faltando ontem', function () { assert.strictEqual(n.faltando(dados, '2026-11-16').length, 0); });

// ---- texto ------------------------------------------------------------------
t('texto do resumo de hoje', function () {
  var s = n.responder(cmd('hoje'), dados, HOJE);
  assert.ok(s.indexOf('📊 *Resumo de hoje*\n_ter, 17/11_\n\nProdução: *3.875 peças* · *38 peças ruins*\n') === 0, s);
  assert.ok(!/lançamentos?\b(?! *_)/.test(s.replace(/sem lançamento/gi, '')), 'sem contagem de lançamentos');
  assert.ok(s.indexOf('• Tagliabue · 1.200 peças · 22 ruins\n') >= 0, s);
  assert.ok(s.indexOf('• UV 1 · 1.875 peças · 4 ruins\n') >= 0, s);
  assert.ok(s.indexOf('• Polimento · _sem lançamento_') >= 0, s);
  assert.ok(s.indexOf('*Principais defeitos*\nQ72 Pintura escorrida · 12\nQ81 Pintura com impureza · 10\nQ1 Peça batida · 8') >= 0, s);
  assert.ok(s.indexOf('⏳ *Ainda sem lançamento*\nNoite: Tagliabue, IBOTIC e UV 1\nDia e noite: Polimento, UV 2, Aspersul, Aspersul Primer, Lixação Colorido, Lixação Madeirado e Sputzza') >= 0, s);
});
t('texto enxuto: só peças e peças ruins (sem pilha, ≈ nem %)', function () {
  ['hoje', 'ontem', 'semana', 'semana tagliabue', 'mes', 'defeitos semana', 'defeitos ontem'].forEach(function (c) {
    var s = n.responder(cmd(c), dados, HOJE);
    assert.ok(!/pilha|≈|estimad|refugo|Refugadas|\d,\d%/i.test(s), c + '\n' + s);
    assert.ok(!/NaN|undefined/.test(s), c + '\n' + s);
  });
});
t('texto do setor na semana tem turnos e quebra por dia', function () {
  var s = n.responder(cmd('semana tagliabue'), dados, HOJE);
  assert.ok(s.indexOf('📊 *Tagliabue · Resumo da semana*') === 0, s);
  assert.ok(/☀️ Dia · [\d.]+ peças · 42 ruins\n🌙 Noite · [\d.]+ peças · 9 ruins\n/.test(s), s);
  assert.ok(/\*Por dia\*\nseg 16\/11 · 1\.900 peças · 29 ruins\n/.test(s), s);
  assert.ok(!/Ainda sem lançamento/.test(s), s);
});
t('setor num dia mostra o turno que falta', function () { assert.ok(/🌙 Noite · _sem lançamento_/.test(n.responder(cmd('hoje ibotic'), dados, HOJE))); });
t('texto de defeitos', function () {
  var s = n.responder(cmd('defeitos ontem'), dados, HOJE);
  assert.ok(s.indexOf('🔎 *Defeitos de ontem*') === 0, s);
  assert.ok(s.indexOf('1. Q72 Pintura escorrida · *20*') >= 0, s);
  assert.ok(s.indexOf('*51 peças ruins* · 20 lançamentos') >= 0, s);
  assert.ok(/• Tagliabue · 29 ruins · mais comum Q72/.test(s), s);
});
t('sem lançamentos', function () { assert.ok(/Nenhum lançamento/.test(n.responder(cmd('01/11'), dados, HOJE))); });
t('pendentes ontem ok', function () { assert.ok(/Todos os setores/.test(n.responder(cmd('pendentes ontem'), dados, HOJE))); });
t('erro vira mensagem', function () { assert.ok(/Data inválida/.test(n.responder(cmd('31/02'), dados, HOJE))); });

// ---- relatorio liga, sair desliga ------------------------------------------------
var AGORA = Date.UTC(2026, 10, 17, 15, 0, 0), MIN = 60000;
function cs(txt, ativoAte, grupo) { return n.controleSessao(txt, ativoAte, AGORA, !!grupo); }
t('relatorio liga (maiúscula, minúscula e acento)', function () {
  ['relatorio', 'Relatorio', 'RELATÓRIO', 'relatório', ' Relatório! ', '/relatorio', 'Relatórios'].forEach(function (x) {
    var r = cs(x, null);
    assert.strictEqual(r.acao, 'abrir', x); assert.strictEqual(r.resto, '', x);
    assert.strictEqual(r.ativoAte, AGORA + n.SESSAO_MINUTOS * MIN, x);
  });
});
t('relatorio com comando já responde', function () {
  var r = cs('Relatório semana ibotic', null);
  assert.deepStrictEqual([r.acao, r.resto], ['abrir', 'semana ibotic']);
});
t('sem relatorio antes, o bot fica quieto', function () {
  ['hoje', 'oi', 'tudo bem?', 'semana'].forEach(function (x) { assert.strictEqual(cs(x, null).acao, 'ignorar', x); });
});
t('conversa ligada responde e renova o prazo', function () {
  var r = cs('semana', AGORA + 5 * MIN);
  assert.deepStrictEqual([r.acao, r.resto, r.ativoAte], ['comando', 'semana', AGORA + n.SESSAO_MINUTOS * MIN]);
});
t('conversa vencida volta a ficar quieta', function () { assert.strictEqual(cs('hoje', AGORA - 1).acao, 'ignorar'); });
t('sair desliga (maiúscula e minúscula)', function () {
  ['sair', 'Sair', 'SAIR', 'sair.', '/sair'].forEach(function (x) {
    assert.deepStrictEqual(cs(x, AGORA + MIN), { acao: 'sair', ativoAte: null }, x);
  });
});
t('sair com a conversa desligada não responde', function () { assert.strictEqual(cs('sair', null).acao, 'ignorar'); });
t('palavras parecidas não ligam nem desligam', function () {
  assert.strictEqual(cs('relatoriozinho', null).acao, 'ignorar');
  assert.strictEqual(cs('sairam 3 peças', AGORA + MIN).acao, 'comando');
});
t('em grupo a barra basta e sair é ignorado', function () {
  assert.strictEqual(cs('/hoje', null, true).acao, 'comando');
  assert.strictEqual(cs('/sair', null, true).acao, 'ignorar');
  assert.strictEqual(cs('/relatorio', null, true).ativoAte > AGORA, true);
});
t('mensagens de ligar e sair', function () {
  assert.strictEqual(n.responder({ tipo: 'ajuda', abertura: true, grupo: false }), n.menu(false, false));
  assert.ok(/^Não entendi/.test(n.responder({ tipo: 'ajuda', naoEntendi: true, grupo: false })));
  assert.ok(/encerrada/.test(n.responder({ tipo: 'aviso', msg: n.textoSair() })));
});
t('relatorio com número já responde a opção do submenu de relatórios', function () {
  var r = cs('relatorio 2', null);
  assert.deepStrictEqual([r.acao, r.resto], ['abrir', '2']);
  assert.strictEqual(rel(r.resto).tipo, 'escolherSemana'); // o workflow interpreta o resto na etapa 'relatorios'
});

// ---- painel de gráficos (foto) -------------------------------------------------
t('sem gráfico para um dia só, ajuda, pendentes e erro', function () {
  ['hoje', 'ontem', '13/11', 'ajuda', 'pendentes', '31/02'].forEach(function (c) {
    assert.strictEqual(n.graficoRelatorio(cmd(c), dados), null, c);
  });
});
t('relatório agendado de ontem tem foto, sem o gráfico por dia', function () {
  var c = cmd('ontem'); c.grafico = true;
  var g = n.graficoRelatorio(c, dados);
  assert.ok(g && g.html.indexOf('Resumo de ontem') >= 0 && g.html.indexOf('Produção por dia') < 0);
  assert.ok(g.html.indexOf('Peças ruins por setor') >= 0 && g.html.indexOf('Principais defeitos') >= 0);
  c = cmd('01/11'); c.grafico = true;
  assert.strictEqual(n.graficoRelatorio(c, dados), null); // dia sem lançamento: sem foto
});
t('foto traz a produção de cada setor em peças com o refugo', function () {
  var c = cmd('ontem'); c.grafico = true;
  var h = n.graficoRelatorio(c, dados).html;
  assert.ok(h.indexOf('Produção por setor') >= 0 && h.indexOf('>Polimento<') >= 0 && h.indexOf('>780 pç<') >= 0, h);
  h = n.graficoRelatorio(cmd('semana'), dados).html;
  assert.ok(h.indexOf('≈2.455 pç<tspan') >= 0 && h.indexOf(' (15 pilhas + 580 pç)<') >= 0, 'setor que lançou em pilha e em peça soma as estimadas (15 × 125 + 580)');
  assert.ok(n.graficoRelatorio(cmd('semana ibotic'), dados).html.indexOf('Produção por turno') >= 0);
});
t('mensagem depois da foto do agendado', function () {
  var s = n.textoAgendado(cmd('ontem'), 'James');
  assert.strictEqual(s, 'Olá, James! 👋\nEste é o seu relatório de ontem do Buy Off _(seg, 16/11)_.\n\n' +
    'Mande *relatorio* para abrir mais opções.');
  assert.ok(n.textoAgendado(cmd('ontem')).indexOf('Olá! 👋') === 0);   // sem nome
});
t('destinos do agendado com nome', function () {
  assert.deepStrictEqual(n.lerDestinos('5511987654321=James, +55 11 91234-5678 = Lorde dono de tudo; 120363999@g.us, lixo'), [
    { chatId: '5511987654321@c.us', nome: 'James' },
    { chatId: '5511912345678@c.us', nome: 'Lorde dono de tudo' },
    { chatId: '120363999@g.us', nome: null }
  ]);
  assert.deepStrictEqual(n.lerDestinos(''), []);
});
t('sem gráfico quando não há lançamento no período', function () {
  assert.strictEqual(n.graficoRelatorio(cmd('01/10 a 20/10'), dados), null);
});
t('gráfico da semana', function () {
  var g = n.graficoRelatorio(cmd('semana'), dados);
  assert.ok(g && g.largura === 1080 && g.altura > 1000 && g.altura < 2200, JSON.stringify(g && [g.largura, g.altura]));
  assert.ok(g.html.indexOf('Semana 47') >= 0);
  assert.ok(g.html.indexOf('Peças ruins por setor') >= 0 && g.html.indexOf('>Tagliabue<') >= 0);
  assert.ok(g.html.indexOf('Pintura escorrida') >= 0);
  assert.strictEqual(g.legenda, '📈 Resumo da semana · gráficos');
});
t('gráfico não carrega nada de fora nem roda script', function () {
  var h = n.graficoRelatorio(cmd('mes'), dados).html.replace('xmlns="http://www.w3.org/2000/svg"', '');
  assert.ok(!/<script|src=|href=|url\(|@import|https?:/i.test(h), 'achou referência externa');
});
t('gráfico do setor compara turnos', function () {
  var g = n.graficoRelatorio(cmd('semana tagliabue'), dados);
  assert.ok(g.html.indexOf('Peças ruins por turno') >= 0 && g.html.indexOf('Tagliabue · Resumo da semana') >= 0);
});
t('gráfico de defeitos', function () {
  assert.ok(n.graficoRelatorio(cmd('defeitos semana'), dados).html.indexOf('Defeitos') >= 0);
});
t('período longo agrupa por semana', function () {
  var g = n.graficoRelatorio(cmd('01/10 a 17/11'), dados);
  assert.ok(g.html.indexOf('por semana') >= 0 && g.html.indexOf('>S47<') >= 0);
});
t('gráfico só com pilhas não quebra', function () {
  var g = n.graficoRelatorio(cmd('16/11 a 17/11 uv'), dados.filter(function (r) { return r.unidade === 'Pilha'; }));
  assert.ok(g.html.indexOf('estimado: 1 pilha = 125 peças') >= 0 && !/NaN|undefined|Infinity/.test(g.html));
});
t('gráfico com produção em peças, peças refugadas e refugo %', function () {
  var h = n.graficoRelatorio(cmd('semana'), dados).html;
  assert.ok(h.indexOf('>Refugo<') >= 0 && h.indexOf('>Peças refugadas<') >= 0, 'cartões de refugo');
  assert.ok(h.indexOf('>Produção estimada (15 pilhas + 9.100 pç)<') >= 0 && h.indexOf('>≈10.975 peças<') >= 0, 'cartão de produção (9.100 + 15 × 125)');
  assert.ok(h.indexOf('Produção por dia') < 0, 'semana sem o gráfico de produção por dia');
  assert.ok(n.graficoRelatorio(cmd('mes'), dados).html.indexOf('>Produção por dia<') >= 0, 'mês continua com o gráfico');
  assert.ok(h.indexOf('>Principais defeitos<') >= 0, 'título dos defeitos sem parênteses');
});
t('só a IBOTIC (em peças) mostra a produção em peças', function () {
  var h = n.graficoRelatorio(cmd('semana ibotic'), dados).html;
  assert.ok(h.indexOf('>2.150 peças<') >= 0 && h.indexOf('>1.500 pç<') >= 0 && h.indexOf('produção em peças') >= 0 && h.indexOf('pilha') < 0 && h.indexOf('≈') < 0, h);
});
t('números do gráfico sempre válidos', function () {
  ['semana', 'semana passada', 'mes', 'defeitos semana', 'semana ibotic', '12/11 a 17/11'].forEach(function (c) {
    var g = n.graficoRelatorio(cmd(c), dados);
    assert.ok(g && !/NaN|undefined|Infinity/.test(g.html), c);
  });
});
t('escala redonda do eixo', function () {
  assert.deepStrictEqual([n.teto(0), n.teto(7), n.teto(1900), n.teto(2300), n.teto(6400)], [1, 10, 2000, 2500, 10000]);
});

// ---- eventos do WAHA ---------------------------------------------------------
var AUT = '5511987654321, 120363000000000001@g.us, 99887766@lid';
function ev(payload, event) { return { event: event || 'message', session: 'default', payload: payload }; }
t('mensagem privada autorizada (número com 9)', function () {
  var r = n.lerEvento(ev({ id: 'm1', from: '5511987654321@c.us', body: 'hoje', fromMe: false }), AUT);
  assert.deepStrictEqual(r, { chatId: '5511987654321@c.us', texto: 'hoje', msgId: 'm1' });
});
t('número sem o 9 também vale', function () {
  assert.ok(n.lerEvento(ev({ from: '551187654321@c.us', body: 'hoje' }), AUT).texto);
});
t('lid autorizado', function () { assert.ok(n.lerEvento(ev({ from: '99887766@lid', body: 'hoje' }), AUT).texto); });
t('lid com telefone no _data (NOWEB)', function () {
  assert.ok(n.lerEvento(ev({ from: '11112222@lid', body: 'hoje', _data: { key: { remoteJidAlt: '5511987654321@s.whatsapp.net' } } }), AUT).texto);
});
t('não autorizado', function () { assert.ok(n.lerEvento(ev({ from: '5521999990000@c.us', body: 'hoje' }), AUT).negado); });
t('grupo autorizado com barra', function () {
  var r = n.lerEvento(ev({ from: '120363000000000001@g.us', participant: '5521999990000@c.us', body: '/semana' }), AUT);
  assert.strictEqual(r.chatId, '120363000000000001@g.us');
});
t('grupo sem barra é ignorado', function () {
  assert.strictEqual(n.lerEvento(ev({ from: '120363000000000001@g.us', participant: '5511987654321@c.us', body: 'hoje' }), AUT), null);
});
t('pessoa autorizada em grupo qualquer', function () {
  assert.ok(n.lerEvento(ev({ from: '120363999@g.us', participant: '5511987654321@c.us', body: '/hoje' }), AUT).texto);
});
t('mensagem própria ignorada', function () { assert.strictEqual(n.lerEvento(ev({ from: '5511987654321@c.us', body: 'hoje', fromMe: true }), AUT), null); });
t('status ignorado', function () { assert.strictEqual(n.lerEvento(ev({ from: 'status@broadcast', body: 'hoje' }), AUT), null); });
t('outro evento ignorado', function () { assert.strictEqual(n.lerEvento(ev({ from: '5511987654321@c.us', body: 'x' }, 'session.status'), AUT), null); });
t('mídia sem texto ignorada', function () { assert.strictEqual(n.lerEvento(ev({ from: '5511987654321@c.us', body: '', hasMedia: true }), AUT), null); });
t('lista vazia nega tudo', function () { assert.ok(n.lerEvento(ev({ from: '5511987654321@c.us', body: 'hoje' }), '').negado); });

// ---- datas no fuso de São Paulo -----------------------------------------------
t('hoje no fuso de SP (01:30 UTC ainda é o dia anterior)', function () {
  assert.strictEqual(n.hojeISO(new Date('2026-11-18T01:30:00Z')), '2026-11-17');
});

// ---- workflow gerado está em dia com o núcleo -------------------------------
t('workflows/buyoff-chatbot.json atualizado (rode node chatbot/build-workflow.js)', function () {
  var fs = require('fs'), path = require('path');
  var corpo = fs.readFileSync(path.join(__dirname, '..', 'src', 'nucleo.js'), 'utf8').replace(/\nif \(typeof module[\s\S]*$/, '\n').trim();
  var wf = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'workflows', 'buyoff-chatbot.json'), 'utf8'));
  var codigos = wf.nodes.filter(function (x) { return x.type === 'n8n-nodes-base.code'; });
  assert.strictEqual(codigos.length, 2);
  codigos.forEach(function (x) { assert.ok(x.parameters.jsCode.indexOf(corpo) >= 0, 'nó ' + x.name + ' desatualizado'); });
});
t('código dos nós do workflow compila', function () {
  var fs = require('fs'), path = require('path'), vm = require('vm');
  var wf = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'workflows', 'buyoff-chatbot.json'), 'utf8'));
  wf.nodes.filter(function (x) { return x.type === 'n8n-nodes-base.code'; }).forEach(function (x) {
    // o n8n roda o código dentro de uma função (por isso o "return" solto é válido)
    try { new vm.Script('(async function () {\n' + x.parameters.jsCode + '\n})'); } catch (e) { throw new Error('nó ' + x.name + ': ' + e.message); }
  });
});

// ---- demandas (menu 3) -----------------------------------------------------------
var DEM_HOJE = '2026-12-07'; // segunda, Sem 50
var DEM = { ok: true, pessoas: [
  { nome: 'James', demandas: [
    { semana: 'Sem 49', descricao: 'P10 · Movimentação de peças', prazo: '2026-12-04 14:55', status: 'Pendente' },
    { semana: 'Sem 49', descricao: 'N05 · Teste de grade', prazo: '2026-11-30 09:30', status: 'Concluído' },
    { semana: 'Sem 50', descricao: 'N08 · Limpeza das escovas', prazo: '2026-12-07 09:30', status: 'Pendente' },
    { semana: 'Sem 50', descricao: 'N09 · Limpeza das esteiras', prazo: '2026-12-07 10:10', status: 'Em andamento' },
    { semana: 'Sem 50', descricao: 'N02 · Preparação Tagliabue', prazo: '2026-12-08 09:30', status: 'Pendente' },
    { semana: 'Sem 50', descricao: 'P5 · Ibotic', prazo: '2026-12-07 04:30', status: 'Concluído' }
  ] },
  { nome: 'Luiz Gustavo', demandas: [{ semana: 'Sem 50', descricao: 'Inspeção de vidros', prazo: '2026-12-09 00:00', status: 'Pendente' }] },
  { nome: 'Ruan Gonçalves', demandas: [{ semana: 'Sem 50', descricao: 'Buy Off', prazo: 'Indeterminado', status: 'Em andamento' }] }
] };
function dem(c) { c.grupo = false; return n.responder(c, DEM, DEM_HOJE); }
t('demandas: comandos digitados', function () {
  assert.deepStrictEqual(cmd('demandas'), { tipo: 'escolherPessoa' });
  assert.deepStrictEqual(cmd('Demandas James'), { tipo: 'escolherPeriodo', pendente: { nome: 'james' } });
  assert.deepStrictEqual(cmd('agenda do ruan'), { tipo: 'escolherPeriodo', pendente: { nome: 'ruan' } });
  assert.deepStrictEqual(cmd('demandas da equipe'), { tipo: 'escolherPeriodo', pendente: { pessoa: 0 } });
  assert.deepStrictEqual(cmd('demandas james semana'), { tipo: 'demandas', periodo: 'semana', nome: 'james' });
  assert.deepStrictEqual(cmd('agenda de hoje do luiz'), { tipo: 'demandas', periodo: 'hoje', nome: 'luiz' });
  assert.deepStrictEqual(cmd('demandas da equipe no mês'), { tipo: 'demandas', periodo: 'mes', pessoa: 0 });
});
t('demandas: "De quem?" e depois "Qual período?"', function () {
  assert.deepStrictEqual(n.interpretar('todos', HOJE, 'pessoa'), { tipo: 'escolherPeriodo', pendente: { pessoa: 0 } });
  assert.deepStrictEqual(n.interpretar('0', HOJE, 'pessoa'), { tipo: 'ajuda' });          // número não escolhe pessoa
  assert.deepStrictEqual(n.interpretar('1', HOJE, 'pessoa'), { tipo: 'relatorios' });
  assert.deepStrictEqual(n.interpretar('Luiz', HOJE, 'pessoa'), { tipo: 'escolherPeriodo', pendente: { nome: 'luiz' } });
  assert.deepStrictEqual(n.interpretar('menu', HOJE, 'pessoa'), { tipo: 'ajuda' });
  var et = { qual: 'periodo', pendente: { nome: 'luiz' } };
  assert.deepStrictEqual(n.interpretar('Semana', HOJE, et), { tipo: 'demandas', periodo: 'semana', nome: 'luiz' });
  assert.deepStrictEqual(n.interpretar('hoje', HOJE, et), { tipo: 'demandas', periodo: 'hoje', nome: 'luiz' });
  assert.deepStrictEqual(n.interpretar('Mês', HOJE, et), { tipo: 'demandas', periodo: 'mes', nome: 'luiz' });
  assert.deepStrictEqual(n.interpretar('james', HOJE, et), { tipo: 'escolherPeriodo', pendente: { nome: 'james' } });
  assert.deepStrictEqual(n.interpretar('0', HOJE, et), { tipo: 'ajuda' });
});
t('demandas: achar pessoa por número ou nome', function () {
  var ps = DEM.pessoas;
  assert.strictEqual(n.acharPessoa(ps, { pessoa: 3 }).nome, 'Ruan Gonçalves');
  assert.strictEqual(n.acharPessoa(ps, { nome: 'goncalves' }).nome, 'Ruan Gonçalves');
  assert.strictEqual(n.acharPessoa(ps, { nome: 'luiz gustavo' }).nome, 'Luiz Gustavo');
  assert.strictEqual(n.acharPessoa(ps, { pessoa: 9 }), null);
  assert.strictEqual(n.acharPessoa(ps, { nome: 'fulano' }), null);
});
t('demandas: lista de pessoas e de períodos', function () {
  var s = dem({ tipo: 'escolherPessoa' });
  assert.ok(/^📋 \*Demandas\*\nDe quem você quer ver\?\n\n👤 James\n👤 Luiz Gustavo\n👤 Ruan Gonçalves\n👥 Todos _\(equipe\)_\n\nResponda com o nome \(ex\.: \*james\*\)/.test(s), s);
  assert.ok(!/[0-9]️⃣/.test(s), 'sem números na lista');
  var p = dem({ tipo: 'escolherPeriodo', pendente: { pessoa: 1 } });
  assert.ok(/^📋 \*James\*\nQual período\?\n\n📌 \*Hoje\* · seg 07\/12\n🗓️ \*Semana\* · 07\/12 a 11\/12\n📆 \*Mês\* · Dezembro/.test(p), p);
  assert.ok(/^Não encontrei essa pessoa/.test(dem({ tipo: 'escolherPeriodo', pendente: { nome: 'fulano' } })));
});
t('agenda de hoje', function () {
  var s = dem({ tipo: 'demandas', pessoa: 1, periodo: 'hoje' });
  assert.ok(/^📋 \*Agenda de hoje\*\n👤 \*James\*  ·  _seg, 07\/12\/2026_\n━+\n▰▰▰▰▰▱▱▱▱▱  \*50%\*\n1 de 3 concluídas · 1 em andamento/.test(s), s);
  assert.ok(/🔴 \*Atrasadas\* · 1\n⬜ \*sex 04\/12 14:55\*  P10/.test(s), s);
  assert.ok(/📌 \*Hoje\* · 3\n✅ \*04:30\*  P5 · Ibotic\n⬜ \*09:30\*  N08 · Limpeza das escovas\n⏳ \*10:10\*  N09/.test(s), s);
  assert.ok(s.indexOf('Tagliabue') < 0 && s.indexOf('Teste de grade') < 0, 'só hoje');
  assert.ok(/_\*0\* menu · \*sair\* encerra_$/.test(s), s);
});
t('agenda da semana e do mês', function () {
  var s = dem({ tipo: 'demandas', pessoa: 1, periodo: 'semana' });
  assert.ok(/^📋 \*Agenda da semana\*\n👤 \*James\*  ·  _Sem 50 · 07\/12 a 11\/12_/.test(s), s);
  assert.ok(/📍 \*Seg 07\/12\*\n✅[^\n]*\n⬜[^\n]*\n⏳[^\n]*\n\n\*Ter 08\/12\*\n⬜ \*09:30\*  N02/.test(s), s);
  var m = dem({ tipo: 'demandas', pessoa: 1, periodo: 'mes' });
  assert.ok(/^📋 \*Agenda do mês\*\n👤 \*James\*  ·  _Dezembro de 2026_/.test(m), m);
  assert.ok(/📊 \*Por semana\*\n\*Sem 49\* \(30\/11\)  ▱+  0\/1\n📍 \*Sem 50\* \(07\/12\)  ▰▰▰▰▱+  1\/4/.test(m), m);
  assert.ok(/⏭️ \*Em aberto no mês\* · 3/.test(m), m);
});
t('demandas sem prazo e pessoa não encontrada', function () {
  assert.ok(/📎 \*Sem data\* · 1\n⏳ Buy Off/.test(dem({ tipo: 'demandas', nome: 'ruan', periodo: 'semana' })));
  assert.ok(/^Não encontrei essa pessoa/.test(dem({ tipo: 'demandas', nome: 'fulano', periodo: 'hoje' })));
});
t('destinos das demandas (08:15)', function () {
  assert.deepStrictEqual(n.lerDestinosDemandas('5511912345678=Lorde dono de tudo>todos, +55 11 98765-4321=James>James+todos, 5511900000000'), [
    { chatId: '5511912345678@c.us', nome: 'Lorde dono de tudo', visoes: ['todos'] },
    { chatId: '5511987654321@c.us', nome: 'James', visoes: ['James', 'todos'] },
    { chatId: '5511900000000@c.us', nome: null, visoes: ['todos'] }]);
  assert.deepStrictEqual(n.cmdVisao('James'), { tipo: 'demandas', nome: 'james', periodo: 'hoje' });
  assert.deepStrictEqual(n.cmdVisao('Todos'), { tipo: 'demandas', pessoa: 0, periodo: 'hoje' });
  assert.ok(/^Bom dia, James! ☀️\nEsta é a agenda de hoje\./.test(n.saudacaoDemandas('James', { tipo: 'demandas', nome: 'james' })));
  assert.ok(/resumo das demandas da equipe/.test(n.saudacaoDemandas('X', { tipo: 'demandas', pessoa: 0 })));
});
t('demandas da equipe', function () {
  var s = dem({ tipo: 'demandas', pessoa: 0, periodo: 'semana' });
  assert.ok(/👤 \*James\*\n▰▰▰▰▱+  38% · 1\/4  ·  🔴 1/.test(s), s);
  assert.ok(/👤 \*Luiz Gustavo\*\n▱+  0% · 0\/1/.test(s), s);
});

console.log((falhas ? '✗ ' : '✓ ') + ok + ' ok, ' + falhas + ' falha(s)');
if (process.argv.indexOf('--mostrar') >= 0) {
  var pSem = n.interpretar('1', HOJE, 'semana').pendente;
  // Depois de "menu N": dentro do submenu de relatórios.
  ['relatorio', 'menu 1', 'menu 2', 'menu 3', 'menu 4', '1', '1 → 0', '1 → 1 3', '1 → 2', '2', '2 → 1', '2 → 1 → 0', '3', 'sair'].forEach(function (c) {
    var k = c === 'relatorio' ? { tipo: 'ajuda' } : c === 'sair' ? { tipo: 'aviso', msg: n.textoSair() } :
      c.indexOf('menu ') === 0 ? cmd(c.slice(5)) :
      c.indexOf('1 → ') === 0 ? n.interpretar(c.slice(4), HOJE, { qual: 'setor', pendente: PEND_HOJE }) :
      c === '2 → 1' ? n.interpretar('1', HOJE, 'semana') :
      c === '2 → 1 → 0' ? n.interpretar('0', HOJE, { qual: 'setor', pendente: pSem }) : rel(c);
    k.grupo = false;
    console.log('\n──── ' + c + ' ────\n' + n.responder(k, dados, HOJE));
  });
}
process.exit(falhas ? 1 : 0);
