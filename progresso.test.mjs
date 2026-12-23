import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bicho, contar, medir, OPCOES, porcento, quadro, relogio, siri, tecla, telaDeEscolha } from './progresso.mjs';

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

// --- bichos, cores e estilos
const andando = { ...zero, titulo: 'Testes', total: 100, certo: true, feito: 50, segundos: 5, parado: 0, agora: 'x' };
const tela = (visual, mais = {}, janela = {}) => quadro({ ...andando, ...mais }, { colunas: 54, linhas: 12, giro: 3, idioma: 'pt', visual, ...janela });

test('todo bicho dança dentro do espaço dele, sem encostar nos números de cima', () => {
  for (const nome of OPCOES.bicho) for (const largura of [9, 12, 23]) for (const humor of ['vivo', 'dormindo', 'festa', 'caiu']) for (let giro = 0; giro < 70; giro += 1) {
    const { linhas, x } = bicho(nome, giro, largura, humor); assert.equal(linhas.length, 4);
    for (const l of linhas) assert.equal([...semCor(l)].length, largura, `${nome} ${humor} ${giro}`);
    assert.match(semCor(linhas[0]), /^[ ▖▗▄]*$/, `${nome} ${humor} ${giro}`); assert.ok(x >= 0 && x <= largura - 9);
  }
});

test('cada bicho tem um desenho próprio, e cada humor também', () => {
  const desenho = (nome, humor) => semCor(bicho(nome, 0, 12, humor).linhas.join('\n'));
  assert.equal(new Set(OPCOES.bicho.map((n) => desenho(n, 'festa'))).size, OPCOES.bicho.length);
  for (const n of OPCOES.bicho) assert.equal(new Set(['dormindo', 'festa', 'caiu'].map((h) => desenho(n, h))).size, 3, n);
});

