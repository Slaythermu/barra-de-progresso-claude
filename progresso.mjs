#!/usr/bin/env node
/**
 * Barra de progresso GRANDE para qualquer comando demorado, em qualquer projeto.
 * https://github.com/Slaythermu/barra-de-progresso-claude (licença MIT)
 *
 *   node progresso.mjs "Título" [--total N] [--contar "regex"] [--falha "regex"] -- comando args...
 *
 *   node progresso.mjs --escolher                      abre o menu de bicho, cores e estilo
 *   node progresso.mjs --salvar --bicho gato --cor rosa  guarda a escolha; antes do "--" vale só daquela vez
 *
 * De onde sai a %:
 *  - linhas "[3/95]" na saída do comando;
 *  - testes do Playwright (lê "Running N tests") e do Node, pytest, jest/vitest;
 *  - linhas que casam com --contar, contra --total;
 *  - sem total conhecido, usa a quantidade da última vez que o mesmo título rodou.
 * A saída completa vai para um arquivo, mostrado no fim. O código de saída é o do comando.
 */
import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// As mensagens seguem o idioma do computador: português para quem usa em português, inglês para os outros.
const FRASES = {
  pt: {
    uso: 'Use: progresso.mjs "Título" [--total N] [--contar "regex"] [--falha "regex"] -- comando', comecando: 'começando...',
    certo: 'TERMINOU, TUDO CERTO', errado: 'TERMINOU COM PROBLEMA', parado: 'sem novidade há', vivo: 'trabalhando, não travou',
    falhas: (n) => `${n} FALHA${n > 1 ? 'S' : ''}`, progresso: 'Progresso', detalhes: 'Detalhes',
    resumo: (certo, feito, falhas) => `${certo ? 'certo' : 'com problema'}, ${feito} feitos, ${falhas} falhas`,
    bicho: 'Bicho', cor: 'Cor da barra', corBicho: 'Cor do bicho', estilo: 'Estilo', ajuda: 'Setas trocam, Enter salva, Esc sai', exemplo: 'Testes do projeto',
    salvo: 'Escolha salva', atual: 'Escolha atual', naoTem: (op, valor, lista) => `--${op} "${valor}" não existe. Opções: ${lista}`,
  },
  en: {
    uso: 'Usage: progresso.mjs "Title" [--total N] [--contar "regex"] [--falha "regex"] -- command', comecando: 'starting...',
    certo: 'DONE, ALL GOOD', errado: 'FINISHED WITH ERRORS', parado: 'no news for', vivo: 'working, not stuck',
    falhas: (n) => `${n} FAILED`, progresso: 'Progress', detalhes: 'Details',
    resumo: (certo, feito, falhas) => `${certo ? 'ok' : 'with errors'}, ${feito} done, ${falhas} failed`,
    bicho: 'Pet', cor: 'Bar color', corBicho: 'Pet color', estilo: 'Style', ajuda: 'Arrows change, Enter saves, Esc quits', exemplo: 'Project tests',
    salvo: 'Saved', atual: 'Current choice', naoTem: (op, valor, lista) => `--${op} "${valor}" does not exist. Options: ${lista}`,
  },
};
const doComputador = () => FRASES[/^pt/i.test(Intl.DateTimeFormat().resolvedOptions().locale) ? 'pt' : 'en'];

