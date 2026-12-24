'use client';

import { useEffect, useRef } from 'react';
import type { Face, Tetra } from '@/lib/taxonomy';

type V3 = [number, number, number];

const VERTICES: V3[] = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
const FACES: { face: Face; corners: number[]; color: string }[] = [
  { face: 'business', corners: [0, 1, 2], color: '#EB9929' },
  { face: 'delivery', corners: [0, 3, 1], color: '#00A86B' },
  { face: 'design', corners: [0, 2, 3], color: '#00D4FF' },
  { face: 'complexity', corners: [1, 3, 2], color: '#FAFBFB' },
];
const EYE = 5; // distance of the viewer, in the units of the vertices

function draw(canvas: HTMLCanvasElement, shares: Tetra, points: Tetra, t: number) {
  const dpr = window.devicePixelRatio || 1;
  const size = canvas.clientWidth;
  if (canvas.width !== Math.round(size * dpr)) canvas.width = canvas.height = Math.round(size * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const turn = (t * Math.PI * 2) / 16, nod = 0.35 + 0.15 * Math.sin(t * 0.5);
  const corner = VERTICES.map(([x, y, z]): V3 => {
    const x1 = x * Math.cos(turn) + z * Math.sin(turn), z1 = z * Math.cos(turn) - x * Math.sin(turn);
    return [x1, y * Math.cos(nod) - z1 * Math.sin(nod), y * Math.sin(nod) + z1 * Math.cos(nod)];
  });
  const project = ([x, y, z]: V3): [number, number] => {
    const scale = (size * 0.26 * EYE) / (EYE - z);
    return [size / 2 + x * scale, size / 2 - y * scale];
  };

  const faces = FACES.map(face => ({
    ...face,
    center: [0, 1, 2].map(axis => face.corners.reduce((sum, i) => sum + corner[i][axis], 0) / 3) as V3,
  })).sort((a, b) => a.center[2] - b.center[2]); // painter's order: back to front

  ctx.font = `12px ${getComputedStyle(canvas).fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'bevel';
  for (const { face, corners, color, center } of faces) {
    ctx.beginPath();
    for (const i of corners) ctx.lineTo(...project(corner[i]));
    ctx.closePath();
    // Brightness is strength, not share: one point is faint, four or more are full.
    ctx.globalAlpha = 0.05 + 0.8 * Math.min(1, points[face] / 4);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#FAFBFB';
    ctx.stroke();
    // Named while it looks at the viewer; edge-on it could not hold the word.
    if (shares[face] > 0 && center[2] / Math.hypot(...center) > 0.25) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#191A2E';
      ctx.fillText(face, ...project(center));
    }
  }
  ctx.globalAlpha = 1;
}

/** The four faces of a book, turning; still under reduced motion. The legend says it in figures. */
export function Tetrahedron({ shares, points, said }: { shares: Tetra; points: Tetra; said: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const run = (ms: number) => {
      draw(canvas, shares, points, still.matches ? 1 : ms / 1000);
      if (!still.matches) frame = requestAnimationFrame(run);
    };
    const restart = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(run);
    };
    // A resize clears nothing by itself, but a standing figure has to be drawn again.
    const observer = new ResizeObserver(restart);
    observer.observe(canvas);
    still.addEventListener('change', restart);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      still.removeEventListener('change', restart);
    };
  }, [shares, points]);

  return (
    <div>
      <canvas ref={canvasRef} className="mono" aria-hidden="true" />
      <ul className="legend mono">
        {FACES.map(({ face, color }) => (
          <li key={face}>
            <i style={{ background: color }} />
            <span>{face}</span>
            <b><i style={{ width: `${shares[face] * 100}%`, background: color }} /></b>
            <span>{Math.round(shares[face] * 100)} % · {points[face]}</span>
          </li>
        ))}
      </ul>
      <p className="mono">{said}</p>
    </div>
  );
}
