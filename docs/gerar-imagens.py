"""Desenha os prints, a animação, o vídeo e o ícone a partir da própria ferramenta.

Uso, na raiz do repositório: python docs/gerar-imagens.py
Precisa de Node e de: pip install pillow imageio-ffmpeg
"""
import json, re, subprocess
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

L, A, MARGEM, COLUNAS, LINHAS = 11, 22, 16, 54, 12
FUNDO, LARANJA, CLARO, ROXO = (24, 24, 24), (215, 119, 87), (236, 236, 236), (177, 140, 255)
CORES = {'90': (112, 112, 112), '91': (255, 110, 110), '92': (110, 220, 130), '96': ROXO}
PONTOS = ' ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█'  # 1: em cima à esquerda, 2: em cima à direita, 4 e 8: embaixo
REPOSITORIO = 'github.com/Slaythermu/barra-de-progresso-claude'

# Cada cena é uma lista de [quadro, por quantos passos de 125 ms ele fica].
CENAS = r"""
import { quadro, siri } from './progresso.mjs';
const total = 95; let g = 0;
const tela = (feito, segundos, mais = {}) => quadro({ titulo: 'Testes do projeto', feito, falhas: 0, total, certo: true, agora: `ok ${feito} cadastro de clientes`, segundos, parado: 0, ...mais }, { colunas: 54, linhas: 12, giro: g++, idioma: 'pt' });
const conta = (n, faz) => Array.from({ length: n }, (_, i) => [faz(i), 1]);
const certo = [...conta(96, (i) => tela(Math.floor((i / 96) * total), i * 1.4)), [tela(total, 134, { acabou: true, codigo: 0 }), 24]];
g = 0;
const parado = [...conta(16, (i) => tela(40 + Math.floor(i / 4), 60 + i / 8)), ...conta(28, (i) => tela(43, 182 + i / 8, { parado: 120 + i / 8 })), ...conta(20, (i) => tela(44 + Math.floor(i / 2), 186 + i / 8))];
g = 14;
const falhou = [...conta(24, (i) => tela(60 + i, 90 + i, { falhas: i > 14 ? 1 : 0 })), [tela(95, 115, { falhas: 1, acabou: true, codigo: 1 }), 28]];
g = 15; const andando = tela(47, 67);
console.log(JSON.stringify({ certo, parado, falhou, prints: { andando, parado: parado[30][0], certo: certo.at(-1)[0], falhou: falhou.at(-1)[0] }, festa: siri(0, 9, 'festa') }));
"""

def fonte(tamanho, *nomes):
    for nome in nomes:
        try: return ImageFont.truetype(nome, tamanho)
        except OSError: pass
    raise SystemExit(f'Nenhuma destas fontes existe aqui: {nomes}')

MONO = fonte(20, 'consola.ttf', 'DejaVuSansMono.ttf', 'Menlo.ttc')
TITULO, LEGENDA, CODIGO = fonte(40, 'seguisb.ttf', 'DejaVuSans-Bold.ttf', 'Helvetica.ttc'), fonte(30, 'segoeui.ttf', 'DejaVuSans.ttf', 'Helvetica.ttc'), fonte(28, 'consola.ttf', 'DejaVuSansMono.ttf', 'Menlo.ttc')

def pontos(linhas):
    """Cada meia letra acesa, em coordenadas de ponto (duas por letra em cada direção)."""
    for j, linha in enumerate(linhas):
        for i, c in enumerate(linha):
            for b in range(4):
                if PONTOS.index(c) >> b & 1: yield i * 2 + b % 2, j * 2 + b // 2

