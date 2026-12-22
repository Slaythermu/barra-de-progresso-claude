"""Desenha docs/demonstracao.gif e .claude-plugin/icon.png a partir da própria ferramenta.

Uso, na raiz do repositório: python docs/gerar-imagens.py   (precisa de Node e de: pip install pillow)
"""
import json, re, subprocess, sys
from PIL import Image, ImageDraw, ImageFont

L, A, MARGEM, COLUNAS, LINHAS = 11, 22, 16, 54, 12
FUNDO, LARANJA = (24, 24, 24), (215, 119, 87)
CORES = {'90': (112, 112, 112), '91': (255, 110, 110), '92': (110, 220, 130), '96': (177, 140, 255)}
PONTOS = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'  # 1: em cima à esquerda, 2: em cima à direita, 4 e 8: embaixo
FONTE = next(f for f in (sys.argv[1:] or ['consola.ttf', 'DejaVuSansMono.ttf', 'Menlo.ttc']) if f)

QUADROS = r"""
import { quadro } from './progresso.mjs';
const total = 95; const saida = [];
for (let g = 0; g <= 96; g += 1) {
  const acabou = g === 96; const feito = acabou ? total : Math.floor((g / 96) * total);
  const e = { titulo: 'Testes do projeto', feito, falhas: 0, total, certo: true, agora: `ok ${feito} cadastro de clientes`, segundos: g * 1.4, parado: 0, acabou, codigo: 0 };
  saida.push(quadro(e, { colunas: 54, linhas: 12, giro: g, idioma: 'pt' }));
}
console.log(JSON.stringify(saida));
"""

def celula(d, x, y, c, cor, fonte):
    if c in PONTOS:
        bits = PONTOS.index(c)
        for b, (dx, dy) in enumerate(((0, 0), (1, 0), (0, 1), (1, 1))):
            if bits >> b & 1:
                x0, y0 = x + (0, L // 2 + 1)[dx], y + dy * A // 2
                d.rectangle((x0, y0, x0 + (L // 2, L // 2 - 1)[dx], y0 + A // 2 - 1), fill=cor)
    elif c in '░▒':
        forca = 0.28 if c == '░' else 0.6
        d.rectangle((x, y, x + L - 1, y + A - 1), fill=tuple(int(f + (k - f) * forca) for k, f in zip(cor, FUNDO)))
    else:
        d.text((x, y), c, font=fonte, fill=cor)

def desenhar(linhas, fonte):
    im = Image.new('RGB', (COLUNAS * L + 2 * MARGEM, LINHAS * A + 2 * MARGEM), FUNDO)
    d = ImageDraw.Draw(im)
    for j, linha in enumerate(linhas):
        cor, i = (236, 236, 236), 0
        for codigo, letra in re.findall(r'\x1b\[([\d;]*)m|(.)', linha):
            if letra:
                celula(d, MARGEM + i * L, MARGEM + j * A, letra, cor, fonte); i += 1
            elif codigo == '0':
                cor = (236, 236, 236)
            elif codigo == '38;5;173':
                cor = LARANJA
            elif codigo in CORES:
                cor = CORES[codigo]
    return im

quadros = json.loads(subprocess.run(['node', '--input-type=module', '-e', QUADROS], capture_output=True, check=True, encoding='utf8').stdout)
fonte = ImageFont.truetype(FONTE, 20)
imagens = [desenhar(q, fonte) for q in quadros]
amostra = Image.new('RGB', (imagens[0].width, imagens[0].height * 2)); amostra.paste(imagens[40]); amostra.paste(imagens[-1], (0, imagens[0].height))
paleta = amostra.quantize(64)
gif = [i.quantize(palette=paleta, dither=Image.Dither.NONE) for i in imagens]
gif[0].save('docs/demonstracao.gif', save_all=True, append_images=gif[1:], duration=[125] * (len(gif) - 1) + [3000], loop=0, optimize=True)

# Ícone: o siri de garras para cima, em cima de uma barra.
festa = subprocess.run(['node', '--input-type=module', '-e', "import { siri } from './progresso.mjs'; console.log(JSON.stringify(siri(0, 9, 'festa')))"], capture_output=True, check=True, encoding='utf8').stdout
icone = Image.new('RGB', (512, 512), FUNDO); d = ImageDraw.Draw(icone); P = 24
for j, linha in enumerate(json.loads(festa)):
    for i, c in enumerate(linha):
        for b, (dx, dy) in enumerate(((0, 0), (1, 0), (0, 1), (1, 1))):
            if PONTOS.index(c) >> b & 1:
                x, y = 40 + (i * 2 + dx) * P, 40 + (j * 2 + dy) * 2 * P - 40
                d.rectangle((x, y, x + P - 1, y + 2 * P - 1), fill=LARANJA)
d.rounded_rectangle((56, 400, 456, 448), 12, fill=(62, 62, 62)); d.rounded_rectangle((56, 400, 340, 448), 12, fill=(177, 140, 255))
icone.save('.claude-plugin/icon.png', optimize=True)
