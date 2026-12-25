"""Takes finished props into the game: python toybox/tools/adopt_props.py <folder with folders of props>

Every folder there that holds <name>.glb, <name>.webp and props.json (see prop.py) goes into toybox/assets/props,
with the settings that Godot needs to import pictures for use in 3D, and its line into toybox/data/props.json.
Without a folder it only sees to the settings of what is there."""
import glob
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
TO, ABOUT = os.path.join(HERE, '../assets/props'), os.path.join(HERE, '../data/props.json')
SETTINGS = '[remap]\n\nimporter="texture"\n\n[params]\n\ncompress/mode=2\ncompress/high_quality=false\ncompress/normal_map={}\nmipmaps/generate=true\ndetect_3d/compress_to=0\n'

os.makedirs(TO, exist_ok=True)
lines = json.load(open(ABOUT, encoding='utf-8')) if os.path.exists(ABOUT) else {}
for folder in sorted(glob.glob(os.path.join(sys.argv[1], '*/'))) if len(sys.argv) > 1 else ():
    name = os.path.basename(os.path.dirname(folder))
    new = os.path.join(folder, name + '.glb')
    old = os.path.join(TO, name + '.glb')
    if not os.path.exists(os.path.join(folder, 'props.json')) or not os.path.exists(new):
        continue
    line = json.load(open(os.path.join(folder, 'props.json'), encoding='utf-8')).get(name)
    if not line or (os.path.exists(old) and os.path.getmtime(old) >= os.path.getmtime(new) and name in lines):
        continue
    for end in ('.glb', '.webp', '_n.webp'):
        if os.path.exists(os.path.join(folder, name + end)):
            shutil.copy2(os.path.join(folder, name + end), TO)
    lines[name] = {**{k: v for k, v in lines.get(name, {}).items() if k == 'glow'}, **line}
    print('took in', name, line)
for f in glob.glob(os.path.join(TO, '*.webp')):
    if not os.path.exists(f + '.import'):
        with open(f + '.import', 'w', newline='\n') as o:
            o.write(SETTINGS.format(1 if f.endswith('_n.webp') else 2))
with open(ABOUT, 'w', encoding='utf-8', newline='\n') as f:
    f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in sorted(lines.items())) + '\n}\n')
