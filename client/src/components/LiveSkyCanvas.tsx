import React, { useEffect, useRef } from 'react';
import type {
  CelestialState,
  SkyAtmosphereState,
  TimeOfDayPhase,
} from '../utils/skyTheme';

interface LiveSkyCanvasProps {
  atmosphere: SkyAtmosphereState;
  celestial: CelestialState;
}

interface StarNode {
  xFrac: number;
  yFrac: number;
  radius: number;
  baseAlpha: number;
  twinkleSpeed: number;
  twinklePhase: number;
  tint: string;
  isSparkler: boolean;
  sparkleOffset: number;
}

interface MeteorStreak {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  life: number;
  maxLife: number;
}

interface RainDrop {
  xFrac: number;
  yFrac: number;
  speed: number;
  len: number;
}

function createStarField(count: number): StarNode[] {
  const tints = ['#ffffff', '#e0f2fe', '#fef3c7', '#dbeafe'];
  return Array.from({ length: count }, (_, idx) => {
    const seeded = (n: number) => {
      const s = Math.sin((idx + 1) * n * 12.9898) * 43758.5453;
      return s - Math.floor(s);
    };
    return {
      xFrac: seeded(1.3),
      yFrac: seeded(2.7) * 0.72,
      radius: 0.7 + seeded(3.9) * 1.4,
      baseAlpha: 0.35 + seeded(5.1) * 0.65,
      twinkleSpeed: 0.7 + seeded(7.3) * 1.9,
      twinklePhase: seeded(9.7) * Math.PI * 2,
      tint: tints[idx % tints.length]!,
      isSparkler: idx % 10 === 0,
      sparkleOffset: seeded(11.3) * 18,
    };
  });
}

function createRainDrops(count: number): RainDrop[] {
  return Array.from({ length: count }, (_, idx) => {
    const s = (k: number) => {
      const v = Math.sin((idx + 7) * k * 7.13) * 15823.7;
      return v - Math.floor(v);
    };
    return {
      xFrac: s(1.1),
      yFrac: s(2.3),
      speed: 0.65 + s(3.7) * 0.45,
      len: 12 + s(5.9) * 14,
    };
  });
}

/**
 * Tileable multi-octave fractal Brownian motion (fBm) value noise
 * to synthesize realistic billowy stratocumulus clouds along the top canopy.
 */
