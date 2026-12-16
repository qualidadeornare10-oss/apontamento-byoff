/**
 * Apontamento Buy Off - servidor (Google Apps Script)
 *
 * Como usar (detalhes no README):
 *  1. Abra a planilha no Google Sheets > Extensões > Apps Script.
 *  2. Cole este arquivo inteiro no lugar do código padrão e salve.
 *  3. Rode a função setup() uma vez e autorize.
 *  4. Implantar > Nova implantação > App da Web
 *     (Executar como: Eu | Quem pode acessar: Qualquer pessoa).
 *
 * Segurança:
 *  - Toda gravação exige a CHAVE_LANCAMENTO; a leitura dos lançamentos exige a CHAVE_CONTROLE.
 *    Exceção: a ação "painel" não pede chave: devolve totais por setor e dia e a lista de quem
 *    lançou em cada setor (nome, turno, quantidade e se está lançando, sem a data exata;
 *    sem observação, fotos nem ID).
 *    As chaves ficam nas Propriedades do script, nunca no código do site.
 *  - O servidor revalida tudo (setor, códigos, números, datas) e recalcula
 *    semana, peças ruins e refugo; não confia no que vem do navegador.
 *  - Textos que começam com = + - @ são gravados como texto (evita injeção de fórmula).
 *  - Limite de lançamentos por janela de 10 minutos e trava contra gravação simultânea.
 *  - Fotos (opcionais, até 3): só JPEG, tamanho limitado, salvas numa pasta PRIVADA do Drive.
 */

// Aba nova para o piloto de 10 setores: entraram códigos novos, então as colunas mudaram.
// As abas antigas ("Lançamentos", "Lançamentos IBOTIC", "Lançamentos Piloto" e
// "Lançamentos Piloto 5 Setores") ficam intactas como histórico.
var ABA = 'Lançamentos Piloto 10 Setores';
var TZ = 'America/Sao_Paulo';

// Piloto: só estes 10 setores são aceitos (mesmos ids do app.js).
// cods = códigos Q aceitos em cada setor (os do Diário de Produção de papel do setor).
// antigos = nomes anteriores do setor, para os lançamentos antigos continuarem no setor certo.
var SETORES = {
  'tagliabue': { nome: 'TAGLIABUE',
    cods: ['Q1','Q72','Q86','Q94','Q95','Q99','Q118','Q120','Q126','Q147','Q156','Q157','Q170'] },
  'ibotic': { nome: 'IBOTIC',
    cods: ['Q1','Q72','Q73','Q81','Q88','Q94','Q95','Q120','Q147','Q179'] },
  'polimento': { nome: 'POLIMENTO',
    cods: ['Q1','Q72','Q73','Q74','Q76','Q77','Q79','Q80','Q81','Q94','Q95','Q99'] },
  'madeirado-uv': { nome: 'UV 1', antigos: ['MADEIRADO UV'],
    cods: ['Q1','Q65','Q66','Q79','Q81','Q88','Q92','Q94','Q95','Q96','Q99','Q147','Q201','Q202','Q206','Q207'] },
  'madeirado-colorido': { nome: 'UV 2', antigos: ['MADEIRADO COLORIDO'],
    cods: ['Q1','Q79','Q80','Q81','Q87','Q88','Q94','Q95','Q99','Q109','Q111','Q126','Q147','Q154'] },
  'aspersul': { nome: 'ASPERSUL',
    cods: ['Q1','Q73','Q77','Q88','Q94','Q95','Q99','Q147','Q177'] },
  'aspersul-primer': { nome: 'ASPERSUL PRIMER',
    cods: ['Q1','Q94','Q95','Q96','Q99','Q147','Q166','Q201','Q202'] },
  'lixacao-colorido': { nome: 'LIXAÇÃO COLORIDO',
    cods: ['Q1','Q72','Q86','Q94','Q95','Q99','Q118','Q120','Q126','Q147','Q156','Q157','Q170'] },
  'lixacao-madeirado': { nome: 'LIXAÇÃO MADEIRADO',
    cods: ['Q1','Q74','Q86','Q88','Q94','Q95','Q99','Q118','Q120','Q126','Q147'] },
  'sputzza': { nome: 'SPUTZZA',
    cods: ['Q1','Q72','Q73','Q81','Q88','Q94','Q95','Q120','Q179'] },

  // Piloto da Usinagem: area 'usinagem' grava na aba da Usinagem (AREAS, mais abaixo).
  // Setor sem "area" é da Pintura. Setor sem "turnos" tem Dia e Noite.
  'skipper-1': { nome: 'SKIPPER 1', area: 'usinagem',
    cods: ['Q149','Q151','Q33','Q109','Q115','Q51','Q60','Q143','Q153','Q191','Q192','Q118','Q171','Q172'] },
  'skipper-2': { nome: 'SKIPPER 2', area: 'usinagem',
    cods: ['Q60','Q143','Q69','Q120','Q109','Q112','Q110'] },
  'marcenaria': { nome: 'MARCENARIA', area: 'usinagem',
    cods: ['Q100','Q126','Q195','Q107','Q94','Q1','Q105','Q112','Q194'] },
  'holzma-1': { nome: 'HOLZMA 1', area: 'usinagem',
    cods: ['Q60','Q61','Q62','Q145','Q105','Q204'] },
  'holzma-2': { nome: 'HOLZMA 2', area: 'usinagem',
    cods: ['Q60','Q61','Q62','Q145','Q105','Q204'] },
  'rover-a': { nome: 'ROVER A', area: 'usinagem',
    cods: ['Q147','Q151','Q203','Q51','Q143','Q145','Q172','Q100','Q120','Q121','Q3','Q31','Q146'] },
  'rover-a-nova': { nome: 'ROVER A NOVA', area: 'usinagem',
    cods: ['Q148','Q150','Q151','Q109','Q60','Q9','Q143','Q144','Q145','Q153','Q191','Q192','Q33','Q34'] },
  'rover-b': { nome: 'ROVER B', area: 'usinagem', turnos: ['Dia', 'Tarde', 'Noite'],
    cods: ['Q147','Q149','Q114','Q151','Q143','Q203','Q145','Q146','Q1','Q191','Q192','Q69','Q109','Q172'] },
  'coladeira-madeirado': { nome: 'COLADEIRA MADEIRADO', area: 'usinagem',
    cods: ['Q99','Q100','Q120','Q195','Q60','Q143'] },
  'coladeira-bp': { nome: 'COLADEIRA BP', area: 'usinagem',
    cods: ['Q2','Q131','Q132','Q109','Q33','Q194','Q193','Q55','Q60','Q143','Q145','Q105','Q195','Q142'] },
  'coladeira-colorido': { nome: 'COLADEIRA COLORIDO', area: 'usinagem',
    cods: ['Q99','Q100','Q195','Q126'] },
  'corredor': { nome: 'CORREDOR', area: 'usinagem',
    cods: ['Q112','Q1','Q32','Q100','Q129','Q123','Q171','Q101','Q118','Q172','Q104','Q109'] },
  'corredor-bp': { nome: 'CORREDOR BP', area: 'usinagem',
    cods: ['Q147','Q129','Q1','Q112','Q143','Q144','Q145','Q146','Q104','Q172','Q192','Q69','Q109','Q61'] }
};