const semCor = (t) => t.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
export const relogio = (s) => [s / 3600, (s / 60) % 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');

const FEITO = /^\s*(✔|✓|√|ok\s+\d+|PASS(ED)?\b)|\bPASSED\b/;
const FALHOU = /^\s*(✖|✗|×|x\s+\d+|not ok\s+\d+|FAIL(ED)?\b)|\bFAILED\b/;
const PULADO = /^\s*(﹣|-\s+\d+\s)|\bSKIPPED\b/;

/** Lê uma linha da saída e atualiza a conta. */
export function contar(e, bruta, { contar: re, falha } = {}) {
  const linha = semCor(bruta).trimEnd();
  if (!linha.trim()) return e;
  const n = { ...e, agora: linha.trim() };
  const par = linha.match(/\[(\d+)\/(\d+)\]/);
  const total = linha.match(/^Running (\d+) tests?/) ?? linha.match(/^collected (\d+) items?/);
  // O Node repete a lista de falhas no fim: contar de novo dobraria o número.
  if (/failing tests:/.test(linha)) n.fim = true;
  if (total) { n.total = Number(total[1]); n.certo = true; return n; }
  if (n.fim) return n;
  const ruim = falha ? falha.test(linha) : !re && FALHOU.test(linha);
  if (par) { n.feito = Number(par[1]); n.total = Number(par[2]); n.certo = true; } else if (ruim || (re ? re.test(linha) : FEITO.test(linha) || PULADO.test(linha))) n.feito += 1;
  if (ruim) n.falhas += 1;
  return n;
}

export function porcento({ feito, total, certo, acabou, codigo }) {
  if (acabou && codigo === 0) return 100;
  if (!total) return null;
  // Total da vez passada é estimativa: não promete 100% antes de acabar.
  return Math.min(certo && acabou ? 100 : 99, Math.floor((feito / total) * 100));
}

// Números grandes: desenho de 5 linhas, juntadas de duas em duas em meios-blocos (3 linhas na tela).
const LETRAS = {
  0: '███,█ █,█ █,█ █,███', 1: ' █ ,██ , █ , █ ,███', 2: '███,  █,███,█  ,███', 3: '███,  █,███,  █,███', 4: '█ █,█ █,███,  █,  █',
  5: '███,█  ,███,  █,███', 6: '███,█  ,███,█ █,███', 7: '███,  █,  █,  █,  █', 8: '███,█ █,███,█ █,███', 9: '███,█ █,███,  █,███',
  ':': ' ,█, ,█, ', '/': '  █,  █, █ ,█  ,█  ', '%': '█  █,   █, ██ ,█   ,█  █', '-': '   ,   ,███,   ,   ',
};
const fila = (texto, i) => [...texto].map((c) => LETRAS[c].split(',')[i] ?? ' '.repeat(LETRAS[c].split(',')[0].length)).join(' ');
const grande = (texto) => [0, 2, 4].map((i) => {
  const baixo = fila(texto, i + 1);
  return [...fila(texto, i)].map((c, x) => (c === '█' ? (baixo[x] === '█' ? '█' : '▀') : baixo[x] === '█' ? '▄' : ' ')).join('');
});

// O siri do Claude Code, em pontinhos de meia letra: 18 de largura por 5 de altura, com espaço para pular.
const PONTOS = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'; // 1: em cima à esquerda, 2: em cima à direita, 4 e 8: embaixo
const LARGURA_DO_SIRI = 9;

// Das 256 cores: o Terminal do Mac não entende as de 24 bits. Verde e vermelho não são cor de barra: dizem que acabou ou que falhou.
const TONS = { ciano: 80, azul: 75, roxo: 141, rosa: 211, laranja: 215, amarelo: 221, branco: 255 };
const TONS_DO_BICHO = { ...TONS, verde: 113, cinza: 248, marrom: 137 };
const tom = (n) => `\x1b[38;5;${n}m`;

// Os outros bichos, em pontos de 18 por 6, olhando para a esquerda. "o": olho; "B": enfeite; "1" e "2": só em um dos dois
// passos (pernas, rabo e orelha). O enfeite não pode mudar de lugar dentro da letra: cada letra só tem duas cores.
const GATO = ['...##......##.....', '...##########..2.1', '...##o####o##..2#1', '...##########..##.', '...#############..', '...1212..2121.....'];
const DESENHOS = {
  caliztae: { tom: 255, nome: 'Caliztae', pontos: ['...##.....BB.BB...', '...########BBB...1', ...GATO.slice(2)] },
  gato: { tom: 179, pontos: GATO },
  cachorro: { tom: 137, pontos: ['....##########....', '.################.', '.##.##o####o##.##.', '.##.####..####.##.', '....############2.', '....1212..2121....'] },
  coelho: { tom: 252, pontos: ['.....##....11.....', '.....##....##22...', '....##########....', '....##o####o##....', '....############..', '....1221..1221....'] },
  sapo: { tom: 113, pontos: ['..#####....#####..', '..##o##....##o##..', '..##############..', '..##..........##..', '..##############..', '1###.2......2.###1'] },
};
const ENFEITE = 211;

export const OPCOES = {
  bicho: [...Object.keys(DESENHOS), 'siri'], cor: ['padrao', ...Object.keys(TONS)], corBicho: ['natural', ...Object.keys(TONS_DO_BICHO)],
  estilo: ['cheia', 'blocos', 'fina', 'pontos', 'degrade'],
};
const PADRAO = { bicho: 'siri', cor: 'padrao', corBicho: 'natural', estilo: 'cheia' };
const CAMPOS = Object.keys(PADRAO);
const NA_LINHA = { bicho: 'bicho', cor: 'cor', corBicho: 'cor-bicho', estilo: 'estilo' }; // o nome da opção no comando

// Cada estilo: a letra do cheio (d: distância até a ponta, x: posição) e a do vazio.
const ESTILOS = {
  cheia: { cheio: () => '█', vazio: () => '░', luz: '▒' },
  blocos: { cheio: (d, x) => (x % 3 === 2 ? ' ' : '█'), vazio: (x) => (x % 3 === 2 ? ' ' : '░') },
  fina: { cheio: () => '━', vazio: () => '─' },
  pontos: { cheio: () => '●', vazio: () => '○' },
  degrade: { cheio: (d) => (d < 2 ? '▒' : d < 5 ? '▓' : '█'), vazio: () => '░' },
};

/** Quatro linhas de `largura` letras. Dança se está vivo, cochila se faz tempo que não há novidade, cai se deu errado. */
export function siri(giro, largura, humor = 'vivo') {
  const folga = Math.max(0, largura * 2 - LARGURA_DO_SIRI * 2);
  const p = { x: Math.round(folga / 2), alto: 0, esq: 0, dir: 0, olhos: 0, pernas: 0 }; // braço: -1 em cima, 0 no meio, 1 embaixo
  if (humor === 'festa') Object.assign(p, { alto: 1, esq: -1, dir: -1 });
  if (humor === 'dormindo') Object.assign(p, { esq: 1, dir: 1, olhos: null });
  if (humor === 'caiu') Object.assign(p, { esq: -1, dir: -1, olhos: null });
  if (humor === 'vivo') {
    const t = giro % 64; const ida = Math.round(folga * (Math.min(t % 32, 13) / 13)); p.x = t < 32 ? ida : folga - ida;
    const garra = giro % 4 < 2 ? 1 : -1;
    if (t % 32 < 14) Object.assign(p, { pernas: giro % 2, esq: garra, dir: -garra, olhos: t < 32 ? 1 : -1 }); // anda de lado
    else if (t < 32) { const salto = [0, 1, 2, 1][giro % 4]; Object.assign(p, { alto: salto, esq: 1 - salto, dir: 1 - salto }); } // pula
    else Object.assign(p, { olhos: t < 50 ? -1 : t < 56 ? 1 : t % 4 ? 0 : null, dir: garra, esq: t < 56 ? 0 : -garra, pernas: Math.floor(giro / 4) % 2 }); // olha, pisca e acena
  }
  const ponto = Array.from({ length: 8 }, () => new Array(largura * 2).fill(false));
  const poe = (x, y, liga = true) => { const l = ponto[(humor === 'caiu' ? 4 - y : y) + 3 - p.alto]; if (l && x + p.x < l.length) l[x + p.x] = liga; };
  for (let y = 0; y < 4; y += 1) for (let x = 3; x < 15; x += 1) poe(x, y);
  if (p.olhos !== null) { poe(5 + p.olhos, 1, false); poe(12 + p.olhos, 1, false); }
  for (const [a, b, braco] of [[2, 1, p.esq], [15, 16, p.dir]]) { poe(a, 2); if (braco) poe(a, 2 + braco); poe(b, 2 + braco); }
  for (const x of p.pernas ? [5, 7, 10, 12] : [4, 6, 11, 13]) poe(x, 4);
  return [0, 2, 4, 6].map((y) => Array.from({ length: largura }, (_, i) => PONTOS[[[0, 0], [1, 0], [0, 1], [1, 1]].reduce((s, [dx, dy], b) => s + (ponto[y + dy][i * 2 + dx] ? 1 << b : 0), 0)]).join(''));
}

/** O bicho escolhido, já com as cores: quatro linhas de `largura` letras, e em que letra ele começa. */
export function bicho(nome, giro, largura, humor = 'vivo', cor = 'natural') {
  const d = DESENHOS[nome];
  const pelo = tom(TONS_DO_BICHO[cor] ?? d?.tom ?? 173);
  if (!d) return { linhas: siri(giro, largura, humor).map((l) => `${pelo}${l}\x1b[0m`), x: 0 };
  const folga = Math.max(0, largura - LARGURA_DO_SIRI); // em letras inteiras, por causa do enfeite
  const p = { x: Math.round(folga / 2), alto: humor === 'festa' ? 1 : 0, passo: 0, olhos: humor === 'festa' ? 0 : null, vira: false };
  if (humor === 'vivo') {
    const t = giro % 64; const ida = Math.round(folga * (Math.min(t % 32, 13) / 13)); p.x = t < 32 ? ida : folga - ida;
    p.vira = t < 32; // o rabo fica para trás
    if (t % 32 < 14) Object.assign(p, { passo: giro % 2, olhos: t < 32 ? 1 : -1 }); // anda
    else if (t < 32) Object.assign(p, { alto: [0, 1, 1, 0][giro % 4], olhos: 0 }); // pula
    else Object.assign(p, { olhos: t < 46 ? -1 : t < 56 ? 1 : t % 4 ? 0 : null, passo: Math.floor(giro / 2) % 2 }); // olha, pisca e abana o rabo
  }
  let desenho = d.pontos.map((l) => { const c = [...l]; return p.vira ? c.reverse() : c; }).map((l) => {
    const n = l.map((c) => (c === 'o' ? '#' : c === '1' || c === '2' ? (Number(c) - 1 === p.passo ? '#' : '.') : c));
    if (p.olhos !== null) l.forEach((c, i) => { if (c === 'o') n[i + p.olhos] = '.'; });
    return n;
  });
  if (humor === 'caiu') desenho = desenho.reverse();
  const ponto = (x, y) => desenho[y - 2 + p.alto]?.[x - p.x * 2] ?? '.';
  const linhas = [0, 2, 4, 6].map((y) => Array.from({ length: largura }, (_, i) => {
    const letra = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([dx, dy]) => ponto(i * 2 + dx, y + dy));
    const desenha = (acende) => PONTOS[letra.reduce((s, c, b) => s + (acende(c) ? 1 << b : 0), 0)];
    const enfeites = letra.filter((c) => c === 'B').length;
    // Enfeite, pelo e vazio na mesma letra seriam três cores: fica a da maioria.
    if (!enfeites || (letra.includes('.') && letra.filter((c) => c === '#').length > enfeites)) return desenha((c) => c !== '.');
    const fundo = letra.includes('#') && !letra.includes('.') ? `\x1b[48;5;${/\d+(?=m)/.exec(pelo)[0]}m` : ''; // pelo e enfeite na mesma letra
    return `${tom(ENFEITE)}${fundo}${desenha((c) => (fundo ? c === 'B' : c !== '.'))}\x1b[0m${pelo}`;
  }).join('')).map((l) => `${pelo}${l}\x1b[0m`);
  return { linhas, x: p.x };
}

