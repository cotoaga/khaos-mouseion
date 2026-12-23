'use client';

import { useEffect, useRef } from 'react';

// Kurt's 4D double rotation in raw WebGL. Colours are the "hybrid" look: green
// inner cell, blue outer, sand cross edges. The clear colour is --lib-ground.
type Rgb = [number, number, number];
const INNER: Rgb = [0, 0.75, 0.47];
const OUTER: Rgb = [0.1, 0.55, 1];
const CROSS: Rgb = [0.92, 0.6, 0.16];
const POINT: Rgb = [1, 0.85, 0.6];
const GROUND: Rgb = [25 / 255, 26 / 255, 46 / 255];
const DEPTH = 3, GLOW = 1.3, ZOOM = 1.25;

const PROJECT = `
uniform float uA1,uA2,uAsp;uniform mat3 uR;
vec4 clipOf(vec4 p){
  float c1=cos(uA1),s1=sin(uA1),c2=cos(uA2),s2=sin(uA2);
  p=vec4(p.x*c1-p.w*s1,p.y*c2-p.z*s2,p.y*s2+p.z*c2,p.x*s1+p.w*c1);
  vec3 q=uR*(p.xyz*(${DEPTH.toFixed(1)}/(${DEPTH.toFixed(1)}-p.w))*0.55*${ZOOM});
  return vec4(q.x*1.6/uAsp,q.y*1.6,q.z*0.05,q.z+3.8);
}`;
const FACE_VS = `${PROJECT}
attribute vec4 aP;attribute vec3 aC;varying vec3 vC;
void main(){vC=aC;gl_Position=clipOf(aP);}`;
const FACE_FS = `precision highp float;varying vec3 vC;void main(){gl_FragColor=vec4(vC*${GLOW},0.14);}`;
// An edge is a quad: aS.x picks the end, aS.y the side.
const EDGE_VS = `${PROJECT}
attribute vec4 aA,aB;attribute vec2 aS;attribute vec3 aC;varying vec3 vC;varying float vS;
void main(){
  vec4 a=clipOf(aA),b=clipOf(aB);
  vec2 d=(b.xy/b.w-a.xy/a.w)*vec2(uAsp,1.0);d/=max(length(d),0.00001);
  vec4 base=mix(a,b,aS.x);
  vec2 off=vec2(-d.y/uAsp,d.x)*0.006*aS.y;
  gl_Position=base+vec4(off*base.w,0.0,0.0);vC=aC;vS=aS.y;
}`;
const EDGE_FS = `precision highp float;varying vec3 vC;varying float vS;
void main(){float f=1.0-abs(vS);gl_FragColor=vec4(vC*${GLOW}*(0.3+1.5*f*f),0.85);}`;
const POINT_VS = `${PROJECT}
attribute vec4 aP;void main(){gl_Position=clipOf(aP);gl_PointSize=10.0;}`;
const POINT_FS = `precision highp float;void main(){
  float a=smoothstep(0.5,0.1,length(gl_PointCoord-0.5));
  gl_FragColor=vec4(vec3(${POINT})*${GLOW},a*0.9);}`;

function hsl(h: number, s: number, l: number): Rgb {
  const f = (k: number) => l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  return [0, 8, 4].map(k => f((k + h * 12) % 12)) as Rgb;
}

/** Vertex data as triangles. Bit k of a corner's number is its side on axis k. */
function geometry() {
  const corner = (n: number) => [0, 1, 2, 3].map(k => ((n >> k) & 1 ? 1 : -1));
  const faces: number[] = [], edges: number[] = [];
  let pair = 0;
  for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
    const color = hsl(0.37 + 0.05 * pair++, 0.6, 0.55);
    const A = 1 << a, B = 1 << b;
    for (let n = 0; n < 16; n++) {
      if (n & (A | B)) continue;
      for (const c of [n, n | A, n | A | B, n, n | A | B, n | B]) faces.push(...corner(c), ...color);
    }
  }
  for (let n = 0; n < 16; n++) for (const bit of [1, 2, 4, 8]) {
    if (n & bit) continue;
    const color = bit === 8 ? CROSS : n & 8 ? INNER : OUTER;
    for (const side of [[0, 1], [0, -1], [1, -1], [0, 1], [1, -1], [1, 1]])
      edges.push(...corner(n), ...corner(n | bit), ...side, ...color);
  }
  return { faces, edges, points: Array.from({ length: 16 }, (_, n) => corner(n)).flat() };
}

