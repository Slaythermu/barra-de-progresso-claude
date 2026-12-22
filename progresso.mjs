#!/usr/bin/env node
/**
 * Barra de progresso GRANDE para qualquer comando demorado, em qualquer projeto.
 * https://github.com/Slaythermu/barra-de-progresso-claude (licença MIT)
 *
 *   node progresso.mjs "Título" [--total N] [--contar "regex"] [--falha "regex"] -- comando args...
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
  },
  en: {
    uso: 'Usage: progresso.mjs "Title" [--total N] [--contar "regex"] [--falha "regex"] -- command', comecando: 'starting...',
    certo: 'DONE, ALL GOOD', errado: 'FINISHED WITH ERRORS', parado: 'no news for', vivo: 'working, not stuck',
    falhas: (n) => `${n} FAILED`, progresso: 'Progress', detalhes: 'Details',
    resumo: (certo, feito, falhas) => `${certo ? 'ok' : 'with errors'}, ${feito} done, ${falhas} failed`,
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
const LARANJA = '\x1b[38;5;173m'; // das 256 cores: o Terminal do Mac não entende as de 24 bits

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

/**
 * Desenha o quadro: barra, linha pontilhada, % e feitos/total grandes,
 * relógio grande com o siri ao lado. A luz que corre e a dança só param quando não há novidade: animação que não para
 * nunca não diria nada. Nada passa da largura nem da altura da janela: faltando altura, saem primeiro as linhas pequenas; onde os
 * números grandes não cabem, viram texto.
 */
export function quadro(e, { colunas = 80, linhas = 24, giro = 0, idioma } = {}) {
  const f = FRASES[idioma] ?? doComputador();
  const w = Math.max(16, Math.min(52, colunas - 2));
  const p = porcento(e);
  const cor = e.falhas || (e.acabou && e.codigo) ? '\x1b[91m' : e.acabou ? '\x1b[92m' : '\x1b[96m';
  const forte = `\x1b[1m${cor}`;
  const corta = (t) => (t.length > w ? `${t.slice(0, w - 1)}…` : t);
  let faixa;
  if (p === null) {
    const i = giro % w; // sem total: um bloco que anda, para mostrar que está vivo
    faixa = [...'░'.repeat(w)].map((c, x) => ((x - i + w) % w < 8 ? '█' : c)).join('');
  } else {
    const c = Math.round((p / 100) * w);
    faixa = '█'.repeat(c) + '░'.repeat(w - c);
  }
  const quieto = e.acabou || e.parado >= 120;
  const luz = (x) => !quieto && Math.abs(x - ((giro * 2) % (w + 10)) + 3) < 3;
  const barra = [...faixa].map((c, x) => (c === '█' ? `${cor}█` : luz(x) ? `${cor}▒` : '\x1b[90m░')).join('') + '\x1b[0m';
  const pontilhado = [...'·'.repeat(w)].map((c, x) => `${luz(x) ? forte : '\x1b[0m\x1b[90m'}${c}`).join('') + '\x1b[0m';
  const falhas = e.falhas ? `, ${f.falhas(e.falhas)}` : '';
  const estado = e.acabou ? `${e.codigo === 0 ? f.certo : f.errado}${falhas}`
    : quieto ? `${f.parado} ${relogio(e.parado)}` : `${'|/-\\'[giro % 4]} ${f.vivo}${falhas}`;
  const contagem = e.total ? `${e.feito}/${Math.max(e.total, e.feito)}` : `${e.feito}`;
  const pct = `${p === null ? '--' : p}%`;
  const g1 = grande(pct); const g2 = grande(contagem); const g3 = grande(relogio(e.segundos));
  const altura = linhas - (e.acabou ? 1 : 0); // ao terminar, o terminal precisa de uma linha para esperar o próximo comando
  const fecha = (acima) => {
    const sobra = altura - acima.length;
    return [...acima, ...(sobra >= 2 ? [corta(e.titulo)] : []), ...(sobra >= 3 && !e.acabou ? [`\x1b[90m${corta(e.agora)}\x1b[0m`] : []), `${cor}${corta(estado)}\x1b[0m`];
  };
  const pinta = (g) => g.map((l) => `${forte}${l}\x1b[0m`);
  const vao = [4, 2].find((n) => g1[0].length + g2[0].length + n <= w); // lado a lado, se couber
  const cima = vao ? g1.map((l, i) => `${forte}${l}\x1b[0m${' '.repeat(vao)}${g2[i]}`) : [...pinta(g1), corta(`${f.progresso}: ${contagem}`)];
  const vaga = w - g3[0].length - 2;
  const humor = e.acabou ? (e.codigo === 0 ? 'festa' : 'caiu') : quieto ? 'dormindo' : 'vivo';
  const bicho = vaga >= LARGURA_DO_SIRI ? siri(giro, vaga, humor).map((l) => `  ${LARANJA}${l}\x1b[0m`) : ['', '', '', ''];
  const grandes = [barra, pontilhado, ...cima, ' '.repeat(g3[0].length) + bicho[0], ...pinta(g3).map((l, i) => l + bicho[i + 1])];
  if (altura > grandes.length && g3[0].length <= w && g1[0].length <= w) return fecha(grandes);
  return fecha([barra, pontilhado, `${forte}${corta(`${pct} (${relogio(e.segundos)})`)}\x1b[0m`, corta(`${f.progresso}: ${contagem}`)]);
}

