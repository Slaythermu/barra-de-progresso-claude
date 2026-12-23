# Documentação técnica

## O que há aqui

| Arquivo | Papel |
| --- | --- |
| `progresso.mjs` | A barra inteira. Só usa o que já vem no Node |
| `etapas.mjs` | Opcional: transforma um arquivo de etapas em linhas `[feito/total]`, que a barra já entende |
| `progresso.test.mjs` | Testes: `npm test` |
| `skills/barra/SKILL.md` | O que o Claude lê para saber quando e como usar a barra |
| `.claude-plugin/plugin.json` | Faz do repositório um plugin do Claude Code |
| `.claude-plugin/marketplace.json` | Faz do repositório o próprio catálogo do plugin, para instalar direto do GitHub |
| `docs/demonstracao.gif`, `docs/caliztae.gif`, `docs/demonstracao.mp4`, `docs/imagens/`, `.claude-plugin/icon.png` | Animação, vídeo, prints e ícone. Feitos por `docs/gerar-imagens.py`, que desenha a saída da própria ferramenta |
| `package.json` | Permite rodar com `npx github:...`; não está publicado no npm |

## Como funciona

1. `principal` separa o título, as opções e o comando, e abre o comando como processo filho.
2. Cada linha que ele escreve vai para o arquivo `.log` e passa por `contar`, que atualiza feitos, total e falhas.
3. A cada 125 ms, `quadro` monta as linhas da tela a partir desses números, e `bicho` desenha o mascote (`siri` cuida do siri, que mexe as garras).
4. No fim, sai com o mesmo código de saída do comando. Se deu certo, guarda a quantidade em `totais.json`, para estimar a
   próxima vez.

`contar`, `porcento`, `quadro`, `bicho`, `siri`, `tecla` e `telaDeEscolha` não leem nada de fora: recebem valores e devolvem texto. Por isso dá para testar
sem abrir terminal.

De onde sai o total, em ordem: `[n/total]` na saída, `Running N tests` (Playwright) ou `collected N items` (pytest),
`--total`, e a última vez que o mesmo título rodou na mesma pasta.

## Bichos, cores e estilos

- `OPCOES` lista o que existe; o menu, as opções e os avisos de erro saem dela.
- A escolha fica em `~/.claude/ferramentas/progresso-dados/preferencias.json`. Vale, em ordem: a opção do comando, a escolha
  salva, o padrão (siri, cor padrão, estilo cheia). Valor desconhecido no arquivo é ignorado; no comando, é erro (código 2) e
  nada roda.
- `--escolher` abre o menu: `tecla` calcula o próximo estado e `telaDeEscolha` desenha. Sem terminal de verdade, só lista as
  opções e a escolha atual, o que serve para o Claude consultar.

**Bicho novo:** acrescente em `DESENHOS` seis linhas de 18 pontos, olhando para a esquerda, e a cor natural (`tom`, das 256).
`#` é o corpo, `o` olho, `B` enfeite rosa, `1` e `2` o que aparece só em um dos dois passos. Com `nome`, o nome anda embaixo
dele. Os testes já valem para qualquer bicho da lista.

**Cor nova:** acrescente em `TONS` (barra e bicho) ou em `TONS_DO_BICHO` (só bicho). **Estilo novo:** acrescente em `ESTILOS`.

## Trabalho por etapas

`etapas.mjs` lê o arquivo uma vez por segundo e só escreve quando algo mudou, para a barra continuar sabendo se há novidade.
Sai com 0 quando não sobra `- `, com 1 após 30 minutos sem mudança no arquivo e com 2 se o arquivo não existe.

- **Arquivo sem etapa nenhuma não é fim.** Ele pode ter sido lido vazio, no meio da gravação.
- **É um programa à parte**, e não uma opção da barra: ela continua sem saber nada sobre o comando que acompanha.

## Decisões

- **Sem barra verde nem vermelha.** Essas cores dizem que terminou bem ou que falhou.
- **Os bichos andam de letra em letra; o siri, de meia em meia.** Uma letra do terminal só tem duas cores, e com passo de
  meia letra o laço do Caliztae mudaria de forma a cada passo.
- **O título fica no espaço do relógio quando há nome.** Assim ele não muda de tamanho enquanto o Caliztae anda.

- **A animação depende de novidade.** Uma animação que nunca para não diria se travou. Com 120 segundos sem saída nova, a luz
  para e o bicho fecha os olhos.
- **99% até acabar.** Só mostra 100% quando o comando termina com sucesso.
- **O quadro cabe na janela.** Faltando altura, somem primeiro as linhas pequenas; depois os números grandes viram texto.
  Não há quebra de linha no fim do quadro, porque ela empurraria a barra para fora de uma janela da altura exata.
- **A janela é medida a cada quadro**, com `process.stdout._refreshSize()`. No Windows o Node não avisa quando ela muda de tamanho,
  e `getWindowSize()` só repete a medida guardada: desenhar na largura antiga dobra as linhas e rasga o bicho.
- **A barra é a última coisa escrita**, também quando falha: os detalhes vêm antes. Em janela baixinha, como o Terminal minimizado
  do aplicativo (umas 53 letras por 16 linhas), só o fim aparece.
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

`npm test` roda em qualquer sistema. No GitHub eles rodam no Windows e no Linux, com Node 20 e 24, a cada envio.
Para rodar no Mac, abra **Actions**, **Testes no Mac**, **Run workflow**: não é automático porque o GitHub costuma ficar sem
Mac livre e avisava falha à toa. No Mac e no Linux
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
