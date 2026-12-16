# Contexto do Buy Off digital (para incluir novas áreas)

Resumo de como o Buy Off digital funciona hoje (Pintura e Usinagem) e do passo a passo para incluir as próximas áreas, como **Montagem** e **Expedição**. Atualizado em 16/12/2026.

---

## 1. Peças do sistema

| Peça | Onde fica | O que faz |
|---|---|---|
| Formulário (site) | `index.html` + `app.js`, publicado no GitHub Pages: `https://qualidadeornare10-oss.github.io/apontamento-byoff/` | O operador lança a produção e os defeitos (códigos Q). Tem também a aba **Controle**, para a Qualidade acompanhar os números. |
| Servidor | `Code.gs` no Apps Script da planilha (a cópia do repositório tem que ficar igual à publicada) | Valida e grava cada lançamento. Também atende o Controle (`listar`) e o painel público (`painel`). |
| Programa de Pontos | `Pontos.gs`, no mesmo projeto do Apps Script | Monta a aba **Pontos**. Usa `ABA`, `COL` e `TZ` do `Code.gs` e lê **só a Pintura**. |
| Planilha | Google Sheets "Apontamento Buyoff Digital", da conta qualidade.ornare10@gmail.com | Uma aba de lançamentos por área, mais as abas do Programa de Pontos. |
| Planta 3D | `Processos-Internos/planta/` (outro repositório) | Mostra o Buy Off de cada máquina da Pintura. Lê a ação `painel` e ignora os setores que não conhece. |
| Dashboard do Buy Off | `Processos-Internos/buyoff/` | Filtros por área, setor, turno e período. Lê a ação `painel` (a v3 traz todas as áreas). |
| Chatbot (n8n) | pasta `chatbot/` | Chama `listar` sem área, então recebe **só a Pintura**. |
| QR codes | `impressao/qr-code.html` | Gera as etiquetas com o link e a chave de lançamento. |

**Endereço do servidor (URL `/exec`):** `https://script.google.com/macros/s/AKfycbxtB7gWnI8zbeGMkJGh0ulFKONBBezkV8tbYqJUIl1CXhkCbEQ__VDBfY2SE1c4ru8/exec`. Esse endereço também está no `app.js`, na Planta e no Dashboard. **Nunca crie uma "Nova implantação"**, porque ela gera outra URL. Para publicar, use sempre **Gerenciar implantações > lápis > Nova versão**.

### Abas da planilha

| Aba | Área | Observação |
|---|---|---|
| `Lançamentos Piloto 10 Setores` | Pintura | É o valor de `ABA` no `Code.gs`. **Não renomeie esta aba** (veja a seção 4). |
| `Lançamentos Usinagem` | Usinagem | Criada pelo `setup()`. |
| `Pontos`, `Pontos - Nomes`, `Pontos - Resgates` | Programa de Pontos | Só da Pintura. |
| `Lançamentos`, `Lançamentos IBOTIC`, `Lançamentos Piloto`, `Lançamentos Piloto 5 Setores` | Histórico | Pilotos antigos. Não mexer. |

### Chaves

Ficam nas **Propriedades do script**, nunca no código. O repositório é público.

- `CHAVE_LANCAMENTO`: vai no QR code e permite gravar.
- `CHAVE_CONTROLE`: permite ler os lançamentos (aba Controle e chatbot).
- `mostrarChaves()` mostra as duas no registro. `trocarChaves()` troca as duas, se vazarem. Trocar a de lançamento obriga a reimprimir os QR codes.
- **Nunca faça commit de um PDF ou HTML de QR com a chave.** Por isso `impressao/QR code ... (estilizado).pdf` fica fora do git.

---

## 2. Como as áreas funcionam

Cada **código Q é uma coluna** da aba. Por isso cada área tem a sua aba, com a sua lista de códigos.

### No `Code.gs`

```js
var SETORES = {
  'tagliabue': { nome: 'TAGLIABUE', cods: [...] },                     // sem "area" = Pintura
  'rover-b':   { nome: 'ROVER B', area: 'usinagem',
                 turnos: ['Dia', 'Tarde', 'Noite'], cods: [...] }      // sem "turnos" = Dia e Noite
};
var DEFEITOS = [...];            // códigos da Pintura (colunas da aba da Pintura)
var DEFEITOS_USINAGEM = [...];   // códigos da Usinagem (colunas da aba da Usinagem)
var AREAS = {
  pintura:  { nome: 'Pintura',  aba: ABA, defeitos: DEFEITOS },
  usinagem: { nome: 'Usinagem', aba: 'Lançamentos Usinagem', defeitos: DEFEITOS_USINAGEM }
};
```