function createScene(gl: WebGLRenderingContext) {
  /** One draw call: program, buffer, and its attributes as [name, size] in buffer order. */
  function layer(vs: string, fs: string, data: number[], attributes: [string, number][], mode: number) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    const stride = attributes.reduce((sum, [, size]) => sum + size, 0);
    const [a1, a2, asp, r] = ['uA1', 'uA2', 'uAsp', 'uR'].map(name => gl.getUniformLocation(program, name));
    return (s: { a1: number; a2: number; rx: number; ry: number }) => {
      const cx = Math.cos(s.rx), sx = Math.sin(s.rx), cy = Math.cos(s.ry), sy = Math.sin(s.ry);
      gl.useProgram(program);
      gl.uniform1f(a1, s.a1);
      gl.uniform1f(a2, s.a2);
      gl.uniform1f(asp, gl.drawingBufferWidth / gl.drawingBufferHeight);
      gl.uniformMatrix3fv(r, false, [cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx]);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      let offset = 0;
      for (const [name, size] of attributes) {
        const at = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride * 4, offset * 4);
        offset += size;
      }
      gl.drawArrays(mode, 0, data.length / stride);
    };
  }
  const { faces, edges, points } = geometry();
  const layers = [
    layer(FACE_VS, FACE_FS, faces, [['aP', 4], ['aC', 3]], gl.TRIANGLES),
    layer(EDGE_VS, EDGE_FS, edges, [['aA', 4], ['aB', 4], ['aS', 2], ['aC', 3]], gl.TRIANGLES),
    layer(POINT_VS, POINT_FS, points, [['aP', 4]], gl.POINTS),
  ];
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.clearColor(...GROUND, 1);
  return layers.every(l => l !== null) ? layers : null;
}

export default function TesseractCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    const layers = gl && createScene(gl);
    if (!layers) {
      canvas.style.display = 'none';
      return;
    }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pose = { a1: 0.4, a2: 0.2, rx: 0.35, ry: 0.55 };
    let onScreen = false, request = 0, last = 0;
    let drag: { x: number; y: number } | null = null;

    function draw() {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(canvas.clientWidth * scale), height = Math.round(canvas.clientHeight * scale);
      if (!width || !height) return;
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      gl!.viewport(0, 0, width, height);
      gl!.clear(gl!.COLOR_BUFFER_BIT);
      layers!.forEach(paint => paint!(pose));
    }
    function frame(now: number) {
      const seconds = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (!drag) {
        pose.a1 += seconds * 0.45;
        pose.a2 += seconds * 0.29;
        pose.ry += seconds * 0.08;
      }
      draw();
      request = requestAnimationFrame(frame);
    }
    /** Runs only while someone can see it move. Otherwise one still frame. */
    function update() {
      cancelAnimationFrame(request);
      last = 0;
      if (onScreen && !document.hidden && !still.matches) request = requestAnimationFrame(frame);
      else draw();
    }
    const down = (e: PointerEvent) => {
      drag = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      pose.ry += (e.clientX - drag.x) * 0.007;
      pose.rx = Math.max(-1.6, Math.min(1.6, pose.rx + (e.clientY - drag.y) * 0.007));
      drag = { x: e.clientX, y: e.clientY };
      if (still.matches) draw();
    };
    const up = () => { drag = null; };

    const seen = new IntersectionObserver(entries => {
      onScreen = entries[entries.length - 1].isIntersecting;
      update();
    });
    const sized = new ResizeObserver(draw);
    for (const observer of [seen, sized]) observer.observe(canvas);
    const off = new AbortController(), { signal } = off;
    document.addEventListener('visibilitychange', update, { signal });
    still.addEventListener('change', update, { signal });
    canvas.addEventListener('pointerdown', down, { signal });
    canvas.addEventListener('pointermove', move, { signal });
    for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, up, { signal });
    return () => {
      cancelAnimationFrame(request);
      for (const observer of [seen, sized]) observer.disconnect();
      off.abort();
    };
  }, []);

  return (
    <canvas ref={ref} role="img"
      aria-label="A tesseract, a four-dimensional cube, turning through itself. Drag to rotate." />
  );
}
