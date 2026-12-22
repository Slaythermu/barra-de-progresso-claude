import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { contar, porcento, quadro, relogio, siri } from './progresso.mjs';

const zero = { titulo: 'T', feito: 0, falhas: 0, total: 0, certo: false, agora: '' };
const ler = (linhas, regras, e = zero) => linhas.reduce((a, l) => contar(a, l, regras), e);
const semCor = (t) => t.replace(/\x1b\[[0-9;]*m/g, '');

test('relógio em HH:MM:SS', () => assert.equal(relogio(3725), '01:02:05'));
test('Playwright: total, certos, falhas e pulados', () => {
  const e = ler(['Running 4 tests using 1 worker', '  ok 1 a (1s)', '  x  2 b (2s)', '  -  3 c', '  ok 4 d (1s)']);
  assert.deepEqual([e.total, e.feito, e.falhas], [4, 4, 1]);
});
test('Node: a lista de falhas repetida no fim não conta duas vezes', () => {
  const e = ler(['✔ um (1ms)', '✖ dois (1ms)', '✖ failing tests:', '✖ dois (1ms)']);
  assert.equal(e.falhas, 1); assert.equal(e.feito, 2);
});
test('marcador [n/total] manda na conta', () => { const e = ler(['[3/95] nota.pdf']); assert.equal(porcento(e), 3); });
test('regra própria conta só o que foi pedido', () => {
  const e = ler(['ok nota.pdf', 'X outra.pdf', 'conversa'], { contar: /^ok /, falha: /^X / }); assert.deepEqual([e.feito, e.falhas], [2, 1]);
});
test('não promete 100% antes de acabar, nem com falha', () => {
  assert.equal(porcento({ ...zero, feito: 9, total: 9, certo: true }), 99);
  assert.equal(porcento({ ...zero, feito: 9, total: 9, certo: true, acabou: true, codigo: 0 }), 100);
  assert.equal(porcento(zero), null);
});
test('nenhuma linha passa da largura da janela', () => {
  for (const colunas of [20, 30, 44, 80, 200]) for (const linhas of [6, 24]) for (const total of [0, 95, 12345]) {
    for (const l of quadro({ ...zero, titulo: 'Título bem comprido de um trabalho qualquer', total, feito: 40, segundos: 65, parado: 300, agora: 'x'.repeat(300) }, { colunas, linhas, giro: total % 64 })) assert.ok([...semCor(l)].length < colunas, `${colunas}: ${semCor(l)}`);
  }
});

test('layout escolhido: barra, linha pontilhada, % e contagem grandes lado a lado, relógio grande', () => {
  const l = quadro({ ...zero, titulo: 'DISM', total: 10, certo: true, feito: 6, segundos: 1734, agora: 'x' }, { colunas: 46, idioma: 'pt' }).map(semCor);
  assert.equal(l.length, 12); assert.match(l[0], /^█+░+$/); assert.match(l[1], /^·+$/, 'a barra não encosta nos números');
  assert.ok(l[2].includes('    ')); assert.match(l[5], /^[ ▖▗▄]*$/, 'os números não encostam no relógio nem no siri'); assert.match(l.at(-1), /trabalhando, não travou/);
});

test('cabe na altura da janela sem perder a barra, os espaços nem o aviso de que está vivo', () => {
  for (let linhas = 7; linhas <= 30; linhas += 1) for (const colunas of [20, 30, 46, 80]) for (const acabou of [false, true]) {
    const l = quadro({ ...zero, titulo: 'DISM', total: 5348, certo: true, feito: 270, segundos: 354, agora: 'x', acabou, codigo: 0 }, { colunas, linhas, idioma: 'pt' }).map(semCor);
    // Ao terminar, sobra a linha onde o terminal volta a esperar um comando.
    assert.ok(l.length <= linhas - (acabou ? 1 : 0), `${linhas}x${colunas}: ${l.length}`);
    assert.match(l[0], /^[█░▒]+$/); assert.match(l[1], /^·+$/); assert.match(l.at(-1), acabou ? /TERMINOU/ : /trabalhando/);
  }
});

test('quem não usa o computador em português vê em inglês', () => {
  const tela = (mais) => quadro({ ...zero, titulo: 'Tests', total: 10, certo: true, feito: 6, segundos: 5, parado: 0, agora: 'x', ...mais }, { colunas: 46, idioma: 'en' }).map(semCor).at(-1);
  assert.match(tela({ falhas: 2 }), /working, not stuck, 2 FAILED/); assert.match(tela({ parado: 130 }), /no news for 00:02:10/);
  assert.equal(tela({ acabou: true, codigo: 0 }), 'DONE, ALL GOOD'); assert.equal(tela({ acabou: true, codigo: 1 }), 'FINISHED WITH ERRORS');
});

test('siri: dança dentro do espaço dele, sem encostar nos números de cima', () => {
  for (const largura of [9, 12, 15]) for (let giro = 0; giro < 200; giro += 1) for (const humor of ['vivo', 'dormindo', 'festa', 'caiu']) {
    const l = siri(giro, largura, humor); assert.equal(l.length, 4);
    for (const x of l) assert.equal([...x].length, largura);
    assert.match(l[0], /^[ ▖▗▄]*$/, `${humor} ${giro}`);
  }
});

test('animação só enquanto há novidade: parada, ela não finge que está andando', () => {
  const e = { ...zero, titulo: 'T', total: 100, certo: true, feito: 10, segundos: 5, agora: 'x' };
  const quadros = (parado) => new Set(Array.from({ length: 64 }, (_, giro) => quadro({ ...e, parado }, { colunas: 46, linhas: 12, giro }).slice(0, 9).join('\n'))).size;
  assert.ok(quadros(0) > 40); assert.equal(quadros(200), 1);
});

test('a contagem grande fica ao lado da % do começo ao fim, com milhares de itens', () => {
  for (const feito of [9, 570, 5300]) assert.ok(!quadro({ ...zero, titulo: 'T', total: 5348, certo: true, feito, segundos: 5, agora: 'x' }, { colunas: 54, linhas: 12 }).some((l) => l.includes('Progresso:')), String(feito));
});

// --- a ferramenta inteira, com um comando de verdade e uma pasta pessoal de mentira
const casa = mkdtempSync(join(tmpdir(), 'progresso-'));
after(() => rmSync(casa, { recursive: true, force: true }));
const ferramenta = join(import.meta.dirname, 'progresso.mjs');
const rodar = (arquivo, ...args) => spawnSync(process.execPath, [arquivo, ...args], { encoding: 'utf8', env: { ...process.env, HOME: casa, USERPROFILE: casa } });

test('roda o comando, conta os passos e devolve o código de saída dele', () => {
  const certo = rodar(ferramenta, 'Três passos', '--', 'node', '-e', 'for (let i = 1; i <= 3; i++) console.log(`[${i}/3] passo`)');
  assert.equal(certo.status, 0); assert.match(certo.stdout, /Três passos: (certo, 3 feitos, 0 falhas|ok, 3 done, 0 failed)/);
  const errado = rodar(ferramenta, 'Vai falhar', '--', 'node', '-e', 'console.log("motivo da falha"); process.exit(7)');
  assert.equal(errado.status, 7); assert.match(errado.stdout, /(com problema|with errors)[\s\S]*motivo da falha/);
  assert.equal(rodar(ferramenta, 'sem comando').status, 2);
});

test('funciona chamada por um atalho, como faz o npx', (t) => {
  const atalho = join(casa, 'atalho.mjs');
  try { symlinkSync(ferramenta, atalho); } catch { return t.skip('este Windows não deixa criar atalhos'); }
  assert.match(rodar(atalho, 'Atalho', '--', 'node', '-e', 'console.log("[1/1] a")').stdout, /Atalho: (certo, 1 feitos|ok, 1 done)/);
});

test('abre o npm, que no Windows não é um programa comum', () => assert.equal(rodar(ferramenta, 'npm', '--', 'npm', '--version').status, 0));

test('desenha em um terminal de verdade, do começo ao fim', { skip: process.platform === 'win32' && 'o Windows não tem o comando script' }, () => {
  const passos = [ferramenta, 'Terminal', '--', 'node', '-e', 'let i = 0; const v = setInterval(() => { console.log(`[${++i}/5] passo`); if (i === 5) clearInterval(v); }, 200)'];
  const aspas = (x) => `'${x.replace(/'/g, "'\\''")}'`;
  const comando = `stty rows 14 cols 60; exec ${[process.execPath, ...passos].map(aspas).join(' ')}`;
  const args = process.platform === 'darwin' ? ['-q', '/dev/null', 'sh', '-c', comando] : ['-qec', comando, '/dev/null'];
  const r = spawnSync('script', args, { encoding: 'utf8', env: { ...process.env, HOME: casa }, stdio: ['ignore', 'pipe', 'pipe'] });
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /TERMINOU, TUDO CERTO|DONE, ALL GOOD/);
  assert.match(r.stdout, /trabalhando, não travou|working, not stuck/); assert.match(r.stdout, /\x1b\[38;5;173m/, 'o siri apareceu');
  assert.ok(r.stdout.endsWith('\x1b[?25h\n') || r.stdout.includes('\x1b[?25h'), 'devolve o cursor');
});

test('a versão é a mesma no plugin e no pacote', () => {
  const versao = (f) => JSON.parse(readFileSync(join(import.meta.dirname, f), 'utf8')).version;
  assert.equal(versao('.claude-plugin/plugin.json'), versao('package.json'));
});