- `areaSetor_(id)` devolve a área do setor e `turnosSetor_(id)` devolve os turnos dele.
- `colunas_(defeitos)` calcula as posições das colunas. Até "Refugo %" elas são iguais em todas as abas. Depois vêm os códigos da área, **Observação**, **Fotos** e **Peças (estim.)**.
- `aba_(area)` abre a aba da área e **cria a aba com o cabeçalho se ela não existir**.
- `lancar_` grava na aba da área do setor. `validar_` aceita só os códigos e os turnos do setor.
- `listar_(area)`: sem área, lê a Pintura.
- `painel_()` (v3): percorre todas as áreas de `AREAS` e só lê, sem criar aba. Uma área nova entra sozinha na Planta e no Dashboard.

### No `app.js`

- `SETORES` é uma lista com `id`, `nome`, `area`, `ops` (nomes sugeridos) e `turnos`, com os mesmos ids do `Code.gs`. A ordem e os nomes vêm do Diário de Produção de papel.
- `AREAS = [{id:'pintura', nome:'Pintura'}, {id:'usinagem', nome:'Usinagem'}]`.
- `DEFEITOS` é **um catálogo só**, com os códigos de todas as áreas em ordem numérica. **A descrição de cada código é a mesma em todas as áreas.** Se a Montagem usar um código que já existe com outro nome, combine antes um nome único.
- `escolheArea`, `preencheSetores` e `ajustaTurnos` cuidam da troca de área. Os turnos só aparecem se o setor tiver aquele turno.
- O ranking do Programa de Pontos só aparece depois de lançar na Pintura (`areaDe(setor) === 'pintura'`).
- No Controle, o filtro **Área** (`f-area`) escolhe a aba lida, e o CSV segue as colunas da área.

### Links do QR (rota no `#`)

| Link | Efeito |
|---|---|
| `#&k=CHAVE` | QR único: o operador escolhe a área e o setor |
| `#usinagem&k=CHAVE` | Abre com a área já escolhida, mas dá para trocar |
| `#skipper-1&k=CHAVE` | Abre com o setor **travado**, sem opção de trocar (um QR por máquina) |

Por isso **o id de uma área não pode ser igual ao id de um setor**.

---

## 3. Passo a passo para incluir uma área nova (ex.: Montagem)

O que você precisa ter em mãos: o Diário de Produção de papel de cada setor, com o nome do setor, os códigos Q e a descrição de cada código, mais os nomes dos operadores e os turnos.

### 3.1 `Code.gs`
1. Crie a lista `DEFEITOS_MONTAGEM`, em ordem numérica crescente, com **todos** os códigos usados pelos setores da área e nenhum código a mais.
2. Inclua a área em `AREAS`: `montagem: { nome: 'Montagem', aba: 'Lançamentos Montagem', defeitos: DEFEITOS_MONTAGEM }`.
3. Inclua os setores em `SETORES`, com `area: 'montagem'`, `cods` e, se precisar, `turnos`. Os ids ficam em minúsculas, com hífen e sem acento (ex.: `montagem-linha-1`).
4. Em `setup()`, acrescente `aba_('montagem');`. Hoje ele chama só `aba_()` e `aba_('usinagem')`. Uma alternativa melhor é trocar as duas linhas por `Object.keys(AREAS).forEach(function (a) { aba_(a); });`.

### 3.2 `app.js`
1. Inclua os setores em `SETORES`, com `area:'montagem'`, `ops`, `turnos` e `cods` iguais aos do `Code.gs`.
2. Inclua a área em `AREAS`.
3. Acrescente os códigos novos ao catálogo `DEFEITOS`, em ordem numérica e com a mesma descrição do `Code.gs`.

### 3.3 `index.html`
1. Em `#area-box`, acrescente um rádio: `<input type="radio" name="area" id="area-montagem" value="montagem"><label for="area-montagem">Montagem</label>`. O id tem que ser `area-` + id da área, porque o `escolheArea` usa esse id.
2. O `.seg` tem 2 colunas e o `.seg.tres` tem 3. Com 3 áreas, ponha a classe `tres` no seletor de área. Com 4 áreas (Pintura, Usinagem, Montagem e Expedição), crie uma regra `.seg.quatro{grid-template-columns:repeat(4,1fr)}` ou use duas linhas de 2 colunas. Confira no celular.
3. Se precisar de um turno novo, acrescente o rádio dele e a opção no filtro de turno do Controle. A Tarde foi incluída assim.
4. Troque `app.js?v=13` por `app.js?v=14`, para o celular baixar o arquivo novo.

### 3.4 `impressao/qr-code.html`
1. Inclua a área em `SETORES` (lista local, copiada do `app.js`) e em `AREA_NOME`.
2. Acrescente as opções `<option value="montagem">` no select **Tipo de QR** e no select **Área**.