// Todos os códigos do piloto, em ordem numérica crescente (mesma lista e ordem do app.js).
// Cada código é uma coluna da planilha.
var DEFEITOS = [
  ['Q1', 'Peça batida'],
  ['Q65', 'Bordo madeirado não quebrado a quina'],
  ['Q66', 'Falta pintar o vão padrão'],
  ['Q72', 'Pintura escorrida'],
  ['Q73', 'Peça na cor errada'],
  ['Q74', 'Peça fora de tonalidade'],
  ['Q76', 'Peça sem pintura'],
  ['Q77', 'Empapelamento incorreto'],
  ['Q79', 'Pintura manchada'],
  ['Q80', 'Pintura desplacando'],
  ['Q81', 'Pintura com impureza'],
  ['Q86', 'Falta calafetação Paris'],
  ['Q87', 'Cola da etiqueta'],
  ['Q88', 'Marca de cola da lixa na peça'],
  ['Q92', 'Pintura áspera'],
  ['Q94', 'Buraco na peça'],
  ['Q95', 'Preparação incorreta'],
  ['Q96', 'Pintura com falha'],
  ['Q99', 'Bordo descolado'],
  ['Q109', 'Medida errada (espessura / tamanho)'],
  ['Q111', 'Usinagem serrilhada'],
  ['Q118', 'Falta de bordo'],
  ['Q120', 'Bordo aberto'],
  ['Q126', 'Bordo quebrado'],
  ['Q147', 'Falta de identificação (etiqueta)'],
  ['Q154', 'Peça na pilha errada (outro acabamento)'],
  ['Q156', 'Peça batida do retrabalho'],
  ['Q157', 'Peça do retrabalho sem identificação'],
  ['Q166', 'Montagem da pilha errada'],
  ['Q170', 'Limpeza da esteira Sputzza'],
  ['Q177', 'Excesso de massa'],
  ['Q179', 'Etiqueta colocada do lado errado'],
  ['Q201', 'Risco na peça'],
  ['Q202', 'Marca da etiqueta na peça'],
  ['Q206', 'Marca do rolo'],
  ['Q207', 'Peça queimada']
];