async function principal() {
  const f = doComputador();
  const args = process.argv.slice(2);
  const sep = args.indexOf('--');
  if (sep < 1 || !args[sep + 1]) { console.error(f.uso); process.exit(2); }
  const op = (n) => { const i = args.slice(0, sep).indexOf(`--${n}`); return i < 0 ? null : args[i + 1]; };
  const regras = { contar: op('contar') && new RegExp(op('contar')), falha: op('falha') && new RegExp(op('falha')) };
  const casa = join(homedir(), '.claude', 'ferramentas', 'progresso-dados'); mkdirSync(casa, { recursive: true });
  const historico = join(casa, 'totais.json');
  let totais = {}; try { totais = JSON.parse(readFileSync(historico, 'utf8')); } catch { /* primeira vez */ }
  const chave = `${process.cwd()}|${args[0]}`;
  const inicio = Date.now(); let novidade = Date.now(); let giro = 0;
  let e = { titulo: args[0], feito: 0, falhas: 0, total: Number(op('total')) || totais[chave] || 0, certo: Boolean(op('total')), agora: f.comecando };
  const arquivo = join(casa, `${args[0].normalize('NFD').replace(/[^\w]+/g, '-').toLowerCase()}.log`);
  const log = createWriteStream(arquivo); const tty = process.stdout.isTTY;
  const desenhar = () => {
    if (!tty) return;
    const l = quadro({ ...e, segundos: (Date.now() - inicio) / 1000, parado: (Date.now() - novidade) / 1000 }, { colunas: process.stdout.columns, linhas: process.stdout.rows, giro: giro++ });
    process.stdout.write(`\x1b[H${l.map((x) => `${x}\x1b[K`).join('\n')}\x1b[J`); // sem quebra no fim: empurraria a barra para fora da janela
  };
  if (tty) { process.stdout.write('\x1b[2J\x1b[3J\x1b[H\x1b[?25l'); process.stdout.on('resize', () => process.stdout.write('\x1b[2J')); }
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
  e = { ...e, acabou: true, codigo }; desenhar(); mostrarCursor(); if (tty) process.stdout.write('\n');
  if (codigo === 0 && e.feito) { totais[chave] = e.feito; writeFileSync(historico, JSON.stringify(totais, null, 1)); }
  await new Promise((r) => log.end(r));
  if (!tty) console.log(`${args[0]}: ${f.resumo(codigo === 0, e.feito, e.falhas)}, ${relogio((Date.now() - inicio) / 1000)}`);
  if (codigo) console.log(`\n${semCor(readFileSync(arquivo, 'utf8')).trimEnd().split('\n').slice(-15).join('\n')}`);
  if (codigo || !tty) console.log(` ${f.detalhes}: ${arquivo}`); // deu certo: a linha a mais tiraria a barra da vista
  process.exit(codigo);
}
// realpath: o npx chama por um atalho, e o endereço do atalho não é o do arquivo.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) await principal();
