# Apontamento Buy Off · Pintura

Formulário de apontamento do Buy Off da pintura (Ornare). O site fica no **GitHub Pages**, e cada lançamento vira uma linha numa **planilha Google Sheets**, que pode ser baixada como Excel (.xlsx) a qualquer momento.

```
Celular / tablet  ──►  GitHub Pages (index.html + app.js)
                           │  POST com chave
                           ▼
                     Google Apps Script (Code.gs)  ──►  Google Sheets  ──►  Excel (.xlsx)
```

## Arquivos

| Arquivo | Onde vai |
|---|---|
| `index.html` | Repositório do GitHub (página do formulário) |
| `app.js` | Repositório do GitHub (lógica do formulário) |
| `Code.gs` | Editor do Apps Script da planilha (**não** suba para o GitHub se quiser, mas ele não contém segredos) |
| `Pontos.gs` | Editor do Apps Script da planilha, como arquivo separado (Programa de Pontos, ver abaixo) |
| `README.md` | Repositório do GitHub (este guia) |
| `chatbot/` | Chatbot de relatórios no WhatsApp (n8n + WAHA, roda num computador com Docker; guia em [`chatbot/README.md`](chatbot/README.md)) |

---

## Passo 1 · Criar a planilha e o servidor (Google)

1. Entre no Google com a conta que vai ser **dona dos dados** (de preferência uma conta da empresa; veja "Segurança").
2. Crie uma planilha nova em <https://sheets.new> e dê um nome, por exemplo **Apontamento Buy Off - Pintura**.
3. Na planilha: **Extensões > Apps Script**.
4. Apague o código que aparece, cole o conteúdo inteiro de `Code.gs` e clique em **Salvar** (ícone de disquete).
5. Em **Configurações do projeto** (engrenagem à esquerda), ajuste o **Fuso horário** para `(GMT-03:00) São Paulo`.
6. Volte ao editor, escolha a função **`setup`** no menu de funções e clique em **Executar**.
   - O Google vai pedir autorização. Clique em **Revisar permissões**, escolha sua conta.
   - Se aparecer "O Google não verificou este app", clique em **Avançado > Acessar (não seguro)**. É normal: o app é seu.
7. Abra **Registro de execução** (aparece embaixo). Ali estão as duas chaves:
   - `CHAVE_LANCAMENTO`: vai dentro do link do QR code.
   - `CHAVE_CONTROLE`: só para quem acompanha os números (você, James).
   Guarde as duas num lugar seguro (gerenciador de senhas). Para ver de novo depois, rode a função `mostrarChaves`.
8. A aba **Lançamentos** foi criada na planilha, com o cabeçalho.

## Passo 2 · Publicar o servidor como App da Web

1. No Apps Script: **Implantar > Nova implantação**.
2. Na engrenagem de "Selecionar tipo", escolha **App da Web**.
3. Preencha:
   - Descrição: `Buy Off v1`
   - **Executar como: Eu**
   - **Quem pode acessar: Qualquer pessoa**
4. Clique em **Implantar** e copie a **URL do app da Web** (termina em `/exec`).

> "Qualquer pessoa" é necessário para os celulares do chão de fábrica enviarem sem fazer login. Quem protege os dados são as chaves: sem a chave certa, o servidor recusa tudo.

## Passo 3 · Ligar o formulário ao servidor

Abra `app.js` e troque a linha:

```js
var ENDPOINT = 'COLE_AQUI_A_URL_DO_WEB_APP';
```

pela URL copiada, por exemplo:

```js
var ENDPOINT = 'https://script.google.com/macros/s/AKfycb...xyz/exec';
```

## Passo 4 · Publicar no GitHub Pages

1. Em <https://github.com/new>, crie um repositório (ex.: `apontamento-buyoff`). Pode ser público (veja "Segurança" sobre os nomes dos operadores).
2. **Add file > Upload files**: envie `index.html`, `app.js` e `README.md`. Confirme com **Commit changes**.
3. **Settings > Pages**: em *Build and deployment*, escolha **Deploy from a branch**, branch **main**, pasta **/ (root)**, e salve.
4. Em 1 a 2 minutos o site sai em `https://SEU-USUARIO.github.io/apontamento-buyoff/`.

## Passo 5 · Gerar o QR code (piloto: Tagliabue, IBOTIC, Polimento, UV 1, UV 2, Aspersul, Aspersul Primer, Lixação Colorido, Lixação Madeirado e Sputzza)