// Códigos da Usinagem (Diário de Produção de papel de cada máquina), em ordem numérica.
// Cada código é uma coluna da aba da Usinagem. Mesma lista e descrições do app.js.
var DEFEITOS_USINAGEM = [
  ['Q1', 'Peça batida'],
  ['Q2', 'Acabamento errado'],
  ['Q3', 'Peça solicitada errada'],
  ['Q9', 'Peça duplicada'],
  ['Q31', 'Puxador errado'],
  ['Q32', 'Danificado na máquina'],
  ['Q33', 'Etiqueta errada'],
  ['Q34', 'Perfil errado'],
  ['Q51', 'Falta de iluminação / LED'],
  ['Q55', 'BP trincado / batido'],
  ['Q60', 'Informação errada'],
  ['Q61', 'Plano de corte errado'],
  ['Q62', 'Informação a mais na etiqueta'],
  ['Q69', 'Etiqueta não lendo'],
  ['Q94', 'Buraco na peça'],
  ['Q99', 'Bordo descolado'],
  ['Q100', 'Bordo batido'],
  ['Q101', 'Bordo riscado'],
  ['Q104', 'Falta de usinagem'],
  ['Q105', 'Laminado / madeirado quebrado'],
  ['Q107', 'Madeirado / laminado queimado de lixa'],
  ['Q109', 'Medida errada (espessura / tamanho)'],
  ['Q110', 'Fora de esquadro'],
  ['Q112', 'Usinagem errada'],
  ['Q114', 'Sentido de veio errado'],
  ['Q115', 'Peça fora de medida (detalhe à parte)'],
  ['Q118', 'Falta de bordo'],
  ['Q120', 'Bordo aberto'],
  ['Q121', 'Bordo maior / menor'],
  ['Q123', 'Bordos diferentes, liso e com textura'],
  ['Q126', 'Bordo quebrado'],
  ['Q129', 'Usinagem ruim'],
  ['Q131', 'Peça riscada'],
  ['Q132', 'Peça serrilhada'],
  ['Q142', 'Erro de projeto'],
  ['Q143', 'Sem informação na etiqueta'],
  ['Q144', 'Erro de intranet'],
  ['Q145', 'Erro de sistema / estrutura'],
  ['Q146', 'Desenho det. parte errado / nota'],
  ['Q147', 'Falta de identificação (etiqueta)'],
  ['Q148', 'Falta carimbo'],
  ['Q149', 'CAM faltando usinagem'],
  ['Q150', 'Falta do CAM na OP'],
  ['Q151', 'CAM errado'],
  ['Q153', 'Falta CAM na etiqueta'],
  ['Q171', 'Não vai bordo'],
  ['Q172', 'Bordo do lado errado (X / Y / Z)'],
  ['Q191', 'Faltou informação no CAM'],
  ['Q192', 'Erro de desenho'],
  ['Q193', 'Lâmina amassada'],
  ['Q194', 'Lâmina com bolha'],
  ['Q195', 'Trocar de bordo'],
  ['Q203', 'Código de CAM não lendo'],
  ['Q204', 'Falha na matéria-prima']
];

// Cada área grava na sua aba, com as suas colunas de códigos.
// A Pintura continua na ABA de sempre (é a que o Pontos.gs, o painel e o chatbot leem).
var AREAS = {
  pintura:  { nome: 'Pintura',  aba: ABA, defeitos: DEFEITOS },
  usinagem: { nome: 'Usinagem', aba: 'Lançamentos Usinagem', defeitos: DEFEITOS_USINAGEM }
};

/** Área do setor ('pintura' quando o setor não diz). */
function areaSetor_(id) { return SETORES[id].area || 'pintura'; }

/** Turnos aceitos no setor (a Rover B tem Tarde). */
function turnosSetor_(id) { return SETORES[id].turnos || TURNOS; }

var TURNOS = ['Dia', 'Noite'];

// Como a produção foi contada: peça a peça ou em pilhas (várias peças)
var UNIDADES = ['Peça', 'Pilha'];

// Peças estimadas por pilha (estudo das pilhas de 1,70 m). Mesmo valor do app.js e do chatbot.
// Vai para a coluna "Peças (estim.)": em peça = a produção; em pilha = pilhas × PECAS_POR_PILHA.
var PECAS_POR_PILHA = 125;

// Lançamentos antigos sem contagem (a opção saiu do formulário; só para leitura)
var PROD_NAO_CONTADA = 'Não contada';

var LIMITES = {
  corpo: 2500000,         // tamanho máximo da requisição (caracteres; comporta 3 fotos)
  fotos: 3,               // fotos por lançamento
  fotoBytes: 600000,      // tamanho máximo de cada foto (~600 KB)
  fotos10min: 300,        // teto global de fotos por 10 minutos
  operador: 60,
  obs: 500,
  producao: 100000,
  diasPassado: 90,        // aceita lançamentos de até 90 dias atrás
  diasFuturo: 1,          // e no máximo 1 dia à frente
  lancamentos10min: 300,  // teto global de gravações por 10 minutos
  leitura: 2000           // máximo de linhas devolvidas ao Controle
};

// Posições das colunas (0 = coluna A). Não reordene as colunas da planilha.
// Até "Refugo %" é igual em todas as abas; depois vêm os códigos da área, Observação, Fotos e Peças.
function colunas_(defeitos) {
  var c = { criado: 0, id: 1, data: 2, ano: 3, semana: 4, setor: 5, turno: 6, operador: 7,
            producao: 8, unidade: 9, ruins: 10, refugo: 11, def0: 12 };
  c.obs = c.def0 + defeitos.length;
  c.fotos = c.obs + 1;
  c.pecas = c.fotos + 1; // entrou depois: fica no fim para não mexer nas colunas que já têm dados
  return c;
}
var COL = colunas_(DEFEITOS); // colunas da aba da Pintura (o Pontos.gs usa)
var TITULO_PECAS = 'Peças (estim.)';

function cabecalho_(defeitos) {
  return ['Registrado em', 'ID', 'Data', 'Ano', 'Semana', 'Setor', 'Turno', 'Operador',
          'Produção', 'Unidade', 'Peças ruins', 'Refugo %']
    .concat((defeitos || DEFEITOS).map(function (d) { return d[0] + ' ' + d[1]; }))
    .concat(['Observação', 'Fotos', TITULO_PECAS]);
}

