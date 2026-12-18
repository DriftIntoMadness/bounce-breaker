/**
 * Skin validator (pure, no DOM): format, the rarity ladder, readability
 * numbers, counts and text. Used by `npm run skins:check` and the skin lab.
 * Errors fail the check; warnings are for the artist and QA to look at.
 */
import { RARITIES, type Rarity } from '../config/balance';
import { bodyFrames, bodyGrid, circleColorCounts, inCircle, isTransparent, lodColors } from './body';
import {
  BODY_MIN_RARITY,
  BODY_SIZES,
  CLASS_FAMILY,
  EFFECT_MIN_RARITY,
  FOOTPRINT,
  NAME_MAX,
  ORBIT_GRID_MAX,
  PARTICLE_SHAPES,
  RARITY_RANK,
  SKIN_COUNT_TARGET,
  TRAIL_COLORS,
  TRAIL_MIN_RARITY,
  type HslRange,
} from './catalog';
import { parseColor, rgbToHsl, type Hsl } from './color';
import { SKIN_CLASSES, type BurstDef, type Color, type PixelGrid, type SkinClass, type SkinDef, type SkinEffects, type SkinText, type TrailKind } from './types';

export type Severity = 'error' | 'warning' | 'info';

export interface Issue {
  severity: Severity;
  msg: string;
}

export interface SkinReport {
  id: string;
  cls: SkinClass;
  rarity: Rarity;
  issues: Issue[];
  /** Share (0–1) of opaque body pixels in the class hue family. */
  familyShare: number;
  /** The other class whose family most body pixels fall in (when any do), and its share. */
  nearest: { cls: SkinClass; share: number } | null;
}