/**
 * Desenha o quadro: barra, linha pontilhada, % e feitos/total grandes,
 * relógio grande com o siri ao lado. A luz que corre e a dança só param quando não há novidade: animação que não para
 * nunca não diria nada. Nada passa da largura nem da altura da janela: faltando altura, saem primeiro as linhas pequenas; onde os
 * números grandes não cabem, viram texto.
 */
export function quadro(e, { colunas = 80, linhas = 24, giro = 0, idioma, visual } = {}) {
  const f = FRASES[idioma] ?? doComputador();
  const v = { ...PADRAO, ...visual };
  const w = Math.max(16, Math.min(52, colunas - 2));
  const p = porcento(e);
  const cor = e.falhas || (e.acabou && e.codigo) ? '\x1b[91m' : e.acabou ? '\x1b[92m' : TONS[v.cor] ? tom(TONS[v.cor]) : '\x1b[96m';
  const forte = `\x1b[1m${cor}`;
  const corta = (t) => (t.length > w ? `${t.slice(0, w - 1)}…` : t);
  const cheios = Math.round(((p ?? 0) / 100) * w);
  // Sem total: um bloco que anda, para mostrar que está vivo. Terminou bem: o degradê perde a ponta clara.
  const ate = p === null ? (x) => 8 - ((x - (giro % w) + w) % w) : (x) => (p === 100 ? w : cheios - x);
  const quieto = e.acabou || e.parado >= 120;
  const luz = (x) => !quieto && Math.abs(x - ((giro * 2) % (w + 10)) + 3) < 3;
  const estilo = ESTILOS[v.estilo];
  const barra = Array.from({ length: w }, (_, x) => (ate(x) > 0 ? `${cor}${estilo.cheio(ate(x) - 1, x)}` : luz(x) ? `${cor}${estilo.luz ?? estilo.vazio(x)}` : `\x1b[90m${estilo.vazio(x)}`)).join('') + '\x1b[0m';
  const pontilhado = [...'·'.repeat(w)].map((c, x) => `${luz(x) ? forte : '\x1b[0m\x1b[90m'}${c}`).join('') + '\x1b[0m';
  const falhas = e.falhas ? `, ${f.falhas(e.falhas)}` : '';
  const estado = e.acabou ? `${e.codigo === 0 ? f.certo : f.errado}${falhas}`
    : quieto ? `${f.parado} ${relogio(e.parado)}` : `${'|/-\\'[giro % 4]} ${f.vivo}${falhas}`;
  const contagem = e.total ? `${e.feito}/${Math.max(e.total, e.feito)}` : `${e.feito}`;
  const pct = `${p === null ? '--' : p}%`;
  const g1 = grande(pct); const g2 = grande(contagem); const g3 = grande(relogio(e.segundos));
  const vaga = w - g3[0].length - 2;
  const humor = e.acabou ? (e.codigo === 0 ? 'festa' : 'caiu') : quieto ? 'dormindo' : 'vivo';
  const mascote = vaga >= LARGURA_DO_SIRI ? bicho(v.bicho, giro, vaga, humor, v.corBicho) : null;
  // O nome vai na linha do título, embaixo do bicho; o título fica com o espaço do relógio, para não mudar de tamanho a cada passo.
  const nome = mascote && DESENHOS[v.bicho]?.nome && `♥ ${DESENHOS[v.bicho].nome}`;
  const comNome = (g) => {
    if (!nome || nome.length > vaga) return corta(e.titulo);
    const t = e.titulo.length > g ? `${e.titulo.slice(0, g - 1)}…` : e.titulo;
    return `${t.padEnd(Math.min(g + 2 + mascote.x, w - nome.length))}\x1b[1m${tom(ENFEITE)}${nome}\x1b[0m`;
  };
  const altura = linhas - (e.acabou ? 1 : 0); // ao terminar, o terminal precisa de uma linha para esperar o próximo comando
  const fecha = (acima, titulo = corta(e.titulo)) => {
    const sobra = altura - acima.length;
    return [...acima, ...(sobra >= 2 ? [titulo] : []), ...(sobra >= 3 && !e.acabou ? [`\x1b[90m${corta(e.agora)}\x1b[0m`] : []), `${cor}${corta(estado)}\x1b[0m`];
  };
  const pinta = (g) => g.map((l) => `${forte}${l}\x1b[0m`);
  const vao = [4, 2].find((n) => g1[0].length + g2[0].length + n <= w); // lado a lado, se couber
  const cima = vao ? g1.map((l, i) => `${forte}${l}\x1b[0m${' '.repeat(vao)}${g2[i]}`) : [...pinta(g1), corta(`${f.progresso}: ${contagem}`)];
  const ao = mascote ? mascote.linhas.map((l) => `  ${l}`) : ['', '', '', ''];
  const grandes = [barra, pontilhado, ...cima, ' '.repeat(g3[0].length) + ao[0], ...pinta(g3).map((l, i) => l + ao[i + 1])];
  if (altura > grandes.length && g3[0].length <= w && g1[0].length <= w) return fecha(grandes, comNome(g3[0].length));
  return fecha([barra, pontilhado, `${forte}${corta(`${pct} (${relogio(e.segundos)})`)}\x1b[0m`, corta(`${f.progresso}: ${contagem}`)]);
}

