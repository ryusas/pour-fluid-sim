# subset the label typefaces (all SIL OFL) to the characters the labels use -> src/fonts.js
import base64, io, glob, json
from fontTools.ttLib import TTFont
from fontTools import subset
text = open('src/labels.js').read()
chars = ''.join(sorted(set(text) | set(chr(c) for c in range(32,127))))
want = {'brush':('yuji-syuku',400),'mincho':('shippori-mincho-b1',800),'dela':('dela-gothic-one',400),'round':('m-plus-rounded-1c',800),
        'retro':('kaisei-decol',700),'antique':('zen-antique',400),'reggae':('reggae-one',400)}
out = {}
for key,(name,w) in want.items():
    out[key] = []
    for part in ('japanese','latin'):      # fontsource ships kana/kanji and latin separately
        f = TTFont(glob.glob(f'fontsrc/fontsource-{name}-*/package/files/{name}-{part}-{w}-normal.woff2')[0])
        opt = subset.Options(); opt.flavor='woff2'; opt.layout_features=['kern','palt']; opt.name_IDs=['*']
        s = subset.Subsetter(opt); s.populate(text=chars); s.subset(f)
        f.flavor='woff2'; b = io.BytesIO(); f.save(b)
        out[key].append(base64.b64encode(b.getvalue()).decode())
    print(key, [len(x) for x in out[key]])
open('src/fonts.js','w').write('// label typefaces, subset; SIL Open Font License 1.1 (Yuji Syuku, Shippori Mincho B1, Dela Gothic One,\n// M PLUS Rounded 1c, Kaisei Decol, Zen Antique, Reggae One) - (c) their respective Project Authors\nconst FONTS='+json.dumps(out)+';\n')
