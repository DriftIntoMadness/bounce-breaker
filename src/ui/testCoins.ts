/**
 * TEMPORARY test button: "+100Z" adds 100Z (1e80, the top of the alphabet money names) coins to the run and
 * TEST_POINTS_AMOUNT skill points (phase 3b), so the owner can try every upgrade. Remove before release: set TEST_COINS_BUTTON to false (or
 * delete this file and its one call in app.ts).
 */
export const TEST_COINS_BUTTON = true;
export const TEST_COINS_AMOUNT = 1e80; // 100Z, max letter of formatNumber (owner request 2026-12-18)
export const TEST_POINTS_AMOUNT = 1_000_000; // skill points (phase 3b)

export function addTestCoinsButton(root: HTMLElement, onAdd: () => void): HTMLButtonElement | null {
  if (!TEST_COINS_BUTTON) return null;
  const b = document.createElement('button');
  b.id = 'btn-test-coins';
  b.type = 'button';
  b.textContent = '+100Z (test)';
  b.className = 'test-coins-btn';
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onAdd();
  });
  root.appendChild(b);
  return b;
}
