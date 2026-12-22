# Documentação técnica

## O que há aqui

| Arquivo | Papel |
| --- | --- |
| `progresso.mjs` | A ferramenta inteira. Só usa o que já vem no Node |
| `progresso.test.mjs` | Testes: `npm test` |
| `skills/barra/SKILL.md` | O que o Claude lê para saber quando e como usar a barra |
| `.claude-plugin/plugin.json` | Faz do repositório um plugin do Claude Code |
| `.claude-plugin/marketplace.json` | Faz do repositório o próprio catálogo do plugin, para instalar direto do GitHub |
| `docs/demonstracao.gif`, `docs/demonstracao.mp4`, `docs/imagens/`, `.claude-plugin/icon.png` | Animação, vídeo, prints e ícone. Feitos por `docs/gerar-imagens.py`, que desenha a saída da própria ferramenta |
| `package.json` | Permite rodar com `npx github:...`; não está publicado no npm |

## Como funciona

1. `principal` separa o título, as opções e o comando, e abre o comando como processo filho.
2. Cada linha que ele escreve vai para o arquivo `.log` e passa por `contar`, que atualiza feitos, total e falhas.
3. A cada 125 ms, `quadro` monta as linhas da tela a partir desses números, e `siri` desenha o bicho.
4. No fim, sai com o mesmo código de saída do comando. Se deu certo, guarda a quantidade em `totais.json`, para estimar a
   próxima vez.

`contar`, `porcento`, `quadro` e `siri` não leem nada de fora: recebem valores e devolvem texto. Por isso dá para testar
sem abrir terminal.

De onde sai o total, em ordem: `[n/total]` na saída, `Running N tests` (Playwright) ou `collected N items` (pytest),
`--total`, e a última vez que o mesmo título rodou na mesma pasta.

## Decisões

- **A animação depende de novidade.** Uma animação que nunca para não diria se travou. Com 120 segundos sem saída nova, a luz
  para e o siri fecha os olhos.
- **99% até acabar.** Só mostra 100% quando o comando termina com sucesso.
- **O quadro cabe na janela.** Faltando altura, somem primeiro as linhas pequenas; depois os números grandes viram texto.
  Não há quebra de linha no fim do quadro, porque ela empurraria a barra para fora de uma janela da altura exata.
- **Meios-blocos.** Cada letra da tela vale dois pontos de altura (`▀▄█`), e no siri também dois de largura (`▘▝▖▗`). São os
  mesmos caracteres que o Claude Code usa.
- **256 cores.** O Terminal do Mac não entende cores de 24 bits.
- **Idioma.** Português se o computador está em português, inglês nos outros casos. As opções da linha de comando têm um
  nome só, para as instruções valerem para todos.
- **npm no Windows.** `npm` e `npx` são arquivos `.cmd`, que só abrem por meio do shell; por isso os argumentos vão entre
  aspas nesse caso.
- **Nada sai do computador.** A ferramenta não usa a internet. O que ela guarda fica em
  `~/.claude/ferramentas/progresso-dados`.

## Testes

`npm test` roda em qualquer sistema. No GitHub eles rodam no Windows, no Mac e no Linux, com Node 20 e 24. No Mac e no Linux
há também um teste que abre um terminal de verdade (pelo comando `script`) e confere o que foi desenhado.

Para conferir o plugin: `claude plugin validate .`

## O vídeo

O GitHub não toca vídeo guardado no repositório, só oferece para baixar. Por isso o GitHub Pages está ligado (ramo `main`,
pasta raiz), e o README aponta para o vídeo de lá. Mudou o vídeo, basta enviar: a página se atualiza sozinha em um ou dois
minutos.

## Publicar uma versão nova

1. Mude o código e os testes, e rode `npm test`.
2. Se o desenho mudou, rode `python docs/gerar-imagens.py`.
3. Aumente a versão em `.claude-plugin/plugin.json` e em `package.json` (um teste confere se são iguais). Sem mudar a versão,
   quem já instalou não recebe a atualização.
4. Atualize este arquivo, o guia e o README, se for o caso.
5. Envie para o `main`.