1. Abra o site e vá na aba **Controle**. Entre com a `CHAVE_CONTROLE`.
2. Abra **Link do QR code**, cole a `CHAVE_LANCAMENTO` e clique em **Gerar link**.
3. Copie o link e gere o QR code (ex.: no Chrome, menu ⋮ > *Compartilhar > Criar QR code*, que gera no aparelho, sem mandar o link a terceiros).
4. Imprima e cole o mesmo QR nos 10 setores do piloto.

Quando o operador lê o QR, a chave fica salva no aparelho e some da barra de endereço. O operador escolhe o setor no formulário; aparecem só os códigos Q daquele setor (os mesmos do Diário de Produção de papel do setor) e o campo Operador sugere os nomes daquele setor (aceita qualquer nome digitado). A produção é lançada **por peça** (contadas uma a uma) ou **por pilha** (várias peças): o operador escolhe no seletor Peça/Pilha. Os defeitos são sempre por peça, e o refugo % só é calculado quando a produção é em peças.

Opcional: para um QR com o setor já escolhido, acrescente o id do setor logo depois do `#` no link gerado: `#tagliabue&k=...`, `#ibotic&k=...`, `#polimento&k=...`, `#madeirado-uv&k=...`, `#madeirado-colorido&k=...`, `#aspersul&k=...`, `#aspersul-primer&k=...`, `#lixacao-colorido&k=...`, `#lixacao-madeirado&k=...` ou `#sputzza&k=...`. O operador ainda pode trocar o setor pelo botão ao lado.

Os lançamentos vão para a aba **Lançamentos Pintura** da planilha (antes "Lançamentos Piloto 10 Setores"; o nome tem que ser igual ao `ABA` do `Code.gs`), criada sozinha no primeiro envio (a coluna **Unidade** diz se a produção foi em Peça ou Pilha). As abas **Lançamentos**, **Lançamentos IBOTIC**, **Lançamentos Piloto** e **Lançamentos Piloto 5 Setores** dos pilotos anteriores ficam intactas como histórico (a aba Controle mostra só a aba atual).

Os códigos de defeito ficam em ordem numérica crescente, na mesma ordem no `app.js` e no `Code.gs`.

> Ao ampliar para outros setores, adicione-os em `SETORES` no `app.js` **e** no `Code.gs`, com a lista `cods` de códigos do setor, (o servidor recusa setor fora da lista) e publique uma nova versão do script. O mesmo QR continua valendo. Se os códigos de defeito mudarem, troque também o nome da aba (`ABA` no `Code.gs`), porque as colunas da planilha seguem a lista de códigos.

### Usinagem (piloto)

O formulário tem **Área: Pintura / Usinagem**. A área escolhida filtra a lista de setores e fica lembrada no aparelho. Os 13 setores da Usinagem (Skipper 1 e 2, Marcenaria, Holzma 1 e 2, Rover A, Rover A Nova, Rover B, Coladeiras Madeirado, BP e Colorido, Corredor e Corredor BP) usam os códigos Q do Diário de Produção de papel de cada máquina. A Rover B tem o turno **Tarde**.

- Os lançamentos da Usinagem vão para a aba **Lançamentos Usinagem**, com as colunas dos códigos da Usinagem (`DEFEITOS_USINAGEM` no `Code.gs`). A aba da Pintura não muda.
- O Programa de Pontos, o painel da Planta 3D e o chatbot continuam lendo só a Pintura. Depois de lançar na Usinagem não aparece o ranking.
- No Controle, o filtro **Área** escolhe qual aba é lida.
- **Para ligar:** cole o `Code.gs` novo no Apps Script, rode `setup()` uma vez (cria a aba da Usinagem) e publique uma **nova versão** da implantação (a URL continua a mesma). Depois envie `index.html` e `app.js` para o GitHub.

**QR codes:** em `impressao/qr-code.html`, escolha o tipo:
- **Único**: o mesmo QR para todos; o operador escolhe a área e o setor. Dá para deixar a área já escolhida (`#usinagem&k=...`).
- **Um por máquina da Usinagem** (ou da Pintura): uma etiqueta por setor, com o nome do setor. O link leva o id do setor (`#skipper-1&k=...`) e o formulário abre com o setor **travado**, sem opção de trocar.

Para salvar em PDF, use **Imprimir > Salvar como PDF** (A4, margens: nenhuma).

## Passo 6 · Testar

1. Leia o QR com o celular, faça um lançamento de teste e confira a linha nova na planilha.
2. No Controle, toque em **Atualizar** e veja o lançamento.
3. Apague a linha de teste direto na planilha.

## Fotos nos lançamentos