function tileHash(ix: number, iy: number, periodX: number): number {
  const px = ((ix % periodX) + periodX) % periodX;
  const h = Math.sin(px * 127.1 + iy * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

function smoothNoise(x: number, y: number, periodX: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = tileHash(ix, iy, periodX);
  const b = tileHash(ix + 1, iy, periodX);
  const c = tileHash(ix, iy + 1, periodX);
  const d = tileHash(ix + 1, iy + 1, periodX);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function buildCloudCanopyCanvas(
  phase: TimeOfDayPhase,
  w = 640,
  h = 210,
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (!octx) return off;

  const img = octx.createImageData(w, h);
  const data = img.data;

  // Color stops: lit highlight ridge vs shadowed cloud underside matched to sky phase
  const palette =
    phase === 'night'
      ? { hi: [190, 206, 232], lo: [26, 36, 68] }
      : phase === 'evening'
        ? { hi: [253, 186, 136], lo: [54, 24, 78] }
        : phase === 'morning'
          ? { hi: [255, 247, 234], lo: [147, 174, 214] }
          : { hi: [255, 255, 255], lo: [148, 189, 226] };

  for (let py = 0; py < h; py++) {
    const vFrac = py / h;
    // Dense near top edge, wispy tapering toward bottom border (leaving a clean arch over Moon!)
    const verticalEnvelope = Math.max(0, Math.pow(1 - vFrac, 1.38));

    for (let px = 0; px < w; px++) {
      const u = (px / w) * 6;
      const v = (py / h) * 3.4;

      // 4-octave periodic fBm noise (loops seamlessly horizontally across w)
      const n1 = smoothNoise(u, v, 6);
      const n2 = smoothNoise(u * 2, v * 2, 12);
      const n3 = smoothNoise(u * 4, v * 4, 24);
      const n4 = smoothNoise(u * 8, v * 8, 48);
      const fbm = n1 * 0.52 + n2 * 0.27 + n3 * 0.14 + n4 * 0.07;

      const density = Math.max(0, Math.min(1, (fbm - 0.32) * 2.15 * verticalEnvelope));
      // Cloud illumination gradient: higher noise ridges catch silver moon/sunlight
      const ridgeShade = smoothNoise(u * 2 + 0.15, v * 2 - 0.25, 12);
      const lit = Math.max(0, Math.min(1, (fbm * 0.6 + ridgeShade * 0.4 - 0.35) * 2.2));

      const rCol = palette.lo[0]! + (palette.hi[0]! - palette.lo[0]!) * lit;
      const gCol = palette.lo[1]! + (palette.hi[1]! - palette.lo[1]!) * lit;
      const bCol = palette.lo[2]! + (palette.hi[2]! - palette.lo[2]!) * lit;

      const idx = (py * w + px) * 4;
      data[idx] = Math.round(rCol);
      data[idx + 1] = Math.round(gCol);
      data[idx + 2] = Math.round(bCol);
      data[idx + 3] = Math.round(density * 235);
    }
  }

  octx.putImageData(img, 0, 0);
  return off;
}

/**
 * Procedural 3D-lit photorealistic Moon sprite with maria seas, craters,
 * terminator shadow shading matching `moonCycle` (Half <-> Full <-> Half), and earthshine.
 */
function buildMoonSpriteCanvas(moonCycle: number, size = 160): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return off;

  const img = octx.createImageData(size, size);
  const data = img.data;
  const half = size / 2;
  const r = size * 0.44;

  const theta = moonCycle * Math.PI * 2;
  const lx = Math.sin(theta);
  const ly = -0.1;
  const lz = -Math.cos(theta);

  const maria: Array<[number, number, number, number]> = [
    [-0.36, -0.18, 0.34, 0.26],
    [-0.08, -0.32, 0.22, 0.16],
    [0.24, -0.22, 0.19, 0.13],
    [0.34, 0.04, 0.2, 0.14],
    [0.48, -0.08, 0.12, 0.18],
    [0.14, 0.24, 0.16, 0.1],
  ];
  const craters: Array<[number, number, number, number]> = [
    [-0.22, 0.52, 0.09, 0.22],
    [-0.28, -0.05, 0.075, 0.15],
    [-0.42, 0.08, 0.06, 0.12],
    [0.12, -0.08, 0.065, -0.08],
    [0.28, 0.32, 0.08, -0.07],
    [-0.04, 0.28, 0.07, 0.09],
  ];

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const dx = (px - half) / r;
      const dy = (py - half) / r;
      const d2 = dx * dx + dy * dy;
      const idx = (py * size + px) * 4;

      if (d2 > 1.0) {
        data[idx + 3] = 0;
        continue;
      }

      const nz = Math.sqrt(Math.max(0, 1 - d2));
      const nx = dx;
      const ny = dy;

      let albedo =
        0.84 +
        0.04 * Math.sin(nx * 19 + ny * 11) +
        0.03 * Math.cos(nx * 37 - ny * 29);

      for (const [mx, my, mr, depth] of maria) {
        const md = Math.hypot((nx - mx) * 0.95, (ny - my) * 1.05);
        if (md < mr) {
          const w = 1 - md / mr;
          albedo -= depth * (0.65 + 0.35 * Math.sin(nx * 25 + ny * 17)) * w;
        }
      }

      let reliefNx = nx;
      let reliefNy = ny;
      for (const [cx, cy, cr, bright] of craters) {
        const cdx = nx - cx;
        const cdy = ny - cy;
        const cd = Math.hypot(cdx, cdy);
        if (cd < cr * 1.4 && cd > 0.0001) {
          const ring = Math.exp(-Math.pow((cd - cr * 0.72) / (cr * 0.28), 2));
          albedo += bright * ring;
          reliefNx += (cdx / cd) * 0.18 * ring;
          reliefNy += (cdy / cd) * 0.18 * ring;
        }
      }

      const nLen = Math.hypot(reliefNx, reliefNy, nz) || 1;
      const dot = (reliefNx * lx + reliefNy * ly + nz * lz) / nLen;
      const sunlight = dot > 0 ? Math.pow(dot, 0.72) : Math.max(0, 0.06 + dot * 0.05);
      const earthshine = 0.085;
      const limbSoftness = Math.pow(nz, 0.18);
      const lum = Math.min(1, (sunlight + earthshine) * albedo * limbSoftness);

      const edgeDist = Math.sqrt(d2);
      const alpha = edgeDist > 0.96 ? Math.max(0, (1 - edgeDist) / 0.04) * 255 : 255;

      data[idx] = Math.round(Math.min(255, lum * 252));
      data[idx + 1] = Math.round(Math.min(255, lum * 249));
      data[idx + 2] = Math.round(Math.min(255, lum * 240));
      data[idx + 3] = Math.round(alpha);
    }
  }

  octx.putImageData(img, 0, 0);
  return off;
}

