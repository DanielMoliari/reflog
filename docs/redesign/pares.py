"""Monta docs/redesign/pares/: uma imagem por tela, antes à esquerda e depois à direita."""
from PIL import Image, ImageDraw, ImageFont
import os
os.chdir(os.path.dirname(os.path.abspath(__file__))); os.makedirs('pares', exist_ok=True)
f=ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc',30)
ordem=['landing','dashboard','perfil-publico','repos','repo-detalhe','repo-publico','streaks','ano','configuracoes']
itens=[(f'{n:02d}-{t}-{v}',f'{t}-{v}.png') for v in('desktop','celular') for n,t in enumerate(ordem,1)]+[('10-cartao-embed','cartao-embed.png'),('11-cartao-og','cartao-og.png')]
for nome,arq in itens:
    a,d=[Image.open(f'{p}/{arq}').convert('RGB') for p in('antes','depois')]
    if 'celular' in arq: a,d=[i.resize((i.width*3//4,i.height*3//4),Image.LANCZOS) for i in(a,d)]
    g=40;top=70
    im=Image.new('RGB',(a.width+d.width+g*3,max(a.height,d.height)+top+g),(120,120,124))
    dr=ImageDraw.Draw(im)
    dr.text((g,20),'ANTES',font=f,fill='white');dr.text((g*2+a.width,20),'DEPOIS',font=f,fill='white')
    im.paste(a,(g,top));im.paste(d,(g*2+a.width,top));im.save(f'pares/{nome}.png',optimize=True)
