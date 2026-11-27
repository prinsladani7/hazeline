import React, { useEffect, useRef } from 'react';
import type { CelestialState, SkyAtmosphereState } from '../utils/skyTheme';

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

interface CloudPuff {
  dx: number;
  dy: number;
  rx: number;
  ry: number;
  alpha: number;
}

interface CloudCluster {
  xFrac: number;
  yFrac: number;
  scale: number;
  speed: number;
  puffs: CloudPuff[];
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
      radius: 0.7 + seeded(3.9) * 1.5,
      baseAlpha: 0.35 + seeded(5.1) * 0.65,
      twinkleSpeed: 0.7 + seeded(7.3) * 1.9,
      twinklePhase: seeded(9.7) * Math.PI * 2,
      tint: tints[idx % tints.length]!,
      isSparkler: idx % 10 === 0,
      sparkleOffset: seeded(11.3) * 18,
    };
  });
}

function createClouds(count: number): CloudCluster[] {
  return Array.from({ length: count }, (_, idx) => {
    const s = (k: number) => {
      const v = Math.sin((idx + 3) * k * 19.37) * 29432.19;
      return v - Math.floor(v);
    };
    const puffCount = 4 + (idx % 3);
    const puffs: CloudPuff[] = Array.from({ length: puffCount }, (__, pIdx) => ({
      dx: (pIdx - puffCount / 2) * 34 + (s(pIdx + 1) - 0.5) * 18,
      dy: (s(pIdx + 5) - 0.5) * 16,
      rx: 38 + s(pIdx + 9) * 34,
      ry: 20 + s(pIdx + 13) * 16,
      alpha: 0.36 + s(pIdx + 17) * 0.32,
    }));
    return {
      xFrac: s(1.7),
      yFrac: 0.08 + s(2.9) * 0.44,
      scale: 0.75 + s(4.1) * 0.95,
      speed: 0.005 + s(6.3) * 0.009,
      puffs,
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
 * Procedural 3D-lit photorealistic Moon sprite with maria seas, Tycho-like craters,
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

  // Light direction from synodic cycle: 0=New(back), 0.25=FirstQtr(+X right), 0.5=Full(+Z front), 0.75=LastQtr(-X left)
  const theta = moonCycle * Math.PI * 2;
  const lx = Math.sin(theta);
  const ly = -0.1;
  const lz = -Math.cos(theta);

  // Key lunar maria seas & bright craters (normalized disc coords)
  const maria: Array<[number, number, number, number]> = [
    [-0.36, -0.18, 0.34, 0.26], // Oceanus Procellarum
    [-0.08, -0.32, 0.22, 0.16], // Mare Imbrium
    [0.24, -0.22, 0.19, 0.13], // Mare Serenitatis
    [0.34, 0.04, 0.2, 0.14], // Mare Tranquillitatis
    [0.48, -0.08, 0.12, 0.18], // Mare Crisium
    [0.14, 0.24, 0.16, 0.1], // Mare Nectaris
  ];
  const craters: Array<[number, number, number, number]> = [
    [-0.22, 0.52, 0.09, 0.22], // Tycho bright southern crater
    [-0.28, -0.05, 0.075, 0.15], // Copernicus
    [-0.42, 0.08, 0.06, 0.12], // Kepler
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

      // Lunar surface albedo (highlands bright ~0.88, basaltic maria ~0.58)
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

      // Micro-crater rim relief shading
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
      // Soft terminator roll-off + delicate earthshine on unlit side
      const sunlight = dot > 0 ? Math.pow(dot, 0.72) : Math.max(0, 0.06 + dot * 0.05);
      const earthshine = 0.085;
      const limbSoftness = Math.pow(nz, 0.18);
      const lum = Math.min(1, (sunlight + earthshine) * albedo * limbSoftness);

      // Edge anti-aliasing
      const edgeDist = Math.sqrt(d2);
      const alpha = edgeDist > 0.96 ? Math.max(0, (1 - edgeDist) / 0.04) * 255 : 255;

      // Natural warm silver-ivory lunar color temperature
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
  night: ['#020617', '#0a132c', '#132247', '#1e3562'],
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

    const stars = createStarField(150);
    const cloudPool = createClouds(16);
    const rainPool = createRainDrops(70);
    const meteors: MeteorStreak[] = [];

    let cachedMoonSprite: HTMLCanvasElement | null = null;
    let cachedMoonCycle = -1;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let animId = 0;
    let nextMeteorAt = 2.0;
    const startMs = performance.now();
    let prevMs = startMs;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    function getMoonSprite(moonCycle: number): HTMLCanvasElement {
      if (
        !cachedMoonSprite ||
        Math.abs(moonCycle - cachedMoonCycle) > 0.004
      ) {
        cachedMoonSprite = buildMoonSpriteCanvas(moonCycle, 168);
        cachedMoonCycle = moonCycle;
      }
      return cachedMoonSprite;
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

      if (cur.cloudDensity > 0.65) {
        const veilAlpha = (cur.cloudDensity - 0.6) * 0.42;
        ctx.fillStyle =
          cur.phase === 'night' || cur.phase === 'evening'
            ? `rgba(8, 12, 24, ${veilAlpha})`
            : `rgba(148, 163, 184, ${veilAlpha * 0.7})`;
        ctx.fillRect(0, 0, width, height);
      }
    }

    function drawStarsAndMeteors(
      tSec: number,
      dt: number,
      cur: SkyAtmosphereState,
    ) {
      if (!ctx) return;
      if (cur.phase !== 'night' && cur.phase !== 'evening') return;

      const skyClearFactor = Math.max(0.2, 1 - cur.cloudDensity * 0.72);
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
          nextMeteorAt = tSec + 3.6 + Math.random() * 4.4;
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
      const clearVis = Math.max(0.34, 1 - cur.cloudDensity * 0.6);

      if (cur.phase === 'night') {
        // Real East (left) -> South (high center) -> West (right) Moon position
        const arc = Math.max(0.06, Math.min(0.94, cel.moonArcProgress));
        const mx = width * (0.14 + arc * 0.72);
        const my = height * (0.38 - Math.sin(arc * Math.PI) * 0.24);
        const r = Math.min(54, Math.max(34, width * 0.04));

        // Realistic multi-ring atmospheric lunar bloom proportional to illumination
        const illumScale = 0.25 + (cel.moonIlluminationPct / 100) * 0.75;
        const halo = ctx.createRadialGradient(mx, my, r * 0.3, mx, my, r * 4.8);
        halo.addColorStop(0, `rgba(226, 232, 240, ${0.42 * illumScale * clearVis})`);
        halo.addColorStop(0.4, `rgba(147, 197, 253, ${0.15 * illumScale * clearVis})`);
        halo.addColorStop(1, 'rgba(147, 197, 253, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(mx, my, r * 4.8, 0, Math.PI * 2);
        ctx.fill();

        const moonSprite = getMoonSprite(cel.moonCycle);
        ctx.save();
        ctx.globalAlpha = 0.96 * clearVis;
        const spriteDiameter = r * 2.28;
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

      // Realistic Sun positioned along East -> South -> West trajectory
      const arc = Math.max(0.04, Math.min(0.96, cel.sunArcProgress));
      const sx = width * (0.12 + arc * 0.76);
      const sy = height * (0.43 - Math.sin(arc * Math.PI) * 0.29);
      const r =
        cur.phase === 'evening'
          ? Math.min(52, Math.max(32, width * 0.038))
          : Math.min(44, Math.max(28, width * 0.032));

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Wide Rayleigh atmospheric scatter corona
      const outerR = r * 6.8;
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

      // Volumetric solar light shafts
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

      // Subtle optical camera flare orbs toward viewport center
      const cx = width * 0.5;
      const cy = height * 0.52;
      for (const frac of [0.35, 0.62, 1.15]) {
        const fx = sx + (cx - sx) * frac;
        const fy = sy + (cy - sy) * frac;
        const fr = r * (0.28 + frac * 0.25);
        ctx.fillStyle = `rgba(255, 237, 213, ${0.075 * clearVis})`;
        ctx.beginPath();
        ctx.arc(fx, fy, fr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Solar photosphere disc with natural limb darkening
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

    function drawClouds(dt: number, cur: SkyAtmosphereState) {
      if (!ctx) return;
      const activeCount = Math.max(
        2,
        Math.min(cloudPool.length, Math.round(cur.cloudDensity * cloudPool.length)),
      );
      const speedMult = cur.windFactor * (prefersReducedMotion ? 0 : 1);

      for (let i = 0; i < activeCount; i++) {
        const cloud = cloudPool[i]!;
        cloud.xFrac += cloud.speed * speedMult * dt;
        if (cloud.xFrac > 1.25) cloud.xFrac = -0.25;

        const cx = cloud.xFrac * width;
        const cy = cloud.yFrac * height;
        const opacityScale = 0.35 + cur.cloudDensity * 0.52;

        for (const puff of cloud.puffs) {
          const px = cx + puff.dx * cloud.scale;
          const py = cy + puff.dy * cloud.scale;
          const rx = puff.rx * cloud.scale;
          const ry = puff.ry * cloud.scale;

          const grad = ctx.createRadialGradient(px, py - ry * 0.15, rx * 0.12, px, py, rx);
          if (cur.phase === 'night') {
            grad.addColorStop(0, `rgba(148, 163, 184, ${puff.alpha * opacityScale * 0.55})`);
            grad.addColorStop(0.6, `rgba(51, 65, 85, ${puff.alpha * opacityScale * 0.45})`);
            grad.addColorStop(1, 'rgba(30, 41, 59, 0)');
          } else if (cur.phase === 'evening') {
            grad.addColorStop(0, `rgba(253, 186, 116, ${puff.alpha * opacityScale * 0.6})`);
            grad.addColorStop(0.6, `rgba(88, 28, 135, ${puff.alpha * opacityScale * 0.5})`);
            grad.addColorStop(1, 'rgba(30, 27, 75, 0)');
          } else if (cur.phase === 'morning') {
            grad.addColorStop(0, `rgba(255, 251, 235, ${puff.alpha * opacityScale * 0.85})`);
            grad.addColorStop(0.65, `rgba(254, 215, 170, ${puff.alpha * opacityScale * 0.45})`);
            grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          } else {
            grad.addColorStop(0, `rgba(255, 255, 255, ${puff.alpha * opacityScale * 0.9})`);
            grad.addColorStop(0.65, `rgba(224, 242, 254, ${puff.alpha * opacityScale * 0.45})`);
            grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          }

          ctx.save();
          ctx.translate(px, py);
          ctx.scale(1, ry / rx);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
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

      const fogTopY = height * (0.48 - cur.fogIntensity * 0.14);
      const mistGrad = ctx.createLinearGradient(0, fogTopY, 0, height);
      mistGrad.addColorStop(0, `rgba(${fogRgb}, 0)`);
      mistGrad.addColorStop(0.55, `rgba(${fogRgb}, ${cur.fogIntensity * 0.28})`);
      mistGrad.addColorStop(1, `rgba(${fogRgb}, ${cur.fogIntensity * 0.56})`);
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
          g.addColorStop(0, `rgba(${fogRgb}, ${cur.fogIntensity * 0.24})`);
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
        drawClouds(dt, cur);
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
