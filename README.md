# Barra de progresso para o Claude

Uma barra grande no terminal, para você ver de longe quanto falta, há quanto tempo está rodando e se travou ou não.
Feita para acompanhar o Claude trabalhando, mas serve para qualquer comando demorado.

![A barra andando até 100%, com números grandes, relógio e um siri dançando ao lado](docs/demonstracao.gif)

**[▶ Ver o vídeo](https://slaythermu.github.io/barra-de-progresso-claude/docs/demonstracao.mp4)** (34 segundos): andando, sem
novidade, terminando bem e com problema.

- **Serve para qualquer comando:** testes, compilação, instalação, envio de arquivos, programas seus.
- **Não finge que está andando:** a luz e o siri só se mexem enquanto há novidade. Depois de 2 minutos sem nada novo, o
  siri fecha os olhos e a barra diz há quanto tempo está assim.
- **Sem dependências.** A barra é um arquivo só. Precisa do [Node](https://nodejs.org) 20 ou mais novo. Windows, Mac e Linux.

- **Do seu jeito:** seis bichos, oito cores e cinco estilos de barra. [Veja como escolher](#escolher-o-bicho-as-cores-e-o-estilo).

*[In English](#in-english)*

## Instalar no Claude

No terminal do computador, um comando de cada vez:

```
claude plugin marketplace add Slaythermu/barra-de-progresso-claude
```

```
claude plugin install progresso@barra-de-progresso
```

Abra uma sessão nova do Claude. Daí em diante ele usa a barra sozinho em tudo que passa de uns 20 segundos. Para pedir
na hora, escreva "roda com a barra" ou `/progresso:barra`.

Outros jeitos de instalar, atualizar e remover estão no [guia de uso](docs/guia-de-uso.md).

## Usar sem o Claude

Nada para instalar:

```
npx github:Slaythermu/barra-de-progresso-claude "Testes" -- npm test
```

Ou baixe o `progresso.mjs` e rode com o Node:

```
node progresso.mjs "Baixar fotos" --total 200 --contar "^salvo" -- python baixar.py
```

Primeiro o título, depois as opções, depois `--` e o comando.

| Opção | Para que serve |
| --- | --- |
| `--total 200` | Quantos passos são, quando a saída do comando não diz |
| `--contar "regex"` | Quais linhas contam como um passo feito |
| `--falha "regex"` | Quais linhas são uma falha |

Testes do Playwright, do Node, do pytest, do Jest e do Vitest não precisam de opção nenhuma. Em um programa seu, basta
imprimir linhas como `[12/200] foto.jpg`.

### Trabalho que não é um comando

Escrever código, documentação ou revisar textos também cabe na barra. Baixe o `etapas.mjs`, faça um arquivo com uma etapa por
linha (`x` é a feita, `-` a que falta) e vá trocando `-` por `x`:

```
x ler o projeto
- escrever a tela
- conferir tudo
```

```
node progresso.mjs "Tela nova" -- node etapas.mjs etapas.txt
```

## Escolher o bicho, as cores e o estilo

![O gatinho Caliztae, branco de laço rosa, andando com o nome embaixo](docs/caliztae.gif)

Baixe o `progresso.mjs`, rode `node progresso.mjs --escolher` e use as setas. **Enter** salva para todos os projetos. No
Claude com o plugin, basta pedir: "troca o bicho da barra para o Caliztae".

| Opção | O que pode ser |
| --- | --- |
| `--bicho` | `caliztae`, `gato`, `cachorro`, `coelho`, `sapo`, `siri` |
| `--cor` | `padrao`, `ciano`, `azul`, `roxo`, `rosa`, `laranja`, `amarelo`, `branco` |
| `--cor-bicho` | `natural`, as cores acima (menos `padrao`), `verde`, `cinza`, `marrom` |
| `--estilo` | `cheia`, `blocos`, `fina`, `pontos`, `degrade` |

Antes do `--`, a opção vale só daquela vez: `node progresso.mjs "Testes" --bicho gato --cor rosa -- npm test`. Para salvar
sem abrir o menu: `node progresso.mjs --salvar --bicho gato --cor rosa`.

| Bichos | Estilos |
| --- | --- |
| ![Os seis bichos andando, parados, cochilando, comemorando e caídos](docs/imagens/bichos.png) | ![Os cinco estilos de barra](docs/imagens/estilos.png) |

## O que a tela diz

| | |
| --- | --- |
| ![Barra roxa em 49% e siri dançando](docs/imagens/andando.png) | ![Barra parada em 45% e siri de olhos fechados](docs/imagens/parado.png) |
| **Está andando.** A luz corre e o siri dança | **Faz mais de 2 minutos sem novidade.** Pode ser uma parte lenta, pode ter travado |
| ![Barra verde em 100% e siri de garras para cima](docs/imagens/certo.png) | ![Barra vermelha e siri de pernas para o ar](docs/imagens/falhou.png) |
| **Terminou bem** | **Deu problema.** As últimas linhas do comando aparecem em cima da barra |

## Limites

- A animação precisa de um terminal de verdade. Quando a saída vai para um arquivo ou para outro programa, aparece só uma
  linha com o resultado.
- No aplicativo do Claude para computador, a barra aparece no painel **Terminal**. No Claude Code de terminal, os comandos
  que o Claude roda não têm tela própria: ele te passa o comando para rodar em outra janela.
- Comando com `|` ou `&&` precisa de um shell: `-- sh -c "a && b"`, ou `-- cmd /c "a && b"` no Windows.

## Documentação

- [Guia de uso](docs/guia-de-uso.md): instalar, acompanhar, atualizar, remover e resolver problemas.
- [Documentação técnica](docs/documentacao-tecnica.md): como funciona por dentro, decisões, testes e novas versões.

## In English

A large terminal progress bar for any long-running command, made to watch Claude work: percentage, count, clock, and a
crab that dances only while there is real progress. On-screen messages follow your computer's language (Portuguese, or
English for everyone else). One file, no dependencies, Node 20+, Windows, macOS and Linux.

Install it in Claude Code, then start a new session:

```
claude plugin marketplace add Slaythermu/barra-de-progresso-claude
```

```
claude plugin install progresso@barra-de-progresso
```

Or use it on its own:

```
npx github:Slaythermu/barra-de-progresso-claude "Tests" -- npm test
```

Playwright, Node, pytest, Jest and Vitest output is understood as is. For your own scripts, print lines like
`[12/200] item`, or pass `--total N`, `--contar "regex"` (lines that count as a step) and `--falha "regex"` (lines that
are failures) before the `--`. For work that is not a command, `-- node etapas.mjs steps.txt` follows a text file with one
step per line: `x done` or `- to do`.

Run `node progresso.mjs --escolher` to pick a pet (`caliztae`, `gato` cat, `cachorro` dog, `coelho` rabbit, `sapo` frog,
`siri` crab), bar color, pet color and bar style. Use the arrow keys, then Enter to save.

## Autor, licença e aviso

Feito por **[Bruno Silva](https://github.com/Slaythermu)**. Licença [MIT](LICENSE): pode usar, mudar e compartilhar, mantendo o
aviso de autoria.

Projeto independente, sem vínculo com a Anthropic. O siri é uma homenagem ao mascote do Claude Code; o nome
Claude e o mascote são da Anthropic. *Independent project, not affiliated with Anthropic.*