/** Uma tecla no menu: devolve o menu depois dela. */
export function tecla(m, t) {
  const seta = /^\x1b[[O]([ABCD])$/.exec(t)?.[1];
  if (t === '\r' || t === '\n') return { ...m, fim: 'salvar' };
  if (t === '\x1b' || t === '\x03' || t === 'q') return { ...m, fim: 'sair' };
  if (seta === 'A' || seta === 'B') return { ...m, linha: (m.linha + (seta === 'A' ? CAMPOS.length - 1 : 1)) % CAMPOS.length };
  if (!seta) return m;
  const campo = CAMPOS[m.linha]; const lista = OPCOES[campo];
  return { ...m, visual: { ...m.visual, [campo]: lista[(lista.indexOf(m.visual[campo]) + (seta === 'C' ? 1 : lista.length - 1)) % lista.length] } };
}

/** O menu: a barra de exemplo em cima, as escolhas embaixo. Em janela baixa mostra só a linha em uso, para sobrar lugar para o bicho. */
export function telaDeEscolha(m, { colunas = 80, linhas = 24, giro = 0, idioma } = {}) {
  const f = FRASES[idioma] ?? doComputador();
  const corta = (t) => (t.length > colunas - 1 ? t.slice(0, colunas - 1) : t);
  const campos = CAMPOS.map((c, i) => (i === m.linha ? `\x1b[1m${corta(`> ${f[c].padEnd(13)} < ${m.visual[c]} >`)}\x1b[0m` : corta(`  ${f[c].padEnd(13)}   ${m.visual[c]}`)));
  const embaixo = [...(linhas >= 17 ? campos : [campos[m.linha]]), `\x1b[90m${corta(f.ajuda)}\x1b[0m`];
  const feito = Math.floor(giro / 3) % 96;
  const e = { titulo: f.exemplo, feito, falhas: 0, total: 95, certo: true, agora: `ok ${feito}`, segundos: giro / 8, parado: 0 };
  return [...quadro(e, { colunas, linhas: Math.min(12, linhas - embaixo.length), giro, idioma, visual: m.visual }), ...embaixo];
}

const simples = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const valido = (campo, valor) => OPCOES[campo].includes(valor);

/**
 * O tamanho da janela agora. No Windows o Node não avisa quando ela muda (o painel estreitou, foi minimizado) e `columns` fica com a medida
 * antiga: desenhar nela dobra as linhas e rasga o bicho. `_refreshSize` é quem mede de novo; `getWindowSize` só repete a guardada.
 */
export const medir = (janela = process.stdout) => {
  try { janela._refreshSize(); } catch { /* fica com a última medida */ }
  return { colunas: janela.columns, linhas: janela.rows };
};

async function escolher(visual, salvar) {
  const f = doComputador(); let m = { visual, linha: 0 }; let giro = 0;
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.log(`${f.atual}: ${CAMPOS.map((c) => `--${NA_LINHA[c]} ${visual[c]}`).join(' ')}`);
    for (const c of CAMPOS) console.log(`--${NA_LINHA[c]}: ${OPCOES[c].join(', ')}`);
    return;
  }
  const desenhar = () => process.stdout.write(`\x1b[H${telaDeEscolha(m, { ...medir(), giro }).map((x) => `${x}\x1b[K`).join('\n')}\x1b[J`);
  process.stdout.write('\x1b[2J\x1b[3J\x1b[H\x1b[?25l'); process.stdin.setRawMode(true); process.stdin.setEncoding('utf8');
  const vivo = setInterval(() => { giro += 1; desenhar(); }, 125); desenhar();
  await new Promise((pronto) => process.stdin.on('data', (t) => {
    for (const k of t.match(/\x1b[[O][A-D]|[^]/g)) if (!m.fim) m = tecla(m, k);
    if (m.fim) pronto(); else desenhar();
  }));
  clearInterval(vivo); process.stdin.setRawMode(false); process.stdin.pause(); process.stdout.write('\x1b[2J\x1b[H\x1b[?25h');
  if (m.fim === 'salvar') salvar(m.visual);
}

async function principal() {
  const f = doComputador();
  const args = process.argv.slice(2);
  const sep = args.indexOf('--');
  const antes = sep < 0 ? args : args.slice(0, sep);
  const op = (n) => { const i = antes.indexOf(`--${n}`); return i < 0 ? null : args[i + 1] ?? ''; };
  const casa = join(homedir(), '.claude', 'ferramentas', 'progresso-dados'); mkdirSync(casa, { recursive: true });
  const preferencias = join(casa, 'preferencias.json');
  let guardado = {}; try { guardado = JSON.parse(readFileSync(preferencias, 'utf8')) ?? {}; } catch { /* nunca escolheu */ }
  guardado = Object.fromEntries(CAMPOS.filter((c) => valido(c, guardado[c])).map((c) => [c, guardado[c]])); // o que não existe mais não atrapalha
  const pedido = {};
  for (const c of CAMPOS) {
    const valor = op(NA_LINHA[c]); if (valor === null) continue;
    if (!valido(c, simples(valor))) { console.error(f.naoTem(NA_LINHA[c], valor, OPCOES[c].join(', '))); process.exit(2); }
    pedido[c] = simples(valor);
  }
  const salvar = (escolha) => {
    writeFileSync(preferencias, JSON.stringify(escolha, null, 1));
    console.log(`${f.salvo}: ${CAMPOS.filter((c) => escolha[c]).map((c) => `--${NA_LINHA[c]} ${escolha[c]}`).join(' ')}`);
  };
  const visual = { ...PADRAO, ...guardado, ...pedido };
  if (antes.includes('--escolher')) return escolher(visual, salvar);
  if (antes.includes('--salvar')) return salvar({ ...guardado, ...pedido });
  if (sep < 1 || !args[sep + 1]) { console.error(f.uso); process.exit(2); }
  const regras = { contar: op('contar') && new RegExp(op('contar')), falha: op('falha') && new RegExp(op('falha')) };
  const historico = join(casa, 'totais.json');
  let totais = {}; try { totais = JSON.parse(readFileSync(historico, 'utf8')); } catch { /* primeira vez */ }
  const chave = `${process.cwd()}|${args[0]}`;
  const inicio = Date.now(); let novidade = Date.now(); let giro = 0;
  let e = { titulo: args[0], feito: 0, falhas: 0, total: Number(op('total')) || totais[chave] || 0, certo: Boolean(op('total')), agora: f.comecando };
  const arquivo = join(casa, `${args[0].normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase()}.log`);
  const log = createWriteStream(arquivo); const tty = process.stdout.isTTY;
  const linhasDoQuadro = () => quadro({ ...e, segundos: (Date.now() - inicio) / 1000, parado: (Date.now() - novidade) / 1000 }, { ...medir(), giro: giro++, visual })
    .map((x) => `${x}\x1b[K`).join('\n');
  const desenhar = () => { if (tty) process.stdout.write(`\x1b[H${linhasDoQuadro()}\x1b[J`); }; // sem quebra no fim: empurraria a barra para fora da janela
  if (tty) process.stdout.write('\x1b[2J\x1b[3J\x1b[H\x1b[?25l');
  const mostrarCursor = () => tty && process.stdout.write('\x1b[?25h');
  const [cmd, ...resto] = args.slice(sep + 1);
  // npm e npx no Windows são .cmd: só abrem por meio do shell, com cada parte entre aspas.
  const porShell = process.platform === 'win32' && !/\.exe$/i.test(cmd) && !/^(node|python|ssh|git)$/i.test(cmd);
  const aspas = (t) => (/[\s"&|<>^()]/.test(t) ? `"${t.replace(/"/g, '\\"')}"` : t);
  const filho = porShell ? spawn([cmd, ...resto].map(aspas).join(' '), { shell: true }) : spawn(cmd, resto);
  for (const fluxo of [filho.stdout, filho.stderr]) {
    let sobra = ''; fluxo.setEncoding('utf8');
    fluxo.on('data', (t) => {
      log.write(t); const partes = (sobra + t).split(/\r?\n|\r/); sobra = partes.pop(); novidade = Date.now();
      for (const l of partes) e = contar(e, l, regras);
    });
    fluxo.on('end', () => { if (sobra) e = contar(e, sobra, regras); });
  }
  const vivo = setInterval(desenhar, 125);
  process.on('SIGINT', () => { filho.kill(); mostrarCursor(); process.exit(130); });
  const codigo = await new Promise((r) => { filho.on('close', (c) => r(c ?? 1)); filho.on('error', (x) => { e.agora = x.message; log.write(x.message); r(127); }); });
  clearInterval(vivo);
  e = { ...e, acabou: true, codigo };
  if (codigo === 0 && e.feito) { totais[chave] = e.feito; writeFileSync(historico, JSON.stringify(totais, null, 1)); }
  await new Promise((r) => log.end(r));
  if (!tty) console.log(`${args[0]}: ${f.resumo(codigo === 0, e.feito, e.falhas)}, ${relogio((Date.now() - inicio) / 1000)}`);
  // Os detalhes vêm antes e a barra fica por último: em janela baixinha, só o fim aparece.
  if (tty) process.stdout.write('\x1b[H\x1b[J');
  if (codigo) console.log(semCor(readFileSync(arquivo, 'utf8')).trimEnd().split('\n').slice(-15).join('\n'));
  if (codigo || !tty) console.log(` ${f.detalhes}: ${arquivo}${tty ? '\n' : ''}`);
  if (tty) { process.stdout.write(`${linhasDoQuadro()}\n`); mostrarCursor(); }
  process.exit(codigo);
}
// realpath: o npx chama por um atalho, e o endereço do atalho não é o do arquivo.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) await principal();
