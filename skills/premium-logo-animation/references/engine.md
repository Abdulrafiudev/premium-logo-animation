# The engine, and how to write your own film

## Contents
Files · Logo units · What the logo step measures · The three files of a film · **The kit** · Four worlds · Ending on the logo · Below the kit: your own shaders · Changing an example film · Speed · Problems

## Files

```
film.mjs              the command line: new, logo, stills, sound, draft, render, finish, check
film.config.json      settings
engine/analyse.js     measures the logo          engine/gl.js      graphics engine
engine/data.mjs       settings, easing helpers   engine/sound.py   instruments and mastering
engine/check.py       tests the finished film
engine/kit.js         shapes, materials, light   engine/view.mjs   cameras
blank/                the empty stages that "new" copies
films/<film>/         idea.md, time.mjs, picture.js, score.py
```

## Logo units

Everything is measured in logo units: the logo is centred on 0,0 with y up, a container is 64 units across its longer side, and a bare mark is 46 units. The logo lies flat on the plane z = 0 and faces +z. A stroke is "thick" at 6 units and "thin" below 2.

## What the logo step measures (`LOGO` in data.mjs)

`container` (true or false), `tile` (its half width, half height, corner radius), `hx`, `hy` (half size of the mark), `mr` (farthest point from the centre), `stroke` (half the typical stroke width), `route` (a line down the middle of the longest stroke), `routeLength`, `routeWidth`, `deep` (a point well inside the mark), `pieces` (centre and size of each separate part, from left to right), `gmax` (longest travel distance inside the mark), `colors`, `silhouette`, `end`, `endIsDark`, `fill` (final size).

**Use these instead of fixed numbers**, so a film survives a different logo or a late logo change.

## The three files of a film

`node film.mjs new <film> --from=solid` (or `flat`) makes them. Use that name in every command.

**time.mjs** must export `IDEA`, `LEN`, `TOTAL` (frames), `TITLE`, `BEAT`, `BAR0`, `HITS` (none to three), `PLANNED` (every moment the picture is meant to jump: cuts, hits and fast landings), `IDENT` ([from, to] of the short cut), `PULSE` (false when the music has no steady low beat on purpose), `cues()` (what the score needs) and whatever the picture uses, normally `camera(t)`. Easing helpers: `at(t, start, duration)` goes 0 to 1 smoothly, `mix(a, b, k)`, `cl` (clamp), `rnd(a, b)` (repeatable random).

**picture.js** builds shaders and ends with `G.expose(draw, TOTAL)`, where `draw(frame)` draws one frame to the screen. A frame must depend only on its number: no `Math.random`, no clock, no memory of the last frame. Pieces are rendered separately and must match. If something has to be simulated, replay it from frame 0 as `ink` does.

**score.py** starts with `from sound import *` and ends with `master()`.

## The kit (`engine/kit.js`)

**3D: `solid({ glsl, uniforms, planes, bounds, bounces, lamps, step })`.** You write four small functions in GLSL:

```glsl
vec2 map(vec3 p)                    // distance to the nearest surface, and a number naming its material
Mat  look(float id, vec3 p, vec3 n) // the material at that point. Pick with if, not with ? :
vec3 sky(vec3 d)                    // the light arriving from direction d
vec3 backdrop(vec2 u, vec3 d)       // what the camera sees where there is nothing. u is 0..1 across the frame
```

- **Materials**: `matte(c)`, `satin(c, rough)`, `gloss(c)`, `metal(c, rough)`, `glass(c, rough)`, `glow(c)`. Colours are linear light, so a mid grey is .21, not .5, and a pure brand colour goes through `linear("#rrggbb")` in JavaScript or `brand(p.xy)` in the shader. Matte white is .9 at most. Glass: `c` is the tint, strong colours need small numbers (.05), and `bounces: 8`.
- **Planes** are endless walls and floors: `[nx, ny, nz, height]`. Their materials are -1, -2, ... A wall behind the logo is `[0,0,1,0]`, a floor under a standing logo `[0,1,0,-20]`.
- **Sun**: return `sun` (direction towards it), `sunLight` and `sunSize` from `shot`. `.012` gives crisp shadows, `.15` hazy ones. A low sun makes long shadows: raise and turn it over time and the shadows tell the story.
- **Your own lights**: the sun lights everything. For a line of light that travels, a spot, or light on one part only, pass `lamps: 1` (or more; the example has 2) and write one more function. It says how much light reaches a point and where it comes from; shadows are worked out for you. It lights the matte side of a material, and does not show up as a reflection:

  ```glsl
  uniform float X, lit;                                  // from shot(t): where the line is, and how far part 0 has been found
  vec3 lamp(int i, vec3 p, out vec3 L){ L = vec3(-.6,.15,.75);
    if (i == 0) { float s = p.x - L.x/L.z*p.z - X; return vec3(1.,.56,.22)*10.*exp(-s*s/.05); }    // a thin sheet of light: it bends where the surface does
    return mark(p.xy) < .2 && part(p.xy) < .5 ? vec3(1.,.6,.3)*2.*lit : vec3(0.); }                // stays in the first part
  ```
