#!/usr/bin/env node
/*
 * Gera chatbot/workflows/buyoff-chatbot.json (para importar no n8n) a partir de src/nucleo.js.
 * Rode depois de mudar o nucleo.js:  node chatbot/build-workflow.js
 *
 * Segredos (chaves, tokens) NÃO entram no workflow: os nós leem do ambiente ($env),
 * que vem do arquivo .env do docker compose.
 */
var fs = require('fs');
var path = require('path');

var nucleo = fs.readFileSync(path.join(__dirname, 'src', 'nucleo.js'), 'utf8')
  .replace(/\nif \(typeof module[\s\S]*$/, '\n') // o export é só para os testes
  .trim();

var AVISO = '// GERADO por chatbot/build-workflow.js a partir de chatbot/src/nucleo.js.\n' +
  '// Para mudar a lógica, edite o nucleo.js, rode o build e reimporte (mudanças feitas aqui se perdem).\n\n';

var interpretar = AVISO + nucleo + '\n\n' + [
  '// ===================== nó: Interpretar =====================',
  'const cfg = $input.first().json;',
  'const hoje = hojeISO();',
  'const sessao = cfg.sessao || "default";',
  '',
  'if (cfg.headers || cfg.body) {',
  '  // Veio do WAHA (webhook). O token prova que foi o nosso WAHA que chamou.',
  '  if (!cfg.tokenOk) throw new Error("Webhook recusado: cabeçalho X-Buyoff-Token ausente ou errado.");',
  '  const ev = cfg.body || {};',
  '  if (ev.session && ev.session !== sessao) return [];',
  '  const m = lerEvento(ev, cfg.autorizados);',
  '  if (!m) return [];',
  '  if (m.negado) {',
  '    // Ninguém de fora recebe resposta. Para liberar, ponha um destes ids em BUYOFF_AUTORIZADOS:',
  '    console.log("Mensagem de remetente não autorizado:", m.chatId, m.remetentes.join(", "));',
  '    return [];',
  '  }',
  '',
  '  // "relatorio" liga a conversa, "sair" desliga. Fica guardado no próprio workflow (static data).',
  '  const st = $getWorkflowStaticData("global");',
  '  const sessoes = st.sessoes || (st.sessoes = {});',
  '  const agora = Date.now();',
  '  for (const k of Object.keys(sessoes)) if (!(sessoes[k] > agora)) delete sessoes[k];',
  '  const grupo = /@g\\.us$/.test(m.chatId);',
  '  const ctl = controleSessao(m.texto, sessoes[m.chatId], agora, grupo);',
  '  if (!grupo) { if (ctl.ativoAte) sessoes[m.chatId] = ctl.ativoAte; else delete sessoes[m.chatId]; }',
  '  if (ctl.acao === "ignorar") return [];',
  '  // Etapa = pergunta que o bot fez e espera resposta ("Qual semana?"). Vale por ETAPA_MINUTOS.',
  '  const etapas = st.etapas || (st.etapas = {});',
  '  for (const k of Object.keys(etapas)) if (!(etapas[k].ate > agora)) delete etapas[k];',
  '  const etapa = etapas[m.chatId] || null; // { qual, pendente }',
  '  let cmd;',
  '  if (ctl.acao === "sair") cmd = { tipo: "aviso", msg: textoSair() };',
  '  else if (ctl.acao === "abrir" && !ctl.resto) cmd = { tipo: "ajuda", abertura: true };',
  '  else cmd = interpretar(ctl.resto, hoje, ctl.acao === "abrir" ? "relatorios" : etapa); // "relatorio 2" = opção 2 dos relatórios',
  '  const proxima = { relatorios: "relatorios", escolherSemana: "semana", pedirSemana: "qualSemana", escolherSetor: "setor", escolherPessoa: "pessoa", escolherPeriodo: "periodo" }[cmd.tipo];',
  '  // Na pergunta do setor, guarda também o relatório escolhido (pendente), que sai depois da resposta.',
  '  if (proxima) etapas[m.chatId] = { qual: proxima, pendente: cmd.pendente || null, ate: agora + ETAPA_MINUTOS * 60000 };',
  '  else delete etapas[m.chatId];',
  '  cmd.grupo = grupo; // muda o rodapé e o jeito de responder ao menu (/1 em grupo)',
  '  return [{ json: { chatId: m.chatId, replyTo: m.msgId, session: sessao, agendado: false, cmd } }];',
  '}',
  '',
  '// Disparo das 08:15 (seg a sex): demandas para cada destino de DEMANDAS_DESTINOS.',
  '// Repescagem até 11:50 se o PC ligou atrasado; uma vez por dia (marca própria, separada do Buy Off).',
  'if (cfg.demandasAgendadas) {',
  '  const stD = $getWorkflowStaticData("global");',
  '  if (!cfg.forcar) {',
  '    const dsem = diaDaSemana(hoje);',
  '    if (dsem === 0 || dsem === 6) return [];',
  '    if (stD.demandasEm === hoje) return [];',
  '    stD.demandasEm = hoje;',
  '  }',
  '  const itensD = [];',
  '  for (const d of lerDestinosDemandas(cfg.destinoTeste || cfg.destinosDemandas)) {',
  '    d.visoes.forEach(function (v, i) {',
  '      itensD.push({ json: { chatId: d.chatId, nome: d.nome, session: sessao, agendado: true, demandas: true, semSaudacao: i > 0, cmd: cmdVisao(v) } });',
  '    });',
  '  }',
  '  return itensD;',
  '}',
  '',
  '// Disparo agendado: relatório de ontem para cada destino (e o da semana passada às segundas).',
  '// O gatilho roda de 10 em 10 min entre 08:30 e 11:50: se o PC/Docker ligou atrasado, o relatório',
  '// sai na primeira vez que o n8n estiver de pé. Uma vez por dia (marcado no static data).',
  '// cfg.forcar (teste manual pela linha de comando) ignora a marca e não a grava.',
  'const stA = $getWorkflowStaticData("global");',
  'if (!cfg.forcar) {',
  '  if (stA.agendadoEm === hoje) return [];',
  '  stA.agendadoEm = hoje;',
  '}',
  '// Destinos: "5511987654321=James, …" (o nome vai na saudação).',
  'const destinos = lerDestinos(cfg.destinoTeste || cfg.destinos);',
  'const ontem = somaDias(hoje, -1);',
  'const itens = [];',
  'for (const d of destinos) {',
  '  const chatId = d.chatId, nome = d.nome;',
  '  // domingo costuma não ter produção: só manda se houver lançamento',
  '  itens.push({ json: { chatId, nome, session: sessao, agendado: true, pularSeVazio: diaDaSemana(ontem) === 0, cmd: Object.assign(interpretar("ontem", hoje), { grafico: true }) } });',
  '  // às segundas, o da semana passada vem logo depois, só com uma linha (a saudação já foi no de ontem)',
  '  if (diaDaSemana(hoje) === 1) itens.push({ json: { chatId, nome, session: sessao, agendado: true, semSaudacao: true, cmd: interpretar("semana passada", hoje) } });',
  '}',
  'return itens;'
].join('\n');

var montar = AVISO + nucleo + '\n\n' + [
  '// ===================== nó: Montar resposta =====================',
  'const res = $input.first().json || {};',
  'const hoje = hojeISO();',
  'let regs = null, erro = null;',
  'const TIPOS_DEMANDAS = ["escolherPessoa", "escolherPeriodo", "demandas"];',
  'const ehDemandas = $("Interpretar").all().some(function (it) { return TIPOS_DEMANDAS.indexOf(it.json.cmd.tipo) >= 0; });',
  'if (res.ok === true && Array.isArray(res.registros)) regs = res.registros;',
  'else if (res.ok === true && Array.isArray(res.pessoas)) regs = res;   // planilha de demandas',
  'else if (res.erro === "chave_invalida") erro = ehDemandas ? "A chave da planilha de demandas está errada (DEMANDAS_CHAVE no .env)." : "A chave de controle do chatbot está errada (BUYOFF_CHAVE_CONTROLE no .env).";',
  'else if (ehDemandas && !res.ok && !res.erro) erro = "A planilha de demandas não está configurada (DEMANDAS_APPS_SCRIPT_URL no .env).";',
  'else erro = "Não consegui ler a planilha agora. Tente de novo em alguns minutos.";',
  '',
  'const saida = [];',
  'for (const it of $("Interpretar").all()) {',
  '  const c = it.json;',
  '  const base = { session: c.session, chatId: c.chatId, replyTo: c.replyTo || null };',
  '  const precisaDados = ["resumo", "defeitos", "pendentes"].concat(TIPOS_DEMANDAS).indexOf(c.cmd.tipo) >= 0;',
  '  if (precisaDados && erro) {',
  '    if (c.agendado) throw new Error("Relatório agendado não enviado: " + erro + " Resposta: " + JSON.stringify(res).slice(0, 300));',
  '    saida.push({ json: Object.assign(base, { text: "⚠️ " + erro }) });',
  '    continue;',
  '  }',
  '  if (c.demandas) {',
  '    const txt = responder(c.cmd, regs, hoje);',
  '    saida.push({ json: Object.assign(base, { text: (c.semSaudacao ? "" : saudacaoDemandas(c.nome, c.cmd) + "\\n\\n") + txt, temGrafico: false }) });',
  '    continue;',
  '  }',
  '  if (c.pularSeVazio && !filtrar(regs, c.cmd).length) continue;',
  '  const json = Object.assign(base, { text: responder(c.cmd, regs, hoje), temGrafico: false });',
  '  // Relatório de período: vai também uma foto com gráficos (o Gotenberg desenha o HTML).',
  '  const g = Array.isArray(regs) ? graficoRelatorio(c.cmd, regs) : null;',
  '  // Agendado: a foto e depois só o aviso (sem foto, o texto do relatório vai junto com o aviso).',
  '  if (c.agendado) {',
  '    const aviso = c.semSaudacao ? "📅 E este é o resumo " + c.cmd.quando + " _(" + c.cmd.rotulo + ")_." : textoAgendado(c.cmd, c.nome);',
  '    json.text = g ? aviso : json.text + "\\n\\n" + aviso;',
  '  }',
  '  if (!g) { saida.push({ json }); continue; }',
  '  Object.assign(json, { temGrafico: true, largura: g.largura, altura: g.altura, legenda: g.legenda });',
  '  saida.push({ json, binary: { html: { data: Buffer.from(g.html, "utf8").toString("base64"),',
  '    mimeType: "text/html", fileName: "index.html", fileExtension: "html" } } });',
  '}',
  'return saida;'
].join('\n');

function no(id, name, type, typeVersion, position, parameters, extra) {
  return Object.assign({ id: id, name: name, type: type, typeVersion: typeVersion, position: position, parameters: parameters }, extra || {});
}

var nodes = [
  no('b0f4a3c2-0001-4e6a-9a51-000000000001', 'WAHA: mensagem recebida', 'n8n-nodes-base.webhook', 2, [0, 0], {
    httpMethod: 'POST', path: 'waha-buyoff', responseMode: 'onReceived', options: {}
  }, { webhookId: 'b0f4a3c2-0001-4e6a-9a51-0000000000aa' }),

  // 08:30 e, se o PC ligou atrasado, a cada 10 min até 11:50 (o Interpretar só envia uma vez por dia).
  no('b0f4a3c2-0002-4e6a-9a51-000000000002', 'Todo dia 08:30', 'n8n-nodes-base.scheduleTrigger', 1.2, [0, 220], {
    rule: { interval: [
      { field: 'cronExpression', expression: '30,40,50 8 * * *' },
      { field: 'cronExpression', expression: '*/10 9-11 * * *' }
    ] }
  }),

  // Demandas às 08:15 (seg a sex) e, se o PC ligou atrasado, a cada 10 min até 11:50 (uma vez por dia).
  no('b0f4a3c2-0014-4e6a-9a51-000000000014', 'Todo dia 08:15 (demandas)', 'n8n-nodes-base.scheduleTrigger', 1.2, [0, 440], {
    rule: { interval: [
      { field: 'cronExpression', expression: '15,25,35,45,55 8 * * 1-5' },
      { field: 'cronExpression', expression: '*/10 9-11 * * 1-5' }
    ] }
  }),

  no('b0f4a3c2-0015-4e6a-9a51-000000000015', 'Marca: demandas', 'n8n-nodes-base.set', 3.4, [120, 440], {
    mode: 'manual',
    includeOtherFields: true,
    assignments: { assignments: [{ id: 'd1', name: 'demandasAgendadas', type: 'boolean', value: true }] },
    options: {}
  }),

  no('b0f4a3c2-0003-4e6a-9a51-000000000003', 'Config', 'n8n-nodes-base.set', 3.4, [240, 100], {
    mode: 'manual',
    includeOtherFields: true,
    assignments: { assignments: [
      { id: 'c1', name: 'tokenOk', type: 'boolean',
        value: "={{ !!$env.BUYOFF_WEBHOOK_TOKEN && (($json.headers || {})['x-buyoff-token'] === $env.BUYOFF_WEBHOOK_TOKEN) }}" },
      { id: 'c2', name: 'autorizados', type: 'string', value: "={{ $env.BUYOFF_AUTORIZADOS || '' }}" },
      { id: 'c3', name: 'destinos', type: 'string', value: "={{ $env.BUYOFF_DESTINOS_AGENDADOS || '' }}" },
      { id: 'c4', name: 'sessao', type: 'string', value: "={{ $env.WAHA_SESSAO || 'default' }}" },
      { id: 'c5', name: 'destinosDemandas', type: 'string', value: "={{ $env.DEMANDAS_DESTINOS || '' }}" }
    ] },
    options: {}
  }),

  no('b0f4a3c2-0004-4e6a-9a51-000000000004', 'Interpretar', 'n8n-nodes-base.code', 2, [480, 100], {
    jsCode: interpretar
  }),

  // Demandas (menu 3) leem a planilha de demandas; o resto lê os lançamentos do Buy Off.
  no('b0f4a3c2-0012-4e6a-9a51-000000000012', 'Qual planilha?', 'n8n-nodes-base.if', 2.2, [600, 100], {
    conditions: {
      options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 },
      conditions: [{ id: 'q1', leftValue: "={{ ['escolherPessoa', 'escolherPeriodo', 'demandas'].includes($json.cmd.tipo) }}", rightValue: '',
        operator: { type: 'boolean', operation: 'true', singleValue: true } }],
      combinator: 'and'
    },
    options: {}
  }),

  no('b0f4a3c2-0013-4e6a-9a51-000000000013', 'Buscar demandas (planilha)', 'n8n-nodes-base.httpRequest', 4.2, [840, -60], {
    method: 'POST',
    url: "={{ $env.DEMANDAS_APPS_SCRIPT_URL || 'http://127.0.0.1:9/sem-url' }}",
    sendBody: true,
    contentType: 'raw',
    rawContentType: 'text/plain',
    body: "={{ JSON.stringify({ acao: 'demandas', chave: $env.DEMANDAS_CHAVE || '' }) }}",
    options: { timeout: 60000, response: { response: { responseFormat: 'json' } } }
  }, { executeOnce: true, retryOnFail: true, maxTries: 3, waitBetweenTries: 3000, onError: 'continueRegularOutput' }),

  no('b0f4a3c2-0005-4e6a-9a51-000000000005', 'Buscar lançamentos (planilha)', 'n8n-nodes-base.httpRequest', 4.2, [720, 100], {
    method: 'POST',
    url: '={{ $env.BUYOFF_APPS_SCRIPT_URL }}',
    sendBody: true,
    contentType: 'raw',
    rawContentType: 'text/plain',
    body: "={{ JSON.stringify({ acao: 'listar', chave: $env.BUYOFF_CHAVE_CONTROLE }) }}",
    options: { timeout: 60000, response: { response: { responseFormat: 'json' } } }
  }, { executeOnce: true, retryOnFail: true, maxTries: 3, waitBetweenTries: 3000, onError: 'continueRegularOutput' }),

  no('b0f4a3c2-0006-4e6a-9a51-000000000006', 'Montar resposta', 'n8n-nodes-base.code', 2, [960, 100], {
    jsCode: montar
  }),

  // Relatório de período: foto com gráficos antes do texto. Se a foto falhar, o texto vai assim mesmo.
  no('b0f4a3c2-0008-4e6a-9a51-000000000008', 'Tem gráfico?', 'n8n-nodes-base.if', 2.2, [1200, 100], {
    conditions: {
      options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 },
      conditions: [{ id: 'g1', leftValue: '={{ $json.temGrafico }}', rightValue: '',
        operator: { type: 'boolean', operation: 'true', singleValue: true } }],
      combinator: 'and'
    },
    options: {}
  }),

  no('b0f4a3c2-0009-4e6a-9a51-000000000009', 'Desenhar gráfico (Gotenberg)', 'n8n-nodes-base.httpRequest', 4.2, [1440, 0], {
    method: 'POST',
    url: "={{ ($env.GOTENBERG_URL || 'http://gotenberg:3000') + '/forms/chromium/screenshot/html' }}",
    sendBody: true,
    contentType: 'multipart-form-data',
    bodyParameters: { parameters: [
      { parameterType: 'formBinaryData', name: 'files', inputDataFieldName: 'html' },
      { name: 'width', value: '={{ $json.largura }}' },
      { name: 'height', value: '={{ $json.altura }}' },
      { name: 'format', value: 'png' }
    ] },
    options: { timeout: 60000, response: { response: { responseFormat: 'file', outputPropertyName: 'foto' } } }
  }, { retryOnFail: true, maxTries: 2, waitBetweenTries: 2000, onError: 'continueRegularOutput' }),

  no('b0f4a3c2-0010-4e6a-9a51-000000000010', 'Foto em base64', 'n8n-nodes-base.extractFromFile', 1, [1680, 0], {
    operation: 'binaryToPropery',
    binaryPropertyName: 'foto',
    destinationKey: 'foto64',
    options: {}
  }, { onError: 'continueRegularOutput' }),

  no('b0f4a3c2-0011-4e6a-9a51-000000000011', 'Enviar foto (WAHA)', 'n8n-nodes-base.httpRequest', 4.2, [1920, 0], {
    method: 'POST',
    url: "={{ ($env.WAHA_URL || 'http://waha:3000') + '/api/sendImage' }}",
    sendHeaders: true,
    headerParameters: { parameters: [{ name: 'X-Api-Key', value: '={{ $env.WAHA_API_KEY }}' }] },
    sendBody: true,
    contentType: 'json',
    specifyBody: 'json',
    jsonBody: "={{ JSON.stringify(Object.assign({ session: $('Montar resposta').item.json.session," +
      " chatId: $('Montar resposta').item.json.chatId, caption: $('Montar resposta').item.json.legenda," +
      " file: { mimetype: 'image/png', filename: 'relatorio.png', data: $json.foto64 } }," +
      " $('Montar resposta').item.json.replyTo ? { reply_to: $('Montar resposta').item.json.replyTo } : {})) }}",
    options: { timeout: 60000 }
  }, { retryOnFail: true, maxTries: 2, waitBetweenTries: 2000, onError: 'continueRegularOutput' }),

  no('b0f4a3c2-0007-4e6a-9a51-000000000007', 'Enviar no WhatsApp (WAHA)', 'n8n-nodes-base.httpRequest', 4.2, [2160, 120], {
    method: 'POST',
    url: "={{ ($env.WAHA_URL || 'http://waha:3000') + '/api/sendText' }}",
    sendHeaders: true,
    headerParameters: { parameters: [{ name: 'X-Api-Key', value: '={{ $env.WAHA_API_KEY }}' }] },
    sendBody: true,
    contentType: 'json',
    specifyBody: 'json',
    // Lê do "Montar resposta" porque, no caminho da foto, $json é a resposta do WAHA.
    jsonBody: "={{ JSON.stringify(Object.assign({ session: $('Montar resposta').item.json.session," +
      " chatId: $('Montar resposta').item.json.chatId, text: $('Montar resposta').item.json.text }," +
      " $('Montar resposta').item.json.replyTo && !$('Montar resposta').item.json.temGrafico" +
      " ? { reply_to: $('Montar resposta').item.json.replyTo } : {})) }}",
    options: { timeout: 30000 }
  }, { retryOnFail: true, maxTries: 3, waitBetweenTries: 2000 })
];