- O operador pode anexar **até 3 fotos (opcional)** por lançamento, pelo botão **Tirar foto** (abre a câmera traseira) ou **Galeria**.
- O próprio celular reduz cada foto para no máximo 1280 px (~200-400 KB) e remove os dados EXIF (como localização GPS) antes de enviar.
- As fotos ficam na pasta **Buy Off - Fotos** do Drive do dono da planilha (pasta privada), com nome `data_setor_turno_id_n.jpg`, e o link de cada uma na coluna **Fotos** da planilha.
- Na aba Controle aparece só a quantidade de fotos; para ver as imagens, abra os links na planilha (exige acesso ao Drive).

### Atualizar um servidor que já estava publicado sem fotos

1. Cole o `Code.gs` novo no editor do Apps Script (substituindo tudo) e salve.
2. Rode a função **`setup`** de novo e autorize o novo acesso ao **Google Drive**. As chaves não mudam; o log mostra o link da pasta de fotos.
3. **Implantar > Gerenciar implantações > ✏️ editar > Versão: Nova versão > Implantar.** A URL continua a mesma.

## Usando os dados no Excel

- **Download manual:** na planilha, **Arquivo > Fazer download > Microsoft Excel (.xlsx)**.
- **Pelo formulário:** aba Controle > **Exportar CSV** (abre no Excel com acentos corretos).
- Correções e exclusões: edite a linha direto na planilha. **Não mude a ordem das colunas** (o servidor depende dela).

---

## Programa de Pontos (piloto)

O arquivo [`Pontos.gs`](Pontos.gs) cria a aba **Pontos** na mesma planilha. Ele só **lê** a aba de lançamentos: o formulário, o `doPost` e o chatbot continuam iguais, e os lançamentos continuam caindo na aba de sempre.

**Regras:** 1 dia lançado no prazo = 1 ponto (vários setores/turnos no mesmo dia contam 1) · 5 dias seguidos = +1 bônus · 15 pontos = 1 benefício. No prazo = registrado no próprio dia; turno da Noite vale até as 12h do dia seguinte. "Seguidos" conta só os dias em que a fábrica teve algum lançamento, então domingo e feriado não quebram a sequência.

**Instalar (uma vez):**
1. Planilha > Extensões > Apps Script > **+** > Script > nome `Pontos` > cole o `Pontos.gs` e salve.
2. Confira `PONTOS.inicio` (primeiro dia que conta) no topo do arquivo.
3. Rode `instalarPontos()` e autorize. Ele cria as abas e um gatilho que atualiza os pontos de 5 em 5 minutos. **Não** precisa de nova implantação do App da Web.
4. Para atualizar na hora: menu **Buy Off > Atualizar pontos agora** (aparece ao reabrir a planilha).

**Abas:**
- **Pontos**: turno, saldo, progresso "x de 15" com barra, benefícios disponíveis (linha verde), sequência, pontos no mês (para a placa "Buy Off do Mês") e lançamentos fora do prazo. É reescrita a cada atualização: não edite nela.
- **Pontos - Nomes**: enquanto não há lista fechada, os pontos vão pelo nome digitado. Maiúscula, acento e espaço já se juntam sozinhos; para juntar "Zé" com "José Silva", preencha a coluna **Nome no programa**. Escreva `ignorar` para não contar (testes). Os nomes novos entram sozinhos na lista.
- **Pontos - Resgates**: anote cada benefício entregue (data, operador como aparece na aba Pontos, benefício, pontos; vazio = 15). O valor sai do saldo na próxima atualização.

**Ranking no formulário:** depois de lançar, o operador vê os pontos dele ("7 de 15", sequência, posição) e o ranking do mês e geral (top 10, mais a linha dele). O servidor só devolve nome e pontos, com a mesma chave de lançamento do QR code. O resultado fica 5 minutos em cache, e cada lançamento novo limpa o cache, então o ponto recém-ganho já aparece. Para ligar:
1. No Apps Script, cole o `Code.gs` e o `Pontos.gs` atualizados e salve.
2. **Implantar > Gerenciar implantações > lápis > Versão: Nova versão > Implantar.** A URL do App da Web continua a mesma, então os QR codes não mudam.
3. Suba o `index.html` e o `app.js` para o GitHub Pages.

Se o site for atualizado antes do servidor, a parte do ranking só não aparece; o lançamento funciona normalmente.

O teto de 1 resgate de horas por mês, a antecedência de 2 dias e o limite de 1 pessoa por setor são conferidos por quem anota o resgate. A validade de 90 dias não é aplicada no piloto, que dura 60 dias.