- **Carving**: planes cannot be cut, so the stone goes into `map()`: `max(p.z, -slab(mark(p.xy), p.z, 2., .2))` is a surface at height 0 with the logo cut 2 units deep. Set `bounds` wide, from about -3 to .1 in height, without a plane there. Add roughness to `p.z`, and lower `step` to .6 for it.
- **Exposure**: on a white matte surface, sky plus sun should add up to about 1. Above that, colours wash out. Look at one still and set this first.
- **Shapes**: `mark(p.xy)` is the whole logo, `only(p.xy, i)` one part, `part(p.xy)` the number of the nearest part. `slab(distance, z, half thickness, edge radius)` gives a flat shape thickness; keep the radius below half the stroke. Also `box3`, `ball`, `rod`, `ring`, `melt(a, b, k)`, `turn(angle)`, `fbm(p)` for texture, `sdTile(p.xy)` for the logo's container.
- To move something, move `p` the opposite way before measuring. To move parts separately, loop over them with `only(p.xy - offset(i), i)`. Distances to bent, blended or displaced shapes are estimates: holes or speckles mean `step` should go down to .5.
- **Bounds cut.** Anything outside `bounds` is sliced off, also while it is squashed, thrown or lifted. If a shape has a flat side it should not have, this is why.
- **No visible horizon**: give the floor, the wall and `backdrop` the same colour, then match them by eye in one still. A lit matte floor shows `colour * (sky + sunLight * sun.z)`, so a rising sun also brightens it: lower `sunLight` as it climbs.
- `brand(p)` at the centre of a part can be a hole. For the colour of a whole part, read it once from the logo file and write `linear("#rrggbb")`.
- **Speed**: before a full render, run `stills <film> 0.5,2,5,8` **without** `--draft` and with a moment from every shot. It prints how long the film will take. Over an hour means something is wrong, not that the film is ambitious. `map()` runs hundreds of times for every pixel, so the usual cause is a loop or a wave worked out inside it. Whatever is the same across a whole tile, block or letter (its height, its turn) belongs in `table()` from the kit, which works it out once per pass: a field of 36,000 blocks went from hours to minutes. Once only the flat logo is on screen, pass `samples: 1` to `shoot` (the empty stages already do, from `ARRIVE` on): nobody sees the scene behind it. Then: keep `bounds` tight. Where the scene is large but the detail is not, return the distance to a simple box around the detail while the ray is still far from it.
- **Closing the holes of a mark**: `mark()` has the logo's own cut-outs. To fill one, join a simple shape over it with `min` before rounding, inside `slab`. For a bare mark `sdTile` is the mark itself, holes included.
- **Small glowing lamps light matte things with a lot of noise.** Use the sun, or put large lights in `sky`.

`scene.shoot(frame, { cuts, shot })` draws it. `shot(t)` returns the camera, your uniforms and the sun; it is called for many moments inside a frame, which is the motion blur.

**Cameras (`look(from, to, { up, f, roll, focus, blur })`)**: `home()` is the distance at which the logo has its final size, so `look([0, 0, home()])` is the final framing. For another focal length use `home(f)` with the same `f`. `up: [0,1,0]` for a standing logo, `[0,0,1]` when it lies on a table. To rise from table height to straight above, blend `up` from `[0,0,1]` to `[0,1,0]` while the camera, south of the logo (negative y), climbs. Take stills along the way: a horizon that tilts means the blend is too early. `blur` opens the lens: try .3 for close-ups, 0 at the end.

**Flat: `flat({ glsl, uniforms })`.** You write `vec3 paint(vec2 q)`: the colour at `q`, in logo units. `fill(distance)` is a clean-edged shape, `shade(distance, softness)` a shadow between layers of paper. `shot(t)` returns `zoom` and `centre`.

