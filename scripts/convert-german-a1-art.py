"""Convert approved generated masters to local WebP; keep alpha and originals."""
import json
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parent.parent
assets = json.loads((root / 'docs/german-a1-v2-art-index.json').read_text(encoding='utf-8'))['assets']
dest = root / 'apps/web/public/assets/german/a1-v2'
dest.mkdir(parents=True, exist_ok=True)
thumbs = []
for asset in assets:
    im = Image.open(asset['source'])
    im.thumbnail((1600,1600), Image.Resampling.LANCZOS)
    target = dest / (asset['id'] + '.webp')
    if not target.exists() or target.stat().st_mtime < Path(asset['source']).stat().st_mtime:
        im.save(target, 'WEBP', quality=91, method=6)
    thumb = Image.new('RGB', (320,220), '#748087')
    preview = im.copy()
    preview.thumbnail((320,195), Image.Resampling.LANCZOS)
    thumb.paste(preview, ((320-preview.width)//2, 0), preview if preview.mode == 'RGBA' else None)
    ImageDraw.Draw(thumb).text((6,200),asset['id'],fill='white')
    thumbs.append(thumb)
out = root / '.local/german-a1-v2'
out.mkdir(parents=True,exist_ok=True)
for page in range(0,len(thumbs),12):
    sheet=Image.new('RGB',(1280,660),'#28343b')
    for i,t in enumerate(thumbs[page:page+12]):sheet.paste(t,((i%4)*320,(i//4)*220))
    sheet.save(out / ('art-review-'+str(page//12+1)+'.jpg'))
print(str(len(assets))+' assets converted')