def desenhar(linhas):
    im = Image.new('RGB', (COLUNAS * L + 2 * MARGEM, LINHAS * A + 2 * MARGEM), FUNDO); d = ImageDraw.Draw(im)
    for j, linha in enumerate(linhas):
        cor, i = CLARO, 0
        for codigo, c in re.findall(r'\x1b\[([\d;]*)m|(.)', linha):
            x, y = MARGEM + i * L, MARGEM + j * A
            if not c:
                cor = {'0': CLARO, '38;5;173': LARANJA, **CORES}.get(codigo, cor); continue
            if c in PONTOS:
                for px, py in pontos([c]):
                    x0 = x + px * (L // 2 + 1); d.rectangle((x0, y + py * A // 2, x0 + L // 2 - px, y + (py + 1) * A // 2 - 1), fill=cor)
            elif c in '░▒':
                forca = 0.28 if c == '░' else 0.6
                d.rectangle((x, y, x + L - 1, y + A - 1), fill=tuple(int(f + (k - f) * forca) for k, f in zip(cor, FUNDO)))
            else: d.text((x, y), c, font=MONO, fill=cor)
            i += 1
    return im

dados = json.loads(subprocess.run(['node', '--input-type=module', '-e', CENAS], capture_output=True, check=True, encoding='utf8').stdout)
for nome, linhas in dados['prints'].items(): desenhar(linhas).save(f'docs/imagens/{nome}.png', optimize=True)

# Animação do README: só a primeira cena.
quadros = [(desenhar(linhas), vezes) for linhas, vezes in dados['certo']]
amostra = Image.new('RGB', (quadros[0][0].width, quadros[0][0].height * 2)); amostra.paste(quadros[40][0]); amostra.paste(quadros[-1][0], (0, quadros[0][0].height))
gif = [q.quantize(palette=amostra.quantize(64), dither=Image.Dither.NONE) for q, _ in quadros]
gif[0].save('docs/demonstracao.gif', save_all=True, append_images=gif[1:], duration=[125 * v for _, v in quadros], loop=0, optimize=True)

# Vídeo: as três cenas, com legenda, e como instalar.
def folha(legenda):
    im = Image.new('RGB', (1280, 720), (13, 13, 15)); d = ImageDraw.Draw(im)
    d.text((640, 58), 'Barra de progresso para o Claude', font=TITULO, fill=CLARO, anchor='mm'); d.text((640, 662), legenda, font=LEGENDA, fill=(200, 200, 205), anchor='mm')
    return im, d
# H.264 com cores yuv420p: toca no navegador, no celular e no WhatsApp.
video = imageio_ffmpeg.write_frames('docs/demonstracao.mp4', (1280, 720), fps=24, codec='libx264', pix_fmt_out='yuv420p', output_params=['-movflags', '+faststart', '-crf', '20'])
video.send(None)
def filmar(im, passos):
    for _ in range(passos * 3): video.send(im.tobytes())
for cena, legenda in (('certo', 'Quanto falta, há quanto tempo está rodando e se travou ou não'), ('parado', '2 minutos sem novidade? A luz para, o siri cochila e a barra avisa'), ('falhou', 'Deu problema? Fica vermelha e o siri cai de pernas para o ar')):
    for linhas, vezes in dados[cena]:
        im, _ = folha(legenda); t = desenhar(linhas); t = t.resize((t.width * 7 // 4, t.height * 7 // 4), Image.Resampling.LANCZOS); im.paste(t, ((1280 - t.width) // 2, 112)); filmar(im, vezes)
im, d = folha(REPOSITORIO)
for j, linha in enumerate(('claude plugin marketplace add Slaythermu/barra-de-progresso-claude', 'claude plugin install progresso@barra-de-progresso')): d.text((640, 452 + j * 52), linha, font=CODIGO, fill=ROXO, anchor='mm')
for x, y in pontos(dados['festa']): d.rectangle((442 + x * 22, 150 + (y - 2) * 44, 442 + x * 22 + 21, 150 + (y - 2) * 44 + 43), fill=LARANJA)
filmar(im, 40); video.close()

# Ícone: o siri de garras para cima, em cima de uma barra.
icone = Image.new('RGB', (512, 512), FUNDO); d = ImageDraw.Draw(icone)
for x, y in pontos(dados['festa']): d.rectangle((40 + x * 24, y * 48, 40 + x * 24 + 23, y * 48 + 47), fill=LARANJA)
d.rounded_rectangle((56, 400, 456, 448), 12, fill=(62, 62, 62)); d.rounded_rectangle((56, 400, 340, 448), 12, fill=ROXO)
icone.save('.claude-plugin/icon.png', optimize=True)
