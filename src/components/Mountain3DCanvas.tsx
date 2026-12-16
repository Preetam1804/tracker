"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Person } from "@/lib/types";

export type CameraFocus = "overview" | "preetam" | "rahitya" | "summit";

interface Mountain3DCanvasProps {
  preetamAltitude: number;
  rahityaAltitude: number;
  cameraFocus: CameraFocus;
  zoomDeltaSignal: { seq: number; delta: number };
  scrollProgressRef: React.MutableRefObject<number>;
  onSelectClimber?: (person: Person) => void;
}

function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);

  const a = hash2(xi, zi);
  const b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1);
  const d = hash2(xi + 1, zi + 1);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function sharpRidges(x: number, z: number): number {
  let sum = 0;
  let amp = 0.52;
  let freq = 0.095;
  let weight = 1;
  for (let i = 0; i < 6; i += 1) {
    const n = valueNoise(x * freq + 23.7, z * freq - 14.2);
    let signal = 1 - Math.abs(n * 2 - 1);
    signal = signal * signal * weight;
    weight = Math.max(0.15, Math.min(1, signal * 1.8));
    sum += signal * amp;
    freq *= 2.12;
    amp *= 0.5;
  }
  return sum;
}

function getTrailXZ(person: Person, t: number): { x: number; z: number } {
  const clamped = Math.max(0, Math.min(1, t));
  const side = person === "preetam" ? -1 : 1;

  const baseZ = 31 * (1 - clamped) + (person === "preetam" ? 0.8 : -0.8) * (1 - clamped);
  const shoulderArc =
    side * (2.8 * (1 - clamped) + 15.5 * Math.sin(clamped * Math.PI * 0.92));

  const envelope = Math.sin(clamped * Math.PI);
  const switchbackX = side * Math.sin(clamped * Math.PI * 7) * 2.55 * envelope;
  const switchbackZ = Math.cos(clamped * Math.PI * 7) * 0.85 * envelope;

  return {
    x: shoulderArc + switchbackX,
    z: baseZ + switchbackZ,
  };
}

const TRAIL_SAMPLES: Array<{ x: number; z: number }> = [];
for (const p of ["preetam", "rahitya"] as const) {
  for (let i = 0; i <= 80; i += 1) {
    TRAIL_SAMPLES.push(getTrailXZ(p, i / 80));
  }
}

function baseMountainHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const angle = Math.atan2(z, x);

  // Central Summit Mountain
  const conePeak = Math.max(0, 32.5 - dist * 0.82);
  const spirePeak = 13.5 * Math.exp(-(dist * dist) / 115);

  const areteBoost =
    (Math.pow(Math.abs(Math.cos(angle * 2.5 + 0.45)), 1.6) * 5.8 +
      Math.pow(Math.abs(Math.sin(angle * 1.5 - 0.3)), 2.0) * 3.5) *
    Math.exp(-dist / 36) *
    Math.min(1, dist / 6);

  const leftRidge =
    7.8 *
    Math.exp(-(((x + 13) * (x + 13)) / 150 + ((z - 11) * (z - 11)) / 210));
  const rightRidge =
    7.8 *
    Math.exp(-(((x - 13) * (x - 13)) / 150 + ((z - 11) * (z - 11)) / 210));

  // Surrounding distant 360 alpine mountain range ring (radius 60-105)
  const ringFactor = Math.exp(-Math.pow((dist - 78) / 22, 2));
  const ringPeaks =
    ringFactor *
    (11 +
      13 * Math.pow(Math.abs(Math.sin(angle * 3.0 + 0.7)), 1.4) +
      9 * sharpRidges(x * 0.55, z * 0.55));

  // Valley glacial lake basin on the south-east/south-west foreground (leaving Base Camp dry)
  const lakeDist = Math.hypot(x - 28, z - 44);
  const lakeDip = -3.4 * Math.exp(-(lakeDist * lakeDist) / 260);
  const lakeDist2 = Math.hypot(x + 31, z - 41);
  const lakeDip2 = -2.8 * Math.exp(-(lakeDist2 * lakeDist2) / 220);

  // Gentle Base Camp clearing at (0, 32)
  const campDist = Math.hypot(x, z - 32);
  const campFlatten = 1 - 0.78 * Math.exp(-(campDist * campDist) / 68);

  const crags =
    (sharpRidges(x, z) - 0.28) * 8.2 * Math.min(1, dist / 12 + 0.35);

  const raw =
    (conePeak * 0.62 + spirePeak + areteBoost + leftRidge + rightRidge + crags) *
      campFlatten +
    ringPeaks +
    lakeDip +
    lakeDip2;

  return Math.max(-1.6, raw);
}

export function terrainHeight(x: number, z: number): number {
  const h = baseMountainHeight(x, z);
  let minD2 = 999;
  for (let i = 0; i < TRAIL_SAMPLES.length; i += 2) {
    const s = TRAIL_SAMPLES[i];
    const d2 = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z);
    if (d2 < minD2) minD2 = d2;
  }
  if (minD2 < 2.2) {
    const blend = Math.exp(-minD2 * 1.4) * 0.35;
    const avg =
      (baseMountainHeight(x + 0.9, z) +
        baseMountainHeight(x - 0.9, z) +
        baseMountainHeight(x, z + 0.9) +
        baseMountainHeight(x, z - 0.9)) *
      0.25;
    return h * (1 - blend) + avg * blend;
  }
  return h;
}

function getTrailPoint(person: Person, t: number): THREE.Vector3 {
  const { x, z } = getTrailXZ(person, t);
  const y = terrainHeight(x, z);
  return new THREE.Vector3(x, y, z);
}