Teste do cálculo (no PC da empresa, pela imagem do n8n): `docker run --rm --entrypoint node -v "<repo>:/app" -w /app n8nio/n8n:2.47.7 test/teste-pontos.js`

---

## Relatórios pelo WhatsApp (opcional)

A pasta [`chatbot/`](chatbot/README.md) tem um chatbot (n8n + WAHA em Docker) que responde no WhatsApp a mensagens como `hoje`, `semana ibotic` ou `defeitos ontem`, e manda o relatório de ontem todo dia às 07:00 para o grupo da produção. Ele lê os dados pela mesma ação `listar` da aba Controle (com a `CHAVE_CONTROLE`), então não precisa mudar o `Code.gs`.

---

## Planta 3D (ação `painel`)

A Planta 3D dos processos (`qualidadeornare10-oss.github.io/Processos-Internos/planta/`) mostra, por setor, a produção, as peças ruins, o refugo, os defeitos mais apontados e quem faz o Buy Off daquela máquina. Ela lê esses dados pela ação `painel` do `Code.gs`:

- **Não pede chave**, para a planta funcionar sem ninguém digitar nada e sem chave no código do site.
- **Totais por setor e dia** (lista `dias`), dos últimos 90 dias.
- **Quem lançou em cada setor** (lista `ops`): nome como foi digitado, turno, quantidade de lançamentos em 7, 30 e 90 dias e uma faixa de "está lançando?". Os nomes saem **sem a data exata e sem números por pessoa** (produção, ruins ou defeitos), para dificultar ligar alguém ao refugo de um dia. A decisão de mostrar os nomes foi do responsável pelo Buy Off.
- **Nunca sai:** observação, fotos, ID nem horário do lançamento.
- A resposta fica 5 minutos em cache, então muitas visitas não pesam na planilha.

Pedido (POST, `Content-Type: text/plain`, igual ao `app.js`): `{ "acao": "painel" }`. Resposta: `{ ok, geradoEm, pecasPorPilha, dias: [ ... ], ops: [ ... ] }`.

Campos de `dias` (um item por data e setor):

| Campo | Significado |
|---|---|
| `d` | data do lançamento (aaaa-mm-dd) |
| `s` | id do setor (mesmos ids de `SETORES`) |
| `n` | quantidade de lançamentos |
| `p` | peças: as contadas mais as pilhas × 125 |
| `r` | peças ruins (todas) |
| `rc` | peças ruins só dos lançamentos com produção (base do refugo %) |
| `pi` | 1 se teve lançamento em pilha (o número de peças é estimado) |
| `q` | quantidade por código de defeito (só os maiores que zero) |

Refugo % = `rc / p`.

Campos de `ops` (um item por setor, operador e turno):

| Campo | Significado |
|---|---|
| `s` | id do setor |
| `o` | nome do operador como foi digitado (espaços extras removidos) |
| `t` | turno (`Dia` ou `Noite`) |
| `n7`, `n30`, `n90` | lançamentos dessa pessoa, nesse setor e turno, nos últimos 7, 30 e 90 dias, contando hoje |
| `r` | está lançando? `0` = lançou hoje, `1` = há 1 a 3 dias, `2` = há 4 a 6 dias, `3` = há 7 dias ou mais |

Atenção: a faixa "lançou hoje" junto com o setor e o turno pode indicar quem fez o lançamento de hoje daquele setor. Um nome de teste aparece até sair da janela de 90 dias; para tirar antes, corrija ou apague a linha na planilha.

Para tirar só os nomes, apague o bloco `if (o) { ... }` em `painel_()` e implante uma nova versão: a planta continua com os totais. Para desligar tudo, apague o `case 'painel'` do `doPost` e implante uma nova versão: a planta mostra "Buy Off indisponível" e o resto continua funcionando.

---

## Manutenção

| Situação | O que fazer |
|---|---|
| Mudou o `Code.gs` | **Implantar > Gerenciar implantações > ✏️ editar > Versão: Nova versão > Implantar**. A URL continua a mesma. |
| Novo setor (fim do piloto) ou código de defeito | Adicione nos **dois** arquivos (`Code.gs` e `app.js`), na mesma ordem. Código novo muda as colunas: troque o nome da `ABA` no `Code.gs` para começar uma aba nova (a antiga fica como histórico) ou ponha o código **no fim** da lista. |
| QR code ou chave vazou | Rode `trocarChaves` no Apps Script, gere o link de novo e reimprima o QR code. Aparelhos com a chave antiga passam a ser recusados. |
| Um operador saiu da empresa | Basta tirar o nome da lista `ops` em `app.js` (a lista é só sugestão). |

