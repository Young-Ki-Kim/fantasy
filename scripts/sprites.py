from PIL import Image,ImageDraw
from pathlib import Path
out=Path('public/assets/sprites');out.mkdir(parents=True,exist_ok=True)
# Draw each original sprite on a 16x16 pixel canvas, enlarge without smoothing.
def new():
 i=Image.new('RGBA',(16,16),(0,0,0,0));return i,ImageDraw.Draw(i)
def save(id,i):i.resize((64,64),Image.Resampling.NEAREST).save(out/f'{id}.png')
def creature(id,skin,cloth,kind):
 i,d=new()
 d.ellipse((2,12,13,15),fill='#16202290')
 d.rectangle((5,9,10,12),fill=cloth)
 d.rectangle((4,12,6,14),fill='#343232');d.rectangle((9,12,11,14),fill='#343232')
 d.rectangle((3,8,4,11),fill=skin);d.rectangle((11,8,12,11),fill=skin)
 d.rectangle((4,3,11,8),fill=skin,outline='#202729')
 d.rectangle((5,5,6,5),fill='#f2d09b');d.rectangle((9,5,10,5),fill='#f2d09b')
 d.rectangle((7,7,8,7),fill='#3d3232')
 if kind=='player':
  d.polygon([(3,4),(4,1),(11,1),(12,4),(10,3),(8,4),(5,3)],fill='#b68b53',outline='#352d27')
  d.rectangle((6,9,9,9),fill='#d1b471');d.line([(13,13),(13,5)],fill='#b4cace',width=1);d.line([(11,10),(15,10)],fill='#a58a54')
 elif kind=='orc':
  d.polygon([(4,4),(1,3),(3,7),(5,6)],fill=skin,outline='#233229');d.polygon([(11,4),(14,3),(12,7),(10,6)],fill=skin,outline='#233229');d.point((5,7),fill='#fff1bf');d.point((10,7),fill='#fff1bf')
 elif kind=='skeleton':
  d.rectangle((6,4,9,6),fill='#32383b');d.point((6,5),fill='#b5e3dc');d.point((9,5),fill='#b5e3dc');d.line([(5,9),(10,9)],fill='#ded9b9');d.line([(6,11),(9,11)],fill='#ded9b9')
 elif kind=='goblin':
  d.polygon([(4,4),(1,5),(4,7)],fill=skin);d.polygon([(11,4),(14,5),(11,7)],fill=skin)
 elif kind=='golem':
  d.rectangle((3,3,12,12),fill=skin,outline='#262324');d.line([(5,5),(8,8),(7,11)],fill='#e08b44');d.line([(10,3),(9,7),(12,10)],fill='#ad592e')
 save(id,i)
for args in [('player','#e4af84','#42766b','player'),('npc','#d6a17e','#675986','player'),('orc','#8c9a54','#98613f','orc'),('skeleton','#d5ceb5','#494c57','skeleton'),('goblin','#7c9b61','#514a39','goblin'),('golem','#77615a','#725441','golem')]:creature(*args)
def animal(id,body,head,shape):
 i,d=new();d.ellipse((1,12,14,15),fill='#18222490')
 if shape=='insect':
  d.ellipse((3,4,12,13),fill=body,outline='#293830');d.ellipse((5,1,10,5),fill=head,outline='#293830');d.line((8,5,8,12),fill='#213637')
  for y in (5,8,11):d.line((3,y,1,y-1),fill=head);d.line((12,y,14,y-1),fill=head)
  d.line((6,1,4,0),fill='#cde4d5');d.line((9,1,11,0),fill='#cde4d5')
 elif shape=='dragon':
  d.polygon([(1,2),(7,5),(8,10),(11,5),(15,2),(14,10),(10,11),(10,14),(4,13),(1,11)],fill=body,outline='#233537');d.rectangle((6,4,10,7),fill=head);d.point((9,5),fill='#ffd97b');d.line((3,12,1,15),fill=head,width=2)
 else:
  d.ellipse((3,6,13,12),fill=body,outline='#352e2c');d.rectangle((2,4,6,8),fill=head);d.polygon([(2,4),(2,1),(4,4),(5,1),(6,4)],fill=body);d.point((3,5),fill='#f8d583');d.line((4,10,3,14),fill=head,width=2);d.line((10,10,11,14),fill=head,width=2);d.line((12,8,15,4),fill=body,width=2)
 save(id,i)
