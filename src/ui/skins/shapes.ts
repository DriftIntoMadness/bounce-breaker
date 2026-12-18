/**
 * Smooth anti-aliased vector particle shapes (stars, hearts, sparks, rings…), drawn into
 * pre-rendered stamps at device resolution when sprites are built, never per frame.
 * Every shape fits a box of `s` device px centred on (cx, cy) and gets a soft glow edge.
 */
import type { Color, ParticleShape } from '../../skins/types';

const TAU = Math.PI * 2;

function starPath(g: CanvasRenderingContext2D, cx: number, cy: number, points: number, rOut: number, rIn: number, rot: number): void {
  g.beginPath();
  for (let k = 0; k < points * 2; k++) {
    const r = k & 1 ? rIn : rOut;
    const a = rot + (k * Math.PI) / points;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (k === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
}

/** Draws `shape` filling a box of `s` px centred on (cx, cy). Smoothing as the context has it (on). */
export function drawShape(g: CanvasRenderingContext2D, shape: ParticleShape, cx: number, cy: number, s: number, color: Color): void {
  const r = s / 2;
  g.fillStyle = color;
  g.strokeStyle = color;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  switch (shape) {
    case 'square': {
      // A soft rounded square.
      const q = r * 0.78;
      const k = q * 0.35;
      g.beginPath();
      g.moveTo(cx - q + k, cy - q);
      g.arcTo(cx + q, cy - q, cx + q, cy + q, k);
      g.arcTo(cx + q, cy + q, cx - q, cy + q, k);
      g.arcTo(cx - q, cy + q, cx - q, cy - q, k);
      g.arcTo(cx - q, cy - q, cx + q, cy - q, k);
      g.closePath();
      g.fill();
      break;
    }
    case 'dot':
    case 'ember': {
      // A round dot with a soft rim (ember: hotter centre).
      const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, color);
      grad.addColorStop(shape === 'ember' ? 0.35 : 0.55, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(cx, cy, r, 0, TAU);
      g.fill();
      break;
    }
    case 'coin':
      g.beginPath();
      g.arc(cx, cy, r * 0.82, 0, TAU);
      g.fill();
      g.globalAlpha = 0.45;
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(cx - r * 0.22, cy - r * 0.22, r * 0.28, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
      break;
    case 'plus':
    case 'cross': {
      g.lineWidth = Math.max(1, s * 0.22);
      const q = r * 0.78;
      g.beginPath();
      if (shape === 'plus') {
        g.moveTo(cx - q, cy);
        g.lineTo(cx + q, cy);
        g.moveTo(cx, cy - q);
        g.lineTo(cx, cy + q);
      } else {
        const d = q * 0.75;
        g.moveTo(cx - d, cy - d);
        g.lineTo(cx + d, cy + d);
        g.moveTo(cx + d, cy - d);
        g.lineTo(cx - d, cy + d);
      }
      g.stroke();
      break;
    }
    case 'star':
      starPath(g, cx, cy, 5, r * 0.98, r * 0.42, -Math.PI / 2);
      g.fill();
      break;
    case 'spark':
      starPath(g, cx, cy, 4, r, r * 0.2, -Math.PI / 2);
      g.fill();
      break;
    case 'diamond':
      g.beginPath();
      g.moveTo(cx, cy - r);
      g.lineTo(cx + r * 0.68, cy);
      g.lineTo(cx, cy + r);
      g.lineTo(cx - r * 0.68, cy);
      g.closePath();
      g.fill();
      break;
    case 'heart': {
      const k = r * 0.95;
      g.beginPath();
      g.moveTo(cx, cy + k * 0.85);
      g.bezierCurveTo(cx - k * 1.25, cy + k * 0.05, cx - k * 0.7, cy - k * 1.0, cx, cy - k * 0.35);
      g.bezierCurveTo(cx + k * 0.7, cy - k * 1.0, cx + k * 1.25, cy + k * 0.05, cx, cy + k * 0.85);
      g.closePath();
      g.fill();
      break;
    }
    case 'ring':
      g.lineWidth = Math.max(1, s * 0.16);
      g.beginPath();
      g.arc(cx, cy, r * 0.78, 0, TAU);
      g.stroke();
      break;
    case 'snow': {
      g.lineWidth = Math.max(1, s * 0.12);
      g.beginPath();
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3 + Math.PI / 2;
        g.moveTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
        g.lineTo(cx - Math.cos(a) * r * 0.9, cy - Math.sin(a) * r * 0.9);
      }
      g.stroke();
      break;
    }
    case 'drop':
      g.beginPath();
      g.moveTo(cx, cy - r);
      g.bezierCurveTo(cx + r * 0.25, cy - r * 0.45, cx + r * 0.75, cy - r * 0.05, cx + r * 0.75, cy + r * 0.3);
      g.arc(cx, cy + r * 0.3, r * 0.75, 0, Math.PI);
      g.bezierCurveTo(cx - r * 0.75, cy - r * 0.05, cx - r * 0.25, cy - r * 0.45, cx, cy - r);
      g.closePath();
      g.fill();
      break;
    case 'note':
      g.beginPath();
      g.ellipse(cx - r * 0.25, cy + r * 0.5, r * 0.42, r * 0.32, -0.4, 0, TAU);
      g.fill();
      g.lineWidth = Math.max(1, s * 0.12);
      g.beginPath();
      g.moveTo(cx + r * 0.12, cy + r * 0.45);
      g.lineTo(cx + r * 0.12, cy - r * 0.9);
      g.quadraticCurveTo(cx + r * 0.55, cy - r * 0.6, cx + r * 0.7, cy - r * 0.2);
      g.stroke();
      break;
    case 'bolt':
      g.beginPath();
      g.moveTo(cx + r * 0.25, cy - r);
      g.lineTo(cx - r * 0.55, cy + r * 0.1);
      g.lineTo(cx - r * 0.02, cy + r * 0.1);
      g.lineTo(cx - r * 0.25, cy + r);
      g.lineTo(cx + r * 0.55, cy - r * 0.15);
      g.lineTo(cx + r * 0.02, cy - r * 0.15);
      g.closePath();
      g.fill();
      break;
    case 'skull': {
      g.beginPath();
      g.arc(cx, cy - r * 0.12, r * 0.72, 0, TAU);
      g.fill();
      g.beginPath();
      g.rect(cx - r * 0.42, cy + r * 0.3, r * 0.84, r * 0.55);
      g.fill();
      // Eyes cut out.
      g.globalCompositeOperation = 'destination-out';
      g.beginPath();
      g.arc(cx - r * 0.3, cy - r * 0.08, r * 0.2, 0, TAU);
      g.moveTo(cx + r * 0.5, cy - r * 0.08);
      g.arc(cx + r * 0.3, cy - r * 0.08, r * 0.2, 0, TAU);
      g.fill();
      g.globalCompositeOperation = 'source-over';
      break;
    }
  }
}
