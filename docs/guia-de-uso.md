# Guia de uso

## Instalar no Claude

Antes, confira se tem o Node: escreva `node --version` no terminal. Tem que aparecer v20 ou mais. Se não aparecer, instale
em <https://nodejs.org>.

### Pelo terminal do computador
1. Rode `claude plugin marketplace add Slaythermu/barra-de-progresso-claude`.
2. Rode `claude plugin install progresso@barra-de-progresso`.
3. Abra uma sessão nova do Claude.

Vale também para o aplicativo do Claude no computador, que usa a mesma configuração.

### De dentro do Claude Code
1. Escreva `/plugin marketplace add Slaythermu/barra-de-progresso-claude`.
2. Escreva `/plugin install progresso@barra-de-progresso`.
3. Escreva `/reload-plugins`.

### Sem plugin
1. Baixe o [`progresso.mjs`](../progresso.mjs) e guarde em uma pasta fixa, por exemplo `.claude/ferramentas` na sua pasta
   pessoal.
2. Abra (ou crie) o arquivo `.claude/CLAUDE.md` da sua pasta pessoal e acrescente, trocando o caminho pelo seu:

   ```markdown
   ## Barra de progresso em tudo que demora
   Todo trabalho com mais de uns 20 segundos roda assim, no painel Terminal, em uma aba só chamada "Progresso":
   `node "CAMINHO/progresso.mjs" "Titulo" -- comando args`
   Antes do `--` cabem `--total N`, `--contar "regex"` e `--falha "regex"`. Programa meu imprime `[feito/total] item`.
   Mande o link da aba na conversa.
   ```

## Acompanhar
1. No aplicativo, clique em **Abrir o progresso**, o link que o Claude manda na conversa, ou abra o painel **Terminal**, aba
   **Progresso**.
2. Em cima fica a barra. Embaixo da linha pontilhada, a % e quantos já foram ("47/95"). Depois, o tempo em
   horas:minutos:segundos, com o bicho ao lado.
3. Leia a última linha:
   - **"trabalhando, não travou"**: está andando.
   - **"sem novidade há..."**: faz mais de 2 minutos que nada muda. Pode ser uma parte lenta. Se a parte costuma ser
     rápida, pergunte ao Claude o que está acontecendo.
   - **"TERMINOU, TUDO CERTO"** ou **"TERMINOU COM PROBLEMA"**: acabou.
4. Para parar, clique dentro do terminal e aperte **Ctrl+C**.

Fechar a janela também para o comando. Só continua o que roda em outro computador.

### Pequena, no canto, enquanto você faz outra coisa

No aplicativo do Claude para computador, a barra cabe no pé da coluna da direita (Ambiente, Contexto, Saídas):

1. Abra o painel **Terminal**, na aba **Progresso**.
2. No alto dele, clique em **Minimizar**. A barra continua rodando, pequena, embaixo de **Saídas**.
3. Para voltar ao tamanho normal, clique em **Expandir** na caixinha.

É um clique por conversa. A barra se ajusta sozinha a cada mudança de tamanho.

## Acompanhar um trabalho por etapas

Serve para o que não é um comando: escrever código, documentação, revisar textos. Com o plugin, basta pedir ao Claude:
"mostra as etapas na barra". Para fazer você mesmo:

1. Baixe o [`etapas.mjs`](../etapas.mjs) e guarde na mesma pasta do `progresso.mjs`.
2. Faça um arquivo de texto, por exemplo `etapas.txt`, com uma etapa por linha. Comece com `- ` a que falta e com `x ` a feita:

   ```
   x ler o projeto
   - escrever a tela
   - conferir tudo
   ```

3. No terminal, nessa pasta, rode `node progresso.mjs "Tela nova" -- node etapas.mjs etapas.txt`.
4. A cada etapa terminada, troque o `-` por `x` e salve. A barra anda em até um segundo.
5. Quando não sobra nenhum `-`, ela termina em verde.

Linha que não começa com `x ` nem com `- ` é ignorada. Com 30 minutos sem mudança no arquivo, a barra para e avisa.

