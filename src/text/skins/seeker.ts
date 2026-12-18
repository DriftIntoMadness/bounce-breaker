/**
 * Seeker skin names and flavour (writer; docs/specs/skins.md §6).
 * One entry per skin id in src/skins/seeker.ts: a name of at most 18 characters
 * (unique across all skins; no real brands, people or other games'
 * characters) and one short line of flavour.
 */
import type { SkinText } from '../../skins/types';

export const SEEKER_SKIN_TEXT: Readonly<Record<string, SkinText>> = {
  // Common
  'seeker.peeper': { name: 'Peeper', flavour: 'Big eyes. Bigger appetite for pixels.' },
  'seeker.cat-eye': { name: 'Cat Eye', flavour: 'Slit pupil, zero patience.' },
  'seeker.lens': { name: 'Lens Bot', flavour: 'Always focused. Never blinks.' },
  'seeker.sleepy': { name: 'Sleepy Seer', flavour: 'Half asleep, still finds every pixel.' },
  'seeker.porthole': { name: 'Porthole', flavour: 'Something is watching from the deep.' },
  'seeker.tide': { name: 'Tidewatcher', flavour: 'Rolls in with the waves.' },
  'seeker.bullseye': { name: 'Dartboard Eye', flavour: 'Eight wedges, one bull. Guess where it looks.' },
  'seeker.glacier': { name: 'Glacier Gaze', flavour: 'An icy stare you cannot dodge.' },
  // Uncommon
  'seeker.monocle': { name: 'Sir Monocle', flavour: 'Most distinguished. Pixels are inspected.' },
  'seeker.crosshair': { name: 'Crosshair', flavour: 'Locked on. Pixel marked.' },
  'seeker.circuit': { name: 'Circuit Eye', flavour: 'Beep. Target acquired.' },
  'seeker.peacock': { name: 'Peacock Plume', flavour: 'Shows off its eye. Wins anyway.' },
  'seeker.koi-eye': { name: 'Koi Gazer', flavour: 'Swims straight to the last pixels.' },
  // Rare
  'seeker.radar': { name: 'Radar Ping', flavour: 'Sweeping the picture for blips.' },
  'seeker.blinker': { name: 'Lash Blinker', flavour: 'Blink and you will miss the pixel.' },
  'seeker.hypno': { name: 'Hypno Spiral', flavour: 'Look into the swirl. Break the pixels.' },
  'seeker.jelly': { name: 'Glow Jelly', flavour: 'Pulses, drifts, and finds you.' },
  // Epic
  'seeker.abyss': { name: 'Abyss Watcher', flavour: 'Lights up where nothing should see.' },
  'seeker.storm-eye': { name: 'Eye of the Storm', flavour: 'Calm in the middle. Chaos around it.' },
  // Legendary
  'seeker.oracle': { name: 'The All-Seeing', flavour: 'It saw your last pixel coming.' },
};
