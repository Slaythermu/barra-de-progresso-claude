---
name: barra
description: Mostra uma barra de progresso grande (%, feitos/total, relógio e um bicho que dança) enquanto um comando demorado roda. Use sempre que for rodar algo que passe de uns 20 segundos (testes, compilação, instalação, publicação, cópia, envio ou conversão de muitos arquivos) e quando a pessoa perguntar se travou, quanto falta, ou pedir para acompanhar. Use também quando pedirem para trocar o bicho, a cor ou o estilo da barra.
---

# Barra de progresso

Todo trabalho com mais de uns 20 segundos roda dentro da barra, para a pessoa ver que está andando:

```
node "${CLAUDE_PLUGIN_ROOT}/progresso.mjs" "Titulo curto" -- comando args
```

O código de saída é o do comando. A saída completa vai para `~/.claude/ferramentas/progresso-dados/<titulo>.log`.

## Onde rodar

A barra só se desenha em um terminal de verdade.

- **Aplicativo do Claude (aba Code):** use a ferramenta do painel Terminal (`run_in_terminal`), em uma aba só, chamada
  "Progresso", reaproveitada a cada trabalho. Mande o link dela na conversa: `[Abrir o progresso](#terminal/<id da aba>)`.
  Ali o comando aceita só letras sem acento: escreva o título sem acento. No primeiro trabalho da conversa, mostre esse painel e
  diga em uma linha que **Minimizar**, no alto dele, põe a barra no pé da coluna da direita.
- **Claude Code no terminal:** a ferramenta Bash não mostra animação. Dê o comando pronto para a pessoa rodar em outra
  janela. Se ela preferir que você rode, use a barra do mesmo jeito: em vez da tela inteira, você recebe só uma linha
  com o resultado e, se falhar, as últimas 15 linhas.

## De onde sai a porcentagem

1. Playwright, testes do Node, pytest, Jest e Vitest: nada a fazer, a barra entende a saída.
2. Programa seu: imprima uma linha `[feito/total] item` a cada passo.
3. Outro programa: `--contar "regex"` diz que linhas contam como um passo feito, `--falha "regex"` as que são falha, e
   `--total N` quantos são. As opções vêm antes do `--`.
4. Sem total, a barra usa a quantidade da última vez que o mesmo título rodou na mesma pasta. Mantenha o título igual.

## Trabalho seu que não é um comando

Escrever código ou documentação por muito tempo também pode ir na barra. Faça um arquivo de texto com uma etapa por linha
(`x feita` ou `- a fazer`), fora do projeto da pessoa, e rode:

```
node "${CLAUDE_PLUGIN_ROOT}/progresso.mjs" "Titulo curto" -- node "${CLAUDE_PLUGIN_ROOT}/etapas.mjs" caminho/das-etapas.txt
```

Troque `-` por `x` assim que cada etapa terminar. A barra acaba sozinha quando não sobra `- `, e para com erro após 30 minutos
sem mudança no arquivo.

## Trocar o bicho, as cores e o estilo

Salve o que a pessoa pediu; o que não for citado continua como está, e vale para todos os projetos:

```
node "${CLAUDE_PLUGIN_ROOT}/progresso.mjs" --salvar --bicho caliztae --cor rosa --cor-bicho natural --estilo pontos
```

Para ver as opções e a escolha atual, rode com `--escolher` na ferramenta Bash. No painel Terminal, o mesmo `--escolher` abre
um menu com prévia, para a pessoa escolher com as setas. Não troque nada sem ela pedir.

## Trabalho que roda em outro computador

Rode na barra um comando que acompanhe o registro de lá, por exemplo `ssh servidor "tail -n +1 -f registro.txt"`, com as
linhas no formato `[feito/total]`. Se a janela fechar, o trabalho continua.

## Ao terminar

Diga o resultado na conversa. Se houve falha, diga qual foi: a barra vermelha sozinha não explica.
