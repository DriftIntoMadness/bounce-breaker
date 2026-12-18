# Ball skins

Contract: `docs/specs/skins.md`. Skins are **looks only**: nothing in `src/game/**` reads them.

| File | What |
|---|---|
| `types.ts` | `SkinDef` and everything in it (pure data) |
| `catalog.ts` | trail / effect kinds with their lowest rarity, colours per trail kind, particle shapes, class hue families, count targets |
| `defaults.ts` | the 9 Default skins (today's look, read from `src/ui/fx/ballLooks.ts`) |
| `examples.ts` | 5 reference Basic skins, one per rarity — **copy these** (`source: 'example'`, never in boxes) |
| `<class>.ts` | that class's 20 box skins (content sessions) |
| `achievements.ts` | achievement skins (piece 4) |
| `grid.ts` | helpers for frames: `rot90`, `flipX`, `flipY`, `recolour`, `shift` |
| `validate.ts` | the validator (`npm run skins:check`, the skin lab) |
| `index.ts` | registry: `SKINS_BY_CLASS`, `ALL_SKINS`, `skinById`, `skinsOfClass`, `defaultSkinOf`, `boxSkinsOf`, `EXAMPLE_SKINS` |
| `src/text/skins/<class>.ts` | names (≤ 18 characters, unique) and one-line flavour per skin id |

Check your work: `npm run skins:check -- basic` and the skin lab
(`npm run dev`, then `/bounce-breaker/skinlab.html?cls=basic`; on the live site the same path).

## Artist's guide

### A skin

```ts
{
  id: 'basic.moonstone',        // '<class>.<slug>', slug a–z 0–9 '-'
  cls: 'basic',
  rarity: 'rare',               // common | uncommon | rare | epic | legendary
  source: 'box',                // 'achievement' + achievement: '<id>' for achievement skins
  body: { kind: 'pixels', rows: [...], palette: {...}, anim?, outline?, glow?, lod?, mini? },
  trail: { kind: 'sparkle', colors: [...], width?, length?, wave?, count? },
  effects?: { bounce?, aura?, ambient?, breakTint?, orbit?, breakBurst?, spawn? },
}
```

Sizes and distances are in **ball diameters** (1 = the ball itself), speeds in diameters per
second, times in seconds. Colours: `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb(…)`, `rgba(…)`.
A skin never changes the ball's size (that comes from `BALL_LOOKS`).

### Body

- A **12 × 12** grid is recommended (allowed: 8, 10, 12, 14, 16; square). `.` is see-through.
  Draw a round ball filling the grid edge to edge (template in `examples.ts`); it is scaled
  with nearest neighbour to the ball size and cut to a circle. The 4 wear stages (darker, red
  rim on the last) are made for you.
- `palette`: one character → one colour. Every used character must be in it; unused ones warn.
- `anim` (rare+): `{ frames: [grid2, grid3], fps: 6, pingPong?: true }` — 2–4 frames in total
  (`rows` is frame 1). Blink, spin (`rot90`), pulse, shimmer.
- `outline` (uncommon+): a 1-px highlight ring on the edge.
- `glow` (epic+): `{ color: 'rgba(150,200,255,0.55)', radius: 0.6, pulse?: 1.2 }`.
- `lod`: colours used when the ball is under 6 device px (default: the most used colour and the
  edge colour). `mini` (Splitter only): the minis' small plain look.
- **Readability rule**: most body pixels (≥ 50 %, < 35 % is an error) stay in the class hue family;
  keep a recognisable class mark (human check in the lab):

| Class | Family | Mark |
|---|---|---|
| basic | white / light neutral | (none; plain is fine) |
| bouncy | green | shine |
| burning | yellow / orange | flame |
| drill | steel grey-blue | steel glints |
| splitter | purple | split line |
| seeker | cyan | eye |
| midas | dark gold | shine |
| explosive | red / bomb black | core + fuse |
| heavy | dark grey, **light rim** | (light rim) |

### Trails

`colors` count per kind is checked. `width` 0.15–**1** (default 0.9; over 1 is an error, see
Footprint), `length` 0.4–1.8 (× the game's trail length, default 1).

Every trail is drawn smooth and anti-aliased at device resolution (`src/ui/skins/trails.ts`): a thin
ribbon that is widest at the ball, **tapers to a point and fades to transparent** along its length.
Nothing is a stamped square or an upscaled pixel block. Dots, twinkles, bubbles and dust are small soft
round marks. Use alpha in the colours for a fainter trail.

| Kind | Min rarity | Colours | Looks like |
|---|---|---|---|
| `plain` | common | outer, [core] | today's trail |
| `twoTone` | uncommon | left, right, [core] | two stripes side by side |
| `tapered` | uncommon | body, [head] | thick at the ball, thin at the end |
| `dashed` | uncommon | dashes, [core line] | 4 dashes |
| `ribbon` | rare | ribbon, [edge] | waving band (`wave` = waves/s) |
| `dots` | rare | 1–3 alternating | shrinking soft dots (`count`) |
| `sparkle` | rare | line, twinkle, [twinkle 2] | line + twinkling 4-point sparks (`count`) |
| `glow` | epic | haze, middle, [hot core] | additive glowing beam |
| `embers` | epic | line, ember colours… | line shedding rising embers |
| `bubbles` | epic | rims, [wake] | wobbling bubble rings (`count`, `wave`) |
| `pixelDust` | epic | 1–4 | soft drifting stardust (`count`; the name is kept for old data) |
| `zigzag` | epic | line, [glow under] | smooth flickering electric wave |
| `rainbow` | legendary | 3–7 bands | colour stripes side by side that converge to a point |
| `afterimage` | legendary | line | fading copies of the ball (`count`) |
| `doubleHelix` | legendary | strand A, strand B, [core] | two twisting strands |
| `comet` | legendary | haze, body, core, [sparks] | additive comet with a soft haze + sparks |

Bouncy skins also get the class's speed streak and longer trail when sped up (automatic).

### Effects

Particle shapes: `square dot plus cross star heart spark ring ember snow diamond drop note bolt skull coin`.
All are smooth vector shapes drawn at device resolution (`src/ui/skins/shapes.ts`), partly
transparent and fading; orbit grids are drawn small and smoothed (area-averaged), never upscaled.

### Footprint (validator errors, renderer clamps)

Owner, 2026-12-18: one ball must never dominate the screen. A ball plus its effects stays within
about **2.5 ball diameters** across. Caps (`FOOTPRINT` in `catalog.ts`), in diameters of the ball's
**drawn** size (the effect-size floor for small classes never lets an effect grow past them):

| What | Field | Max |
|---|---|---|
| Trail width at the ball (always tapers + fades) | `trail.width` | 1.0 |
| Glow reach past the rim (soft, transparent) | `body.glow.radius` | 0.75 |
| Pulse ring largest diameter | `aura.size` (pulseRing) | 2.5 |
| Rays reach from the centre | `aura.size` (rays) | 1.25 |
| Halo circle radius / its sprites | `aura.size` / `aura.dot` (halo) | 1.1 / 0.35 |
| Flicker reach past the rim | `aura.size` (flicker) | 0.6 |
| Orbit circle radius / sprite size | `orbit.radius` / `orbit.size` | 1.1 / 0.35 |
| Particle size | `bounce.size`, `ambient.size`, `breakBurst.size` | 0.35 |

Spawn entrances and break bursts may fly further, but are small, short-lived and fade. At most
4 spawn entrances, 8 break effects and 16 bounce bursts start per frame (the rest are skipped), so
hundreds of legendary balls appearing at once stay smooth.

| Effect | Min rarity | Example |
|---|---|---|
| `bounce` | rare | `{ shape: 'star', colors: ['#fff', '#fff2a8'], count: 5, speed: 5, size: 0.3, life?: 0.35, gravity?: 0 }` |
| `aura` | epic | `{ kind: 'pulseRing', color, size: 1.8, speed: 1, width?: 0.08 }` · `{ kind: 'halo', shape, colors, count: 4, size: 0.9, speed: 0.5, dot?: 0.2 }` · `{ kind: 'rays', color, count: 8, size: 1.3, speed: 0.25 }` · `{ kind: 'flicker', colors, count: 6, size: 0.3, speed: 10 }` |
| `ambient` | epic | `{ shape: 'snow', colors, rate: 4, size: 0.3, speed: 0.6, life: 1.2, gravity?: 1.5, spread?: 0.6 }` |
| `breakTint` | epic | `{ colors: ['#e8f4ff', '#a8d4ff'], count?: 3, shape?: 'diamond' }` |
| `orbit` | legendary | `{ sprites: [{ rows: STAR, palette }, { shape: 'heart', color: '#f6c' }], radius: 1, speed: 0.8, size: 0.35, tilt?: 0.45, smear?: true }` (1–3 sprites; grids ≤ 7 × 7) |
| `breakBurst` | legendary | `{ shape: 'star', colors, count: 10, speed: 9, size: 0.3, life?: 0.45, ring?: true, flash?: 'rgba(255,240,200,0.8)' }` |
| `spawn` | legendary | `{ kind: 'ring' \| 'implode' \| 'spiral' \| 'flash' \| 'pillar', colors, duration: 0.6, count?: 14 }` |

### The ladder (validator-enforced)

Anything above the skin's rarity is an **error**; a missing feature of its own tier is a **warning**.
Higher rarities get their impact from **colour, shimmer, motion, sparkle and polish, not from
size**: every tier stays inside the same footprint.

| Rarity | Body | Trail | Effects | Expected (warning if missing) |
|---|---|---|---|---|
| common | pattern / palette | `plain` | none | — |
| uncommon | + `outline` | + twoTone / tapered / dashed | none | outline, styled trail |
| rare | + `anim` | + ribbon / dots / sparkle | + `bounce` | anim, shaped trail, bounce |
| epic | + `glow` | + glow / embers / bubbles / pixelDust / zigzag | + `aura`, `ambient`, `breakTint` | glow or aura, glowing trail, ambient, breakTint |
| legendary | (all) | + rainbow / afterimage / doubleHelix / comet | + `orbit`, `breakBurst`, `spawn` | orbit, legendary trail, breakBurst, spawn |

Box skins per class: 8 common, 5 uncommon, 4 rare, 2 epic, 1 legendary (error once 20 are written with another split).

## Integration (engine API, `src/ui/skins/`)

`SkinRenderer` (`engine.ts`) draws balls in skins and runs their effects. No allocations per
frame: fixed typed arrays (batch of `SKIN_BATCH` = 1024 balls), sprites pre-rendered per
(skin, frame, wear stage) and re-made only when the cell size changes (`sprites.ts`), particles
from one capped pool (`pool.ts`, default `SKIN_PARTICLES` = 200; lower the game's own pool by
that much to keep the total ~600), ambient/trail emission capped at `EMIT_BUDGET` per frame.

```ts
const skins = new SkinRenderer({ particles: 200 });       // rand: cosmetic FxRand by default
skins.setSkins(equippedPerClass);  // slot i = defs[i]; call when the equipped set changes (allocates)
// every frame:
skins.setCell(cellPx);             // no-op unless changed
skins.setClip(x0, y0, x1, y1);     // optional: device-px play area for culling
skins.begin(nowSeconds);
for (each ball) skins.add(slot, x, y, dirX, dirY, trailLength(speed, auto, sinceBounce), wearStage, squashK, axis, speedMult, ballIndex);
for (each mini) skins.addMini(splitterSlot, x, y, dirX, dirY, len, wearStage, ballIndex);
skins.update(dtRealSeconds);
skins.drawTrails(ctx, gx, gy);     // before the bodies
skins.drawBodies(ctx, gx, gy);     // glow, aura, orbit behind, body (squash), orbit in front, Midas sparkle
skins.drawEffects(ctx, gx, gy);    // particles, spawn entrances, break flashes
// events (cells):
skins.bounce(slot, x, y, nx, ny);  // wall normal; (0,0) = any direction (BounceTracker gives the axis)
skins.pixelBreak(slot, x, y);      // a ball of this skin broke the pixel at (x, y)
skins.spawn(slot, x, y);           // a ball entered play (legendary entrance)
```

- Positions are in cells; `gx, gy` is the grid origin in device px, as in `renderer.ts`.
- `add` takes the plain `trailLength`; Bouncy's `× speedMult` and its speed streak are applied
  inside (any Bouncy skin), so the Default Bouncy looks as today.
- Level of detail: a pixel-body skin whose ball is under `LOD_PX` (6) device px draws a plain
  circle in its colours and a plain trail; effects and events are skipped. Classic (Default)
  bodies are drawn exactly like `renderer.ts` `drawSprite` at every size.
- Body sprites are rasterised in `raster.ts` (pure, tested): nearest neighbour plus a **detail rescue**
  (a grid pixel whose colour vanished at the ball size gets its device pixel back, rarest colours first,
  never over a rarer colour, budget ceil(pixels / scale^1.5) per colour), an **outline that follows the
  drawn shape** (see-through gaps get an edge too), the anti-aliased circle cut, and **wear that darkens by
  HSL lightness** (hue and saturation kept; `WEAR_BRIGHTNESS`), with the last stage's red rim.
  Default (classic) bodies keep today's canvas drawing and grey overlay.
- Ball bodies keep their pixel-art pattern inside, but the silhouette is a true anti-aliased circle
  (see-through art pixels at the rim are filled from the art inside) and the outline is a smooth
  anti-aliased ring (`raster.ts`, outline `'smooth'`). Engine drawing runs with image smoothing on.
- Glow: a soft transparent halo, reach `max(GLOW_MIN_PX (3), radius × D)` but never past
  `FOOTPRINT.glowReach × D`. Effects (stamps, auras, orbits, bursts, ambient, spawn, break flash) are
  sized from `max(diameter, EFFECT_REF_DIAM)` (0.65 cells), then clamped to the footprint caps
  measured on the drawn diameter; stamps are at least `MIN_STAMP_PX` (3) px.
  `SpriteStyle` (`NEW_STYLE` default, `OLD_STYLE` = piece 1) is an option of `SkinRenderer`/`SkinSprites`
  for the before/after sheets.
- `pixelBreak` needs to know which ball broke the pixel; it only adds the skin's tinted fragments
  and burst — the game's own break particles stay as they are.
- `CROWD` (60): above that many balls with glow/aura/orbit in a frame, orbit smears are skipped
  (300 legendary balls hold 60 FPS in the lab stress mode).

Every ball goes through the skin engine, Defaults included (`gameSkins.ts` hands each class with
no skin equipped its Default skin): same body, rim, class mark, wear and Midas sparkle as before,
with the smooth tapered trail. At most `TRAIL_SPRITES_PER_FRAME` (64) trail images are drawn per
frame; further balls (and crowd copies over `RICH_CAP`) get a thin two-step stroke trail, so 300
balls stay at 60 FPS.

## Checking skins in real play

The lab is not enough: look at every skin in the real game at phone size. This URL plays tier 5
with 40 Heavy balls wearing Worldbreaker (`unlock=all` owns every class Unlock node and nothing else;
`force=<class>` with `balls=N` gives N balls of that class; `equip` takes one id or a comma list):

`index.html?seed=1&menu=0&nosave=1&tier=5&unlock=all&force=heavy&allskins=1&equip=heavy.worldbreaker&balls=40&wear=0`

(`unlock=heavy,drill` unlocks only those classes.) Pinch or use the zoom button to look close up.

## Skin lab

`skinlab.html` (+ `src/skinlab/`). URL parameters:

| Param | Meaning |
|---|---|
| `cls=<class>` | class tab (default basic) |
| `size=tiny\|normal\|closeup\|huge` | ball ~4 / ~10 / ~24 / ~48 device px |
| `seed=<n>` | seed for everything random (default 1) |
| `skin=<id>` | only that skin, big, with a magnified sprite sheet (all frames × wear stages, tiny look, glow, orbits) |
| `stress=<n>` | n balls of one skin in one box (the class's legendary, or `skin=`), FPS counter |
| `freeze=<s>` | run s seconds on a fixed 1/60 s step and stop (stable screenshots) |

Before / after sheets (engine changes): `?compare=body|wear|fx&cls=<class|all>&px=10` (`&from=&count=` to slice).
Splitter boxes also bounce two minis.

`window.__skinlab` = `{ ready, frozen, time, frames, fps, boxes, particles, skins: [{ id, errors, warnings }] }`.