/** Produção em peças: a contada, ou pilhas × PECAS_POR_PILHA. '' quando não há produção. */
function pecasEstimadas_(producao, unidade) {
  if (typeof producao !== 'number' || isNaN(producao)) return '';
  return unidade === 'Pilha' ? producao * PECAS_POR_PILHA : producao;
}

// ---------------------------------------------------------------------------
// Funções para rodar manualmente no editor
// ---------------------------------------------------------------------------

/** Rode uma vez (e de novo após atualizar o código): cria a aba, as chaves e a pasta de fotos. */
function setup() {
  SpreadsheetApp.getActiveSpreadsheet().setSpreadsheetTimeZone(TZ);
  aba_();
  aba_('usinagem');
  Logger.log('Pasta das fotos (privada): ' + pastaFotos_().getUrl());
  var props = PropertiesService.getScriptProperties();
  ['CHAVE_LANCAMENTO', 'CHAVE_CONTROLE'].forEach(function (k) {
    if (!props.getProperty(k)) props.setProperty(k, novaChave_());
  });
  mostrarChaves();
}

/** Mostra as chaves atuais no registro de execução. */
function mostrarChaves() {
  var props = PropertiesService.getScriptProperties();
  Logger.log('CHAVE_LANCAMENTO (vai no QR code): ' + props.getProperty('CHAVE_LANCAMENTO'));
  Logger.log('CHAVE_CONTROLE (só para quem acompanha os números): ' + props.getProperty('CHAVE_CONTROLE'));
}

/**
 * Rode uma vez depois de atualizar o código: preenche "Peças (estim.)" e o Refugo % das linhas
 * que já existiam (as novas já saem preenchidas). Não mexe em linha que já tem o valor.
 */
function preencherPecasEstimadas() {
  var aba = aba_(), ult = aba.getLastRow();
  if (ult < 2) return Logger.log('Nenhuma linha para preencher.');
  var n = ult - 1;
  var prod = aba.getRange(2, COL.producao + 1, n, 4).getValues(); // Produção, Unidade, Peças ruins, Refugo %
  var pecas = aba.getRange(2, COL.pecas + 1, n, 1).getValues();
  var mudou = 0;
  for (var i = 0; i < n; i++) {
    if (pecas[i][0] !== '') continue;
    var p = pecasEstimadas_(prod[i][0], String(prod[i][1]));
    if (p === '') continue;
    pecas[i][0] = p;
    if (prod[i][3] === '' && p > 0) prod[i][3] = (Number(prod[i][2]) || 0) / p;
    mudou++;
  }
  aba.getRange(2, COL.pecas + 1, n, 1).setValues(pecas);
  aba.getRange(2, COL.producao + 1, n, 4).setValues(prod);
  Logger.log('Linhas preenchidas: ' + mudou);
}

/** Gera chaves novas. Use se um QR code ou a chave de controle vazar. */
function trocarChaves() {
  var props = PropertiesService.getScriptProperties();
  props.setProperty('CHAVE_LANCAMENTO', novaChave_());
  props.setProperty('CHAVE_CONTROLE', novaChave_());
  mostrarChaves();
}

// ---------------------------------------------------------------------------
// Web App
// ---------------------------------------------------------------------------

function doGet() {
  return resp_({ ok: true });
}

function doPost(e) {
  try {
    var corpo = e && e.postData && e.postData.contents;
    if (!corpo || corpo.length > LIMITES.corpo) return resp_({ ok: false, erro: 'requisicao_invalida' });
    var req;
    try { req = JSON.parse(corpo); } catch (_) { return resp_({ ok: false, erro: 'requisicao_invalida' }); }
    if (!req || typeof req !== 'object' || Array.isArray(req)) return resp_({ ok: false, erro: 'requisicao_invalida' });

    switch (req.acao) {
      case 'verificar':
        if (!chaveOk_(req.chave, 'CHAVE_LANCAMENTO')) return resp_({ ok: false, erro: 'chave_invalida' });
        return resp_({ ok: true });
      case 'lancar':
        if (!chaveOk_(req.chave, 'CHAVE_LANCAMENTO')) return resp_({ ok: false, erro: 'chave_invalida' });
        return lancar_(req.dados);
      case 'ranking': // pontuação para o operador ver depois de lançar (Pontos.gs)
        if (!chaveOk_(req.chave, 'CHAVE_LANCAMENTO')) return resp_({ ok: false, erro: 'chave_invalida' });
        var rk = rankingPublico_(texto_(req.operador, LIMITES.operador));
        rk.ok = true;
        return resp_(rk);
      case 'listar':
        if (!chaveOk_(req.chave, 'CHAVE_CONTROLE')) return resp_({ ok: false, erro: 'chave_invalida' });
        return listar_(req.area); // sem área = Pintura (o chatbot não manda área)
      case 'painel': // totais por setor e dia + quem lançou em cada setor: alimenta a Planta 3D (sem chave)
        return painel_();
      default:
        return resp_({ ok: false, erro: 'acao_invalida' });
    }
  } catch (err) {
    console.error(err && err.stack ? err.stack : err);
    return resp_({ ok: false, erro: 'interno' }); // não devolve detalhes internos
  }
}