// High-contrast crisp alpine granite & snow micro-texture
function createRockTextures(): {
  detailMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;

  const cImg = cCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const v = y / size;
      const strata = Math.sin((u * 5 + v * 16) * Math.PI * 2) * 0.5 + 0.5;
      const fine = hash2(x * 0.85, y * 0.85);
      const med = valueNoise(x * 0.09, y * 0.09);
      const crack = 1 - Math.abs(valueNoise(x * 0.055 + 5, y * 0.055 - 3) * 2 - 1);
      const crackSharp = Math.pow(crack, 3.0);

      const lum = Math.round(
        205 + (med - 0.5) * 46 + (fine - 0.5) * 30 + (strata - 0.5) * 26 - crackSharp * 48,
      );
      const bump = Math.round(
        115 + med * 80 + fine * 35 + strata * 28 - crackSharp * 85,
      );

      const idx = (y * size + x) * 4;
      const cl = Math.max(135, Math.min(255, lum));
      cImg.data[idx] = cl;
      cImg.data[idx + 1] = cl;
      cImg.data[idx + 2] = Math.min(255, cl + 5);
      cImg.data[idx + 3] = 255;

      const cb = Math.max(0, Math.min(255, bump));
      bImg.data[idx] = cb;
      bImg.data[idx + 1] = cb;
      bImg.data[idx + 2] = cb;
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const detailMap = new THREE.CanvasTexture(colorCanvas);
  detailMap.wrapS = THREE.RepeatWrapping;
  detailMap.wrapT = THREE.RepeatWrapping;
  detailMap.repeat.set(36, 36);
  detailMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(36, 36);

  return { detailMap, bumpMap };
}

// Painted high-altitude alpine sky panorama with cerulean sky, golden horizon & wispy clouds
function createSkyTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, "#102b52"); // Crisp deep sky zenith
  grad.addColorStop(0.28, "#295f9e"); // Rich alpine blue
  grad.addColorStop(0.46, "#6ea3cf"); // Bright horizon blue
  grad.addColorStop(0.55, "#efb57d"); // Golden hour horizon glow
  grad.addColorStop(0.66, "#8d6b5e"); // Distant valley haze
  grad.addColorStop(1.0, "#232a35");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft wispy high-altitude clouds
  for (let i = 0; i < 65; i += 1) {
    const cx = hash2(i, 1.7) * w;
    const cy = h * (0.16 + hash2(i, 4.9) * 0.28);
    const rx = 55 + hash2(i, 8.3) * 120;
    const ry = 10 + hash2(i, 2.4) * 18;
    const cGrad = ctx.createRadialGradient(cx, cy, ry * 0.1, cx, cy, rx);
    const warm = cy > h * 0.34 ? "rgba(255, 224, 189, 0.32)" : "rgba(244, 249, 255, 0.28)";
    cGrad.addColorStop(0, warm);
    cGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sun glow aligned roughly with +X, +Z sunLight direction
  const sunX = w * 0.62;
  const sunY = h * 0.35;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  sunGlow.addColorStop(0, "rgba(255, 250, 225, 0.98)");
  sunGlow.addColorStop(0.12, "rgba(255, 214, 145, 0.72)");
  sunGlow.addColorStop(0.45, "rgba(247, 168, 99, 0.22)");
  sunGlow.addColorStop(1, "rgba(247, 168, 99, 0)");
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface ClimberRig {
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  ring: THREE.Mesh;
  isCustomMesh: boolean;
}

function buildClimberModel(person: Person): ClimberRig {
  const isPreetam = person === "preetam";
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: isPreetam ? 0x4f6242 : 0x2b6b78,
    roughness: 0.72,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2a292b, roughness: 0.85 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x4a2f1b, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd49c74, roughness: 0.65 });
  const packMat = new THREE.MeshStandardMaterial({
    color: isPreetam ? 0xd97706 : 0x38bdf8,
    roughness: 0.65,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1816, roughness: 0.8 });
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.6,
    roughness: 0.3,
  });

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.62, 0.84, 32),
    new THREE.MeshBasicMaterial({
      color: isPreetam ? 0xfbbf24 : 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  root.add(ring);

  const makeLeg = (offsetX: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(offsetX, 0.95, 0);
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.52, 6, 10), pantsMat);
    legMesh.position.y = -0.35;
    legMesh.castShadow = true;
    legGroup.add(legMesh);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.42), bootMat);
    boot.position.set(0, -0.82, 0.06);
    boot.castShadow = true;
    legGroup.add(boot);
    return legGroup;
  };

  const leftLeg = makeLeg(-0.2);
  const rightLeg = makeLeg(0.2);
  body.add(leftLeg, rightLeg);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.55, 8, 12), jacketMat);
  torso.position.y = 1.42;
  torso.scale.set(1.05, 1, 0.78);
  torso.castShadow = true;
  body.add(torso);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.36), packMat);
  pack.position.set(0, 1.48, -0.32);
  pack.castShadow = true;
  body.add(pack);

  const roll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.13, 0.62, 12),
    new THREE.MeshStandardMaterial({ color: 0xe7d7ba, roughness: 0.8 }),
  );
  roll.rotation.z = Math.PI / 2;
  roll.position.set(0, 1.88, -0.32);
  roll.castShadow = true;
  body.add(roll);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 14), skinMat);
  head.position.y = 2.15;
  head.castShadow = true;
  body.add(head);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.295, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat,
  );
  hairCap.position.y = 2.18;
  hairCap.rotation.x = -0.25;
  body.add(hairCap);

  if (isPreetam) {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.295, 0.295, 0.1, 16),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 }),
    );
    band.position.y = 2.24;
    body.add(band);
  } else {
    const ponytail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.48, 10), hairMat);
    ponytail.position.set(0, 2.15, -0.32);
    ponytail.rotation.x = -Math.PI * 0.68;
    body.add(ponytail);
  }

  const makeArm = (offsetX: number) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(offsetX, 1.72, 0);
    const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.48, 6, 10), jacketMat);
    armMesh.position.y = -0.32;
    armMesh.castShadow = true;
    armGroup.add(armMesh);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 1.55, 8), poleMat);
    pole.position.set(0, -0.82, 0.25);
    pole.rotation.x = 0.2;
    armGroup.add(pole);
    return armGroup;
  };

  const leftArm = makeArm(-0.44);
  const rightArm = makeArm(0.44);
  body.add(leftArm, rightArm);

  root.scale.setScalar(1.25);
  return { root, body, leftArm, rightArm, leftLeg, rightLeg, ring, isCustomMesh: false };
}

