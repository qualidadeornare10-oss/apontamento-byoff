/**
 * Programa de Pontos do Buy Off - PILOTO (Google Apps Script)
 *
 * Fica no MESMO projeto do Code.gs (outro arquivo: Pontos.gs). Usa a aba de lançamentos
 * do Code.gs (ABA, COL, TZ) e só LÊ dela: não mexe na gravação nem no chatbot.
 *
 * Como instalar:
 *  1. Planilha > Extensões > Apps Script > "+" > Script > nome "Pontos" > cole este arquivo.
 *  2. Ajuste PONTOS.inicio (primeiro dia do piloto) e salve.
 *  3. Rode instalarPontos() uma vez e autorize: cria as abas e atualiza os pontos a cada 5 minutos.
 *  Não precisa de nova implantação do App da Web (o doPost não mudou).
 *
 * Regras (proposta aprovada):
 *  - 1 dia com lançamento no prazo = 1 ponto (vários setores/turnos no mesmo dia contam 1).
 *  - No prazo = registrado no próprio dia do lançamento. Turno da Noite: vale até as 12h do
 *    dia seguinte (o turno vira a meia-noite). Atrasado não pontua.
 *  - 5 dias seguidos = +1 ponto bônus (10 seguidos = +2, ...). "Seguidos" conta só os dias
 *    em que a fábrica teve algum lançamento: domingo e feriado não quebram a sequência.
 *  - 15 pontos = 1 benefício. Os resgates são anotados à mão na aba "Pontos - Resgates".
 *  - Piloto com os nomes digitados no campo Operador. Grafias diferentes do mesmo nome
 *    (maiúscula, acento, espaço) já se juntam sozinhas; as demais se juntam na aba
 *    "Pontos - Nomes" (coluna "Nome no programa"). Escreva "ignorar" para descartar um nome.
 */

var PONTOS = {
  inicio: '2026-12-09',            // primeiro dia do piloto (aaaa-mm-dd); antes disso não conta
  meta: 15,                        // pontos para 1 benefício
  bonusCada: 5,                    // dias seguidos para +1 bônus
  noiteAteHora: 12,                // Noite: registro aceito até esta hora do dia seguinte
  abaPontos: 'Pontos',
  abaNomes: 'Pontos - Nomes',
  abaResgates: 'Pontos - Resgates',
  beneficios: ['Placa Buy Off do Mês', 'Brinde', 'Café da manhã especial', 'Sair 2 horas mais cedo']
};

// ---------------------------------------------------------------------------
// Funções para rodar manualmente / menu
// ---------------------------------------------------------------------------

/** Rode uma vez: cria as abas, o gatilho de 5 em 5 minutos e já calcula os pontos. */
function instalarPontos() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'atualizarPontos') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('atualizarPontos').timeBased().everyMinutes(5).create();
  atualizarPontos();
  Logger.log('Pontos instalados: a aba "' + PONTOS.abaPontos + '" se atualiza a cada 5 minutos.');
}

/** Menu na planilha para atualizar na hora, sem esperar o gatilho. */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Buy Off')
    .addItem('Atualizar pontos agora', 'atualizarPontos')
    .addToUi();
}

/** Lê os lançamentos, os nomes e os resgates e reescreve a aba Pontos. */
function atualizarPontos() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var d = lerPontos_(ss), r = d.r;

  // nomes digitados que ainda não estão na aba de nomes entram com "Nome no programa" vazio
  if (r.nomesNovos.length) {
    d.abaNomes.getRange(d.abaNomes.getLastRow() + 1, 1, r.nomesNovos.length, 2)
      .setValues(r.nomesNovos.map(function (n) { return [seguro_(n), '']; }));
  }

  escreverPontos_(ss, r);
  CacheService.getScriptCache().remove('ranking'); // nomes/resgates podem ter mudado
}

/**
 * Ranking para o formulário (ação "ranking" do doPost, com a CHAVE_LANCAMENTO).
 * Só nome e pontos: nada de grafias, atrasos ou resgates. Guardado 5 min em cache;
 * cada lançamento novo limpa o cache, então o ponto recém-ganho já aparece.
 */