**Last pass: `finish({ glsl, uniforms })`.** You write `vec3 finish(vec2 u, vec3 light, vec3 glow)`: the grade, texture and ending. `srgb(light)` keeps colours exact, `srgb(filmic(light))` is softer and more photographic. `plate(u)` is the exact final frame. `onLogo(u)` gives the point of the logo under a pixel, so an ending can follow the logo's shape. Add `glow` only when something in the scene shines; on light scenes it leaves a halo.

## Four worlds

The same logo four times. None shares a material, a light or a mood with another. Take the technique, not the look.

```js
// morning: plaster relief on a coloured wall, hard low sun
solid({ bounds: [[-36,-36,-1],[36,36,4]], planes: [[0,0,1,0]], uniforms: "", glsl: `
vec2 map(vec3 p){ return vec2(slab(mark(p.xy), p.z-1.6, 1.6, .15), 1.); }
Mat look(float id, vec3 p, vec3 n){ if (id < 0.) return matte(vec3(.70,.28,.16)); return matte(vec3(.88,.85,.78)); }
vec3 sky(vec3 d){ return vec3(.20,.24,.32); }
vec3 backdrop(vec2 u, vec3 d){ return vec3(.5); }` })
// shot: { ...look([12,-10,home()*.75]), sun: [-.75,.55,.42], sunLight: [1.5,1.25,.95], sunSize: .012 }

// sweets: thick coloured glass on white, a different tint for each part
Mat look(float id, vec3 p, vec3 n){ if (id < 0.) return matte(vec3(.8)); if (part(p.xy) < .5) return glass(vec3(.05,.62,.60), .02); return glass(vec3(.98,.55,.08), .02); }
// bounces: 8, shot: { ...look([-10,-34,48], [0,-2,1], { blur: .4 }), sun: [-.5,.6,.6], sunLight: [.7,.7,.68], sunSize: .05 }

// toys: fat satin letters standing in a room of one colour
vec2 map(vec3 p){ return vec2(slab(mark(p.xy), p.z, 4., 1.3), 1. + part(p.xy)); }
// planes: [[0,1,0,-18.6],[0,0,1,-14]], both the same colour as the sky

// poster: layers of cut paper (flat)
vec3 paint(vec2 q){ vec3 c = vec3(.93,.88,.78); for (int k = 6; k > 0; k--) { float w = float(k)*4.2; vec3 h = k%2 == 0 ? vec3(.04,.12,.13) : vec3(.90,.36,.05);
  c *= 1.-.45*shade(mark(q-vec2(.5,-.7))-w, 1.6); c = mix(c, h, fill(mark(q)-w)); } return mix(c, vec3(.95,.91,.82), fill(mark(q))); }
```

## Ending on the logo

The last seconds must be the untouched file. `PLATE` is the final frame drawn from the original logo. With the camera at `look([0, 0, home()])`, logo point `q` sits at `plateUv(q)` on the plate. Mix to it at the arrival and stay there. How the scene turns into it is part of the idea: the light evens out, a colour spreads from where something touched, a page turns. If the logo has thickness and perspective until then, flatten it on a hit or hide the change in the light. `check` compares the last frame with it.

## Below the kit: your own shaders (`import * as G from "../../engine/gl.js"`)

When an idea needs something the kit cannot do (liquids, thousands of copies, a simulation), write the shader yourself. The example films do. The kit and these functions can be mixed.

- `program(source)` compiles a full-screen fragment shader. `gl_FragCoord` is the pixel, `o` the output. Begin with `//MRT` for the three-layer output used by the denoiser.
- `target(format, w, h)` makes a texture to draw into. `pass(program, target or null, uniforms, add)` draws.
- `DIST`: the mark's distance field. In a shader: `textureLod(F, p/68.+.5, 0.).r`, negative inside, valid for |x|,|y| < 34. `FIELD.g` is the travel distance along the strokes. `SIL` is the silhouette's distance field.
- `LIB`: put it at the top of shaders. Has `sdTile(p)` (distance to the container), `rnd0()`, `hash`, `vno` (smooth noise), `basis(n)`, `plateUv(q)`, and the constants `MARK_R`, `STROKE`, `BOXED`.
- `layers()`, `wipe`, `clean(layers, samples, strength)`: collect samples and remove noise without softening edges. `bloom(texture)`: glow.
- `rig(camera)`, `jitter(k)`, `shutter(k)`, `settle()`.

### Path tracing recipe

`assets/examples/forged/picture.js` shows it in full. For each of `SPP` samples: pick a moment within the shutter time (motion blur), a point on the lens (depth of field) and a sub-pixel offset. Follow the ray. At each hit, multiply by the surface's reflectance and choose the next direction. When it leaves, add what the studio lights look like in that direction. Write directly seen light sources to `o` (already sharp), everything else to `o1` with its squared brightness in alpha, and the first surface's direction and log distance to `o2`. The denoiser uses these to know what is an edge.