// Detailed multi-branch alpine spruce/pine tree (5 rotated irregular tiers + natural color + snow dust)
function buildNaturalPineTree(scale: number, seed: number, snowy: boolean): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11 * scale, 0.26 * scale, 1.9 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x3f2a1d, roughness: 0.96 }),
  );
  trunk.position.y = 0.95 * scale;
  trunk.castShadow = true;
  tree.add(trunk);

  const darkGreen = new THREE.MeshStandardMaterial({
    color: seed > 0.5 ? 0x1a3b22 : 0x224629,
    roughness: 0.88,
    flatShading: true,
  });
  const midGreen = new THREE.MeshStandardMaterial({
    color: seed > 0.5 ? 0x264c2d : 0x2c5633,
    roughness: 0.86,
    flatShading: true,
  });
  const snowTipMat = new THREE.MeshStandardMaterial({
    color: 0xe6eff7,
    roughness: 0.78,
    flatShading: true,
  });

  // 5 layered jagged branch whorls
  const tiers = [
    { r: 1.35, h: 1.35, y: 1.55, segs: 8 },
    { r: 1.15, h: 1.3, y: 2.2, segs: 7 },
    { r: 0.92, h: 1.25, y: 2.85, segs: 7 },
    { r: 0.68, h: 1.15, y: 3.45, segs: 6 },
    { r: 0.42, h: 1.05, y: 4.0, segs: 6 },
  ];

  tiers.forEach((t, idx) => {
    const geo = new THREE.ConeGeometry(t.r * scale, t.h * scale, t.segs);
    const pos = geo.attributes.position;
    // Slightly roughen bottom rim vertices for natural pine boughs
    for (let i = 0; i < pos.count; i += 1) {
      if (pos.getY(i) < 0) {
        const jitter = 0.86 + hash2(i + idx * 13, seed * 100) * 0.3;
        pos.setX(i, pos.getX(i) * jitter);
        pos.setZ(i, pos.getZ(i) * jitter);
        pos.setY(i, pos.getY(i) - hash2(i, idx) * 0.14 * scale);
      }
    }
    geo.computeVertexNormals();
    const mat = snowy && idx >= 3 ? snowTipMat : idx % 2 === 0 ? darkGreen : midGreen;
    const cone = new THREE.Mesh(geo, mat);
    cone.position.y = t.y * scale;
    cone.rotation.y = idx * 0.65 + seed * 3.1;
    cone.castShadow = true;
    cone.receiveShadow = true;
    tree.add(cone);
  });

  return tree;
}

// Detailed multi-stone granite boulder cluster
function buildRockCluster(
  scale: number,
  seed: number,
  bumpMap: THREE.Texture,
  snowTop: boolean,
): THREE.Group {
  const cluster = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({
    color: seed > 0.5 ? 0x62605d : 0x54565a,
    bumpMap,
    bumpScale: 0.55,
    roughness: 0.92,
    flatShading: true,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: snowTop ? 0xd9e4ee : 0x736b61,
    bumpMap,
    bumpScale: 0.45,
    roughness: 0.88,
    flatShading: true,
  });

  const pieces = [
    { r: 0.95, sx: 1.35, sy: 0.85, sz: 1.1, px: 0, py: 0.3, pz: 0, mat: baseMat },
    { r: 0.68, sx: 1.1, sy: 1.15, sz: 0.9, px: 0.55, py: 0.45, pz: -0.25, mat: accentMat },
    { r: 0.52, sx: 1.25, sy: 0.7, sz: 1.0, px: -0.58, py: 0.22, pz: 0.32, mat: baseMat },
  ];

  pieces.forEach((p, idx) => {
    const geo = new THREE.DodecahedronGeometry(p.r * scale, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const k = 0.82 + hash2(i + idx * 17, seed * 77) * 0.36;
      pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, p.mat);
    mesh.scale.set(p.sx, p.sy, p.sz);
    mesh.position.set(p.px * scale, p.py * scale, p.pz * scale);
    mesh.rotation.set(seed * 2 + idx, seed * 4, idx * 0.7);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    cluster.add(mesh);
  });

  return cluster;
}

// Soft 3D fluffy cloud cluster
function buildCloudGroup(scale: number, seed: number): THREE.Group {
  const cloud = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    emissive: 0xffe0be,
    emissiveIntensity: 0.14,
    roughness: 1,
    transparent: true,
    opacity: 0.78,
  });
  for (let i = 0; i < 5; i += 1) {
    const r = (2.1 + hash2(i, seed * 19) * 1.9) * scale;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    puff.scale.set(1.4, 0.55, 1.1);
    puff.position.set(
      (i - 2) * 2.2 * scale,
      (hash2(i, 3.1) - 0.5) * 0.9 * scale,
      (hash2(i, 7.2) - 0.5) * 1.6 * scale,
    );
    cloud.add(puff);
  }
  return cloud;
}

function buildFlagpole(colorHex: number, isSummit = false): {
  group: THREE.Group;
  flag: THREE.Mesh;
} {
  const group = new THREE.Group();
  const poleHeight = isSummit ? 4.6 : 2.2;
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.07, poleHeight, 8),
    new THREE.MeshStandardMaterial({ color: 0xd6cfc2, metalness: 0.5, roughness: 0.4 }),
  );
  pole.position.y = poleHeight / 2;
  pole.castShadow = true;
  group.add(pole);

  const flagGeo = new THREE.BoxGeometry(isSummit ? 1.55 : 0.95, isSummit ? 0.88 : 0.52, 0.05);
  flagGeo.translate(isSummit ? 0.78 : 0.48, 0, 0);
  const flag = new THREE.Mesh(
    flagGeo,
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: isSummit ? 0.4 : 0.18,
      roughness: 0.5,
    }),
  );
  flag.position.y = poleHeight - (isSummit ? 0.45 : 0.3);
  flag.castShadow = true;
  group.add(flag);

  return { group, flag };
}

