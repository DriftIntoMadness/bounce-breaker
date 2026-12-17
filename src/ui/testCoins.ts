/**
 * TEMPORARY test button: "+1B" adds 1,000,000,000 coins so the owner can try
 * every upgrade. Remove before release: set TEST_COINS_BUTTON to false (or
 * delete this file and its one call in app.ts).
 */
export const TEST_COINS_BUTTON = true;
export const TEST_COINS_AMOUNT = 1_000_000_000;

export function addTestCoinsButton(root: HTMLElement, onAdd: () => void): HTMLButtonElement | null {
  if (!TEST_COINS_BUTTON) return null;
  const b = document.createElement('button');
  b.id = 'btn-test-coins';
  b.type = 'button';
  b.textContent = '+1B (test)';
  b.className = 'test-coins-btn';
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onAdd();
  });
  root.appendChild(b);
  return b;
}
