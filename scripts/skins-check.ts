// Validates every ball skin (docs/specs/skins.md §7): format, the rarity
// ladder, readability numbers, counts per class and rarity, unique ids and
// names, text present. Prints a report per class; exits 1 on any error.
// Run with: npm run skins:check            (all classes)
//           npm run skins:check -- basic   (one or more classes)
import { RARITIES } from '../src/config/balance';
import { RARITY_RANK, SKIN_COUNT_TARGET } from '../src/skins/catalog';
import { ALL_SKINS, EXAMPLE_SKINS } from '../src/skins/index';
import { SKIN_CLASSES, type SkinClass } from '../src/skins/types';
import { errorCount, validateSet, warningCount, type Issue, type SkinReport } from '../src/skins/validate';
import { EXAMPLE_SKIN_TEXT, SKIN_TEXT } from '../src/text/skins/index';

const args = process.argv.slice(2).map((a) => a.toLowerCase());
const unknown = args.filter((a) => !SKIN_CLASSES.includes(a as SkinClass));
if (unknown.length > 0) {
  console.error(`Unknown class: ${unknown.join(', ')}. Classes: ${SKIN_CLASSES.join(', ')}`);
  process.exit(2);
}
const classes: readonly SkinClass[] = args.length > 0 ? (args as SkinClass[]) : SKIN_CLASSES;

// Validate the whole set (unique ids and names are global), report the chosen classes.
const all = [...ALL_SKINS, ...EXAMPLE_SKINS];
const report = validateSet(all, { ...SKIN_TEXT, ...EXAMPLE_SKIN_TEXT });
const byId = new Map(all.map((s) => [s.id, s]));

const mark = (i: Issue): string => (i.severity === 'error' ? 'ERROR' : i.severity === 'warning' ? 'warn ' : 'info ');
const pct = (x: number): string => `${Math.round(x * 100)}%`.padStart(4);

let errors = 0;
let warnings = 0;
for (const cls of classes) {
  const reps = report.skins.filter((r) => r.cls === cls).sort((a, b) => order(a) - order(b));
  const box = report.counts[cls];
  const boxTotal = RARITIES.reduce((a, r) => a + box[r], 0);
  console.log(`\n=== ${cls} ===  box skins ${boxTotal}/20  (${RARITIES.map((r) => `${r} ${box[r]}/${SKIN_COUNT_TARGET[r]}`).join(', ')})`);
  for (const r of reps) {
    const s = byId.get(r.id)!;
    const name = SKIN_TEXT[r.id]?.name ?? EXAMPLE_SKIN_TEXT[r.id]?.name ?? '(no name)';
    const e = errorCount(r.issues);
    const w = warningCount(r.issues);
    errors += e;
    warnings += w;
    const status = e > 0 ? `${e} error${e > 1 ? 's' : ''}` : w > 0 ? `${w} warning${w > 1 ? 's' : ''}` : 'ok';
    const near = r.nearest ? `  (also ${pct(r.nearest.share).trim()} ${r.nearest.cls})` : '';
    console.log(`  ${s.source.padEnd(11)} ${s.rarity.padEnd(9)} ${r.id.padEnd(28)} ${name.padEnd(18)}  hue ${pct(r.familyShare)}${near}  ${status}`);
    for (const i of r.issues) if (i.severity !== 'info') console.log(`      ${mark(i)} ${i.msg}`);
  }
  console.log('  class mark present: human check in the skin lab (/bounce-breaker/skinlab.html?cls=' + cls + ')');
}

const setIssues = report.issues.filter((i) => args.length === 0 || classes.some((c) => i.msg.includes(c)) || i.msg.startsWith('duplicate') || i.msg.startsWith('name'));
if (setIssues.length > 0) {
  console.log('\n=== set ===');
  for (const i of setIssues) console.log(`  ${mark(i)} ${i.msg}`);
}
errors += errorCount(setIssues);
warnings += warningCount(setIssues);

console.log(`\n${errors} error${errors === 1 ? '' : 's'}, ${warnings} warning${warnings === 1 ? '' : 's'}.`);
process.exit(errors > 0 ? 1 : 0);

function order(r: SkinReport): number {
  const s = byId.get(r.id)!;
  const src = s.source === 'default' ? 0 : s.source === 'example' ? 1 : s.source === 'box' ? 2 : 3;
  return src * 10 + RARITY_RANK[r.rarity];
}