// ---------------------------------------------------------------------------
// Gravação
// ---------------------------------------------------------------------------

function lancar_(dados) {
  var v = validar_(dados);
  if (v.erro) return resp_({ ok: false, erro: 'dados_invalidos', detalhe: v.erro });
  var r = v.registro;

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return resp_({ ok: false, erro: 'ocupado' });
  try {
    var cache = CacheService.getScriptCache();
    var janela = 'cnt:' + Math.floor(Date.now() / 600000);
    var n = Number(cache.get(janela) || 0);
    var nf = Number(cache.get('f' + janela) || 0);

    var aba = aba_(areaSetor_(r.setor));
    var busca = procurar_(aba, r);
    if (busca.repetido) return resp_({ ok: true, repetido: true, duplicados: 0 }); // reenvio do mesmo lançamento
    // Cooldown: 1 lançamento por setor, data e turno. Para corrigir, apague a linha antiga na planilha e lance de novo.
    if (busca.duplicados > 0) return resp_({ ok: false, erro: 'ja_lancado' });
    if (n >= LIMITES.lancamentos10min) return resp_({ ok: false, erro: 'limite' });
    if (r.fotos.length && nf + r.fotos.length > LIMITES.fotos10min) return resp_({ ok: false, erro: 'limite' });

    var links = salvarFotos_(r);
    aba.appendRow(linha_(r, links));
    cache.put(janela, String(n + 1), 700);
    if (r.fotos.length) cache.put('f' + janela, String(nf + r.fotos.length), 700);
    cache.remove('ranking'); // o ranking do formulário recalcula com este lançamento
    return resp_({ ok: true, duplicados: busca.duplicados });
  } finally {
    lock.releaseLock();
  }
}

function validar_(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { erro: 'Dados ausentes.' };

  var id = String(d.id || '');
  if (!/^[A-Za-z0-9-]{8,64}$/.test(id)) return { erro: 'Identificador do lançamento inválido.' };

  var setor = String(d.setor || '');
  if (!Object.prototype.hasOwnProperty.call(SETORES, setor)) return { erro: 'Setor inválido.' };

  var operador = texto_(d.operador, LIMITES.operador);
  if (!operador) return { erro: 'Informe o operador.' };

  var data = String(d.data || '');
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data);
  if (!m) return { erro: 'Data inválida.' };
  var y = +m[1], mo = +m[2], dd = +m[3];
  var dt = Date.UTC(y, mo - 1, dd);
  var chk = new Date(dt);
  if (chk.getUTCFullYear() !== y || chk.getUTCMonth() !== mo - 1 || chk.getUTCDate() !== dd) return { erro: 'Data inválida.' };
  var h = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd').split('-').map(Number);
  var dias = (dt - Date.UTC(h[0], h[1] - 1, h[2])) / 864e5;
  if (dias > LIMITES.diasFuturo) return { erro: 'A data está no futuro.' };
  if (dias < -LIMITES.diasPassado) return { erro: 'A data é antiga demais (mais de ' + LIMITES.diasPassado + ' dias).' };

  var turno = String(d.turno || '');
  if (turnosSetor_(setor).indexOf(turno) < 0) return { erro: 'Turno inválido para o setor ' + SETORES[setor].nome + '.' };

  var unidade = String(d.unidade || '');
  if (UNIDADES.indexOf(unidade) < 0) return { erro: 'Informe se a produção foi contada por peça ou por pilha.' };

  var producao = inteiro_(d.producao, 0, LIMITES.producao);
  if (producao === null) return { erro: 'Produção inválida.' };

  // só os códigos do setor escolhido
  var defeitos = {}, ruins = 0, codigos = {};
  SETORES[setor].cods.forEach(function (c) { codigos[c] = true; });
  var bruto = d.defeitos || {};
  if (typeof bruto !== 'object' || Array.isArray(bruto)) return { erro: 'Defeitos inválidos.' };
  var chaves = Object.keys(bruto);
  for (var i = 0; i < chaves.length; i++) {
    var k = chaves[i];
    if (!Object.prototype.hasOwnProperty.call(codigos, k)) return { erro: 'Código ' + String(k).slice(0, 10) + ' não pertence ao setor ' + SETORES[setor].nome + '.' };
    var q = inteiro_(bruto[k], 0, LIMITES.producao);
    if (q === null) return { erro: 'Quantidade inválida no código ' + k + '.' };
    if (q > 0) { defeitos[k] = q; ruins += q; }
  }
  // em pilhas não dá para comparar: os defeitos são contados por peça
  if (unidade === 'Peça' && ruins > producao) return { erro: 'Peças ruins (' + ruins + ') passam da produção (' + producao + ' peças).' };

  var obs = texto_(d.obs, LIMITES.obs) || '';
  var w = semanaIso_(y, mo, dd);

  var fotos = [];
  if (d.fotos !== undefined && d.fotos !== null) {
    if (!Array.isArray(d.fotos) || d.fotos.length > LIMITES.fotos) return { erro: 'Máximo de ' + LIMITES.fotos + ' fotos por lançamento.' };
    var maxB64 = Math.ceil(LIMITES.fotoBytes / 3) * 4;
    for (var f = 0; f < d.fotos.length; f++) {
      var b64 = d.fotos[f];
      if (typeof b64 !== 'string' || b64.length < 100 || b64.length > maxB64 || !/^[A-Za-z0-9+\/]+={0,2}$/.test(b64)) return { erro: 'Foto ' + (f + 1) + ' inválida ou grande demais.' };
      var bytes;
      try { bytes = Utilities.base64Decode(b64); } catch (_) { return { erro: 'Foto ' + (f + 1) + ' inválida.' }; }
      // assinatura de arquivo JPEG: FF D8 FF
      if (bytes.length > LIMITES.fotoBytes || (bytes[0] & 255) !== 0xFF || (bytes[1] & 255) !== 0xD8 || (bytes[2] & 255) !== 0xFF) return { erro: 'Foto ' + (f + 1) + ' não é uma imagem JPEG válida.' };
      fotos.push(bytes);
    }
  }

  return { registro: { id: id, setor: setor, operador: operador, data: data, ano: w.ano, semana: w.sem,
    turno: turno, producao: producao, unidade: unidade, defeitos: defeitos, ruins: ruins, obs: obs, fotos: fotos } };
}

