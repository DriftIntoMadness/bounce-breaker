/**
 * TEMPORARY test button: "+100T" adds 100,000,000,000,000 coins so the owner can try
 * every upgrade. Remove before release: set TEST_COINS_BUTTON to false (or
 * delete this file and its one call in app.ts).
 */
export const TEST_COINS_BUTTON = true;
export const TEST_COINS_AMOUNT = 100_000_000_000_000; // 100 trillion (owner request)

export function addTestCoinsButton(root: HTMLElement, onAdd: () => void): HTMLButtonElement | null {
  if (!TEST_COINS_BUTTON) return null;
  const b = document.createElement('button');
  b.id = 'btn-test-coins';
  b.type = 'button';
  b.textContent = '+100T (test)';
  b.className = 'test-coins-btn';
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onAdd();
  });
  root.appendChild(b);
  return b;
}