## Escolher o bicho, as cores e o estilo

### Pelo Claude
Peça, por exemplo: "troca o bicho da barra para o Caliztae, com a barra rosa". Ele salva a escolha.

### Pelo menu
1. No terminal, na pasta onde está o `progresso.mjs`, rode `node progresso.mjs --escolher`.
2. Aperte **seta para cima** ou **para baixo** para mudar de linha: **Bicho**, **Cor da barra**, **Cor do bicho**, **Estilo**.
3. Aperte **seta para a direita** ou **para a esquerda** para trocar. O exemplo em cima muda na hora.
4. Aperte **Enter** para salvar, ou **Esc** para sair sem mudar nada.

![O menu, com o Caliztae escolhido](imagens/escolher.png)

A escolha vale para todos os projetos deste computador, a partir da próxima vez que a barra abrir. Se a janela for baixa, o
menu mostra uma linha por vez.

### Só desta vez
Ponha as opções antes do `--`: `node progresso.mjs "Testes" --bicho cachorro --cor azul --estilo pontos -- npm test`.

### O que há para escolher
- **Bicho:** `caliztae`, `gato`, `cachorro`, `coelho`, `sapo`, `siri`. O Caliztae é o gatinho branco de laço rosa, e o único
  que anda com o nome embaixo.
- **Cor da barra** (`--cor`): `padrao`, `ciano`, `azul`, `roxo`, `rosa`, `laranja`, `amarelo`, `branco`. Não há verde nem
  vermelho: a barra fica verde quando termina bem e vermelha quando há falha, seja qual for a cor escolhida.
- **Cor do bicho** (`--cor-bicho`): `natural`, as mesmas cores (menos `padrao`) e também `verde`, `cinza`, `marrom`.
- **Estilo:** `cheia`, `blocos`, `fina`, `pontos`, `degrade`.

### Voltar ao começo
Rode `node progresso.mjs --salvar --bicho siri --cor padrao --cor-bicho natural --estilo cheia`.

## Pedir ao Claude
Com o plugin, ele usa a barra sozinho. Se não usar, peça: "roda com a barra de progresso", ou escreva `/progresso:barra`.

## Atualizar
1. Rode `claude plugin marketplace update barra-de-progresso`.
2. Rode `claude plugin update progresso@barra-de-progresso`.
3. Abra uma sessão nova.

## Remover
1. Rode `claude plugin uninstall progresso@barra-de-progresso`.
2. Rode `claude plugin marketplace remove barra-de-progresso`.
3. Se quiser, apague a pasta `.claude/ferramentas/progresso-dados` da sua pasta pessoal: ali ficam só as saídas guardadas e a sua escolha de bicho e cores.

## Problemas comuns

| O que acontece | O que fazer |
| --- | --- |
| Aparece só uma linha, sem animação | O comando não está em um terminal de verdade. Rode no painel **Terminal** ou em uma janela de terminal |
| Mostra `--%` e um bloco andando | A barra não sabe o total. Use `--total`, ou rode de novo: na segunda vez ela usa a quantidade da primeira |
| Fica em 99% | O total é uma estimativa da última vez, e desta vez há mais passos. Vai a 100% quando acabar de verdade |
| A contagem não anda | A barra não reconhece as linhas do seu programa. Use `--contar`, ou imprima `[feito/total] item` |
| "Não achei o arquivo de etapas" | O caminho está errado. Confira o nome e a pasta do arquivo de etapas |
| Os números grandes viraram texto | A janela está pequena. Aumente a altura para 12 linhas ou mais |
| O bicho não aparece | A janela está estreita ou baixa. Precisa de umas 40 letras de largura e 11 linhas de altura. Para caber o nome do Caliztae, 41 de largura |
| O bicho branco some no fundo claro | Escolha outra **Cor do bicho**, como `cinza` |
| Quero ver tudo que o comando escreveu | Abra `.claude/ferramentas/progresso-dados`, na sua pasta pessoal: há um arquivo `.log` por título |

O arquivo `.log` guarda exatamente o que o comando escreveu. Se ele escreve senhas ou dados de pessoas, apague depois.
