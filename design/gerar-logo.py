"""Gera as versões da logo da GTS Tech para o site a partir da arte original (fundo preto).

Uso (precisa do Pillow): python design/gerar-logo.py design/logo-gts-tech-original.webp public
"""
import sys, math
from pathlib import Path
from PIL import Image, ImageChops

orig_path, saida = Path(sys.argv[1]), Path(sys.argv[2])
img = Path(saida, 'img'); img.mkdir(parents=True, exist_ok=True)
orig = Image.open(orig_path).convert('RGB')
W, H = orig.size
cx, cy = W / 2, H / 2

def sem_fundo(rgb: Image.Image, limiar: int = 22) -> Image.Image:
    """Transforma o preto em transparência (o brilho azul vira azul semitransparente)."""
    r, g, b = rgb.split()
    a = ImageChops.lighter(ImageChops.lighter(r, g), b)
    a = a.point(lambda v: 0 if v < limiar else min(255, round((v - limiar) * 255 / (255 - limiar))))
    out = Image.new('RGBA', rgb.size)
    px_in, px_a, px_out = rgb.load(), a.load(), out.load()
    for y in range(rgb.size[1]):
        for x in range(rgb.size[0]):
            al = px_a[x, y]
            if al == 0:
                px_out[x, y] = (0, 0, 0, 0)
                continue
            rr, gg, bb = px_in[x, y]
            m = max(rr, gg, bb) or 1
            px_out[x, y] = (min(255, rr * 255 // m), min(255, gg * 255 // m), min(255, bb * 255 // m), al)
    return out

transp = sem_fundo(orig)

# 1) Selo redondo (rodapé): 320 px = 160 px em tela de alta densidade.
transp.resize((320, 320), Image.LANCZOS).save(img / 'logo-gts-tech-selo.webp', quality=90, method=6)

# 2) Marca do cabeçalho: só o miolo (GTS + celular + TECH), sem o anel.
miolo = transp.copy()
pm = miolo.load()
for y in range(H):
    for x in range(W):
        if math.hypot(x - cx, y - cy) > 525 or y > 745:
            pm[x, y] = (0, 0, 0, 0)
caixa = miolo.split()[3].point(lambda v: 255 if v > 40 else 0).getbbox()
miolo = miolo.crop((caixa[0] - 6, caixa[1] - 6, caixa[2] + 6, caixa[3] + 6))
print('miolo', miolo.size, caixa)
for altura, nome in ((112, 'logo-gts-tech.webp'), (168, 'logo-gts-tech@3x.webp')):
    largura = round(miolo.size[0] * altura / miolo.size[1])
    miolo.resize((largura, altura), Image.LANCZOS).save(img / nome, quality=92, method=6)
    print(nome, largura, altura)

# 3) Ícones (fundo preto, como a arte original).
orig.resize((180, 180), Image.LANCZOS).save(saida / 'apple-touch-icon.png', optimize=True)
orig.resize((192, 192), Image.LANCZOS).save(saida / 'icone-192.png', optimize=True)
orig.save(saida / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])

# 4) Imagem de compartilhamento (WhatsApp, Facebook): 1200 x 630, selo centralizado no preto.
og = Image.new('RGB', (1200, 630), (0, 0, 0))
og.paste(orig.resize((600, 600), Image.LANCZOS), (300, 15))
og.save(img / 'compartilhar-gts-tech.jpg', quality=88, optimize=True, progressive=True)
print('ok')