/** Readability: below this family share is an error, below FAMILY_WARN a warning (spec: "most body pixels"). */
export const FAMILY_ERROR = 0.35;
export const FAMILY_WARN = 0.5;
const FLAVOUR_MAX = 90;
const ID_RE = /^([a-z]+)\.([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const TRAIL_KINDS = Object.keys(TRAIL_MIN_RARITY) as TrailKind[];
const SOURCES = ['default', 'box', 'achievement', 'example'];

export function inRange(h: Hsl, r: HslRange): boolean {
  if (r.h && !(r.h[0] <= h.h && h.h <= r.h[1])) return false;
  if (r.s && !(r.s[0] <= h.s && h.s <= r.s[1])) return false;
  if (r.l && !(r.l[0] <= h.l && h.l <= r.l[1])) return false;
  return true;
}

/** True when a colour is in a class's hue family. */
export function inFamily(color: Color, cls: SkinClass): boolean {
  const p = parseColor(color);
  if (p === null) return false;
  const h = rgbToHsl(p.r, p.g, p.b);
  return CLASS_FAMILY[cls].ranges.some((r) => inRange(h, r));
}

/** Share of a grid's opaque in-circle pixels whose colour is in `cls`'s family. */
export function familyShare(rows: PixelGrid, palette: Readonly<Record<string, Color>>, cls: SkinClass): number {
  const counts = circleColorCounts(rows, palette);
  let all = 0;
  let inF = 0;
  for (const [c, k] of counts) {
    all += k;
    if (inFamily(c, cls)) inF += k;
  }
  return all > 0 ? inF / all : 0;
}

export class Collector {
  readonly issues: Issue[] = [];
  err(msg: string): void {
    this.issues.push({ severity: 'error', msg });
  }
  warn(msg: string): void {
    this.issues.push({ severity: 'warning', msg });
  }
  info(msg: string): void {
    this.issues.push({ severity: 'info', msg });
  }
  color(label: string, c: unknown): void {
    if (typeof c !== 'string' || parseColor(c) === null) this.err(`${label}: "${String(c)}" is not a colour (#rgb, #rrggbb, #rrggbbaa, rgb(), rgba())`);
  }
  colors(label: string, cs: readonly unknown[] | undefined, min: number, max: number): void {
    if (!Array.isArray(cs)) {
      this.err(`${label}: colours missing`);
      return;
    }
    if (cs.length < min || cs.length > max) this.err(`${label}: ${cs.length} colours, needs ${min === max ? min : `${min}–${max}`}`);
    cs.forEach((c, i) => this.color(`${label}[${i}]`, c));
  }
  num(label: string, v: number | undefined, lo: number, hi: number, required = false): void {
    if (v === undefined) {
      if (required) this.err(`${label}: missing`);
      return;
    }
    if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) this.err(`${label}: ${v} is outside ${lo}–${hi}`);
  }
  shape(label: string, s: unknown): void {
    if (s !== undefined && !PARTICLE_SHAPES.includes(s as never)) this.err(`${label}: unknown shape "${String(s)}" (${PARTICLE_SHAPES.join(', ')})`);
  }
}

function checkGrid(c: Collector, label: string, g: PixelGrid, palette: Readonly<Record<string, Color>>, sizes: readonly number[] | null, maxSize: number): void {
  const n = g.length;
  if (sizes ? !sizes.includes(n) : n < 1 || n > maxSize) {
    c.err(`${label}: ${n} rows; allowed ${sizes ? sizes.join(', ') : `1–${maxSize}`}`);
  }
  g.forEach((row, y) => {
    if (row.length !== n) c.err(`${label}: row ${y + 1} has ${row.length} pixels, needs ${n} (square grid)`);
    for (const ch of row) {
      if (!isTransparent(ch) && palette[ch] === undefined) {
        c.err(`${label}: row ${y + 1} uses "${ch}", not in the palette`);
        break;
      }
    }
  });
}

function checkPalette(c: Collector, label: string, palette: Readonly<Record<string, Color>>, grids: readonly PixelGrid[]): void {
  const used = new Set<string>();
  for (const g of grids) for (const row of g) for (const ch of row) used.add(ch);
  for (const [k, v] of Object.entries(palette)) {
    if (k.length !== 1 || isTransparent(k)) c.err(`${label}: key "${k}" must be one character (not '.' or space)`);
    c.color(`${label}.${k}`, v);
    if (!used.has(k)) c.warn(`${label}: "${k}" is never used`);
  }
}

function checkBurst(c: Collector, label: string, b: BurstDef): void {
  c.shape(`${label}.shape`, b.shape);
  c.colors(`${label}.colors`, b.colors, 1, 4);
  c.num(`${label}.count`, b.count, 1, 16, true);
  c.num(`${label}.speed`, b.speed, 0.5, 20, true);
  c.num(`${label}.size`, b.size, 0.1, 0.8, true);
  c.num(`${label}.life`, b.life, 0.1, 1.5);
  c.num(`${label}.gravity`, b.gravity, -40, 40);
}

function checkEffects(c: Collector, fx: SkinEffects): void {
  if (fx.bounce) checkBurst(c, 'effects.bounce', fx.bounce);
  if (fx.breakBurst) {
    checkBurst(c, 'effects.breakBurst', fx.breakBurst);
    if (fx.breakBurst.flash !== undefined) c.color('effects.breakBurst.flash', fx.breakBurst.flash);
  }
  if (fx.breakTint) {
    c.colors('effects.breakTint.colors', fx.breakTint.colors, 1, 4);
    c.num('effects.breakTint.count', fx.breakTint.count, 1, 6);
    c.shape('effects.breakTint.shape', fx.breakTint.shape);
  }
  const a = fx.aura;
  if (a) {
    switch (a.kind) {
      case 'pulseRing':
        c.color('effects.aura.color', a.color);
        c.num('effects.aura.size', a.size, 1.1, 3, true);
        c.num('effects.aura.speed', a.speed, 0.3, 4, true);
        c.num('effects.aura.width', a.width, 0.04, 0.3);
        break;
      case 'halo':
        c.shape('effects.aura.shape', a.shape);
        c.colors('effects.aura.colors', a.colors, 1, 4);
        c.num('effects.aura.count', a.count, 2, 8, true);
        c.num('effects.aura.size', a.size, 0.6, 1.6, true);
        c.num('effects.aura.speed', a.speed, -3, 3, true);
        c.num('effects.aura.dot', a.dot, 0.1, 0.5);
        break;
      case 'rays':
        c.color('effects.aura.color', a.color);
        c.num('effects.aura.count', a.count, 3, 12, true);
        c.num('effects.aura.size', a.size, 0.7, 2.5, true);
        c.num('effects.aura.speed', a.speed, -2, 2, true);
        break;
      case 'flicker':
        c.colors('effects.aura.colors', a.colors, 1, 4);
        c.num('effects.aura.count', a.count, 3, 10, true);
        c.num('effects.aura.size', a.size, 0.1, 0.8, true);
        c.num('effects.aura.speed', a.speed, 2, 20, true);
        break;
      default:
        c.err(`effects.aura: unknown kind "${(a as { kind: string }).kind}"`);
    }
  }
  const am = fx.ambient;
  if (am) {
    c.shape('effects.ambient.shape', am.shape);
    c.colors('effects.ambient.colors', am.colors, 1, 4);
    c.num('effects.ambient.rate', am.rate, 0.5, 20, true);
    c.num('effects.ambient.size', am.size, 0.1, 0.6, true);
    c.num('effects.ambient.speed', am.speed, 0, 6, true);
    c.num('effects.ambient.life', am.life, 0.2, 2, true);
    c.num('effects.ambient.gravity', am.gravity, -40, 40);
    c.num('effects.ambient.spread', am.spread, 0, 1);
  }
  const o = fx.orbit;
  if (o) {
    if (!Array.isArray(o.sprites) || o.sprites.length < 1 || o.sprites.length > 3) c.err('effects.orbit.sprites: needs 1–3 sprites');
    (o.sprites ?? []).forEach((sp, i) => {
      const l = `effects.orbit.sprites[${i}]`;
      if ('rows' in sp) {
        checkGrid(c, `${l}.rows`, sp.rows, sp.palette, null, ORBIT_GRID_MAX);
        checkPalette(c, `${l}.palette`, sp.palette, [sp.rows]);
      } else {
        c.shape(`${l}.shape`, sp.shape);
        c.color(`${l}.color`, sp.color);
      }
    });
    c.num('effects.orbit.radius', o.radius, 0.6, 1.8, true);
    c.num('effects.orbit.speed', o.speed, -3, 3, true);
    c.num('effects.orbit.size', o.size, 0.15, 0.6, true);
    c.num('effects.orbit.tilt', o.tilt, 0.3, 1);
  }
  const sp = fx.spawn;
  if (sp) {
    if (!['ring', 'implode', 'spiral', 'flash', 'pillar'].includes(sp.kind)) c.err(`effects.spawn: unknown kind "${sp.kind}"`);
    c.colors('effects.spawn.colors', sp.colors, 1, 4);
    c.num('effects.spawn.duration', sp.duration, 0.2, 1.2, true);
    c.num('effects.spawn.count', sp.count, 4, 24);
  }
}

/**
 * Footprint caps (catalog FOOTPRINT): errors for anything that would make a ball and its
 * effects bigger than ~2.5 diameters across. The renderer clamps the same values at draw time.
 */
export function checkFootprint(c: Collector, s: SkinDef): void {
  const over = (label: string, v: number | undefined, max: number, tip: string): void => {
    if (typeof v === 'number' && v > max + 1e-9) c.err(`footprint: ${label} ${v} is over ${max} (${tip})`);
  };
  const F = FOOTPRINT;
  over('trail.width', s.trail.width ?? 0.9, F.trailWidth, 'trails are thin tapered ribbons; thinner is better');
  const b = s.body;
  if (b.kind === 'pixels' && b.glow) over('body.glow.radius', b.glow.radius, F.glowReach, 'a soft glow, not a big blob');
  const fx = s.effects;
  if (!fx) return;
  const a = fx.aura;
  if (a) {
    if (a.kind === 'pulseRing') over('effects.aura.size', a.size, F.ringSize, 'rings stay within 1.25 diameters of the centre');
    else if (a.kind === 'rays') over('effects.aura.size', a.size, F.raysReach, 'rays reach at most 1.25 diameters from the centre');
    else if (a.kind === 'halo') {
      over('effects.aura.size', a.size, F.haloRadius, 'halo radius');
      over('effects.aura.dot', a.dot, F.particleSize, 'small sprites');
    } else if (a.kind === 'flicker') over('effects.aura.size', a.size, F.flickerReach, 'flicker reach outside the rim');
  }
  if (fx.orbit) {
    over('effects.orbit.radius', fx.orbit.radius, F.orbitRadius, 'orbits stay close to the ball');
    over('effects.orbit.size', fx.orbit.size, F.orbitSize, 'small orbit sprites');
  }
  if (fx.bounce) over('effects.bounce.size', fx.bounce.size, F.particleSize, 'small particles');
  if (fx.ambient) over('effects.ambient.size', fx.ambient.size, F.particleSize, 'small particles');
  if (fx.breakBurst) over('effects.breakBurst.size', fx.breakBurst.size, F.particleSize, 'small particles');
}

/** The ladder (spec §1): errors for anything above the skin's rarity, warnings for a missing feature of its own tier. */
function checkLadder(c: Collector, s: SkinDef): void {
  const rank = RARITY_RANK[s.rarity];
  const above = (min: Rarity, what: string): void => {
    if (RARITY_RANK[min] > rank) c.err(`ladder: ${what} needs ${min}+ (skin is ${s.rarity})`);
  };
  const b = s.body;
  if (b.kind === 'pixels') {
    if (b.outline !== undefined) above(BODY_MIN_RARITY.outline, 'body.outline');
    if (b.anim) above(BODY_MIN_RARITY.anim, 'animated body');
    if (b.glow) above(BODY_MIN_RARITY.glow, 'body.glow');
  }
  if (TRAIL_MIN_RARITY[s.trail.kind]) above(TRAIL_MIN_RARITY[s.trail.kind], `trail "${s.trail.kind}"`);
  const fx = s.effects ?? {};
  for (const k of Object.keys(fx) as (keyof SkinEffects)[]) {
    if (fx[k] !== undefined && EFFECT_MIN_RARITY[k]) above(EFFECT_MIN_RARITY[k], `effects.${k}`);
  }
  if (s.source === 'default') return;
  // Features expected at this tier (each step adds to the one below).
  const trailRank = RARITY_RANK[TRAIL_MIN_RARITY[s.trail.kind] ?? 'common'];
  const want = (ok: boolean, what: string): void => {
    if (!ok) c.warn(`ladder: a ${s.rarity} skin should have ${what}`);
  };
  const px = b.kind === 'pixels' ? b : null;
  if (rank >= 1) {
    want(px?.outline !== undefined, 'a 1-px highlight outline (body.outline)');
  }
  if (rank === 1) want(trailRank >= 1, 'a styled trail (twoTone, tapered or dashed)');
  if (rank >= 2) {
    want(!!px?.anim, 'an animated body (body.anim)');
    want(!!fx.bounce, 'a bounce burst (effects.bounce)');
  }
  if (rank === 2) want(trailRank >= 2, 'a shaped trail (ribbon, dots or sparkle)');
  if (rank >= 3) {
    want(!!px?.glow || !!fx.aura, 'a glow or aura (body.glow / effects.aura)');
    want(!!fx.ambient, 'ambient particles (effects.ambient)');
    want(!!fx.breakTint, 'tinted break particles (effects.breakTint)');
  }
  if (rank === 3) want(trailRank >= 3, 'a glowing trail (glow, embers, bubbles, pixelDust or zigzag)');
  if (rank >= 4) {
    want(!!fx.orbit, 'orbiting elements (effects.orbit)');
    want(!!fx.breakBurst, 'a custom break burst (effects.breakBurst)');
    want(!!fx.spawn, 'a spawn entrance (effects.spawn)');
    want(trailRank >= 4, 'a multi-layer trail (rainbow, afterimage, doubleHelix or comet)');
  }
}

/** Validates one skin (and its text, when given; `text === null` means "no text written"). */
export function validateSkin(s: SkinDef, text?: SkinText | null): SkinReport {
  const c = new Collector();
  const m = ID_RE.exec(s.id);
  if (!SKIN_CLASSES.includes(s.cls)) c.err(`cls "${s.cls}" is not a skin class (${SKIN_CLASSES.join(', ')})`);
  if (!m) c.err(`id "${s.id}" must be '<class>.<slug>' (lower case a–z, 0–9, '-')`);
  else if (m[1] !== s.cls) c.err(`id "${s.id}" must start with "${s.cls}."`);
  if (!RARITIES.includes(s.rarity)) c.err(`rarity "${s.rarity}" is not one of ${RARITIES.join(', ')}`);
  if (!SOURCES.includes(s.source)) c.err(`source "${s.source}" is not one of ${SOURCES.join(', ')}`);
  if (s.source === 'achievement' && !s.achievement) c.err('an achievement skin needs `achievement` (the achievement id)');
  if (s.source !== 'achievement' && s.achievement !== undefined) c.err('`achievement` is only for source "achievement"');
  if ((s.source === 'default') !== (m?.[2] === 'default')) c.err('only the Default skin (source "default") has the slug "default"');

  // Body.
  const b = s.body;
  if (b.kind === 'pixels') {
    const frames = bodyFrames(b);
    if (frames.length > 4) c.err(`body: ${frames.length} frames; at most 4`);
    frames.forEach((g, i) => checkGrid(c, i === 0 ? 'body.rows' : `body.anim.frames[${i - 1}]`, g, b.palette, BODY_SIZES, 0));
    if (frames.some((g) => g.length !== b.rows.length)) c.err('body: every frame must be the same size');
    checkPalette(c, 'body.palette', b.palette, frames);
    if (b.anim) {
      if (b.anim.frames.length < 1) c.err('body.anim.frames: at least one extra frame');
      c.num('body.anim.fps', b.anim.fps, 1, 20, true);
    }
    if (b.outline !== undefined) c.color('body.outline', b.outline);
    if (b.glow) {
      c.color('body.glow.color', b.glow.color);
      c.num('body.glow.radius', b.glow.radius, 0.1, 1.5, true);
      c.num('body.glow.pulse', b.glow.pulse, 0, 6);
    }
    if (b.lod) {
      c.color('body.lod.fill', b.lod.fill);
      if (b.lod.rim !== undefined) c.color('body.lod.rim', b.lod.rim);
    }
    // Pixels outside the circle are cut off when drawn.
    const n = b.rows.length;
    let outside = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!isTransparent(b.rows[y]?.[x]) && !inCircle(x, y, n)) outside++;
    if (outside > n) c.info(`body: ${outside} pixels lie outside the round edge and are cut off`);
    let holes = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (isTransparent(b.rows[y]?.[x]) && inCircle(x, y, n)) holes++;
    if (holes > n) c.warn(`body: ${holes} see-through pixels inside the ball (it may read as smaller or hollow)`);
  } else if (b.kind === 'classic') {
    c.color('body.fill', b.fill);
    if (b.rim !== null) c.color('body.rim', b.rim);
    c.color('body.accent', b.accent);
    if (b.sparkle !== undefined) c.color('body.sparkle', b.sparkle);
  } else {
    c.err(`body.kind "${(b as { kind: string }).kind}" must be "pixels" or "classic"`);
  }
  if (b.mini) {
    if (s.cls !== 'splitter') c.warn('body.mini is only used by Splitter skins');
    c.color('body.mini.fill', b.mini.fill);
    for (const k of ['rim', 'trail', 'trailCore'] as const) if (b.mini[k] !== undefined) c.color(`body.mini.${k}`, b.mini[k]);
  }

  // Trail.
  const t = s.trail;
  if (!TRAIL_KINDS.includes(t.kind)) c.err(`trail.kind "${t.kind}" is not one of ${TRAIL_KINDS.join(', ')}`);
  else c.colors('trail.colors', t.colors, TRAIL_COLORS[t.kind][0], TRAIL_COLORS[t.kind][1]);
  c.num('trail.width', t.width, 0.15, 2);
  c.num('trail.length', t.length, 0.4, 1.8);
  c.num('trail.wave', t.wave, 0, 8);
  c.num('trail.count', t.count, 1, 8);

  if (s.effects) checkEffects(c, s.effects);
  checkFootprint(c, s);
  checkLadder(c, s);

  // Readability: dominant hue family of the body (spec §1).
  let share = 0;
  let nearest: SkinReport['nearest'] = null;
  if (b.kind === 'pixels' || b.kind === 'classic') {
    const g = bodyGrid(b);
    share = familyShare(g.rows, g.palette, s.cls);
    for (const o of SKIN_CLASSES) {
      if (o === s.cls) continue;
      const sh = familyShare(g.rows, g.palette, o);
      if (sh > 0 && (!nearest || sh > nearest.share)) nearest = { cls: o, share: sh };
    }
    const pct = Math.round(share * 100);
    const fam = CLASS_FAMILY[s.cls]?.label ?? '?';
    if (share < FAMILY_ERROR) c.err(`readability: only ${pct}% of body pixels are ${fam} (needs ≥ ${FAMILY_WARN * 100}%)`);
    else if (share < FAMILY_WARN) c.warn(`readability: ${pct}% of body pixels are ${fam} (aim for ≥ ${FAMILY_WARN * 100}%)`);
    if (s.cls === 'heavy') {
      const rim = lodColors(b).rim;
      const p = rim ? parseColor(rim) : null;
      if (!p || rgbToHsl(p.r, p.g, p.b).l < 0.6) c.warn('readability: Heavy needs a light rim (outline or edge pixels, lightness ≥ 60%)');
    }
  }

  // Text.
  if (text === null) c.err('text: no name / flavour in src/text/skins');
  else if (text !== undefined) {
    if (!text.name || text.name.trim() === '') c.err('text: empty name');
    else if ([...text.name].length > NAME_MAX) c.err(`text: name "${text.name}" is ${[...text.name].length} characters (max ${NAME_MAX})`);
    if (!text.flavour || text.flavour.trim() === '') c.err('text: empty flavour');
    else if (text.flavour.length > FLAVOUR_MAX) c.warn(`text: flavour is ${text.flavour.length} characters (keep it to one short line, ≤ ${FLAVOUR_MAX})`);
  }

  return { id: s.id, cls: s.cls, rarity: s.rarity, issues: c.issues, familyShare: share, nearest };
}