/** Salva as fotos na pasta privada e devolve os links (um por linha). */
function salvarFotos_(r) {
  if (!r.fotos.length) return '';
  var pasta = pastaFotos_();
  return r.fotos.map(function (bytes, i) {
    var nome = r.data + '_' + r.setor + '_' + r.turno + '_' + r.id.slice(0, 8) + '_' + (i + 1) + '.jpg';
    return pasta.createFile(Utilities.newBlob(bytes, 'image/jpeg', nome)).getUrl();
  }).join('\n');
}

function pastaFotos_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('FOTOS_PASTA_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (_) {} }
  var pasta = DriveApp.createFolder('Buy Off - Fotos');
  props.setProperty('FOTOS_PASTA_ID', pasta.getId());
  return pasta;
}

function linha_(r, links) {
  return [
    new Date(),
    r.id,
    Utilities.parseDate(r.data, TZ, 'yyyy-MM-dd'),
    r.ano,
    r.semana,
    SETORES[r.setor].nome,
    r.turno,
    seguro_(r.operador),
    r.producao,
    r.unidade,
    r.ruins,
    // refugo % sobre as peças (em pilha, sobre as peças estimadas)
    pecasEstimadas_(r.producao, r.unidade) > 0 ? r.ruins / pecasEstimadas_(r.producao, r.unidade) : ''
  ].concat(AREAS[areaSetor_(r.setor)].defeitos.map(function (x) { return r.defeitos[x[0]] || ''; }))
   .concat([seguro_(r.obs), links || '', pecasEstimadas_(r.producao, r.unidade)]);
}

/** Procura o mesmo ID (reenvio) e conta lançamentos do mesmo setor/data/turno nas últimas 1000 linhas. */
function procurar_(aba, r) {
  var ult = aba.getLastRow();
  if (ult < 2) return { repetido: false, duplicados: 0 };
  var ini = Math.max(2, ult - 999);
  var vals = aba.getRange(ini, COL.id + 1, ult - ini + 1, COL.turno - COL.id + 1).getValues();
  var nome = SETORES[r.setor].nome, dup = 0;
  for (var i = 0; i < vals.length; i++) {
    var l = vals[i];
    if (String(l[0]) === r.id) return { repetido: true, duplicados: 0 };
    var dStr = ehData_(l[COL.data - COL.id]) ? Utilities.formatDate(l[COL.data - COL.id], TZ, 'yyyy-MM-dd') : String(l[COL.data - COL.id]);
    if (dStr === r.data && l[COL.setor - COL.id] === nome && l[COL.turno - COL.id] === r.turno) dup++;
  }
  return { repetido: false, duplicados: dup };
}

// ---------------------------------------------------------------------------
// Leitura (aba Controle)
// ---------------------------------------------------------------------------

