English | [日本語](README.ja.md)

# Pour - A Fluid Simulator and Renderer That Runs in the Browser

![Beer being poured into a glass, with foam rising above the liquid, and the control panel](docs/screenshot-en.png)

**[Live demo](https://ryusas.github.io/pour-fluid-sim/)**

A demo where you tilt a bottle in your hand and pour liquid into a glass. Viscosity and foaming differ between water, beer, honey, mercury, and other liquids; the motion is computed with WebGPU compute shaders and rendered with a mix of ray tracing. It uses no external libraries, and the build output is a single HTML file.

This program was created with Claude's Free plan, using Sonnet 5.6 at medium effort.

## Requirements

- A browser with WebGPU support (the latest Chrome or Edge, or Safari / Firefox with WebGPU enabled)
- A discrete GPU is recommended. Integrated GPUs and smartphones run in the "light" mode, which may be slower than real time.

## Build and Run

```sh
python3 build.py        # generates dist/index.html (Python 3 standard library only)
```

Open `dist/index.html` in a browser. If WebGPU does not work over `file://`, serve the folder with a local server, for example `python3 -m http.server -d dist`.

## Controls

| Action | Effect |
|---|---|
| Drag the bottle | Move it (hold Shift to move forward / backward) |
| Wheel / right-drag on the bottle | Tilt |
| Hold Space / "Pour while held" | Pour (returns when released) |
| W・S / A・D | Tilt / orientation |
| Drag background / right-drag / wheel (pinch) | Rotate view / pan / zoom |
| Auto pour / pour until empty | Automatic operation |
| Pause (P) / Restart (R) | |

The panel on the right lets you change the liquid, bottle, glass, material properties, foam, appearance, environment, lighting, and more.

The button at the bottom left switches the display language between English and Japanese. The choice is saved in the browser.

## File Layout

```
src/page.html     Screen and UI skeleton
src/main.js       GPU initialization, time stepping, CPU foam processing, auto pour, input, UI (English and Japanese text)
src/sim.wgsl      Compute shaders for the fluid and secondary particles
src/render.wgsl   Rendering (fluid surface, vessels, background, foam, caustics, post effects)
src/vessels.js    Shape definitions for the bottle and glass
src/labels.js     Beer label drawing (Canvas 2D)
src/fonts.js      Font subset for labels (generated)
build.py          Bundles everything into one HTML file
fonts.py          Regenerates src/fonts.js (only when the label text changes)
licenses/         Licenses for the bundled fonts
```

## Overall Structure

Each frame is processed in this order.

1. Update the bottle pose (manual or automatic)
2. Run several fluid substeps on the GPU (MLS-MPM)
3. Update secondary particles (carbonation bubbles and splashes) on the GPU, and surface foam on the CPU
4. Read back statistics such as the liquid level and remaining volume from the GPU asynchronously
5. Reconstruct the fluid surface in screen space, and composite it with the ray-traced vessels and background

Simulation state lives in GPU buffers, and only aggregated values are read back to the CPU. Most of the work is on the GPU, so WebAssembly is not used.

## Technical Notes by Feature

### Fluid Solver (MLS-MPM)
- A hybrid method that moves data back and forth between particles and a grid. Particles carry an APIC affine velocity matrix, which suppresses the damping of rotation and vortices. Interpolation uses quadratic B-splines.
- Pressure comes from the equation of state $B\left((\rho/\rho_0)^4 - 1\right)$. Allowing a small negative pressure expresses cohesion, and volumetric viscosity keeps the surface from oscillating indefinitely.
- Parallel accumulation uses fixed-point atomic additions.
- The grid is divided into 43 blocks, and only blocks containing liquid are computed, using indirect dispatch (updated every 8 substeps).
- Near walls, a shortfall in particle density is corrected, which prevents gaps along the walls and spurious pressure differences.
- The time step is determined by the CFL condition for the speed of sound and the stability condition for viscosity.

### Collision with Vessels
The bottle and glass are represented by the outline of a solid of revolution (up to 8 segments), and distance and normals are computed analytically. The bottle's translational velocity and angular velocity are applied as wall velocity, so motions such as shaking or tilting transfer to the liquid. The jigger (measuring cup) is handled separately as a box shape.

### Viscosity and Pour Streams
- Viscosity is specified on a logarithmic scale. More viscous liquids adhere more strongly to walls and are less likely to leave the spout.
- For high-viscosity liquids such as honey, the portion leaving the spout is removed from the grid and falls as a single thread on the CPU (a row of nodes), which is drawn as a capsule shape. The portion that lands is returned to the pool as particles. This keeps thin streams that the grid resolution cannot represent continuous.

### Beer Foam Layer
- Foam is a second fluid particle that is lighter than the liquid. The amount generated is determined by the force of the pour and the amount of carbonation.
- Liquid left above the foam sinks, and liquid that reaches near the rim of the glass is turned into foam, so the liquid and foam remain as two distinct layers.
- Foam that passes over the rim is pushed outward and spills.
- The surface texture is produced at render time using a cell-like pattern.

### Bubbles and Splashes
- Carbonation bubble streams and splashes are secondary GPU particles (up to 20,000). Bubbles rise from nucleation points at the bottom of the glass, carried by the surrounding flow.
- Foam floating on the surface is managed on the CPU, gathered so that it does not overlap, and allowed to merge or disappear.

### Rendering the Liquid
1. Draw the particles as sphere depths
2. Smooth the depth with a bilateral filter and reconstruct the normals
3. Accumulate thickness in a separate pass
4. Determine the color from refraction, reflection (Fresnel), absorption that depends on thickness (Beer-Lambert), and turbidity

### Rendering the Glass, Table, and Environment
The glass is drawn by a full-screen fragment shader that solves ray intersections with the solid of revolution. The outline has up to 192 points, and normals are interpolated smoothly. The surface of the table (wood grain, stone, cloth) and the four lighting environments are generated from mathematical formulas without using images.

### Caustics
The depths of the front and back surfaces of the liquid are rendered from the light's point of view, photons (384×384) are refracted, and their light is collected into a light-intensity map on the tabletop. To limit the load, this is updated every other frame.

### Condensation and Water Droplets
The water droplets on the bottle surface are a procedural pattern placed in the bottle's coordinate system. Every few seconds some droplets run down in the direction of gravity, and they follow the bottle's orientation while it is tilted.

### Post Effects
Depth of field (background blur), bloom (light glow), and ACES-style tone mapping are applied. In the light mode, FXAA-style edge smoothing is used instead of blur and bloom.

### Auto Pour
The trajectory is not a fixed playback but control performed every frame. The target flow rate is determined from the glass capacity, the tilt is adjusted, and the bottle position is corrected by observing where the stream lands. Drinks with foam are poured until the foam reaches the rim, and the jigger is filled up to the rim. "Pour until overflow" continues until the bottle is empty.

### Beer Labels
These are labels for 12 fictional breweries, each themed on one of the twelve animals of the zodiac. They are drawn with Canvas 2D and used as textures. Only the characters needed are subset and embedded in the font data.

### Performance Tuning
| Mode | Grid spacing | Main differences |
|---|---|---|
| Light | 6.5 mm | Render resolution 0.75×; no caustics, blur, bloom, or condensation |
| Standard | 4.5 mm | |
| High | 3.6 mm | |
| Maximum | 2.9 mm | Adds damping that calms the sloshing after pouring |

- While running, only the upper limit on substeps is raised or lowered according to the frame rate.
- When the liquid and bottle come to rest, the simulation pauses. If nothing changes on screen, redrawing is skipped as well.

### Automatic Mode Selection at Startup
The resolution defaults to "Auto". It is estimated from the WebGPU adapter information available in the browser, the WebGL renderer name, and the user agent (`pickQuality`).

| Environment | Selected mode |
|---|---|
| Smartphones, tablets, software rendering, unidentified GPUs | Light |
| Intel / AMD integrated GPUs, lower-end NVIDIA MX and similar | Light |
| Typical discrete GPUs (GeForce, Radeon RX, Intel Arc A/B 5xx and above), Apple M series | Standard |
| Higher-end RTX 3080/3090/4080/4090/5080/5090 and RX 6800 and above (excluding laptop models), Apple M Max / Ultra | High |

A mode selected manually in the panel is saved in the browser and used next time. Choosing "Auto" returns to the estimate. Maximum is never selected automatically.

## Known Limitations

- In Maximum mode, after pouring something like red wine, swirls remain for a while.
- The simulation domain is a rectangular box, so when a large amount is spilled, the liquid appears to stop at the edge of the domain.
- Light mode uses a coarse grid, so thin streams and small splashes are reproduced less faithfully.
- Automatic mode selection is an estimate based on GPU name; performance has not been measured.

## License

The bundled fonts (Yuji Syuku, Shippori Mincho B1, Dela Gothic One, M PLUS Rounded 1c, Kaisei Decol, Zen Antique, Reggae One) are under the SIL Open Font License 1.1. Each copyright notice and the full license text are in `licenses/`.

Running `fonts.py` requires `fontTools` and `brotli`, plus the fontsource package for each font (extracted into `fontsrc/`).
