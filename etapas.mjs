#!/usr/bin/env node
/**
 * Mostra na barra as etapas de um trabalho que não é um comando: escrever código, documentação, revisar textos.
 *
 *   node progresso.mjs "Título" -- node etapas.mjs caminho/das-etapas.txt
 *
 * O arquivo tem uma etapa por linha: "x feita" ou "- a fazer". A barra anda quando ele muda e termina quando não sobra "- ".
 */
import { readFileSync, statSync } from 'node:fs';

const pt = /^pt/i.test(Intl.DateTimeFormat().resolvedOptions().locale);
const LIMITE = 30 * 60_000;
const arquivo = process.argv[2];
const erro = (texto) => { console.error(texto); process.exit(2); };
if (!arquivo) erro(pt ? 'Use: etapas.mjs arquivo.txt, com uma etapa por linha: "x feita" ou "- a fazer"' : 'Usage: etapas.mjs file.txt, one step per line: "x done" or "- to do"');
try { statSync(arquivo); } catch { erro(pt ? `Não achei o arquivo de etapas: ${arquivo}` : `Steps file not found: ${arquivo}`); }

let antes = ''; let mudou = Date.now();
const ver = () => {
  let linhas = [];
  // Quem salva pode trocar o arquivo por outro: se ele sumiu por um instante, vale o da próxima volta.
  try { linhas = readFileSync(arquivo, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => /^[x-] /i.test(l)); mudou = statSync(arquivo).mtimeMs; } catch { /* idem */ }
  // Sem etapa nenhuma não é fim: o arquivo pode ter sido lido no meio da gravação.
  if (linhas.length) {
    const atual = linhas.find((l) => l.startsWith('- '));
    const texto = `[${linhas.filter((l) => !l.startsWith('- ')).length}/${linhas.length}] ${(atual ?? linhas.at(-1)).slice(2)}`;
    if (texto !== antes) { antes = texto; console.log(texto); }
    if (!atual) process.exit(0);
  }
  // Sem isto o trabalho abandonado ficaria aberto para sempre.
  if (Date.now() - mudou > LIMITE) { console.log(pt ? 'Parou: 30 minutos sem etapa nova.' : 'Stopped: 30 minutes without a new step.'); process.exit(1); }
};
ver(); setInterval(ver, 1000);
