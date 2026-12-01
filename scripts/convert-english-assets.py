"""Create local WebP delivery copies; retain the generated PNG originals and provenance."""
import json
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parent.parent
index_path=root/'content/editorial/english-asset-index.json'
assets=json.loads(index_path.read_text(encoding='utf-8'))
for asset in assets:
    if asset['path'].startswith('assets/'):
        asset['path']='apps/web/public/'+asset['path']
    source=root/asset['path']
    target=source.with_suffix('.webp')
    if not target.exists() or target.stat().st_mtime < source.stat().st_mtime:
        with Image.open(source) as image:
            image.thumbnail((1920,1600),Image.Resampling.LANCZOS)
            image.save(target,'WEBP',quality=88,method=3)
    asset['deliveryPath']=str(target.relative_to(root)).replace('\\','/')
index_path.write_text(json.dumps(assets,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(f'{len(assets)} local delivery copies')