function rankingPublico_(operadorDigitado) {
  var cache = CacheService.getScriptCache(), txt = cache.get('ranking'), base;
  if (txt) {
    base = JSON.parse(txt);
  } else {
    var d = lerPontos_(SpreadsheetApp.getActiveSpreadsheet());
    base = {
      meta: PONTOS.meta, bonusCada: PONTOS.bonusCada, inicio: PONTOS.inicio,
      atualizado: Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm'),
      apelidos: d.apelidos,
      ops: d.r.operadores.map(function (x) {
        return { chave: x.chave, nome: x.nome, total: x.total, saldo: x.saldo, progresso: x.progresso,
                 beneficios: x.beneficios, pontosMes: x.pontosMes, sequencia: x.sequencia };
      })
    };
    try { cache.put('ranking', JSON.stringify(base), 300); } catch (_) {}
  }
  // quem pediu: mesmo critério de nome do cálculo (normalização + aba de nomes)
  var n = normNome_(operadorDigitado), para = base.apelidos[n] || '';
  var chave = /^(ignorar|-)$/i.test(para.trim()) ? '' : (para ? normNome_(para) : n);
  var eu = -1;
  var ops = base.ops.map(function (x, i) {
    if (chave && x.chave === chave) eu = i;
    return { nome: x.nome, total: x.total, saldo: x.saldo, progresso: x.progresso,
             beneficios: x.beneficios, pontosMes: x.pontosMes, sequencia: x.sequencia };
  });
  return { meta: base.meta, bonusCada: base.bonusCada, inicio: base.inicio, atualizado: base.atualizado, ops: ops, eu: eu };
}

/** Lê lançamentos, aba de nomes e resgates e calcula (sem escrever nada). */
function lerPontos_(ss) {
  var lanc = ss.getSheetByName(ABA);
  var abaNomes = abaNomes_(ss), abaResg = abaResgates_(ss);

  var regs = [];
  if (lanc && lanc.getLastRow() >= 2) {
    var vals = lanc.getRange(2, 1, lanc.getLastRow() - 1, COL.operador + 1).getValues();
    vals.forEach(function (l) {
      if (!l[COL.id] || !ehData_(l[COL.criado])) return;
      regs.push({
        data: ehData_(l[COL.data]) ? Utilities.formatDate(l[COL.data], TZ, 'yyyy-MM-dd') : String(l[COL.data]),
        registro: Utilities.formatDate(l[COL.criado], TZ, 'yyyy-MM-dd HH:mm'),
        turno: String(l[COL.turno]),
        operador: String(l[COL.operador])
      });
    });
  }

  // Apelidos: "Nome digitado" -> "Nome no programa"
  var apelidos = {}, jaListados = [];
  if (abaNomes.getLastRow() >= 2) {
    abaNomes.getRange(2, 1, abaNomes.getLastRow() - 1, 2).getValues().forEach(function (l) {
      var de = normNome_(l[0]), para = String(l[1] || '').trim();
      if (de) jaListados.push(de);
      if (de && para) apelidos[de] = para;
    });
  }

  var resgates = [];
  if (abaResg.getLastRow() >= 2) {
    abaResg.getRange(2, 1, abaResg.getLastRow() - 1, 4).getValues().forEach(function (l) {
      if (!String(l[1] || '').trim()) return;
      var p = l[3] === '' ? PONTOS.meta : Number(l[3]);
      if (isFinite(p) && p > 0) resgates.push({ operador: String(l[1]), pontos: p });
    });
  }

  var r = calcularPontos_(regs, {
    inicio: PONTOS.inicio, hoje: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'),
    meta: PONTOS.meta, bonusCada: PONTOS.bonusCada, noiteAteHora: PONTOS.noiteAteHora,
    apelidos: apelidos, jaListados: jaListados, resgates: resgates
  });
  return { r: r, abaNomes: abaNomes, apelidos: apelidos };
}

// ---------------------------------------------------------------------------
// Cálculo (sem planilha: dá para testar fora do Apps Script)
// ---------------------------------------------------------------------------

/**
 * regs: [{ data:'aaaa-mm-dd', registro:'aaaa-mm-dd HH:mm', turno, operador }]
 * o: { inicio, hoje, meta, bonusCada, noiteAteHora, apelidos:{normalizado: nome},
 *      jaListados:[normalizados que já estão na aba de nomes], resgates:[{operador, pontos}] }
 */
