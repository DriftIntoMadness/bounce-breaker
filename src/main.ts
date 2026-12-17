import { startApp } from './ui/app';

declare const __BUILD_TIME__: string;

// Entry point: the canvas draws the picture and balls; the HTML in #ui holds
// the HUD and the screens (tree, pause, settings). See src/ui/app.ts.
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
void startApp(canvas, ui, __BUILD_TIME__.slice(0, 16).replace('T', ' '));