---

## Segurança

### O que está protegido

| Risco | Proteção |
|---|---|
| Qualquer pessoa com a URL do servidor enviar dados | Gravação exige `CHAVE_LANCAMENTO` (32 caracteres aleatórios, ~120 bits). Comparação em tempo constante. |
| Operador ou estranho ler os dados de produção | Leitura exige `CHAVE_CONTROLE`, separada. A chave de lançamento **não** lê nada. Exceção: a ação `painel` (Planta 3D) não pede chave, mas só devolve totais por setor e dia e os nomes de quem lança (com turno e contagens, sem data exata nem números por pessoa). |
| Chaves expostas no GitHub | As chaves ficam nas Propriedades do script, nunca no código. O repositório só tem a URL do servidor, que sozinha não dá acesso. |
| Dados adulterados (números negativos, setor inventado, ruins > produção, data absurda) | O servidor revalida tudo e **recalcula** semana, peças ruins e refugo. Lista fechada de setores (os 10 do piloto), turnos e códigos Q (cada setor só aceita os seus). Datas só de até 90 dias atrás e 1 dia à frente. |
| Injeção de fórmula na planilha/Excel (ex.: operador `=IMPORTXML(...)`) | Textos que começam com `= + - @` são gravados como texto. O CSV exportado aplica a mesma regra. |
| XSS (código malicioso digitado num campo aparecer no Controle) | Tudo é exibido como texto puro (`textContent`), nunca como HTML. Política de Segurança de Conteúdo (CSP) só permite scripts do próprio site e conexões com o Google. |
| Fotos maliciosas ou enormes | O servidor só aceita até 3 arquivos JPEG (verifica a assinatura do arquivo), de até 600 KB cada, com teto de 300 fotos a cada 10 minutos. Nomes dos arquivos são montados só com campos já validados. |
| Fotos expostas na internet | A pasta do Drive é privada (não é compartilhada por link). O site e a aba Controle nunca mostram as imagens. |
| Localização do celular embutida na foto | A foto é recodificada no celular antes do envio, o que descarta os dados EXIF (GPS, modelo do aparelho). |
| Lançamento duplicado por internet ruim (clicar duas vezes, reenviar) | Cada lançamento tem um ID único; reenvio do mesmo ID não grava de novo. Só 1 lançamento por setor/data/turno: o segundo é recusado (para corrigir, apague a linha na planilha e lance de novo). |
| Enxurrada de envios | Teto de 300 gravações a cada 10 minutos e limite de tamanho por requisição. |
| Vazamento de detalhes técnicos | Erros internos voltam só como `interno`; o detalhe fica no log do Apps Script. |
| Chave aparecendo em logs de servidor | A chave viaja no corpo do POST, não na URL. No link do QR ela fica depois do `#`, que o navegador não envia ao servidor, e é apagada da barra ao abrir. |

### Riscos que continuam (e como lidar)

1. **Quem tiver a foto do QR code consegue lançar.** É o preço de não exigir login no chão de fábrica. Se o QR vazar, rode `trocarChaves` e reimprima. Para lançar só com login, a alternativa é mudar o acesso para "Qualquer pessoa da [empresa]" (exige Google Workspace na empresa).
2. **Repositório público mostra os nomes dos operadores** (lista de sugestões em `app.js`) e o código. Se isso for um problema, apague a lista `ops` (o campo continua livre) ou use repositório privado (GitHub Pages privado exige plano pago).
3. **LGPD:** a planilha guarda nomes de funcionários ligados à produção e ao refugo. Avise a equipe sobre o registro, compartilhe a planilha só com quem precisa e evite conta pessoal de Gmail: os dados da empresa ficariam numa conta sua. Confirme com o James/TI qual conta usar.
4. **Fotos com pessoas:** oriente a equipe a fotografar só a peça. Rostos de funcionários em fotos guardadas são dado pessoal (LGPD).
5. **O dono da planilha é o ponto de controle.** O script roda com as permissões dele. Ative a verificação em duas etapas nessa conta e não compartilhe a planilha como "qualquer pessoa com o link".
6. **GitHub Pages não permite cabeçalhos HTTP próprios** (ex.: proibir a página de ser embutida em outro site). O risco é baixo aqui, porque não há botão perigoso de um clique.
7. **Rede da fábrica:** confirme com o TI que os aparelhos acessam `github.io`, `script.google.com` e `script.googleusercontent.com`.