function liga(de, para) { return [{ node: para, type: 'main', index: 0 }]; }
var connections = {
  'WAHA: mensagem recebida': { main: [liga(0, 'Config')] },
  'Todo dia 08:30': { main: [liga(0, 'Config')] },
  'Todo dia 08:15 (demandas)': { main: [liga(0, 'Marca: demandas')] },
  'Marca: demandas': { main: [liga(0, 'Config')] },
  'Config': { main: [liga(0, 'Interpretar')] },
  'Interpretar': { main: [liga(0, 'Qual planilha?')] },
  'Qual planilha?': { main: [liga(0, 'Buscar demandas (planilha)'), liga(0, 'Buscar lançamentos (planilha)')] },
  'Buscar demandas (planilha)': { main: [liga(0, 'Montar resposta')] },
  'Buscar lançamentos (planilha)': { main: [liga(0, 'Montar resposta')] },
  'Montar resposta': { main: [liga(0, 'Tem gráfico?')] },
  'Tem gráfico?': { main: [liga(0, 'Desenhar gráfico (Gotenberg)'), liga(0, 'Enviar no WhatsApp (WAHA)')] },
  'Desenhar gráfico (Gotenberg)': { main: [liga(0, 'Foto em base64')] },
  'Foto em base64': { main: [liga(0, 'Enviar foto (WAHA)')] },
  'Enviar foto (WAHA)': { main: [liga(0, 'Enviar no WhatsApp (WAHA)')] }
};

var workflow = {
  id: 'BuyOffChatbot001',
  name: 'Buy Off · Chatbot de relatórios (WhatsApp)',
  nodes: nodes,
  connections: connections,
  settings: { executionOrder: 'v1', timezone: 'America/Sao_Paulo' },
  pinData: {},
  active: false
};

var saida = path.join(__dirname, 'workflows', 'buyoff-chatbot.json');
fs.mkdirSync(path.dirname(saida), { recursive: true });
fs.writeFileSync(saida, JSON.stringify(workflow, null, 2) + '\n');
console.log('Gerado: ' + path.relative(process.cwd(), saida));
