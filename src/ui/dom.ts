import type { Rect } from './layout';

/** Creates an element with a class name (and text), appended to `parent`. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  parent: HTMLElement | null,
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

/** A <button type="button"> that calls `onPress` on click. */
export function button(className: string, parent: HTMLElement, text: string, onPress: () => void): HTMLButtonElement {
  const b = el('button', className, parent, text);
  b.type = 'button';
  b.addEventListener('click', (e) => {
    e.preventDefault();
    onPress();
  });
  return b;
}

/** Positions an absolutely positioned element at a CSS-px rect. */
export function place(e: HTMLElement, r: Rect): void {
  const s = e.style;
  s.left = `${r.x}px`;
  s.top = `${r.y}px`;
  s.width = `${r.w}px`;
  s.height = `${r.h}px`;
}

/** Sets textContent only when it changed (avoids DOM work every frame). */
export function setText(e: HTMLElement, text: string): void {
  if (e.textContent !== text) e.textContent = text;
}

export function show(e: HTMLElement, visible: boolean): void {
  if (e.hidden === visible) e.hidden = !visible;
}