function buildMountainTrailDetails(person: Person, accentHex: number): THREE.Group {
  const group = new THREE.Group();
  const side = person === "preetam" ? -1 : 1;

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x857d73,
    roughness: 0.92,
    flatShading: true,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0x5c5750,
    roughness: 0.94,
    flatShading: true,
  });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.9 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc2a57a, roughness: 0.85 });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.1,
    roughness: 0.3,
  });

  const stepCount = 92;
  const stakeTops: THREE.Vector3[] = [];

  for (let i = 0; i <= stepCount; i += 1) {
    const t = i / stepCount;
    const pt = getTrailPoint(person, t);
    const nextPt = getTrailPoint(person, Math.min(1, t + 0.015));
    const dir = new THREE.Vector3().subVectors(nextPt, pt);
    const slope = dir.y / Math.max(0.01, Math.hypot(dir.x, dir.z));
    const yaw = Math.atan2(dir.x, dir.z);

    if (slope > 0.36 && i % 2 === 0) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.38), woodMat);
      plank.position.set(pt.x, pt.y + 0.06, pt.z);
      plank.rotation.y = yaw;
      plank.castShadow = true;
      plank.receiveShadow = true;
      group.add(plank);
    } else {
      const jitterX = (hash2(i, side * 3.1) - 0.5) * 0.25;
      const jitterZ = (hash2(i, side * 7.4) - 0.5) * 0.25;
      const w = 0.72 + hash2(i, 1.9) * 0.42;
      const d = 0.52 + hash2(i, 5.2) * 0.32;
      const slab = new THREE.Mesh(
        new THREE.CylinderGeometry(w * 0.55, w * 0.65, 0.14, 6),
        i % 3 === 0 ? darkStoneMat : stoneMat,
      );
      slab.scale.set(1, 1, d / w);
      slab.position.set(pt.x + jitterX, pt.y + 0.04, pt.z + jitterZ);
      slab.rotation.y = yaw + (hash2(i, 9.1) - 0.5) * 0.6;
      slab.castShadow = true;
      slab.receiveShadow = true;
      group.add(slab);
    }

    if (i % 4 === 0 && i > 2 && i < stepCount - 2) {
      const perpX = Math.cos(yaw) * side * 0.72;
      const perpZ = -Math.sin(yaw) * side * 0.72;
      const sx = pt.x + perpX;
      const sz = pt.z + perpZ;
      const sy = terrainHeight(sx, sz);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.92, 6), woodMat);
      post.position.set(sx, sy + 0.44, sz);
      post.castShadow = true;
      group.add(post);

      stakeTops.push(new THREE.Vector3(sx, sy + 0.82, sz));

      if (i % 12 === 0) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), lanternMat);
        bulb.position.set(sx, sy + 0.94, sz);
        group.add(bulb);
      }
    }

    if (i > 0 && i % 15 === 0) {
      const cx = pt.x - Math.cos(yaw) * side * 0.88;
      const cz = pt.z + Math.sin(yaw) * side * 0.88;
      const cy = terrainHeight(cx, cz);
      const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), darkStoneMat);
      r1.position.set(cx, cy + 0.15, cz);
      r1.scale.set(1.2, 0.7, 1.1);
      const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), stoneMat);
      r2.position.set(cx, cy + 0.38, cz);
      r2.scale.set(1.1, 0.7, 1);
      const r3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), stoneMat);
      r3.position.set(cx, cy + 0.56, cz);
      r1.castShadow = r2.castShadow = r3.castShadow = true;
      group.add(r1, r2, r3);
    }
  }

  if (stakeTops.length >= 2) {
    const ropeCurve = new THREE.CatmullRomCurve3(stakeTops);
    const rope = new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 80, 0.025, 5, false), ropeMat);
    group.add(rope);
  }

  return group;
}

