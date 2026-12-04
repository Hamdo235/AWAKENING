"""Optimise un fichier VRM (glTF binaire) sans toucher aux extensions VRM.

Usage : python3 optimize_vrm.py entree.vrm sortie.vrm [taille_max=1024]
- redimensionne chaque texture pour que son plus grand côté <= taille_max
  (vignette : 128 px), ré-encode en PNG optimisé ;
- reconstruit le buffer binaire en gardant tous les autres bufferViews intacts ;
- conserve les extensions VRMC_* (gltf-transform les supprimerait sans greffon dédié).
"""
import io, json, struct, sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
limit = int(sys.argv[3]) if len(sys.argv) > 3 else 1024
data = open(src, 'rb').read()
magic, version, _ = struct.unpack('<III', data[:12])
assert magic == 0x46546C67 and version == 2
jlen = struct.unpack('<I', data[12:16])[0]
gltf = json.loads(data[20:20 + jlen])
blen = struct.unpack('<I', data[20 + jlen:24 + jlen])[0]
bin_ = data[28 + jlen:28 + jlen + blen]

views = gltf['bufferViews']
chunks = [bin_[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']] for v in views]
thumb = gltf.get('extensions', {}).get('VRMC_vrm', {}).get('meta', {}).get('thumbnailImage')
report = []
for i, im in enumerate(gltf.get('images', [])):
    vi = im['bufferView']
    img = Image.open(io.BytesIO(chunks[vi]))
    w, h = img.size
    lim = 128 if i == thumb else limit
    if max(w, h) > lim:
        s = lim / max(w, h)
        img = img.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)
    out = io.BytesIO()
    img.save(out, 'PNG', optimize=True)
    if out.tell() < len(chunks[vi]) or img.size != (w, h):
        report.append((im.get('name'), (w, h), img.size, len(chunks[vi]) // 1024, out.tell() // 1024))
        chunks[vi] = out.getvalue()
        im['mimeType'] = 'image/png'

newbin = bytearray()
for v, c in zip(views, chunks):
    while len(newbin) % 4: newbin.append(0)
    v['byteOffset'] = len(newbin)
    v['byteLength'] = len(c)
    newbin += c
while len(newbin) % 4: newbin.append(0)
gltf['buffers'][0]['byteLength'] = len(newbin)
js = json.dumps(gltf, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
total = 12 + 8 + len(js) + 8 + len(newbin)
with open(dst, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, total))
    f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack('<II', len(newbin), 0x004E4942)); f.write(newbin)
for r in report: print('%-18s %s -> %s  %d KB -> %d KB' % r)
print('total %d KB -> %d KB' % (len(data) // 1024, total // 1024))