test('o laço do Caliztae não pinta de rosa o rabo nem o olho', () => {
  for (const humor of ['vivo', 'dormindo', 'festa', 'caiu']) for (let giro = 0; giro < 64; giro += 1) {
    const { linhas } = bicho('caliztae', giro, 23, humor); // o laço tem 7 pontos: em meias letras rosa, nunca muito mais que isso
    const rosa = linhas.join('').match(/\x1b\[38;5;211m(\x1b\[48;5;255m)?[^\x1b]/g).map((c) => c.at(-1)).join('');
    const pontos = [...rosa].reduce((n, c) => n + (' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'.indexOf(c).toString(2).match(/1/g) ?? []).length, 0);
    assert.ok(pontos >= 6 && pontos <= 8, `${humor} ${giro}: ${pontos}`);
  }
});

test('todo bicho para quando não há novidade', () => {
  for (const nome of OPCOES.bicho) {
    const quadros = (parado) => new Set(Array.from({ length: 64 }, (_, giro) => tela({ bicho: nome }, { parado }, { giro }).slice(0, 10).join('\n'))).size;
    assert.ok(quadros(0) > 30, nome); assert.equal(quadros(200), 1, nome);
  }
});

test('o nome Caliztae acompanha só o gatinho Caliztae, sempre inteiro e dentro da janela', () => {
  const lugares = new Set();
  for (const colunas of [41, 46, 54, 80]) for (const titulo of ['T', 'Um título muito comprido que não cabe ao lado do gatinho']) for (let giro = 0; giro < 64; giro += 1) {
    const l = tela({ bicho: 'caliztae' }, { titulo }, { colunas, giro }).map(semCor); const nome = l.filter((x) => x.includes('♥ Caliztae'));
    assert.equal(nome.length, 1); assert.ok([...nome[0]].length < colunas); if (colunas === 54) lugares.add(nome[0].indexOf('♥'));
  }
  assert.ok(lugares.size > 5, 'o nome anda junto');
  for (const n of OPCOES.bicho.filter((x) => x !== 'caliztae')) assert.ok(!tela({ bicho: n }).join('').includes('Caliztae'));
});

test('a cor da barra muda, mas vermelho e verde continuam avisando falha e fim', () => {
  assert.ok(tela({ cor: 'rosa' })[0].includes('\x1b[38;5;211m'));
  assert.ok(tela({ cor: 'rosa' }, { falhas: 1 })[0].startsWith('\x1b[91m'));
  assert.ok(tela({ cor: 'rosa' }, { acabou: true, codigo: 0 })[0].startsWith('\x1b[92m'));
  assert.ok(!OPCOES.cor.includes('verde') && !OPCOES.cor.includes('vermelho'));
});

test('a cor do bicho muda sem mudar a da barra', () => {
  const l = tela({ bicho: 'gato', corBicho: 'roxo' }); assert.ok(l.slice(6, 9).join('').includes('\x1b[38;5;141m')); assert.ok(!l[0].includes('\x1b[38;5;141m'));
});

test('estilos: cada um tem seu desenho, da largura da barra, e enche até o fim', () => {
  const barras = OPCOES.estilo.map((estilo) => semCor(tela({ estilo })[0]));
  assert.equal(new Set(barras).size, OPCOES.estilo.length); for (const b of barras) assert.equal([...b].length, 52);
  for (const estilo of OPCOES.estilo) {
    const vazios = (l) => [...semCor(l)].filter((c) => '░▒▓─○'.includes(c)).length;
    assert.ok(vazios(tela({ estilo })[0]) > 0, estilo); assert.equal(vazios(tela({ estilo }, { acabou: true, codigo: 0 })[0]), 0, estilo);
  }
});

test('sem escolher nada, continua o siri com a barra de sempre', () => assert.deepEqual(tela(undefined), tela({ bicho: 'siri', cor: 'padrao', corBicho: 'natural', estilo: 'cheia' })));

test('menu: as setas trocam a linha e o valor, e dão a volta', () => {
  let m = { visual: { bicho: 'siri', cor: 'padrao', corBicho: 'natural', estilo: 'cheia' }, linha: 0 };
  m = tecla(m, '\x1b[C'); assert.equal(m.visual.bicho, OPCOES.bicho[(OPCOES.bicho.indexOf('siri') + 1) % OPCOES.bicho.length]);
  m = tecla(m, '\x1b[D'); assert.equal(m.visual.bicho, 'siri');
  m = tecla(m, '\x1b[A'); assert.equal(m.linha, 3); m = tecla(m, '\x1b[D'); assert.equal(m.visual.estilo, OPCOES.estilo.at(-1));
  assert.equal(tecla(m, '\r').fim, 'salvar'); assert.equal(tecla(m, '\x1b').fim, 'sair'); assert.equal(tecla(m, '\x03').fim, 'sair');
});

test('menu: cabe na janela e mostra a linha escolhida', () => {
  for (let linhas = 7; linhas <= 30; linhas += 1) for (const colunas of [30, 54, 100]) for (let linha = 0; linha < 4; linha += 1) {
    const l = telaDeEscolha({ visual: { bicho: 'caliztae', cor: 'rosa', corBicho: 'natural', estilo: 'pontos' }, linha }, { colunas, linhas, idioma: 'pt' }).map(semCor);
    assert.ok(l.length <= linhas, `${linhas}: ${l.length}`); for (const x of l) assert.ok([...x].length < colunas, x);
    assert.equal(l.filter((x) => x.startsWith('>')).length, 1);
  }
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

test('salva a escolha, usa nas próximas vezes e aceita acento', () => {
  const arquivo = join(casa, '.claude', 'ferramentas', 'progresso-dados', 'preferencias.json');
  const r = rodar(ferramenta, '--salvar', '--bicho', 'Caliztae', '--estilo', 'degradê'); assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(readFileSync(arquivo, 'utf8')), { bicho: 'caliztae', estilo: 'degrade' });
  assert.equal(rodar(ferramenta, '--salvar', '--cor', 'rosa').status, 0);
  assert.deepEqual(JSON.parse(readFileSync(arquivo, 'utf8')), { bicho: 'caliztae', estilo: 'degrade', cor: 'rosa' }, 'não apaga o que já estava escolhido');
  assert.match(rodar(ferramenta, '--escolher').stdout, /caliztae[\s\S]*rosa/, 'sem terminal, lista as opções e a escolha');
});

test('opção que não existe: explica quais existem e não roda o comando', () => {
  const r = rodar(ferramenta, 'T', '--bicho', 'dragao', '--', 'node', '-e', 'console.log("rodou")');
  assert.equal(r.status, 2); assert.match(r.stderr, /dragao[\s\S]*caliztae[\s\S]*cachorro/); assert.ok(!r.stdout.includes('rodou'));
});

test('preferências estragadas não impedem o trabalho', () => {
  const pasta = join(casa, '.claude', 'ferramentas', 'progresso-dados'); mkdirSync(pasta, { recursive: true });
  for (const texto of ['{quebrado', 'null', '{"bicho":"dragao","cor":7}']) {
    writeFileSync(join(pasta, 'preferencias.json'), texto);
    assert.equal(rodar(ferramenta, 'T', '--', 'node', '-e', '1').status, 0, texto); assert.equal(rodar(ferramenta, '--escolher').status, 0, texto);
  }
  rmSync(join(pasta, 'preferencias.json'));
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

// --- a barra por etapas, para trabalho que não é comando
const etapas = join(import.meta.dirname, 'etapas.mjs'); const lista = join(casa, 'etapas.txt');

test('etapas: anda quando o arquivo muda e termina quando não sobra nada a fazer', async () => {
  writeFileSync(lista, 'x ler\n- escrever\n- conferir\n');
  const p = spawn(process.execPath, [etapas, lista]); let saida = ''; p.stdout.setEncoding('utf8');
  const fim = new Promise((r) => p.on('close', r));
  const espera = (texto) => new Promise((r) => { const ver = (t = '') => { saida += t; if (saida.includes(texto)) { p.stdout.off('data', ver); r(); } }; p.stdout.on('data', ver); ver(); });
  await espera('[1/3] escrever');
  writeFileSync(lista, ''); await new Promise((r) => setTimeout(r, 1500)); // vazio no meio da gravação não é fim
  assert.equal(p.exitCode, null, 'arquivo vazio não termina o trabalho');
  writeFileSync(lista, '\uFEFFx ler\r\nx escrever\r\n- conferir\r\n'); await espera('[2/3] conferir'); // como o Bloco de Notas salva
  writeFileSync(lista, 'x ler\nx escrever\nx conferir\n'); await espera('[3/3] conferir');
  assert.equal(await fim, 0);
});

test('etapas: dentro da barra, termina certo e conta todas', () => {
  writeFileSync(lista, 'Anotação solta, que não é etapa\nx ler\nx escrever\n');
  const r = rodar(ferramenta, 'Etapas', '--', 'node', etapas, lista);
  assert.equal(r.status, 0); assert.match(r.stdout, /Etapas: (certo, 2 feitos, 0 falhas|ok, 2 done, 0 failed)/);
});

test('etapas: trabalho abandonado para com aviso, e arquivo que não existe é explicado', () => {
  writeFileSync(lista, '- nunca feita\n'); const antiga = new Date(Date.now() - 31 * 60_000); utimesSync(lista, antiga, antiga);
  const parado = rodar(etapas, lista); assert.equal(parado.status, 1); assert.match(parado.stdout, /30 minut/);
  const falta = rodar(etapas, join(casa, 'nao-existe.txt')); assert.equal(falta.status, 2); assert.match(falta.stderr, /nao-existe\.txt/); assert.ok(!falta.stderr.includes('at '), 'sem mensagem técnica');
  assert.equal(rodar(etapas).status, 2);
});

test('a versão é a mesma no plugin e no pacote', () => {
  const versao = (f) => JSON.parse(readFileSync(join(import.meta.dirname, f), 'utf8')).version;
  assert.equal(versao('.claude-plugin/plugin.json'), versao('package.json'));
});

test('a janela que muda no meio do trabalho é medida de novo a cada quadro', () => {
  // No Windows, `columns` fica com a medida antiga até alguém pedir outra.
  const janela = { columns: 90, rows: 40, agora: [90, 40], _refreshSize() { [this.columns, this.rows] = this.agora; } };
  assert.deepEqual(medir(janela), { colunas: 90, linhas: 40 });
  janela.agora = [46, 16]; const m = medir(janela);
  assert.deepEqual(m, { colunas: 46, linhas: 16 });
  for (const l of quadro({ ...zero, total: 72, feito: 34, certo: true, segundos: 65 }, m)) assert.ok([...semCor(l)].length < 46, semCor(l));
  assert.deepEqual(medir({ columns: 50, rows: 12 }), { colunas: 50, linhas: 12 }, 'sem como medir, vale a última');
});