export interface SetReport {
  skins: SkinReport[];
  /** Issues about the set as a whole (duplicates, counts, orphan text). */
  issues: Issue[];
  /** Box skins per class and rarity. */
  counts: Record<SkinClass, Record<Rarity, number>>;
}

/**
 * Validates a set of skins with their text: every skin, plus unique ids and
 * names, the per-class box counts (SKIN_COUNT_TARGET; once a class has 20
 * box skins the split must match exactly, before that it is a warning) and
 * text without a skin.
 */
export function validateSet(skins: readonly SkinDef[], texts: Readonly<Record<string, SkinText>>): SetReport {
  const c = new Collector();
  const reports = skins.map((s) => validateSkin(s, Object.prototype.hasOwnProperty.call(texts, s.id) ? texts[s.id]! : null));
  const ids = new Set<string>();
  for (const s of skins) {
    if (ids.has(s.id)) c.err(`duplicate skin id "${s.id}"`);
    ids.add(s.id);
  }
  const names = new Map<string, string>();
  for (const s of skins) {
    const t = texts[s.id];
    if (!t?.name) continue;
    const k = t.name.trim().toLowerCase();
    const other = names.get(k);
    if (other !== undefined && other !== s.id) c.err(`name "${t.name}" is used by both ${other} and ${s.id}`);
    names.set(k, s.id);
  }
  for (const id of Object.keys(texts)) if (!ids.has(id)) c.warn(`text for "${id}" has no skin`);
  const counts = {} as Record<SkinClass, Record<Rarity, number>>;
  for (const cls of SKIN_CLASSES) {
    const row = { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 } as Record<Rarity, number>;
    for (const s of skins) if (s.cls === cls && s.source === 'box') row[s.rarity]++;
    counts[cls] = row;
    const total = RARITIES.reduce((a, r) => a + row[r], 0);
    if (total === 0) continue;
    const want = RARITIES.reduce((a, r) => a + SKIN_COUNT_TARGET[r], 0);
    const split = RARITIES.map((r) => `${row[r]}/${SKIN_COUNT_TARGET[r]} ${r}`).join(', ');
    const exact = RARITIES.every((r) => row[r] === SKIN_COUNT_TARGET[r]);
    if (!exact) {
      if (total >= want) c.err(`${cls}: box skins ${split} (must be exactly ${RARITIES.map((r) => SKIN_COUNT_TARGET[r]).join('/')})`);
      else c.warn(`${cls}: ${total}/${want} box skins written (${split})`);
    }
  }
  return { skins: reports, issues: c.issues, counts };
}

export const errorCount = (issues: readonly Issue[]): number => issues.filter((i) => i.severity === 'error').length;
export const warningCount = (issues: readonly Issue[]): number => issues.filter((i) => i.severity === 'warning').length;