const SKY_PALETTES = {
  morning: ['#2563eb', '#60a5fa', '#fde68a', '#fdba74'],
  afternoon: ['#0284c7', '#38bdf8', '#bae6fd', '#f0f9ff'],
  evening: ['#1e1b4b', '#581c87', '#c2410c', '#fb923c'],
  night: ['#111834', '#1d274b', '#222d54', '#162040'],
} as const;

export const LiveSkyCanvas: React.FC<LiveSkyCanvasProps> = ({
  atmosphere,
  celestial,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const atmoRef = useRef(atmosphere);
  const celestialRef = useRef(celestial);
  atmoRef.current = atmosphere;
  celestialRef.current = celestial;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars = createStarField(140);
    const rainPool = createRainDrops(70);
    const meteors: MeteorStreak[] = [];

    let cachedMoonSprite: HTMLCanvasElement | null = null;
    let cachedMoonCycle = -1;

    const cloudSprites: Partial<Record<TimeOfDayPhase, HTMLCanvasElement>> = {};

    let width = window.innerWidth;
    let height = window.innerHeight;
    let animId = 0;
    let nextMeteorAt = 2.4;
    let cloudScroll = 0;
    const startMs = performance.now();
    let prevMs = startMs;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    function getMoonSprite(moonCycle: number): HTMLCanvasElement {
      if (!cachedMoonSprite || Math.abs(moonCycle - cachedMoonCycle) > 0.004) {
        cachedMoonSprite = buildMoonSpriteCanvas(moonCycle, 168);
        cachedMoonCycle = moonCycle;
      }
      return cachedMoonSprite;
    }

    function getCloudCanopy(phase: TimeOfDayPhase): HTMLCanvasElement {
      if (!cloudSprites[phase]) {
        cloudSprites[phase] = buildCloudCanopyCanvas(phase, 640, 210);
      }
      return cloudSprites[phase]!;
    }

    function resizeCanvas() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    function drawBackground(cur: SkyAtmosphereState) {
      if (!ctx) return;
      const [c0, c1, c2, c3] = SKY_PALETTES[cur.phase];
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, c0);
      grad.addColorStop(0.36, c1);
      grad.addColorStop(0.72, c2);
      grad.addColorStop(1, c3);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Soft horizon atmospheric glow beneath temperature hero (matches reference image)
      if (cur.phase === 'night' || cur.phase === 'evening') {
        const midX = width * 0.56;
        const midY = height * 0.45;
        const horizonGlow = ctx.createRadialGradient(midX, midY, 10, midX, midY, width * 0.26);
        horizonGlow.addColorStop(0, 'rgba(203, 213, 225, 0.16)');
        horizonGlow.addColorStop(0.5, 'rgba(148, 163, 184, 0.06)');
        horizonGlow.addColorStop(1, 'rgba(148, 163, 184, 0)');
        ctx.fillStyle = horizonGlow;
        ctx.beginPath();
        ctx.ellipse(midX, midY, width * 0.28, 38, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function drawStarsAndMeteors(
      tSec: number,
      dt: number,
      cur: SkyAtmosphereState,
    ) {
      if (!ctx) return;
      if (cur.phase !== 'night' && cur.phase !== 'evening') return;

      const skyClearFactor = Math.max(0.22, 1 - cur.cloudDensity * 0.72);
      const phaseVisibility = cur.phase === 'night' ? 1 : 0.48;
      const globalStarVis = skyClearFactor * phaseVisibility;

      for (const star of stars) {
        const sx = star.xFrac * width;
        const sy =
          cur.phase === 'evening'
            ? star.yFrac * height * 0.65
            : star.yFrac * height;
        const twinkle =
          0.55 + 0.45 * Math.sin(tSec * star.twinkleSpeed + star.twinklePhase);
        const alpha = star.baseAlpha * twinkle * globalStarVis;

        ctx.fillStyle = star.tint;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(sx, sy, star.radius, 0, Math.PI * 2);
        ctx.fill();

        if (star.isSparkler) {
          const cycle = (tSec + star.sparkleOffset) % 9;
          if (cycle < 2.2) {
            const burst = Math.sin((cycle / 2.2) * Math.PI);
            const flareLen = 5 + burst * 9;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.1;
            ctx.globalAlpha = burst * 0.85 * globalStarVis;
            ctx.beginPath();
            ctx.moveTo(sx - flareLen, sy);
            ctx.lineTo(sx + flareLen, sy);
            ctx.moveTo(sx, sy - flareLen);
            ctx.lineTo(sx, sy + flareLen);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;

      if (cur.phase === 'night' && cur.cloudDensity < 0.85 && !prefersReducedMotion) {
        if (tSec >= nextMeteorAt) {
          nextMeteorAt = tSec + 4.2 + Math.random() * 5.0;
          meteors.push({
            x: width * (0.15 + Math.random() * 0.65),
            y: height * (0.04 + Math.random() * 0.22),
            vx: (Math.random() > 0.35 ? 1 : -1) * (420 + Math.random() * 240),
            vy: 170 + Math.random() * 140,
            length: 90 + Math.random() * 70,
            life: 0,
            maxLife: 0.75 + Math.random() * 0.4,
          });
        }

        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i]!;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          m.life += dt;
          if (m.life >= m.maxLife) {
            meteors.splice(i, 1);
            continue;
          }
          const progress = m.life / m.maxLife;
          const alpha = Math.sin(progress * Math.PI) * Math.max(0.45, skyClearFactor);
          const norm = Math.hypot(m.vx, m.vy) || 1;
          const tailX = m.x - (m.vx / norm) * m.length;
          const tailY = m.y - (m.vy / norm) * m.length;

          const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
          grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
          grad.addColorStop(0.35, `rgba(186, 230, 253, ${alpha * 0.65})`);
          grad.addColorStop(1, 'rgba(186, 230, 253, 0)');

          ctx.strokeStyle = grad;
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function drawCelestialBody(
      tSec: number,
      cur: SkyAtmosphereState,
      cel: CelestialState,
    ) {
      if (!ctx) return;
      const clearVis = Math.max(0.42, 1 - cur.cloudDensity * 0.45);

      if (cur.phase === 'night') {
        // Moon poised below top cloud bank & sweeping East -> South -> West across sky
        const arc = Math.max(0.08, Math.min(0.92, cel.moonArcProgress));
        const mx = width * (0.28 + arc * 0.44);
        const my = Math.max(122, height * (0.22 - Math.sin(arc * Math.PI) * 0.06));
        const r = Math.min(34, Math.max(24, width * 0.028));

        const illumScale = 0.25 + (cel.moonIlluminationPct / 100) * 0.75;
        const halo = ctx.createRadialGradient(mx, my, r * 0.25, mx, my, r * 4.5);
        halo.addColorStop(0, `rgba(226, 232, 240, ${0.44 * illumScale * clearVis})`);
        halo.addColorStop(0.45, `rgba(147, 197, 253, ${0.14 * illumScale * clearVis})`);
        halo.addColorStop(1, 'rgba(147, 197, 253, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(mx, my, r * 4.5, 0, Math.PI * 2);
        ctx.fill();

        const moonSprite = getMoonSprite(cel.moonCycle);
        ctx.save();
        ctx.globalAlpha = 0.98 * clearVis;
        const spriteDiameter = r * 2.3;
        ctx.drawImage(
          moonSprite,
          mx - spriteDiameter / 2,
          my - spriteDiameter / 2,
          spriteDiameter,
          spriteDiameter,
        );
        ctx.restore();
        return;
      }

      // Realistic Volumetric Corona Sun along East -> South -> West path
      const arc = Math.max(0.05, Math.min(0.95, cel.sunArcProgress));
      const sx = width * (0.14 + arc * 0.72);
      const sy = height * (0.38 - Math.sin(arc * Math.PI) * 0.23);
      const r =
        cur.phase === 'evening'
          ? Math.min(48, Math.max(30, width * 0.036))
          : Math.min(42, Math.max(26, width * 0.03));

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const outerR = r * 6.5;
      const scatter = ctx.createRadialGradient(sx, sy, r * 0.2, sx, sy, outerR);
      if (cur.phase === 'evening') {
        scatter.addColorStop(0, `rgba(255, 214, 153, ${0.62 * clearVis})`);
        scatter.addColorStop(0.35, `rgba(249, 115, 22, ${0.34 * clearVis})`);
        scatter.addColorStop(1, 'rgba(234, 88, 12, 0)');
      } else if (cur.phase === 'morning') {
        scatter.addColorStop(0, `rgba(255, 243, 196, ${0.58 * clearVis})`);
        scatter.addColorStop(0.4, `rgba(251, 191, 36, ${0.26 * clearVis})`);
        scatter.addColorStop(1, 'rgba(251, 191, 36, 0)');
      } else {
        scatter.addColorStop(0, `rgba(255, 255, 240, ${0.58 * clearVis})`);
        scatter.addColorStop(0.4, `rgba(253, 224, 71, ${0.24 * clearVis})`);
        scatter.addColorStop(1, 'rgba(253, 224, 71, 0)');
      }
      ctx.fillStyle = scatter;
      ctx.beginPath();
      ctx.arc(sx, sy, outerR, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(tSec * 0.03);
      ctx.globalAlpha = (cur.phase === 'evening' ? 0.16 : 0.18) * clearVis;
      for (let k = 0; k < 12; k++) {
        ctx.rotate((Math.PI * 2) / 12);
        const rayGrad = ctx.createLinearGradient(0, r * 0.8, 0, r * 4.4);
        rayGrad.addColorStop(
          0,
          cur.phase === 'evening' ? 'rgba(253, 186, 116, 0.7)' : 'rgba(254, 249, 195, 0.7)',
        );
        rayGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(-3, r * 0.9);
        ctx.lineTo(3, r * 0.9);
        ctx.lineTo(18, r * 4.4);
        ctx.lineTo(-18, r * 4.4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();

      const core = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
      if (cur.phase === 'evening') {
        core.addColorStop(0, '#ffffff');
        core.addColorStop(0.55, '#fed7aa');
        core.addColorStop(0.86, '#fb923c');
        core.addColorStop(1, 'rgba(234, 88, 12, 0.85)');
      } else {
        core.addColorStop(0, '#ffffff');
        core.addColorStop(0.62, '#fef9c3');
        core.addColorStop(0.88, '#fde047');
        core.addColorStop(1, 'rgba(245, 158, 11, 0.85)');
      }
      ctx.save();
      ctx.globalAlpha = Math.min(1, 0.95 * clearVis + 0.12);
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawTexturedCanopyClouds(dt: number, cur: SkyAtmosphereState) {
      if (!ctx) return;
      if (!prefersReducedMotion) {
        cloudScroll = (cloudScroll + dt * 11 * cur.windFactor) % 640;
      }

      const canopy = getCloudCanopy(cur.phase);
      const canopyH = Math.max(195, Math.min(280, height * 0.34));
      const tileW = Math.max(540, width * 0.65);
      const shiftPx = (cloudScroll / 640) * tileW;
      const alpha = Math.max(0.24, Math.min(0.96, 0.2 + cur.cloudDensity * 0.85));

      ctx.save();
      ctx.globalAlpha = alpha;
      for (let x = -tileW + shiftPx; x < width + tileW; x += tileW) {
        ctx.drawImage(canopy, x, 0, tileW, canopyH);
      }

      // Second offset subtle cloud deck if cloudDensity is medium/high
      if (cur.cloudDensity >= 0.4) {
        ctx.globalAlpha = alpha * 0.55;
        const shift2 = ((cloudScroll * 1.45) % 640 / 640) * tileW;
        for (let x = -tileW - shift2; x < width + tileW; x += tileW) {
          ctx.drawImage(canopy, x, canopyH * 0.18, tileW, canopyH * 0.8);
        }
      }
      ctx.restore();
    }

    function drawRain(dt: number, cur: SkyAtmosphereState) {
      if (!ctx || !cur.isRaining) return;
      ctx.strokeStyle =
        cur.phase === 'night' || cur.phase === 'evening'
          ? 'rgba(186, 230, 253, 0.35)'
          : 'rgba(255, 255, 255, 0.48)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (const drop of rainPool) {
        if (!prefersReducedMotion) {
          drop.yFrac += drop.speed * dt;
          drop.xFrac -= 0.08 * dt;
          if (drop.yFrac > 1.05) {
            drop.yFrac = -0.05;
            drop.xFrac = Math.random();
          }
          if (drop.xFrac < -0.05) drop.xFrac = 1.05;
        }
        const rx = drop.xFrac * width;
        const ry = drop.yFrac * height;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 3, ry + drop.len);
      }
      ctx.stroke();
    }

    function drawWinterFog(tSec: number, cur: SkyAtmosphereState) {
      if (!ctx || cur.fogIntensity <= 0.05) return;

      const fogRgb =
        cur.phase === 'night'
          ? '186, 210, 240'
          : cur.phase === 'evening'
            ? '226, 200, 220'
            : cur.phase === 'morning'
              ? '255, 245, 230'
              : '241, 245, 249';

      const fogTopY = height * (0.5 - cur.fogIntensity * 0.12);
      const mistGrad = ctx.createLinearGradient(0, fogTopY, 0, height);
      mistGrad.addColorStop(0, `rgba(${fogRgb}, 0)`);
      mistGrad.addColorStop(0.55, `rgba(${fogRgb}, ${cur.fogIntensity * 0.25})`);
      mistGrad.addColorStop(1, `rgba(${fogRgb}, ${cur.fogIntensity * 0.5})`);
      ctx.fillStyle = mistGrad;
      ctx.fillRect(0, fogTopY, width, height - fogTopY);

      for (let layer = 0; layer < 3; layer++) {
        const yBase = height * (0.64 + layer * 0.12);
        const drift = prefersReducedMotion ? 0 : tSec * (14 + layer * 8) * cur.windFactor;
        const blobWidth = width * 0.55;
        for (let seg = -1; seg <= 2; seg++) {
          const bx = ((seg * blobWidth + drift) % (width + blobWidth)) - blobWidth * 0.5;
          const by = yBase + Math.sin(tSec * 0.4 + seg + layer) * 14;
          const g = ctx.createRadialGradient(bx, by, 20, bx, by, blobWidth * 0.6);
          g.addColorStop(0, `rgba(${fogRgb}, ${cur.fogIntensity * 0.22})`);
          g.addColorStop(1, `rgba(${fogRgb}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(bx, by, blobWidth * 0.6, 85 + layer * 25, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    function renderFrame(nowMs: number) {
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000));
      prevMs = nowMs;
      const tSec = (nowMs - startMs) / 1000;
      const cur = atmoRef.current;
      const cel = celestialRef.current;

      if (!document.hidden) {
        drawBackground(cur);
        drawStarsAndMeteors(tSec, dt, cur);
        drawCelestialBody(tSec, cur, cel);
        drawTexturedCanopyClouds(dt, cur);
        drawRain(dt, cur);
        drawWinterFog(tSec, cur);
      }

      if (!prefersReducedMotion) {
        animId = window.requestAnimationFrame(renderFrame);
      }
    }

    animId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="live-sky-canvas"
      aria-hidden="true"
    />
  );
};