export function Mountain3DCanvas({
  preetamAltitude,
  rahityaAltitude,
  cameraFocus,
  zoomDeltaSignal,
  scrollProgressRef,
  onSelectClimber,
}: Mountain3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const preetamLabelRef = useRef<HTMLButtonElement | null>(null);
  const rahityaLabelRef = useRef<HTMLButtonElement | null>(null);

  const targetsRef = useRef({
    preetamRatio: Math.max(0.015, Math.min(1, preetamAltitude / 180)),
    rahityaRatio: Math.max(0.015, Math.min(1, rahityaAltitude / 180)),
  });

  const cameraPresetRef = useRef<{
    active: boolean;
    camPos: THREE.Vector3;
    lookAt: THREE.Vector3;
  }>({
    active: false,
    camPos: new THREE.Vector3(0, 26, 62),
    lookAt: new THREE.Vector3(0, 11, 6),
  });

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  useEffect(() => {
    targetsRef.current.preetamRatio = Math.max(0.015, Math.min(1, preetamAltitude / 180));
    targetsRef.current.rahityaRatio = Math.max(0.015, Math.min(1, rahityaAltitude / 180));
  }, [preetamAltitude, rahityaAltitude]);

  useEffect(() => {
    const pPt = getTrailPoint("preetam", targetsRef.current.preetamRatio);
    const rPt = getTrailPoint("rahitya", targetsRef.current.rahityaRatio);
    const summitPt = new THREE.Vector3(0, terrainHeight(0, 0), 0);

    if (cameraFocus === "overview") {
      cameraPresetRef.current = {
        active: true,
        camPos: new THREE.Vector3(0, 27, 64),
        lookAt: new THREE.Vector3(0, 10.5, 8),
      };
    } else if (cameraFocus === "preetam") {
      cameraPresetRef.current = {
        active: true,
        camPos: pPt.clone().add(new THREE.Vector3(-11, 7.5, 16)),
        lookAt: pPt.clone().add(new THREE.Vector3(0, 2.2, 0)),
      };
    } else if (cameraFocus === "rahitya") {
      cameraPresetRef.current = {
        active: true,
        camPos: rPt.clone().add(new THREE.Vector3(11, 7.5, 16)),
        lookAt: rPt.clone().add(new THREE.Vector3(0, 2.2, 0)),
      };
    } else if (cameraFocus === "summit") {
      cameraPresetRef.current = {
        active: true,
        camPos: summitPt.clone().add(new THREE.Vector3(12, 8, 22)),
        lookAt: summitPt.clone().add(new THREE.Vector3(0, -1, 0)),
      };
    }
  }, [cameraFocus]);

  useEffect(() => {
    if (zoomDeltaSignal.seq === 0 || !cameraRef.current || !controlsRef.current) return;
    const cam = cameraRef.current;
    const controls = controlsRef.current;
    const dir = new THREE.Vector3().subVectors(cam.position, controls.target);
    const currentDist = dir.length();
    const nextDist = Math.max(14, Math.min(86, currentDist + zoomDeltaSignal.delta));
    dir.setLength(nextDist);
    cam.position.copy(controls.target).add(dir);
    controls.update();
  }, [zoomDeltaSignal]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x6e85a1, 0.0036);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 420);
    camera.position.set(0, 27, 64);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 10.5, 8);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enableZoom = false;
    controls.enablePan = true;
    controls.maxPolarAngle = Math.PI * 0.475;
    controls.minPolarAngle = 0.22;
    controls.minDistance = 14;
    controls.maxDistance = 86;
    controls.update();
    controlsRef.current = controls;

    const onControlStart = () => {
      cameraPresetRef.current.active = false;
    };
    controls.addEventListener("start", onControlStart);

    // 1. Rich Sky Dome Panorama with Painted Clouds & Sun Glow
    const skyTexture = createSkyTexture();
    const skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(230, 40, 24),
      new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide, fog: false }),
    );
    scene.add(skyMesh);

    // 2. Alpine Lighting
    const hemiLight = new THREE.HemisphereLight(0xaad2ff, 0x3b352c, 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffdca8, 2.75);
    sunLight.position.set(48, 56, 30);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 175;
    sunLight.shadow.camera.left = -60;
    sunLight.shadow.camera.right = 60;
    sunLight.shadow.camera.top = 60;
    sunLight.shadow.camera.bottom = -60;
    sunLight.shadow.bias = -0.0004;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x88bef5, 0.85);
    rimLight.position.set(-45, 24, -38);
    scene.add(rimLight);

    // 3. Expansive 220x220 360-degree Alpine Terrain (eliminates any "island/beach" cutoff!)
    const terrainGeo = new THREE.PlaneGeometry(220, 220, 210, 210);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i += 1) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      posAttr.setY(i, terrainHeight(vx, vz));
    }
    terrainGeo.computeVertexNormals();

    const normAttr = terrainGeo.attributes.normal;
    const terrainColors = new Float32Array(posAttr.count * 3);
    const cDeepPine = new THREE.Color(0x1f3d21);
    const cAlpineMeadow = new THREE.Color(0x3a5a30);
    const cWarmRock = new THREE.Color(0x7a6b5c);
    const cSlateCliff = new THREE.Color(0x4d525c);
    const cSnow = new THREE.Color(0xf4f8fd);
    const tmpC = new THREE.Color();

    for (let i = 0; i < posAttr.count; i += 1) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const y = posAttr.getY(i);
      const ny = normAttr.getY(i);
      const n = valueNoise(vx * 0.24, vz * 0.24);
      const strataMix = valueNoise(vx * 0.12 + 9, vz * 0.12 - 5);

      if (y <= 0.15) {
        // Lakebed pebbles
        tmpC.setHex(0x2d3f44);
      } else if (y > 18.0 && ny > 0.56) {
        tmpC.lerpColors(cWarmRock, cSnow, Math.min(1, (y - 18.0) / 3.2));
      } else if (y > 14.0 && ny > 0.7) {
        tmpC.lerpColors(cSlateCliff, cSnow, Math.min(0.92, (y - 14.0) / 4.8));
      } else if (y > 7.5 || ny < 0.76) {
        tmpC.lerpColors(cSlateCliff, cWarmRock, Math.min(1, strataMix * 1.25));
      } else if (y > 3.2) {
        tmpC.lerpColors(cAlpineMeadow, cWarmRock, Math.min(1, (y - 3.2) / 4.6));
      } else {
        tmpC.lerpColors(cDeepPine, cAlpineMeadow, n);
      }

      terrainColors[i * 3] = tmpC.r;
      terrainColors[i * 3 + 1] = tmpC.g;
      terrainColors[i * 3 + 2] = tmpC.b;
    }
    terrainGeo.setAttribute("color", new THREE.BufferAttribute(terrainColors, 3));

    const { detailMap, bumpMap } = createRockTextures();
    const terrainMesh = new THREE.Mesh(
      terrainGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: detailMap,
        bumpMap,
        bumpScale: 0.72,
        roughness: 0.88,
        metalness: 0.04,
      }),
    );
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = true;
    scene.add(terrainMesh);

    // 4. Shimmering Alpine Glacial Lakes in the valley basins
    const waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(210, 210),
      new THREE.MeshStandardMaterial({
        color: 0x245d78,
        roughness: 0.14,
        metalness: 0.65,
        transparent: true,
        opacity: 0.9,
      }),
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = 0.0;
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    // 5. Layered 3D Granite Rock Clusters (replacing plain single shapes)
    for (let i = 0; i < 58; i += 1) {
      const ang = hash2(i, 2.7) * Math.PI * 2;
      const rad = 7 + hash2(i, 6.1) * 35;
      const rx = Math.cos(ang) * rad;
      const rz = Math.sin(ang) * rad;
      const ry = terrainHeight(rx, rz);

      let nearPath = Math.hypot(rx, rz - 32) < 6.5;
      if (!nearPath) {
        for (let j = 0; j < TRAIL_SAMPLES.length; j += 4) {
          if (Math.hypot(rx - TRAIL_SAMPLES[j].x, rz - TRAIL_SAMPLES[j].z) < 2.3) {
            nearPath = true;
            break;
          }
        }
      }
      if (!nearPath && ry > 2.2) {
        const cluster = buildRockCluster(
          0.75 + hash2(i, 8.3) * 0.9,
          hash2(i, 5.5),
          bumpMap,
          ry > 15.5,
        );
        cluster.position.set(rx, ry - 0.15, rz);
        scene.add(cluster);
      }
    }

    // 6. Realistic Mountainous Switchback Trails
    scene.add(buildMountainTrailDetails("preetam", 0xfbbf24));
    scene.add(buildMountainTrailDetails("rahitya", 0x38bdf8));

    const buildProgressTrailMesh = (person: Person, colorHex: number) => {
      const ratio =
        person === "preetam"
          ? targetsRef.current.preetamRatio
          : targetsRef.current.rahityaRatio;
      const pts: THREE.Vector3[] = [];
      const steps = 36;
      for (let i = 0; i <= steps; i += 1) {
        const pt = getTrailPoint(person, (i / steps) * ratio);
        pt.y += 0.16;
        pts.push(pt);
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      return new THREE.Mesh(
        new THREE.TubeGeometry(curve, 48, 0.11, 6, false),
        new THREE.MeshStandardMaterial({
          color: colorHex,
          emissive: colorHex,
          emissiveIntensity: 0.9,
          roughness: 0.35,
          transparent: true,
          opacity: 0.88,
        }),
      );
    };

    let pGlowMesh = buildProgressTrailMesh("preetam", 0xfbbf24);
    let rGlowMesh = buildProgressTrailMesh("rahitya", 0x38bdf8);
    scene.add(pGlowMesh, rGlowMesh);

    // 7. Natural Multi-Tier Pine Forest (keep front camera corridor clean & uncluttered!)
    const windTrees: THREE.Group[] = [];
    for (let i = 0; i < 115; i += 1) {
      const angle = hash2(i, 4.2) * Math.PI * 2;
      const radius = 17 + hash2(i, 9.7) * 48;
      const tx = Math.cos(angle) * radius;
      const tz = Math.sin(angle) * radius;
      const ty = terrainHeight(tx, tz);
      const campClear = Math.hypot(tx, tz - 32) < 7.5;
      // Keep the front view corridor between camera & trails open and readable
      const inFrontCorridor = tz > 6 && Math.abs(tx) < 25;

      let nearPath = false;
      for (let j = 0; j < TRAIL_SAMPLES.length; j += 5) {
        if (Math.hypot(tx - TRAIL_SAMPLES[j].x, tz - TRAIL_SAMPLES[j].z) < 2.6) {
          nearPath = true;
          break;
        }
      }

      if (ty > 0.65 && ty < 10.5 && !campClear && !inFrontCorridor && !nearPath) {
        const tree = buildNaturalPineTree(
          0.85 + hash2(i, 1.3) * 0.72,
          hash2(i, 7.7),
          ty > 8.2,
        );
        tree.position.set(tx, ty - 0.12, tz);
        scene.add(tree);
        windTrees.push(tree);
      }
    }

    // 8. Drifting 3D Alpine Cloud Banks around upper slopes
    const clouds: Array<{ group: THREE.Group; speed: number; baseZ: number }> = [];
    for (let i = 0; i < 12; i += 1) {
      const ang = (i / 12) * Math.PI * 2;
      const dist = 34 + hash2(i, 3.3) * 42;
      const cloud = buildCloudGroup(1.1 + hash2(i, 5.1) * 1.1, hash2(i, 2.1));
      cloud.position.set(
        Math.cos(ang) * dist,
        21 + hash2(i, 9.4) * 14,
        Math.sin(ang) * dist,
      );
      cloud.rotation.y = ang + Math.PI / 2;
      scene.add(cloud);
      clouds.push({ group: cloud, speed: 0.35 + hash2(i, 6.2) * 0.35, baseZ: cloud.position.z });
    }

    // 9. Base Camp Props
    const addTent = (tx: number, tz: number, rotY: number, colorHex: number) => {
      const tent = new THREE.Mesh(
        new THREE.ConeGeometry(1.45, 1.6, 4),
        new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.85 }),
      );
      tent.position.set(tx, terrainHeight(tx, tz) + 0.7, tz);
      tent.rotation.y = rotY;
      tent.castShadow = true;
      tent.receiveShadow = true;
      scene.add(tent);
    };
    addTent(-2.6, 33.4, 0.4, 0xc29258);
    addTent(2.8, 33.8, -0.5, 0x5c755e);

    const fireX = 0;
    const fireZ = 32.5;
    const fireY = terrainHeight(fireX, fireZ);
    const fireCore = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.45, 0),
      new THREE.MeshStandardMaterial({
        color: 0xff7b24,
        emissive: 0xff5e00,
        emissiveIntensity: 2.2,
      }),
    );
    fireCore.position.set(fireX, fireY + 0.35, fireZ);
    scene.add(fireCore);

    const fireLight = new THREE.PointLight(0xff8c33, 5.5, 16);
    fireLight.position.set(fireX, fireY + 1.2, fireZ);
    scene.add(fireLight);

    // 10. Milestone Flags + Summit Flag
    const animatedFlags: THREE.Mesh[] = [];
    for (const day of [30, 60, 90, 120, 150]) {
      const t = day / 180;
      const lp = getTrailPoint("preetam", t);
      const lf = buildFlagpole(0xf59e0b);
      lf.group.position.copy(lp);
      scene.add(lf.group);
      animatedFlags.push(lf.flag);

      const rp = getTrailPoint("rahitya", t);
      const rf = buildFlagpole(0x38bdf8);
      rf.group.position.copy(rp);
      scene.add(rf.group);
      animatedFlags.push(rf.flag);
    }

    const summitFlag = buildFlagpole(0xfbbf24, true);
    summitFlag.group.position.set(0, terrainHeight(0, 0) - 0.1, 0);
    scene.add(summitFlag.group);
    animatedFlags.push(summitFlag.flag);

    // 11. Ambient Snow Particles
    const snowCount = 260;
    const snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i += 1) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 105;
      snowPositions[i * 3 + 1] = 8 + Math.random() * 34;
      snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 105;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPositions, 3));
    const snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        color: 0xf1f5f9,
        size: 0.24,
        transparent: true,
        opacity: 0.65,
      }),
    );
    scene.add(snowPoints);

    // 12. Articulated 3D Climbers + Custom GLB Character Overrides
    let disposed = false;
    const preetamRig = buildClimberModel("preetam");
    const rahityaRig = buildClimberModel("rahitya");
    scene.add(preetamRig.root, rahityaRig.root);

    const gltfLoader = new GLTFLoader();
    const loadCustomClimber = (url: string, rig: ClimberRig) => {
      gltfLoader.load(
        url,
        (gltf) => {
          if (disposed) return;
          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          const targetHeight = 2.75;
          const scale = size.y > 0.001 ? targetHeight / size.y : 2.75;
          model.scale.setScalar(scale);
          model.position.set(
            -center.x * scale,
            -box.min.y * scale + 0.02,
            -center.z * scale,
          );

          model.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.material instanceof THREE.MeshStandardMaterial) {
                obj.material.roughness = 0.68;
                obj.material.metalness = 0.05;
                obj.material.needsUpdate = true;
              }
            }
          });

          rig.body.clear();
          rig.body.position.set(0, 0, 0);
          rig.body.rotation.set(0, 0, 0);
          rig.body.add(model);
          rig.isCustomMesh = true;
        },
        undefined,
        () => {
          // Keep procedural climber rig as fallback if GLB fails to load
        },
      );
    };
    loadCustomClimber("/models/preetam.glb", preetamRig);
    loadCustomClimber("/models/rahitya.glb", rahityaRig);

    let curPreetamRatio = targetsRef.current.preetamRatio;
    let curRahityaRatio = targetsRef.current.rahityaRatio;
    let lastDrawnP = curPreetamRatio;
    let lastDrawnR = curRahityaRatio;

    preetamRig.root.position.copy(getTrailPoint("preetam", curPreetamRatio));
    rahityaRig.root.position.copy(getTrailPoint("rahitya", curRahityaRatio));

    const projectLabel = (
      worldPos: THREE.Vector3,
      el: HTMLButtonElement | null,
      w: number,
      h: number,
    ) => {
      if (!el) return;
      const proj = worldPos.clone().add(new THREE.Vector3(0, 3.6, 0)).project(camera);
      if (proj.z > 1) {
        el.style.opacity = "0";
        return;
      }
      const x = (proj.x * 0.5 + 0.5) * w;
      const y = (-proj.y * 0.5 + 0.5) * h;
      el.style.opacity = "1";
      el.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    };

    const clock = new THREE.Clock();
    let rafId = 0;
    let prevScroll = 0;
    const savedHeroCam = new THREE.Vector3(0, 27, 64);
    const savedHeroTarget = new THREE.Vector3(0, 10.5, 8);
    const forestCamPos = new THREE.Vector3(-4, 9.2, 47);
    const forestLookAt = new THREE.Vector3(0, 12.5, 10);
    const baseFogColor = new THREE.Color(0x6e85a1);
    const forestFogColor = new THREE.Color(0x13241e);

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const scrollP = Math.max(0, Math.min(1, scrollProgressRef.current));

      if (scrollP <= 0.015) {
        if (prevScroll > 0.015) {
          // Restore hero orbit view cleanly when returning to top
          camera.position.copy(savedHeroCam);
          controls.target.copy(savedHeroTarget);
        }
        if (cameraPresetRef.current.active) {
          camera.position.lerp(cameraPresetRef.current.camPos, 0.06);
          controls.target.lerp(cameraPresetRef.current.lookAt, 0.06);
          if (
            camera.position.distanceTo(cameraPresetRef.current.camPos) < 0.2 &&
            controls.target.distanceTo(cameraPresetRef.current.lookAt) < 0.2
          ) {
            cameraPresetRef.current.active = false;
          }
        }
        controls.enabled = true;
        controls.update();
        savedHeroCam.copy(camera.position);
        savedHeroTarget.copy(controls.target);
      } else {
        // Smoothly glide camera down into the alpine pine forest & base camp as user scrolls
        cameraPresetRef.current.active = false;
        controls.enabled = false;
        const eased = scrollP * scrollP * (3 - 2 * scrollP);
        camera.position.lerpVectors(savedHeroCam, forestCamPos, eased);
        controls.target.lerpVectors(savedHeroTarget, forestLookAt, eased);
        camera.lookAt(controls.target);
      }
      prevScroll = scrollP;

      // Blend atmospheric fog smoothly toward misty pine-forest tones on scroll
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerpColors(baseFogColor, forestFogColor, scrollP * 0.85);
        scene.fog.density = 0.0036 + scrollP * 0.0055;
      }

      const pTarget = targetsRef.current.preetamRatio;
      const rTarget = targetsRef.current.rahityaRatio;
      const pMoving = Math.abs(pTarget - curPreetamRatio) > 0.0008;
      const rMoving = Math.abs(rTarget - curRahityaRatio) > 0.0008;

      curPreetamRatio += (pTarget - curPreetamRatio) * Math.min(1, dt * 3.2);
      curRahityaRatio += (rTarget - curRahityaRatio) * Math.min(1, dt * 3.2);

      if (Math.abs(curPreetamRatio - lastDrawnP) > 0.004) {
        lastDrawnP = curPreetamRatio;
        scene.remove(pGlowMesh);
        pGlowMesh.geometry.dispose();
        pGlowMesh = buildProgressTrailMesh("preetam", 0xfbbf24);
        scene.add(pGlowMesh);
      }
      if (Math.abs(curRahityaRatio - lastDrawnR) > 0.004) {
        lastDrawnR = curRahityaRatio;
        scene.remove(rGlowMesh);
        rGlowMesh.geometry.dispose();
        rGlowMesh = buildProgressTrailMesh("rahitya", 0x38bdf8);
        scene.add(rGlowMesh);
      }

      const updateRig = (
        rig: ClimberRig,
        person: Person,
        ratio: number,
        isMoving: boolean,
        phaseOffset: number,
      ) => {
        const pos = getTrailPoint(person, ratio);
        const lookAhead = getTrailPoint(person, Math.min(1, ratio + 0.025));
        rig.root.position.copy(pos);

        const dx = lookAhead.x - pos.x;
        const dz = lookAhead.z - pos.z;
        if (!isMoving && rig.isCustomMesh) {
          // Angle sculpted character toward the front viewer so face & gear stay visible
          rig.root.rotation.y = Math.atan2(-pos.x * 0.28, 12);
        } else if (Math.hypot(dx, dz) > 0.001) {
          rig.root.rotation.y = Math.atan2(dx, dz);
        }

        if (rig.isCustomMesh) {
          if (isMoving) {
            rig.body.position.y = Math.abs(Math.cos(elapsed * 11 + phaseOffset)) * 0.14;
            rig.body.rotation.z = Math.sin(elapsed * 11 + phaseOffset) * 0.07;
            rig.body.rotation.y = 0;
          } else {
            const idle = Math.sin(elapsed * 2.1 + phaseOffset);
            rig.body.position.y = idle * 0.04;
            rig.body.rotation.z = 0;
            rig.body.rotation.y = idle * 0.08;
          }
        } else if (isMoving) {
          const stride = Math.sin(elapsed * 11 + phaseOffset) * 0.55;
          rig.leftLeg.rotation.x = stride;
          rig.rightLeg.rotation.x = -stride;
          rig.leftArm.rotation.x = -stride * 0.7;
          rig.rightArm.rotation.x = stride * 0.7;
          rig.body.position.y = Math.abs(Math.cos(elapsed * 11 + phaseOffset)) * 0.08;
        } else {
          const idle = Math.sin(elapsed * 2.2 + phaseOffset);
          rig.leftLeg.rotation.x = 0;
          rig.rightLeg.rotation.x = 0;
          rig.leftArm.rotation.x = idle * 0.06;
          rig.rightArm.rotation.x = -idle * 0.06;
          rig.body.position.y = idle * 0.035;
        }
        rig.ring.scale.setScalar(1 + Math.sin(elapsed * 3 + phaseOffset) * 0.08);
      };

      updateRig(preetamRig, "preetam", curPreetamRatio, pMoving, 0);
      updateRig(rahityaRig, "rahitya", curRahityaRatio, rMoving, 1.6);

      // Gentle pine sway & drifting 3D clouds
      for (let i = 0; i < windTrees.length; i += 2) {
        windTrees[i].rotation.z = Math.sin(elapsed * 1.1 + i) * 0.018;
      }
      for (const c of clouds) {
        c.group.position.x += dt * c.speed;
        if (c.group.position.x > 95) c.group.position.x = -95;
      }

      fireLight.intensity =
        4.5 + Math.sin(elapsed * 13) * 0.9 + Math.cos(elapsed * 23) * 0.6;
      fireCore.scale.setScalar(0.95 + Math.sin(elapsed * 15) * 0.12);
      for (let i = 0; i < animatedFlags.length; i += 1) {
        animatedFlags[i].rotation.y = Math.sin(elapsed * 3.5 + i) * 0.22;
      }

      const sPos = snowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i += 1) {
        let sy = sPos.getY(i) - dt * 0.9;
        let sx = sPos.getX(i) + Math.sin(elapsed * 0.5 + i) * dt * 0.35;
        if (sy < 6) sy = 38;
        if (sx > 52) sx = -52;
        sPos.setXY(i, sx, sy);
      }
      sPos.needsUpdate = true;

      const curW = container.clientWidth || window.innerWidth;
      const curH = container.clientHeight || window.innerHeight;
      projectLabel(preetamRig.root.position, preetamLabelRef.current, curW, curH);
      projectLabel(rahityaRig.root.position, rahityaLabelRef.current, curW, curH);
      const labelFade = Math.max(0, 1 - scrollP * 2.6);
      if (preetamLabelRef.current && labelFade < 0.99) {
        preetamLabelRef.current.style.opacity = String(
          Number(preetamLabelRef.current.style.opacity || 1) * labelFade,
        );
        preetamLabelRef.current.style.pointerEvents = labelFade > 0.2 ? "auto" : "none";
      }
      if (rahityaLabelRef.current && labelFade < 0.99) {
        rahityaLabelRef.current.style.opacity = String(
          Number(rahityaLabelRef.current.style.opacity || 1) * labelFade,
        );
        rahityaLabelRef.current.style.pointerEvents = labelFade > 0.2 ? "auto" : "none";
      }

      renderer.render(scene, camera);
    };

    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      controls.removeEventListener("start", onControlStart);
      controls.dispose();
      skyTexture.dispose();
      detailMap.dispose();
      bumpMap.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [scrollProgressRef]);

  return (
    <div ref={containerRef} className="relative h-full w-full cursor-grab active:cursor-grabbing">
      <button
        ref={preetamLabelRef}
        type="button"
        onClick={() => onSelectClimber?.("preetam")}
        style={{ transition: "opacity 0.25s ease" }}
        className="pointer-events-auto absolute left-0 top-0 z-10 rounded-lg border border-amber-400/75 bg-[#0e1a16]/85 px-2.5 py-1 text-[11px] font-bold tracking-wide text-amber-200 shadow-lg backdrop-blur-md hover:bg-[#162922] cursor-pointer"
      >
        Preetam · {preetamAltitude.toFixed(1)}d
      </button>

      <button
        ref={rahityaLabelRef}
        type="button"
        onClick={() => onSelectClimber?.("rahitya")}
        style={{ transition: "opacity 0.25s ease" }}
        className="pointer-events-auto absolute left-0 top-0 z-10 rounded-lg border border-sky-400/75 bg-[#0e1a16]/85 px-2.5 py-1 text-[11px] font-bold tracking-wide text-sky-200 shadow-lg backdrop-blur-md hover:bg-[#162922] cursor-pointer"
      >
        Rahitya · {rahityaAltitude.toFixed(1)}d
      </button>
    </div>
  );
}