function listar_(area) {
  area = (typeof area === 'string' && Object.prototype.hasOwnProperty.call(AREAS, area)) ? area : 'pintura';
  var DEFEITOS = AREAS[area].defeitos, COL = colunas_(DEFEITOS); // colunas da aba desta área
  var aba = aba_(area);
  var ult = aba.getLastRow();
  if (ult < 2) return resp_({ ok: true, area: area, registros: [] });
  var ini = Math.max(2, ult - LIMITES.leitura + 1);
  var vals = aba.getRange(ini, 1, ult - ini + 1, cabecalho_(DEFEITOS).length).getValues();
  var inv = {};
  Object.keys(SETORES).forEach(function (k) {
    if (areaSetor_(k) !== area) return;
    inv[SETORES[k].nome] = k;
    (SETORES[k].antigos || []).forEach(function (n) { inv[n] = k; }); // lançamentos com o nome antigo
  });

  var regs = [];
  vals.forEach(function (l) {
    if (!l[COL.id]) return;
    var def = {};
    DEFEITOS.forEach(function (x, i) { var q = Number(l[COL.def0 + i]); if (q > 0) def[x[0]] = q; });
    regs.push({
      id: String(l[COL.id]),
      criadoEm: ehData_(l[COL.criado]) ? l[COL.criado].toISOString() : String(l[COL.criado]),
      data: ehData_(l[COL.data]) ? Utilities.formatDate(l[COL.data], TZ, 'yyyy-MM-dd') : String(l[COL.data]),
      ano: Number(l[COL.ano]) || 0,
      semana: Number(l[COL.semana]) || 0,
      setorNome: String(l[COL.setor]),
      setor: inv[l[COL.setor]] || '',
      turno: String(l[COL.turno]),
      operador: String(l[COL.operador]),
      producao: typeof l[COL.producao] === 'number' ? l[COL.producao] : (l[COL.producao] === '' || l[COL.producao] === PROD_NAO_CONTADA ? null : Number(l[COL.producao]) || 0),
      unidade: String(l[COL.unidade]) === 'Pilha' ? 'Pilha' : 'Peça',
      ruins: Number(l[COL.ruins]) || 0,
      // peças da coluna "Peças (estim.)"; linha antiga sem o valor: null (quem lê calcula)
      pecas: typeof l[COL.pecas] === 'number' ? l[COL.pecas] : null,
      defeitos: def,
      obs: String(l[COL.obs] || ''),
      fotos: String(l[COL.fotos] || '').split('\n').filter(function (u) { return /^https:\/\//.test(u); }).length
    });
  });
  regs.reverse(); // mais recentes primeiro
  return resp_({ ok: true, area: area, registros: regs });
}

// ---------------------------------------------------------------------------
// Painel público (Planta 3D dos processos)
// ---------------------------------------------------------------------------

// Configuração do painel. Ele NÃO pede chave: devolve totais por setor e dia
// (lançamentos, peças, peças ruins e quantidade por código de defeito).
// Também devolve quem lançou em cada setor (nome, turno, quantos lançamentos em 7, 30 e
// 90 dias e uma faixa de "está lançando?"), para a planta mostrar o Buy Off de cada máquina.
// Os nomes vão SEM a data exata, para não dar para ligar uma pessoa ao refugo de um dia.
// Nunca devolve observação, fotos, ID, horário nem números de produção, ruins ou defeitos por pessoa.
var PAINEL = {
  dias: 90,            // quantos dias para trás entram nos totais
  cacheSeg: 300,       // a resposta fica 5 minutos em cache (muita gente abrindo não pesa na planilha)
  cacheChave: 'painel:v2'
};

/**
 * Totais do Buy Off por setor e por dia, mais quem lançou (nome e turno) em cada setor.
 * Formato: { ok, geradoEm, pecasPorPilha, dias: [ { d, s, n, p, r, rc, pi, q } ], ops: [ { s, o, t, n7, n30, n90, r } ] }
 *   d = data (aaaa-mm-dd)          s = id do setor (mesmos ids de SETORES)
 *   n = lançamentos                p = peças (contadas + pilhas × PECAS_POR_PILHA)
 *   r = peças ruins (todas)        rc = peças ruins dos lançamentos com produção (para o refugo %)
 *   pi = 1 se teve pilha (número estimado)
 *   q = { código: quantidade } só dos códigos com quantidade > 0
 *   ops = quem lançou, sem data: s = setor, o = operador (como foi digitado), t = turno,
 *         n7 / n30 / n90 = lançamentos dessa pessoa nesse setor e turno nos últimos 7, 30 e 90 dias,
 *         r = está lançando? 0 = lançou hoje, 1 = há 1 a 3 dias, 2 = há 4 a 7 dias, 3 = há mais de 7 dias
 */
function painel_() {
  var cache = CacheService.getScriptCache();
  var guardado = cache.get(PAINEL.cacheChave);
  if (guardado) return ContentService.createTextOutput(guardado).setMimeType(ContentService.MimeType.JSON);

  var out = { ok: true, geradoEm: new Date().toISOString(), pecasPorPilha: PECAS_POR_PILHA, dias: [], ops: [] };
  var aba = aba_();
  var ult = aba.getLastRow();
  if (ult >= 2) {
    var vals = aba.getRange(2, 1, ult - 1, cabecalho_().length).getValues();
    var inv = {};
    Object.keys(SETORES).forEach(function (k) {
      inv[SETORES[k].nome] = k;
      (SETORES[k].antigos || []).forEach(function (n) { inv[n] = k; });
    });
    var dia_ = function (n) { return Utilities.formatDate(new Date(Date.now() - n * 86400000), TZ, 'yyyy-MM-dd'); };
    var limite = dia_(PAINEL.dias), lim7 = dia_(6), lim30 = dia_(29);   // 7 e 30 dias contando hoje
    var grupos = {}, pessoas = {};
    vals.forEach(function (l) {
      if (!l[COL.id]) return;
      var s = inv[l[COL.setor]];
      if (!s) return;
      var d = ehData_(l[COL.data]) ? Utilities.formatDate(l[COL.data], TZ, 'yyyy-MM-dd') : String(l[COL.data]);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < limite) return;
      var k = d + '|' + s;
      var g = grupos[k] || (grupos[k] = { d: d, s: s, n: 0, p: 0, r: 0, rc: 0, pi: 0, q: {} });
      var ruins = Number(l[COL.ruins]) || 0;
      g.n++;
      var o = String(l[COL.operador] || '').replace(/\s+/g, ' ').trim().slice(0, LIMITES.operador);
      if (o) {
        var t = String(l[COL.turno] || '');
        var kp = s + '|' + o + '|' + t;
        var pe = pessoas[kp] || (pessoas[kp] = { s: s, o: o, t: t, n7: 0, n30: 0, n90: 0, ult: '' });
        pe.n90++;
        if (d > pe.ult) pe.ult = d;
        if (d >= lim30) pe.n30++;
        if (d >= lim7) pe.n7++;
      }
      g.r += ruins;
      var prod = l[COL.producao];
      var temProd = typeof prod === 'number' || (prod !== '' && prod !== PROD_NAO_CONTADA && !isNaN(Number(prod)));
      if (temProd) {
        prod = Number(prod) || 0;
        if (String(l[COL.unidade]) === 'Pilha') {
          g.pi = 1;
          g.p += typeof l[COL.pecas] === 'number' ? l[COL.pecas] : prod * PECAS_POR_PILHA;
        } else {
          g.p += prod;
        }
        g.rc += ruins;
      }
      DEFEITOS.forEach(function (x, i) {
        var q = Number(l[COL.def0 + i]);
        if (q > 0) g.q[x[0]] = (g.q[x[0]] || 0) + q;
      });
    });
    out.dias = Object.keys(grupos).sort().map(function (k) { return grupos[k]; });
    // a data do último lançamento NÃO sai: vira só uma faixa (hoje / 1-3 / 4-7 / mais de 7 dias)
    var hoje = dia_(0), lim3 = dia_(3);
    out.ops = Object.keys(pessoas).sort().map(function (k) {
      var pe = pessoas[k];
      pe.r = pe.ult >= hoje ? 0 : pe.ult >= lim3 ? 1 : pe.ult >= lim7 ? 2 : 3;
      delete pe.ult;
      return pe;
    });
  }

  var txt = JSON.stringify(out);
  // o cache do Apps Script aceita até 100 KB por item; se passar, só não guarda
  if (txt.length < 95000) { try { cache.put(PAINEL.cacheChave, txt, PAINEL.cacheSeg); } catch (_) {} }
  return ContentService.createTextOutput(txt).setMimeType(ContentService.MimeType.JSON);
}

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

/** Aba de lançamentos da área ('pintura' quando não informada). Cria a aba e o cabeçalho se faltar. */
function aba_(area) {
  var A = AREAS[area || 'pintura'], COL = colunas_(A.defeitos);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var aba = ss.getSheetByName(A.aba) || ss.insertSheet(A.aba);
  if (aba.getLastRow() === 0) {
    var cab = cabecalho_(A.defeitos);
    aba.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold');
    aba.setFrozenRows(1);
    aba.getRange('A:A').setNumberFormat('dd/MM/yyyy HH:mm:ss');
    aba.getRange('C:C').setNumberFormat('dd/MM/yyyy');
    aba.getRange('L:L').setNumberFormat('0.0%');
  }
  // planilhas criadas antes das fotos: acrescenta o título da coluna nova
  var celFotos = aba.getRange(1, COL.fotos + 1);
  if (celFotos.getValue() === '') celFotos.setValue('Fotos').setFontWeight('bold');
  // aba criada antes das peças estimadas: abre espaço e põe o título da coluna nova
  if (aba.getMaxColumns() < COL.pecas + 1) aba.insertColumnsAfter(aba.getMaxColumns(), COL.pecas + 1 - aba.getMaxColumns());
  var celPecas = aba.getRange(1, COL.pecas + 1);
  if (celPecas.getValue() === '') {
    celPecas.setValue(TITULO_PECAS).setFontWeight('bold');
    if (aba.getMaxRows() > 1) aba.getRange(2, COL.pecas + 1, aba.getMaxRows() - 1, 1).setNumberFormat('#,##0');
  }
  return aba;
}

function ehData_(v) {
  return !!v && typeof v === 'object' && typeof v.getTime === 'function';
}

function resp_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function novaChave_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 32);
}