function calcularPontos_(regs, o) {
  var ops = {}, diasFabrica = {}, conhecidos = {}, novos = [];
  Object.keys(o.apelidos).concat(o.jaListados || []).forEach(function (k) { conhecidos[k] = true; });

  function chaveDe_(nomeDigitado) {
    var n = normNome_(nomeDigitado);
    if (!n) return null;
    var para = o.apelidos[n];
    if (para && /^(ignorar|-)$/i.test(para.trim())) return null;
    return para ? { chave: normNome_(para), nome: para.trim() } : { chave: n, nome: null };
  }

  regs.forEach(function (r) {
    if (!r.data || r.data < o.inicio || r.data > o.hoje) return;
    diasFabrica[r.data] = true;
    var bruto = String(r.operador || '').replace(/\s+/g, ' ').trim();
    var n = normNome_(bruto);
    if (n && !conhecidos[n]) { conhecidos[n] = true; novos.push(bruto); }
    var c = chaveDe_(bruto);
    if (!c) return;
    var op = ops[c.chave] || (ops[c.chave] = { nomeFixo: null, grafias: {}, turnos: {}, diasOk: {}, atrasados: 0, ultimo: '' });
    if (c.nome) op.nomeFixo = c.nome;
    op.grafias[bruto] = (op.grafias[bruto] || 0) + 1;
    if (r.turno) op.turnos[r.turno] = (op.turnos[r.turno] || 0) + 1;
    if (noPrazo_(r, o.noiteAteHora)) op.diasOk[r.data] = true; else op.atrasados++;
    if (r.data > op.ultimo) op.ultimo = r.data;
  });

  var resgatado = {};
  o.resgates.forEach(function (x) {
    var c = chaveDe_(x.operador);
    if (c) resgatado[c.chave] = (resgatado[c.chave] || 0) + x.pontos;
  });

  var dias = Object.keys(diasFabrica).sort();
  var mes = o.hoje.slice(0, 7);

  var lista = Object.keys(ops).map(function (k) {
    var op = ops[k], seq = 0, bonus = 0, ptsMes = 0;
    dias.forEach(function (d) {
      if (op.diasOk[d]) {
        seq++;
        var ganhou = 1;
        if (seq % o.bonusCada === 0) { bonus++; ganhou++; }
        if (d.slice(0, 7) === mes) ptsMes += ganhou;
      } else if (d !== o.hoje) {
        seq = 0; // hoje ainda pode lançar: não quebra a sequência
      }
    });
    var diasOk = Object.keys(op.diasOk).length;
    var total = diasOk + bonus, resg = resgatado[k] || 0, saldo = total - resg;
    var grafias = Object.keys(op.grafias).sort(function (a, b) { return op.grafias[b] - op.grafias[a]; });
    // turno: o mais lançado primeiro ("Dia", "Noite" ou "Dia / Noite" se lançou nos dois)
    var turnos = Object.keys(op.turnos).sort(function (a, b) { return op.turnos[b] - op.turnos[a] || (a < b ? -1 : 1); });
    return {
      chave: k, nome: op.nomeFixo || grafias[0], turno: turnos.join(' / '), saldo: saldo, beneficios: Math.max(0, Math.floor(saldo / o.meta)),
      progresso: saldo > 0 ? saldo % o.meta : 0, diasOk: diasOk, bonus: bonus, total: total,
      resgatado: resg, sequencia: seq, pontosMes: ptsMes, ultimo: op.ultimo, atrasados: op.atrasados,
      grafias: grafias
    };
  });
  lista.sort(function (a, b) { return b.saldo - a.saldo || b.pontosMes - a.pontosMes || (a.nome < b.nome ? -1 : 1); });
  return { operadores: lista, nomesNovos: novos };
}

/** No prazo: registrado no dia do lançamento; Noite também até noiteAteHora do dia seguinte. */
function noPrazo_(r, noiteAteHora) {
  var dReg = r.registro.slice(0, 10), hora = Number(r.registro.slice(11, 13));
  if (dReg === r.data) return true;
  return r.turno === 'Noite' && dReg === diaSeguinte_(r.data) && hora < noiteAteHora;
}

function diaSeguinte_(s) {
  var p = s.split('-').map(Number), t = new Date(Date.UTC(p[0], p[1] - 1, p[2] + 1));
  return t.toISOString().slice(0, 10);
}

/** "  JOÃO  da Silva." -> "joao da silva" */
function normNome_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------------------
// Abas
// ---------------------------------------------------------------------------

