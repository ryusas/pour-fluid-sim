import json,pathlib
d=pathlib.Path(__file__).parent
s=(d/'src/sim.wgsl').read_text(); r=(d/'src/render.wgsl').read_text(); j=(d/'src/fonts.js').read_text()+(d/'src/labels.js').read_text()+(d/'src/vessels.js').read_text()+(d/'src/main.js').read_text()
js="const SIM_WGSL="+json.dumps(s)+";\nconst RENDER_WGSL="+json.dumps(r)+";\n"+j
(d/'dist').mkdir(exist_ok=True)
(d/'dist/index.html').write_text((d/'src/page.html').read_text().replace('/*JS*/',js))