/** Comparação em tempo constante. */
function chaveOk_(recebida, nome) {
  var certa = PropertiesService.getScriptProperties().getProperty(nome);
  if (!certa || typeof recebida !== 'string' || recebida.length !== certa.length) return false;
  var dif = 0;
  for (var i = 0; i < certa.length; i++) dif |= certa.charCodeAt(i) ^ recebida.charCodeAt(i);
  return dif === 0;
}

function texto_(v, max) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028\u2029]/g, ' ')
                  .replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Impede que o texto vire fórmula na planilha (ou no Excel). */
function seguro_(s) {
  s = String(s || '');
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function inteiro_(v, min, max) {
  if (v === '' || v === null || v === undefined || typeof v === 'boolean') return null;
  var n = Number(v);
  if (!isFinite(n) || Math.floor(n) !== n || n < min || n > max) return null;
  return n;
}

function semanaIso_(y, m, d) {
  var t = new Date(Date.UTC(y, m - 1, d));
  var dn = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - dn + 3);
  var fy = t.getUTCFullYear();
  var j4 = new Date(Date.UTC(fy, 0, 4));
  var w = 1 + Math.round(((t - j4) / 864e5 - 3 + ((j4.getUTCDay() + 6) % 7)) / 7);
  return { ano: fy, sem: w };
}
