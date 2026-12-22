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
   horas:minutos:segundos, com o siri ao lado.
3. Leia a última linha:
   - **"trabalhando, não travou"**: está andando.
   - **"sem novidade há..."**: faz mais de 2 minutos que nada muda. Pode ser uma parte lenta. Se a parte costuma ser
     rápida, pergunte ao Claude o que está acontecendo.
   - **"TERMINOU, TUDO CERTO"** ou **"TERMINOU COM PROBLEMA"**: acabou.
4. Para parar, clique dentro do terminal e aperte **Ctrl+C**.

Fechar a janela também para o comando. Só continua o que roda em outro computador.

## Pedir ao Claude
Com o plugin, ele usa a barra sozinho. Se não usar, peça: "roda com a barra de progresso", ou escreva `/progresso:barra`.

## Atualizar
1. Rode `claude plugin marketplace update barra-de-progresso`.
2. Rode `claude plugin update progresso@barra-de-progresso`.
3. Abra uma sessão nova.

## Remover
1. Rode `claude plugin uninstall progresso@barra-de-progresso`.
2. Rode `claude plugin marketplace remove barra-de-progresso`.
3. Se quiser, apague a pasta `.claude/ferramentas/progresso-dados` da sua pasta pessoal: ali ficam só as saídas guardadas.

## Problemas comuns

| O que acontece | O que fazer |
| --- | --- |
| Aparece só uma linha, sem animação | O comando não está em um terminal de verdade. Rode no painel **Terminal** ou em uma janela de terminal |
| Mostra `--%` e um bloco andando | A barra não sabe o total. Use `--total`, ou rode de novo: na segunda vez ela usa a quantidade da primeira |
| Fica em 99% | O total é uma estimativa da última vez, e desta vez há mais passos. Vai a 100% quando acabar de verdade |
| A contagem não anda | A barra não reconhece as linhas do seu programa. Use `--contar`, ou imprima `[feito/total] item` |
| Os números grandes viraram texto | A janela está pequena. Aumente a altura para 12 linhas ou mais |
| Quero ver tudo que o comando escreveu | Abra `.claude/ferramentas/progresso-dados`, na sua pasta pessoal: há um arquivo `.log` por título |

O arquivo `.log` guarda exatamente o que o comando escreveu. Se ele escreve senhas ou dados de pessoas, apague depois.