animal('beast','#bca38a','#d3be9c','beast');animal('wolf','#788f97','#586e75','beast');animal('insect','#57a5a0','#8fc2b3','insect');animal('dragon','#4f877a','#c7ad67','dragon')
for id,color in [('red','#b94845'),('orange','#e49143'),('clear','#96cee0')]:
 i,d=new();d.rectangle((6,1,9,3),fill='#c09253');d.polygon([(6,4),(9,4),(9,6),(12,9),(12,13),(10,14),(5,14),(3,12),(3,9),(6,6)], fill=color,outline='#d4c3b0');d.line((5,8,5,11),fill='#f5e2d3');save(id,i)
for id in ['return','enhance_w','enhance_a']:
 i,d=new();d.rectangle((3,3,12,13),fill='#cfbd89',outline='#efdcaa');d.rectangle((2,2,13,4),fill='#a78d57');d.rectangle((2,12,13,14),fill='#a78d57');d.line((5,6,10,6),fill='#755b3c');d.line((5,8,10,8),fill='#755b3c');d.line((7,10,9,10),fill='#754d3b');save(id,i)
for id,wide in [('dagger',1),('sword',2),('greatsword',3)]:
 i,d=new();d.polygon([(12,1),(14,2),(14,4),(6,12),(4,10)],fill='#b8d0d3',outline='#6f8f93');d.line((4,9,8,13),fill='#d0b26c',width=2);d.line((4,12,2,14),fill='#8d6546',width=2);save(id,i)
for id in ['armor','legs','helmet','gloves','boots','shield']:
 i,d=new()
 if id=='shield':d.polygon([(3,2),(12,2),(13,9),(8,14),(2,9)],fill='#647e83',outline='#c5ad76');d.line((8,3,8,12),fill='#d6c28e')
 elif id=='helmet':d.polygon([(3,6),(4,3),(7,1),(11,2),(13,6),(12,12),(3,12)],fill='#889da0',outline='#c0c7b2');d.rectangle((5,7,11,8),fill='#293b3f')
 elif id in ('boots','legs','gloves'):d.rectangle((3,3,6,12),fill='#9d896c');d.rectangle((9,3,12,12),fill='#9d896c');d.rectangle((2,11,7,14),fill='#655750');d.rectangle((8,11,13,14),fill='#655750')
 else:d.polygon([(4,2),(6,3),(9,3),(11,2),(14,5),(12,8),(11,7),(11,13),(4,13),(4,7),(2,8),(1,5)],fill='#8aa7a1',outline='#cfb982');d.line((7,4,7,12),fill='#536a68')
 save(id,i)
for id in ['portal','stairs','exit','chest','town']:
 i,d=new()
 if id=='chest':d.rectangle((2,5,13,13),fill='#91603e',outline='#e1c27b');d.rectangle((2,5,13,8),fill='#b78a50');d.line((2,9,13,9),fill='#60412a');d.rectangle((7,8,8,11),fill='#f5d888')
 elif id=='portal':d.ellipse((2,1,13,14),outline='#ad8dd5',width=2,fill='#34546f');d.ellipse((5,3,10,12),outline='#87cfce',width=1,fill='#5969a2');d.point((8,6),fill='#fff1b0')
 elif id=='stairs':
  for j in range(4):d.rectangle((2+j*2,11-j*2,13,13-j*2),fill=['#637c77','#829890','#9eafa6','#bdc9b9'][j])
 elif id=='exit':d.polygon([(8,1),(14,7),(10,7),(10,14),(6,14),(6,7),(2,7)],fill='#d3b477',outline='#59472c')
 elif id=='town':d.rectangle((3,6,13,14),fill='#bca681',outline='#644e39');d.polygon([(1,6),(8,1),(15,6)],fill='#945749',outline='#604239');d.rectangle((7,10,9,14),fill='#493b37');d.rectangle((4,8,5,9),fill='#e8cd83')
 save(id,i)