### 3.5 Publicar
1. Rode o teste da seção 5.
2. Faça commit e push. O GitHub Pages atualiza em 1 a 2 minutos.
3. No Apps Script: cole o `Code.gs`, salve e **rode `setup()`** para criar a aba nova. Depois publique em **Gerenciar implantações > Nova versão**.
4. Faça um lançamento de teste em cada área, confira a aba e **apague as linhas de teste**. Elas aparecem no Dashboard público, na lista de quem lança.
5. Gere os QR codes em `impressao/qr-code.html` com a `CHAVE_LANCAMENTO` e salve em PDF (A4, margens: nenhuma). Não faça commit do PDF.

### 3.6 O que **não** muda sozinho com uma área nova
- **Programa de Pontos:** só conta a Pintura. Para incluir outra área, o `Pontos.gs` tem que ler as outras abas com `colunas_(AREAS[a].defeitos)`, e o `app.js` tem que mostrar o ranking nas outras áreas.
- **Chatbot:** só lê a Pintura. Para outra área, ele tem que mandar `area` no `listar`.
- **Planta 3D:** só desenha as máquinas da Pintura (mapa `BO_SETOR`). O Dashboard já mostra todas as áreas a partir da v3.

---

## 4. Cuidados (já deram problema)

- **Nome da aba = valor no código.** Se a aba da Pintura for renomeada sem trocar `ABA`, o `aba_()` cria uma aba vazia com o nome antigo. Aí o Controle, os Pontos e o chatbot zeram, e os lançamentos novos vão para a aba vazia. Aconteceu em 16/12/2026. Para renomear, troque o nome na planilha e no `Code.gs` **ao mesmo tempo** e publique uma nova versão.
- **Mudou a lista de códigos de uma área, a aba muda também.** As colunas seguem a lista, então use uma aba nova com outro nome e deixe a antiga como histórico. Incluir um código numa aba que já tem dados desalinha as colunas.
- **`SETORES` e `DEFEITOS` existem em dois lugares** (`Code.gs` e `app.js`) e os setores também no `qr-code.html`. Os três têm que ser iguais. O servidor recusa setor ou código fora da lista dele.
- **Cache do painel:** a resposta fica 5 minutos guardada. Para ver uma mudança na hora, troque `PAINEL.cacheChave` (ex.: `painel:v4`).
- **Publicar = Nova versão** da implantação que já existe. Só rode `setup()` de novo quando tiver uma aba nova para criar.
- **Repositório público:** nada de chave, PDF de QR ou dados da planilha no git.

---

## 5. Testes

O PC da empresa não tem Node. Use a imagem do n8n no Docker (pelo Git Bash):

```bash
MSYS_NO_PATHCONV=1 docker run --rm --entrypoint node -v "C:/caminho/da/pasta:/w" n8nio/n8n:2.47.7 /w/teste.js
```

O que vale testar a cada área nova:
- Todo código de cada setor existe na lista da área dele.
- A lista da área está em ordem numérica e não tem código sem uso.
- As colunas da Pintura não mudaram (`COL.obs` = 48, `COL.pecas` = 50, cabeçalho com 51 colunas).
- `SETORES` e as descrições batem entre o `app.js` e o `Code.gs`.
- A validação recusa um turno que o setor não tem e um código de outra área.
- Visualmente: rodar o site local (`.claude/launch.json`, config "site-local", porta 8766) e abrir `#<setor>` para conferir a trava, os códigos e os turnos.

Para conferir o painel publicado:

```powershell
Invoke-RestMethod -Method Post -Uri "https://script.google.com/macros/s/AKfycbxtB7gWnI8zbeGMkJGh0ulFKONBBezkV8tbYqJUIl1CXhkCbEQ__VDBfY2SE1c4ru8/exec" -ContentType "text/plain;charset=utf-8" -Body '{"acao":"painel"}' | Select-Object versao, areas, @{n='dias';e={$_.dias.Count}}, @{n='meses';e={$_.meses.Count}}
```

---

## 6. Situação em 16/12/2026

- **Pintura:** em produção, 10 setores, aba `Lançamentos Piloto 10 Setores`.
- **Usinagem:** piloto com 13 setores, aba `Lançamentos Usinagem`. Por enquanto usa um QR único em que o operador escolhe a área. Os QR por máquina (setor travado) já saem no `qr-code.html`. A Rover B tem o turno Tarde.
- **Painel v3** (todas as áreas, turno, meses e cadastro, para o Dashboard): está pronto em `Processos/Buyoff_Painel/Code.gs`. O publicado ainda é a v2. Depois de publicar, copie esse arquivo para o `Code.gs` do repositório.
- **Pendências:**
  - Apagar as linhas de teste da Usinagem ("Edivaldo Teste", "Cláudio teste").
  - O código Q150 está como "Falta do CAM na OP". O papel diz "CAN". Confirmar com a Usinagem.
- **Próximas áreas:** Montagem e Expedição, seguindo a seção 3.
