# /// script
# dependencies = ["resvg-py==0.5.0"]
# ///
"""Run uv run icons/export.py to rasterize the 24px icons."""
import json,struct
from pathlib import Path
from resvg_py import svg_to_bytes
root=Path(__file__).resolve().parent
themes=json.loads((root.parent/'tokens/tokens.json').read_text())['colors']
for theme,c in themes.items():
    target=root/'png'/theme
    target.mkdir(parents=True,exist_ok=True)
    for svg in sorted(root.glob('*.svg')):
        source=svg.read_text().replace('currentColor',c['text'])
        for scale in (1,2,3):
            n=24*scale
            data=svg_to_bytes(svg_string=source,width=n,height=n)
            assert struct.unpack('>IIBB',data[16:26])==(n,n,8,6)
            (target/f'{svg.stem}@{scale}x.png').write_bytes(data)