function escreverPontos_(ss, r) {
  var aba = ss.getSheetByName(PONTOS.abaPontos) || ss.insertSheet(PONTOS.abaPontos);
  aba.clear();
  var cab = ['Operador', 'Turno', 'Saldo', 'Progresso p/ próximo benefício', '', 'Benefícios disponíveis',
             'Dias no prazo', 'Bônus', 'Total ganho', 'Resgatado', 'Sequência atual (dias)',
             'Pontos no mês', 'Último lançamento', 'Lançamentos fora do prazo', 'Nomes digitados'];
  var p = PONTOS.inicio.split('-');
  aba.getRange(1, 1).setValue('Programa de Pontos Buy Off · piloto').setFontSize(14).setFontWeight('bold');
  aba.getRange(2, 1).setValue('1 dia lançado no prazo = 1 ponto · ' + PONTOS.bonusCada + ' dias seguidos = +1 bônus · ' +
    PONTOS.meta + ' pontos = 1 benefício · Início: ' + p[2] + '/' + p[1] + '/' + p[0] +
    ' · Atualizado em ' + Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm')).setFontColor('#5a6474');
  aba.getRange(4, 1, 1, 20).breakApart(); // desfaz junções de versões antigas da aba
  aba.getRange(4, 1, 1, cab.length).setValues([cab]).setFontWeight('bold')
    .setBackground('#0f2a4a').setFontColor('#ffffff').setWrap(true);
  aba.getRange(4, 4, 1, 2).merge(); // título do progresso cobre o texto e a barra
  aba.setFrozenRows(4);

  if (r.operadores.length) {
    var linhas = r.operadores.map(function (x) {
      return [seguro_(x.nome), x.turno, x.saldo, x.progresso + ' de ' + PONTOS.meta, '', x.beneficios,
              x.diasOk, x.bonus, x.total, x.resgatado, x.sequencia, x.pontosMes,
              x.ultimo ? Utilities.parseDate(x.ultimo, TZ, 'yyyy-MM-dd') : '', x.atrasados,
              seguro_(x.grafias.join(' / '))];
    });
    // formato de número em tudo antes de gravar: colunas que mudaram de lugar não herdam o formato antigo (ex.: data)
    aba.getRange(5, 1, aba.getMaxRows() - 4, cab.length).setNumberFormat('0');
    aba.getRange(5, 1, linhas.length, cab.length).setValues(linhas);
    // barra de verdade (SPARKLINE). As opções ficam em P1:Q3 (colunas escondidas). O separador de
    // argumentos depende do idioma da planilha ("," em inglês, ";" em português): testa e usa o que funcionar.
    aba.getRange(1, 16, 3, 2).setValues([['charttype', 'bar'], ['max', PONTOS.meta], ['color1', '#17744A']]);
    aba.hideColumns(16, 2);
    var sep = separadorFormula_(aba.getRange(4, 16));
    aba.getRange(5, 5, linhas.length, 1).setFormulas(r.operadores.map(function (x) {
      return ['=SPARKLINE(' + x.progresso + sep + '$P$1:$Q$3)'];
    }));
    aba.getRange(5, 13, linhas.length, 1).setNumberFormat('dd/MM/yyyy');
    aba.getRange(5, 4, linhas.length, 1).setHorizontalAlignment('right');
    aba.getRange(5, 3, linhas.length, 1).setFontWeight('bold');
    // quem já tem benefício para resgatar fica em verde
    linhas.forEach(function (l, i) {
      if (l[5] > 0) aba.getRange(5 + i, 1, 1, cab.length).setBackground('#e6f4ea');
    });
  } else {
    aba.getRange(5, 1).setValue('Nenhum lançamento desde o início do piloto.');
  }
  aba.setColumnWidth(1, 200);
  aba.setColumnWidth(2, 95);
  aba.setColumnWidth(4, 70);
  aba.setColumnWidth(5, 160);
  aba.setColumnWidth(15, 260);
}

/** "," ou ";" conforme o idioma da planilha: testa =SUM(1,2) numa célula de rascunho e apaga. */
function separadorFormula_(cel) {
  cel.setFormula('=SUM(1,2)');
  SpreadsheetApp.flush();
  var ok = cel.getValue() === 3;
  cel.clearContent();
  return ok ? ',' : ';';
}

function abaNomes_(ss) {
  var aba = ss.getSheetByName(PONTOS.abaNomes);
  if (aba) return aba;
  aba = ss.insertSheet(PONTOS.abaNomes);
  aba.getRange(1, 1, 1, 2).setValues([['Nome digitado', 'Nome no programa']]).setFontWeight('bold');
  aba.getRange(1, 4).setValue('Preencha "Nome no programa" para juntar grafias diferentes da mesma pessoa ' +
    '(ex.: "Zé" e "José Silva" -> "José Silva"). Escreva "ignorar" para não contar (testes). ' +
    'Vazio = usa o nome como foi digitado. Nomes novos entram sozinhos nesta lista.').setWrap(true).setFontColor('#5a6474');
  aba.setColumnWidth(1, 220); aba.setColumnWidth(2, 220); aba.setColumnWidth(4, 380);
  aba.setFrozenRows(1);
  return aba;
}

function abaResgates_(ss) {
  var aba = ss.getSheetByName(PONTOS.abaResgates);
  if (aba) return aba;
  aba = ss.insertSheet(PONTOS.abaResgates);
  aba.getRange(1, 1, 1, 5).setValues([['Data', 'Operador', 'Benefício', 'Pontos', 'Observação']]).setFontWeight('bold');
  aba.setFrozenRows(1);
  aba.getRange('A2:A').setNumberFormat('dd/MM/yyyy');
  aba.getRange('C2:C').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(PONTOS.beneficios, true).setAllowInvalid(true).build());
  aba.getRange(1, 7).setValue('Anote cada resgate aqui. Operador = o nome como aparece na aba Pontos. ' +
    'Pontos vazio = ' + PONTOS.meta + '. A aba Pontos desconta do saldo na próxima atualização.')
    .setWrap(true).setFontColor('#5a6474');
  aba.setColumnWidth(2, 200); aba.setColumnWidth(3, 200); aba.setColumnWidth(7, 380);
  return aba;
}