- Turning the logo into a solid: `slab(mark distance, z, half thickness, edge radius)`. The edge radius must stay below half the stroke width, or thin strokes vanish.
- Blending one shape into another: mix their distances and take smaller steps (multiply by 0.6) while blending.
- Distances to displaced or blended shapes are only estimates. Speckles or holes mean the steps are too long.
- Nice reflections come from what is reflected. Design the lights first, then the object.
- Motion blur must not reach across a cut. Clamp the sample time, as `forged` does; the kit does it for you.

**A glowing object** (a needle, a filament, a lamp in shot) is light, not a surface. Find where the ray crosses it. If that is nearer than the next surface, end the ray there: on the first bounce put its colour in the sharp layer `o`, on later bounces add `T*colour` to `col`. That is what makes it show up in the metal and the floor.

```glsl
float sn = (HEIGHT - p.z)/d.z;                       // the needle lies flat at this height
if (sn > .01 && (s < 0. || sn < s)) {
  vec3 e = needle(p.xy + d.xy*sn);                   // its light here, or a negative number where it is not
  if (e.x >= 0.) { if (b == 0) lit = e; else col += T*e; break; } }
```

Values above 1 glow: 4 is a soft light, 11 a filament.

**From SVG to logo units**: use the part centres and sizes that `logo` prints. They are also in `LOGO.pieces`, from left to right.

**Parts and settings of a new film**: it is measured by itself on the first command, and an entry under `films` in the config is only needed to override a setting.

## Changing an example film

Only when someone asked for one by name: `node film.mjs new <film> --from=<this skill>/assets/examples/<name>`.

- Different cuts or timing: `CUTS`, `SHOTS` or the moments in `time.mjs`. Keep them on whole beats.
- `light`: `JOIN` (where colours join), `CK` (city camera: time, x, y, height, pitch, focal length, roll). `ink`: `DROPS` (x, y, time, size), `KEYS` (camera: time, target x, y, z, azimuth, elevation, distance, focal length), `blob` (the floating ink).
- After moving a camera, draw stills every tenth of a second through that shot. Fast shots hide collisions.

## Speed

**Run one render at a time.** Two share the graphics card, so each takes more than twice as long, and the browser's video encoder can fail or hang. Do not draw stills during a full render either.

On an Apple M1 Pro with nothing else running: a film made with the kit 10 minutes to an hour depending on the scene, a flat one 1 or 2, `light` 20 to 25, `ink` 30 to 40. `ink` is much slower from 12 to 15 seconds, while the ink takes the shape of the logo; that is not a fault.

The estimate is only true for the moment it was made. The system draws the screen with the same graphics card, so video, animated wallpapers and busy windows slow a render down; one film took 74 minutes instead of the 28 estimated an hour earlier. If the time left is much longer than expected, ask the person to close what they do not need, or set `width` and `height` to 1280 x 720, which needs less than half the work.

A draft takes 1 to 4 minutes on that computer, longer for heavy scenes; a second draft only redraws the picture if the picture changed, so work on the sound freely. `--from=3 --to=5` makes a separate clip of those seconds. `--draft` is half size with 4 samples: judge motion and composition with it, not grain. Without a graphics card (many cloud machines) a full render may take a day: deliver a draft, or lower `samples`, `width` and `height`, and say so.

## Problems

- *Page error with shader text*: the line number is in the shader source; numbers in GLSL need a decimal point (`2.` not `2`).
- *Black frames*: the camera is inside an object, or a division produced NaN. Clamp divisors, and keep the `isnan` guard.
- *Dark strips on surfaces seen almost edge-on*: the ray ran out of steps. Raise `steps` in `solid` to 400.
- *Shape swells or tears*: `pow` of a negative number. Square with `x*x`.
- *A second does not match its neighbours*: it was kept from an older version. Run `render` without `--keep`.
- *A second failed; trying again*: the video encoder or the graphics driver gave up, or the system reset the graphics card because one pass took too long. If it keeps happening, make the scene cheaper: tighter `bounds`, fewer `steps` or `bounces`, or close other programs. The tool restarts the browser, and the second time lets ffmpeg do the encoding. If a slow computer needs more than 4 minutes for one frame, add `--patience=900`.
- *"No H.264 encoder"*: fine, ffmpeg takes over; it is only slower.
