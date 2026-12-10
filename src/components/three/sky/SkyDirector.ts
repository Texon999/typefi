import * as THREE from "three";
import { notifyConstellation } from "@/lib/skySignals";
import type { PhraseCategory } from "@/types";
import { CONSTELLATIONS, magnitudeToSize } from "./constellations";
import { SKY_PALETTES, type SkyPalette } from "./palettes";
import { clamp, easeInCubic, mulberry32 } from "./random";
import {
  backgroundFragment,
  backgroundVertex,
  coreFragment,
  coreVertex,
  lineFragment,
  lineVertex,
  nodeFragment,
  nodeVertex,
  particleFragment,
  particleVertex,
  ringFragment,
  ringVertex,
  shotFragment,
  shotVertex,
  starFragment,
  starVertex,
} from "./shaders";

const TAU = Math.PI * 2;
const PARTICLE_CAPACITY = 1800;
const SHOT_CAPACITY = 84;
const RING_POOL = 7;
const STAR_TINTS = ["#fff6e2", "#e4edff", "#c3d5ff", "#ffe4b8", "#d8c6ff"];
const STAR_WEIGHTS = [0.34, 0.28, 0.18, 0.12, 0.08];
const LINE_HALF_WIDTH = 1.15;

const ADDITIVE = {
  transparent: true,
  depthTest: false,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
} as const;

function makeMaterial(vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({ ...ADDITIVE, vertexShader, fragmentShader, uniforms });
}

interface StarRecord {
  x: number;
  y: number;
  depth: number;
  size: number;
}

interface ConstellationState {
  glow: number;
  reveal: number;
  target: number;
  activatedAt: number;
  edges: number;
}

interface ShotState {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  width: number;
  born: number;
  dur: number;
  color: THREE.Color;
  sparkTimer: number;
  sparkColor: THREE.Color;
  trail: boolean;
}

interface RingFx {
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  active: boolean;
  start: number;
  dur: number;
  radius: number;
  alpha: number;
}

interface FinaleState {
  start: number;
  exploded: boolean;
  x: number;
  y: number;
  power: number;
  color: THREE.Color;
  hot: THREE.Color;
  finished: boolean;
}

interface PendingActivation {
  index: number;
  at: number;
}

/**
 * Motor de la escena: concentra todo el estado visual y lo actualiza en un
 * único bucle. La interfaz solo avisa de eventos (letra, palabra, frase) y
 * nunca espera al render.
 */
export class SkyDirector {
  readonly group = new THREE.Group();
  readonly state = { flash: 0, flashX: 0.5, flashY: 0.5 };

  private time = 0;
  private width = 2;
  private height = 2;
  private dpr = 1;

  // --- Paleta ---
  private palette: SkyPalette = SKY_PALETTES.Literatura;
  private readonly colorLine = new THREE.Color(SKY_PALETTES.Literatura.line);
  private readonly colorNode = new THREE.Color(SKY_PALETTES.Literatura.node);
  private readonly colorNebA = new THREE.Color(SKY_PALETTES.Literatura.nebulaA);
  private readonly colorNebB = new THREE.Color(SKY_PALETTES.Literatura.nebulaB);
  private readonly colorAccent = new THREE.Color(SKY_PALETTES.Literatura.accent);
  private readonly colorBurst = new THREE.Color(SKY_PALETTES.Literatura.burst);
  private readonly targetLine = new THREE.Color(SKY_PALETTES.Literatura.line);
  private readonly targetNode = new THREE.Color(SKY_PALETTES.Literatura.node);
  private readonly targetNebA = new THREE.Color(SKY_PALETTES.Literatura.nebulaA);
  private readonly targetNebB = new THREE.Color(SKY_PALETTES.Literatura.nebulaB);
  private readonly targetAccent = new THREE.Color(SKY_PALETTES.Literatura.accent);
  private readonly targetBurst = new THREE.Color(SKY_PALETTES.Literatura.burst);

  // --- Fondo ---
  private background: THREE.Mesh | null = null;
  private backgroundMaterial: THREE.ShaderMaterial | null = null;

  // --- Estrellas ---
  private starPoints: THREE.Points | null = null;
  private starMaterial: THREE.ShaderMaterial | null = null;
  private heroStars: StarRecord[] = [];
  private allStars: StarRecord[] = [];

  // --- Constelaciones ---
  private lineMesh: THREE.Mesh | null = null;
  private lineMaterial: THREE.ShaderMaterial | null = null;
  private nodePoints: THREE.Points | null = null;
  private nodeMaterial: THREE.ShaderMaterial | null = null;
  private readonly constellationStates: ConstellationState[] = CONSTELLATIONS.map((def) => ({
    glow: 0,
    reveal: 0,
    target: 0,
    activatedAt: -999,
    edges: def.edges.length,
  }));
  private pending: PendingActivation[] = [];

  // --- Estrellas fugaces ---
  private shotGeometry: THREE.InstancedBufferGeometry | null = null;
  private shotMaterial: THREE.ShaderMaterial | null = null;
  private shotMesh: THREE.Mesh | null = null;
  private shotHead: THREE.InstancedBufferAttribute | null = null;
  private shotDir: THREE.InstancedBufferAttribute | null = null;
  private shotLen: THREE.InstancedBufferAttribute | null = null;
  private shotWidth: THREE.InstancedBufferAttribute | null = null;
  private shotAlpha: THREE.InstancedBufferAttribute | null = null;
  private shotColor: THREE.InstancedBufferAttribute | null = null;
  private readonly shots: ShotState[] = Array.from({ length: SHOT_CAPACITY }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    len: 100,
    width: 2,
    born: 0,
    dur: 1,
    color: new THREE.Color("#ffffff"),
    sparkTimer: 0,
    sparkColor: new THREE.Color("#ffffff"),
    trail: true,
  }));
  private nextAmbientShot = 3;

  // --- Partículas ---
  private particlePoints: THREE.Points | null = null;
  private particleMaterial: THREE.ShaderMaterial | null = null;
  private particlePositions: Float32Array = new Float32Array(PARTICLE_CAPACITY * 3);
  private particleVelocities: Float32Array = new Float32Array(PARTICLE_CAPACITY * 4);
  private particleStates: Float32Array = new Float32Array(PARTICLE_CAPACITY * 4);
  private particleColors: Float32Array = new Float32Array(PARTICLE_CAPACITY * 3);
  private particleCursor = 0;

  // --- Aros ---
  private readonly rings: RingFx[] = [];
  private ringPool: THREE.Group | null = null;

  // --- Núcleo de la supernova ---
  private coreMesh: THREE.Mesh | null = null;
  private coreMaterial: THREE.ShaderMaterial | null = null;

  // --- Interacción ---
  private pointerX = 0;
  private pointerY = 0;
  private targetPointerX = 0;
  private targetPointerY = 0;
  private energy = 0;
  private speed = 0;
  private mask = { x: 0, y: 0, halfWidth: 1, halfHeight: 1 };
  private finale: FinaleState | null = null;
  private readonly tempColor = new THREE.Color();

  constructor() {
    this.group.name = "sky";
    this.buildBackground();
    this.buildStars();
    this.buildConstellations();
    this.buildShots();
    this.buildParticles();
    this.buildRings();
    this.buildCore();
    this.resize(2, 2, 1);
  }

  // ---------------------------------------------------------------------------
  // Construcción
  // ---------------------------------------------------------------------------

  private buildBackground() {
    const material = makeMaterial(backgroundVertex, backgroundFragment, {
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uBase: { value: new THREE.Color("#04070f") },
      uNebA: { value: this.colorNebA.clone() },
      uNebB: { value: this.colorNebB.clone() },
      uDim: { value: 1 },
    });
    material.blending = THREE.NoBlending;
    material.transparent = false;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    mesh.position.z = -60;
    mesh.renderOrder = -10;
    mesh.frustumCulled = false;
    this.background = mesh;
    this.backgroundMaterial = material;
    this.group.add(mesh);
  }

  private buildStars() {
    const rnd = mulberry32(0x5eed01);
    const area = Math.max(this.width * this.height, 1);
    const layers = [
      { count: Math.round(area / 3000), depth: [0.05, 0.18], sizes: [1, 1], alpha: [0.12, 0.22] },
      { count: Math.round(area / 6500), depth: [0.2, 0.42], sizes: [1, 2], alpha: [0.18, 0.32] },
      { count: Math.round(area / 17000), depth: [0.45, 0.72], sizes: [2, 3], alpha: [0.3, 0.5] },
      { count: Math.round(area / 34000), depth: [0.8, 1], sizes: [5, 7, 9], alpha: [0.65, 0.92] },
    ];

    const records: StarRecord[] = [];
    const heroes: StarRecord[] = [];
    const positions: number[] = [];
    const colors: number[] = [];
    const params: number[] = [];
    const twinkles: number[] = [];
    const color = new THREE.Color();

    for (const layer of layers) {
      const isHero = layer.sizes[0] >= 5;
      for (let i = 0; i < layer.count; i += 1) {
        const x = (rnd() - 0.5) * (this.width + 40);
        const y = (rnd() - 0.5) * (this.height + 40);
        const depth = layer.depth[0] + rnd() * (layer.depth[1] - layer.depth[0]);
        const size = layer.sizes[Math.floor(rnd() * layer.sizes.length)];
        const alpha = layer.alpha[0] + rnd() * (layer.alpha[1] - layer.alpha[0]);

        let weight = rnd();
        let tint = STAR_TINTS[0];
        for (let k = 0; k < STAR_TINTS.length; k += 1) {
          weight -= STAR_WEIGHTS[k];
          if (weight <= 0) {
            tint = STAR_TINTS[k];
            break;
          }
        }
        color.set(tint);

        positions.push(x, y, 0);
        colors.push(color.r, color.g, color.b);
        params.push(size, depth, rnd() * TAU, alpha);
        twinkles.push(0.35 + rnd() * 1.5, 0.12 + rnd() * 0.22);

        const record = { x, y, depth, size };
        records.push(record);
        if (isHero) heroes.push(record);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("aColor", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute("aP", new THREE.Float32BufferAttribute(params, 4));
    geometry.setAttribute("aT", new THREE.Float32BufferAttribute(twinkles, 2));

    const material = makeMaterial(starVertex, starFragment, {
      uTime: { value: 0 },
      uDpr: { value: this.dpr },
      uEnergy: { value: 0 },
      uPar: { value: new THREE.Vector2() },
      uMask: { value: new THREE.Vector4(0, 0, this.width * 0.45, this.height * 0.18) },
    });

    const points = new THREE.Points(geometry, material);
    points.renderOrder = 3;
    points.frustumCulled = false;

    if (this.starPoints) {
      this.group.remove(this.starPoints);
      this.starPoints.geometry.dispose();
      (this.starPoints.material as THREE.Material).dispose();
    }
    this.starPoints = points;
    this.starMaterial = material;
    this.heroStars = heroes;
    this.allStars = records;
    this.group.add(points);
  }

  private buildConstellations() {
    const unit = clamp(Math.min(this.width, this.height) * 0.115, 26, 112);
    const linePositions: number[] = [];
    const lineSegments: number[] = [];
    const lineIndices: number[] = [];
    const nodePositions: number[] = [];
    const nodeParams: number[] = [];

    CONSTELLATIONS.forEach((def, conIndex) => {
      const centerX = def.stars.reduce((sum, star) => sum + star.p[0], 0) / def.stars.length;
      const centerY = def.stars.reduce((sum, star) => sum + star.p[1], 0) / def.stars.length;
      const anchorX = (def.anchor[0] - 0.5) * this.width;
      const anchorY = (0.5 - def.anchor[1]) * this.height;
      const cos = Math.cos(def.rotation);
      const sin = Math.sin(def.rotation);
      const scale = unit * def.scale;

      const nodes = def.stars.map((star) => {
        const lx = (star.p[0] - centerX) * scale;
        const ly = -(star.p[1] - centerY) * scale;
        return [anchorX + lx * cos - ly * sin, anchorY + lx * sin + ly * cos] as [number, number];
      });

      // Orden de encendido de cada nodo: el del primer trazo que lo toca.
      const order = new Array(def.stars.length).fill(0);
      def.edges.forEach(([from, to], edgeIndex) => {
        if (order[from] === 0) order[from] = edgeIndex / def.edges.length;
        if (order[to] === 0) order[to] = (edgeIndex + 1) / def.edges.length;
      });

      nodes.forEach(([x, y], index) => {
        nodePositions.push(x, y, 0);
        nodeParams.push(magnitudeToSize(def.stars[index].mag), order[index] * def.edges.length, conIndex);
      });

      def.edges.forEach(([from, to], edgeIndex) => {
        const [x0, y0] = nodes[from];
        const [x1, y1] = nodes[to];
        const dx = x1 - x0;
        const dy = y1 - y0;
        const length = Math.hypot(dx, dy) || 1;
        const nx = (-dy / length) * LINE_HALF_WIDTH;
        const ny = (dx / length) * LINE_HALF_WIDTH;

        const base = linePositions.length / 3;
        const corners: Array<[number, number, number, number]> = [
          [x0 - nx, y0 - ny, 0, -1],
          [x0 + nx, y0 + ny, 0, 1],
          [x1 + nx, y1 + ny, 1, 1],
          [x1 - nx, y1 - ny, 1, -1],
        ];
        for (const [x, y, t, across] of corners) {
          linePositions.push(x, y, across);
          lineSegments.push(edgeIndex, t, conIndex);
        }
        lineIndices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      });
    });

    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute("position", new THREE.Float32BufferAttribute(linePositions, 3));
    lineGeometry.setAttribute("aSeg", new THREE.Float32BufferAttribute(lineSegments, 3));
    lineGeometry.setIndex(lineIndices);

    const lineMaterial = makeMaterial(lineVertex, lineFragment, {
      uReveal: { value: new THREE.Vector4(0, 0, 0, 0) },
      uGlow: { value: new THREE.Vector4(0, 0, 0, 0) },
      uColor: { value: this.colorLine.clone() },
      uTime: { value: 0 },
    });
    lineMaterial.side = THREE.DoubleSide;

    const nodeGeometry = new THREE.BufferGeometry();
    nodeGeometry.setAttribute("position", new THREE.Float32BufferAttribute(nodePositions, 3));
    nodeGeometry.setAttribute("aP", new THREE.Float32BufferAttribute(nodeParams, 3));

    const nodeMaterial = makeMaterial(nodeVertex, nodeFragment, {
      uColor: { value: this.colorNode.clone() },
      uDpr: { value: this.dpr },
      uTime: { value: 0 },
      uPar: { value: new THREE.Vector2() },
      uReveal: { value: new THREE.Vector4(0, 0, 0, 0) },
      uGlow: { value: new THREE.Vector4(0, 0, 0, 0) },
    });

    if (this.lineMesh) {
      this.group.remove(this.lineMesh);
      this.lineMesh.geometry.dispose();
      (this.lineMesh.material as THREE.Material).dispose();
    }
    if (this.nodePoints) {
      this.group.remove(this.nodePoints);
      this.nodePoints.geometry.dispose();
      (this.nodePoints.material as THREE.Material).dispose();
    }

    const lines = new THREE.Mesh(lineGeometry, lineMaterial);
    lines.renderOrder = 1;
    lines.frustumCulled = false;
    const nodes = new THREE.Points(nodeGeometry, nodeMaterial);
    nodes.renderOrder = 2;
    nodes.frustumCulled = false;

    this.lineMesh = lines;
    this.lineMaterial = lineMaterial;
    this.nodePoints = nodes;
    this.nodeMaterial = nodeMaterial;
    this.group.add(lines);
    this.group.add(nodes);
  }

  private buildShots() {
    const base = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = base.index;
    geometry.setAttribute("position", base.attributes.position);
    geometry.instanceCount = SHOT_CAPACITY;

    const head = new Float32Array(SHOT_CAPACITY * 3).fill(1e5);
    const dir = new Float32Array(SHOT_CAPACITY * 2).fill(1);
    const len = new Float32Array(SHOT_CAPACITY);
    const width = new Float32Array(SHOT_CAPACITY).fill(2);
    const alpha = new Float32Array(SHOT_CAPACITY);
    const colors = new Float32Array(SHOT_CAPACITY * 3);

    geometry.setAttribute("aHead", new THREE.InstancedBufferAttribute(head, 3));
    geometry.setAttribute("aDir", new THREE.InstancedBufferAttribute(dir, 2));
    geometry.setAttribute("aLen", new THREE.InstancedBufferAttribute(len, 1));
    geometry.setAttribute("aWidth", new THREE.InstancedBufferAttribute(width, 1));
    geometry.setAttribute("aAlpha", new THREE.InstancedBufferAttribute(alpha, 1));
    geometry.setAttribute("aColor", new THREE.InstancedBufferAttribute(colors, 3));

    const material = makeMaterial(shotVertex, shotFragment, {});

    if (this.shotMesh) {
      this.group.remove(this.shotMesh);
      this.shotGeometry?.dispose();
      this.shotMaterial?.dispose();
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 5;
    mesh.frustumCulled = false;

    this.shotGeometry = geometry;
    this.shotMaterial = material;
    this.shotMesh = mesh;
    this.shotHead = geometry.getAttribute("aHead") as THREE.InstancedBufferAttribute;
    this.shotDir = geometry.getAttribute("aDir") as THREE.InstancedBufferAttribute;
    this.shotLen = geometry.getAttribute("aLen") as THREE.InstancedBufferAttribute;
    this.shotWidth = geometry.getAttribute("aWidth") as THREE.InstancedBufferAttribute;
    this.shotAlpha = geometry.getAttribute("aAlpha") as THREE.InstancedBufferAttribute;
    this.shotColor = geometry.getAttribute("aColor") as THREE.InstancedBufferAttribute;
    this.group.add(mesh);
    base.dispose();
  }

  private buildParticles() {
    const geometry = new THREE.BufferGeometry();
    const positions = new THREE.BufferAttribute(this.particlePositions, 3);
    const velocities = new THREE.BufferAttribute(this.particleVelocities, 4);
    const states = new THREE.BufferAttribute(this.particleStates, 4);
    const colors = new THREE.BufferAttribute(this.particleColors, 3);
    positions.setUsage(THREE.DynamicDrawUsage);
    velocities.setUsage(THREE.DynamicDrawUsage);
    states.setUsage(THREE.DynamicDrawUsage);
    colors.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < PARTICLE_CAPACITY; i += 1) {
      this.particleStates[i * 4] = -1e4;
      this.particleStates[i * 4 + 1] = 1;
      this.particleVelocities[i * 4 + 2] = 1;
    }
    geometry.setAttribute("position", positions);
    geometry.setAttribute("aVel", velocities);
    geometry.setAttribute("aState", states);
    geometry.setAttribute("aColor", colors);

    const material = makeMaterial(particleVertex, particleFragment, {
      uTime: { value: 0 },
      uDpr: { value: this.dpr },
      uPar: { value: new THREE.Vector2() },
    });

    if (this.particlePoints) {
      this.group.remove(this.particlePoints);
      this.particlePoints.geometry.dispose();
      (this.particlePoints.material as THREE.Material).dispose();
    }
    const points = new THREE.Points(geometry, material);
    points.renderOrder = 4;
    points.frustumCulled = false;
    this.particlePoints = points;
    this.particleMaterial = material;
    this.group.add(points);
  }

  private buildRings() {
    const pool = new THREE.Group();
    for (let i = 0; i < RING_POOL; i += 1) {
      const material = makeMaterial(ringVertex, ringFragment, {
        uColor: { value: new THREE.Color("#ffffff") },
        uProgress: { value: 0 },
        uWidth: { value: 0.1 },
        uAlpha: { value: 0 },
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
      mesh.renderOrder = 6;
      mesh.frustumCulled = false;
      mesh.visible = false;
      pool.add(mesh);
      this.rings.push({ mesh, material, active: false, start: 0, dur: 1, radius: 100, alpha: 1 });
    }
    this.ringPool = pool;
    this.group.add(pool);
  }

  private buildCore() {
    const material = makeMaterial(coreVertex, coreFragment, {
      uColor: { value: new THREE.Color("#ffe9c0") },
      uHot: { value: new THREE.Color("#ffffff") },
      uBright: { value: 0 },
      uTime: { value: 0 },
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    mesh.renderOrder = 7;
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.coreMesh = mesh;
    this.coreMaterial = material;
    this.group.add(mesh);
  }

  // ---------------------------------------------------------------------------
  // API pública
  // ---------------------------------------------------------------------------

  resize(width: number, height: number, dpr: number) {
    this.width = Math.max(width, 2);
    this.height = Math.max(height, 2);
    this.dpr = Math.max(dpr, 0.4);

    if (this.background) {
      this.background.scale.set(this.width, this.height, 1);
      this.background.position.z = -60;
    }
    if (this.backgroundMaterial) {
      this.backgroundMaterial.uniforms.uRes.value.set(this.width, this.height);
    }
    this.buildStars();
    this.buildConstellations();
    this.syncConstellationUniforms();
    this.updateMaskUniform();
  }

  setPalette(category: PhraseCategory) {
    this.palette = SKY_PALETTES[category];
    this.targetLine.set(this.palette.line);
    this.targetNode.set(this.palette.node);
    this.targetNebA.set(this.palette.nebulaA);
    this.targetNebB.set(this.palette.nebulaB);
    this.targetAccent.set(this.palette.accent);
    this.targetBurst.set(this.palette.burst);
  }

  setPointer(normalizedX: number, normalizedY: number) {
    this.targetPointerX = normalizedX * 14;
    this.targetPointerY = normalizedY * 12;
  }

  cancelFinale() {
    this.finale = null;
    this.state.flash = 0;
    if (this.coreMesh) this.coreMesh.visible = false;
  }

  setSpeed(wpm: number) {
    this.speed = wpm;
  }

  setMask(x: number, y: number, halfWidth: number, halfHeight: number) {
    this.mask = { x, y, halfWidth, halfHeight };
    this.updateMaskUniform();
  }

  private updateMaskUniform() {
    if (this.starMaterial) {
      this.starMaterial.uniforms.uMask.value.set(this.mask.x, this.mask.y, this.mask.halfWidth, this.mask.halfHeight);
    }
  }

  /** Cada letra correcta deja un destello breve junto al cursor. */
  onLetter(x: number, y: number) {
    if (this.finale && !this.finale.exploded) return;
    this.energy = Math.min(1.4, this.energy + 0.25);
    this.spawnRing(x, y, 20, 0.45, 0.12, this.colorAccent, 0.32);
    this.spawnParticle(x, y + 4, 0.7, 0, 16, 2.4, 0, this.time, 0.3, 13, 1, this.colorAccent);
    for (let i = 0; i < 4; i += 1) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const speed = 32 + Math.random() * 40;
      this.spawnParticle(
        x + (Math.random() - 0.5) * 14,
        y + (Math.random() - 0.5) * 8,
        0.7,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        2.1,
        (Math.random() - 0.5) * 0.9,
        this.time + i * 0.04,
        0.6 + Math.random() * 0.6,
        Math.random() < 0.35 ? 6 : 4,
        Math.random() < 0.25 ? 1 : 0,
        Math.random() < 0.5 ? this.colorAccent : this.colorLine,
      );
    }
    this.spawnParticle(
      x + (Math.random() - 0.5) * 10,
      y + 6,
      0.6,
      (Math.random() - 0.5) * 10,
      22 + Math.random() * 12,
      1.1,
      (Math.random() - 0.5) * 0.4,
      this.time,
      0.9 + Math.random() * 0.4,
      1,
      0,
      this.colorLine,
    );
  }

  onError(x: number, y: number) {
    this.tempColor.set("#ff6b7d");
    this.spawnParticle(x, y, 0.6, (Math.random() - 0.5) * 12, -26 - Math.random() * 14, 1.4, 0.3, this.time, 0.55, 1, 0, this.tempColor);
  }

  /** Palabra completa: una estrella cercana al cursor responde con un pulso. */
  onWord(x: number, y: number) {
    if (this.finale && !this.finale.exploded) return;
    this.energy = Math.min(1.6, this.energy + 0.5);
    const star = this.pickStarNear(x, y);
    if (star) {
      this.spawnRing(star.x, star.y, 46, 0.45, 0.05, this.colorLine, 0.42);
      this.spawnParticle(star.x, star.y, 0.4, 0, 0, 1, 0, this.time, 0.5, 10, 1, this.colorAccent);
      for (let i = 0; i < 12; i += 1) {
        const angle = Math.random() * TAU;
        const speed = 30 + Math.random() * 60;
        this.spawnParticle(star.x, star.y, 0.5, Math.cos(angle) * speed, Math.sin(angle) * speed, 1.8, (Math.random() - 0.5) * 0.6, this.time, 0.5 + Math.random() * 0.5, 1, 0, this.colorAccent);
      }
    }
    if (Math.random() < 0.45) this.spawnAmbientShot(true);
  }

  /** Frase completa: carga, estallido y respuesta de todo el cielo. */
  onPhrase(accuracy: number) {
    const center = this.pickFinaleCenter();
    const power = clamp(accuracy, 0, 100);
    const medal = power >= 100 ? 0 : power >= 95 ? 1 : 2;
    const color = new THREE.Color(medal === 0 ? "#ffe6a3" : medal === 1 ? "#e8f0ff" : "#ffc7a1");
    this.finale = {
      start: this.time,
      exploded: false,
      x: center.x,
      y: center.y,
      power,
      color,
      hot: new THREE.Color("#ffffff"),
      finished: false,
    };
    this.pending = [];
    this.nextAmbientShot = this.time + 1.5;
  }

  // ---------------------------------------------------------------------------
  // Bucle
  // ---------------------------------------------------------------------------

  update(dt: number) {
    const step = Math.min(Math.max(dt, 0), 0.1);
    this.time += step;
    const time = this.time;

    // Paleta con transición suave entre categorías.
    const mix = 1 - Math.exp(-step * 1.8);
    this.colorLine.lerp(this.targetLine, mix);
    this.colorNode.lerp(this.targetNode, mix);
    this.colorNebA.lerp(this.targetNebA, mix);
    this.colorNebB.lerp(this.targetNebB, mix);
    this.colorAccent.lerp(this.targetAccent, mix);
    this.colorBurst.lerp(this.targetBurst, mix);

    // Paralaje del puntero, con un vaivén lento propio del cielo.
    const ease = 1 - Math.exp(-step * 2.4);
    const driftX = Math.sin(time * 0.09) * 3;
    const driftY = Math.cos(time * 0.075) * 2.2;
    this.pointerX += (this.targetPointerX + driftX - this.pointerX) * ease;
    this.pointerY += (this.targetPointerY + driftY - this.pointerY) * ease;

    this.energy = Math.max(0, this.energy - step * 0.6);

    this.updateFinale(step, time);
    this.updateConstellations(step, time);
    this.updateShots(step, time);
    this.updateRings(time);
    this.updateAmbient(step, time);

    // Uniforms compartidos.
    if (this.backgroundMaterial) {
      this.backgroundMaterial.uniforms.uTime.value = time;
      this.backgroundMaterial.uniforms.uNebA.value.copy(this.colorNebA);
      this.backgroundMaterial.uniforms.uNebB.value.copy(this.colorNebB);
      this.backgroundMaterial.uniforms.uDim.value = this.finale && !this.finale.exploded ? 0.82 : 1;
    }
    if (this.starMaterial) {
      this.starMaterial.uniforms.uTime.value = time;
      this.starMaterial.uniforms.uDpr.value = this.dpr;
      this.starMaterial.uniforms.uEnergy.value = this.energy;
      this.starMaterial.uniforms.uPar.value.set(this.pointerX, this.pointerY);
    }
    if (this.nodeMaterial) {
      this.nodeMaterial.uniforms.uTime.value = time;
      this.nodeMaterial.uniforms.uDpr.value = this.dpr;
      this.nodeMaterial.uniforms.uPar.value.set(this.pointerX * 0.35, this.pointerY * 0.35);
    }
    if (this.lineMaterial) {
      this.lineMaterial.uniforms.uTime.value = time;
      (this.lineMaterial.uniforms.uColor.value as THREE.Color).copy(this.colorLine);
    }
    if (this.nodeMaterial) {
      (this.nodeMaterial.uniforms.uColor.value as THREE.Color).copy(this.colorNode);
    }
    if (this.particleMaterial) {
      this.particleMaterial.uniforms.uTime.value = time;
      this.particleMaterial.uniforms.uDpr.value = this.dpr;
      this.particleMaterial.uniforms.uPar.value.set(this.pointerX * 0.5, this.pointerY * 0.5);
    }
    if (this.coreMaterial) {
      this.coreMaterial.uniforms.uTime.value = time;
    }

    this.flushParticles();

    // Destello de la pantalla tras la explosión.
    this.state.flash = Math.max(0, this.state.flash - step * 3.5) * Math.exp(-step * 6);
  }

  private updateConstellations(step: number, time: number) {
    this.pending = this.pending.filter((item) => {
      if (item.at <= time) {
        this.activateConstellation(item.index, time);
        return false;
      }
      return true;
    });

    this.constellationStates.forEach((state) => {
      if (state.activatedAt < -900) return;
      const since = time - state.activatedAt;
      state.reveal = Math.min(state.edges, state.reveal + step * (state.edges / 1.15));
      state.glow = since > 6.5 ? Math.max(0, 1 - (since - 6.5) / 3.5) : 1;
      if (state.glow <= 0) {
        state.activatedAt = -999;
        state.reveal = 0;
        state.target = 0;
      }
    });
    this.syncConstellationUniforms();
  }

  private syncConstellationUniforms() {
    if (this.lineMaterial) {
      const reveal = this.lineMaterial.uniforms.uReveal.value as THREE.Vector4;
      const glow = this.lineMaterial.uniforms.uGlow.value as THREE.Vector4;
      this.constellationStates.forEach((state, index) => {
        reveal.setComponent(index, state.reveal);
        glow.setComponent(index, state.glow);
      });
    }
    if (this.nodeMaterial) {
      const reveal = this.nodeMaterial.uniforms.uReveal.value as THREE.Vector4;
      const glow = this.nodeMaterial.uniforms.uGlow.value as THREE.Vector4;
      this.constellationStates.forEach((state, index) => {
        reveal.setComponent(index, state.reveal);
        glow.setComponent(index, state.glow);
      });
    }
  }

  private activateConstellation(index: number, time: number) {
    const state = this.constellationStates[index];
    state.reveal = 0;
    state.target = state.edges;
    state.activatedAt = time;
    state.glow = 1;
    notifyConstellation(index);
  }

  private updateShots(step: number, time: number) {
    this.shots.forEach((shot, index) => {
      if (!shot.active) return;
      const age = time - shot.born;
      if (age > shot.dur) {
        shot.active = false;
        (this.shotAlpha as THREE.InstancedBufferAttribute).setX(index, 0);
        return;
      }
      shot.x += shot.vx * step;
      shot.y += shot.vy * step;
      const fadeIn = Math.min(1, age / 0.12);
      const fadeOut = 1 - clamp((age / shot.dur - 0.55) / 0.45, 0, 1);
      const alpha = fadeIn * fadeOut;

      (this.shotHead as THREE.InstancedBufferAttribute).setXYZ(index, shot.x, shot.y, 0);
      (this.shotDir as THREE.InstancedBufferAttribute).setXY(index, shot.vx, shot.vy);
      (this.shotLen as THREE.InstancedBufferAttribute).setX(index, shot.len);
      (this.shotWidth as THREE.InstancedBufferAttribute).setX(index, shot.width);
      (this.shotAlpha as THREE.InstancedBufferAttribute).setX(index, alpha);
      (this.shotColor as THREE.InstancedBufferAttribute).setXYZ(index, shot.color.r, shot.color.g, shot.color.b);

      shot.sparkTimer -= step;
      if (shot.trail && shot.sparkTimer <= 0 && alpha > 0.2) {
        shot.sparkTimer = 0.055;
        const spread = shot.width * 2.2;
        this.spawnParticle(
          shot.x + (Math.random() - 0.5) * spread,
          shot.y + (Math.random() - 0.5) * spread,
          0.7,
          shot.vx * 0.06 + (Math.random() - 0.5) * 14,
          shot.vy * 0.06 + (Math.random() - 0.5) * 14,
          1.6,
          0,
          time,
          0.35 + Math.random() * 0.5,
          Math.random() < 0.3 ? 2 : 1,
          0,
          shot.sparkColor,
        );
      }
    });

    if (this.shotHead) this.shotHead.needsUpdate = true;
    if (this.shotDir) this.shotDir.needsUpdate = true;
    if (this.shotLen) this.shotLen.needsUpdate = true;
    if (this.shotWidth) this.shotWidth.needsUpdate = true;
    if (this.shotAlpha) this.shotAlpha.needsUpdate = true;
    if (this.shotColor) this.shotColor.needsUpdate = true;
  }

  private updateRings(time: number) {
    for (const ring of this.rings) {
      if (!ring.active) continue;
      const progress = (time - ring.start) / ring.dur;
      if (progress >= 1) {
        ring.active = false;
        ring.mesh.visible = false;
        continue;
      }
      ring.material.uniforms.uProgress.value = progress;
      ring.material.uniforms.uAlpha.value = ring.alpha;
      const scale = ring.radius * 2 * (0.08 + progress * 0.92);
      ring.mesh.scale.set(scale, scale, 1);
    }
  }

  private updateAmbient(step: number, time: number) {
    void step;
    if (time < this.nextAmbientShot) return;
    const typing = this.speed > 20;
    this.spawnAmbientShot(typing && Math.random() < 0.35);
    const base = typing ? 3.2 : 5.5;
    this.nextAmbientShot = time + base + Math.random() * (typing ? 3 : 5);
  }

  private updateFinale(step: number, time: number) {
    const finale = this.finale;
    if (!finale || finale.finished) return;
    const age = time - finale.start;
    const chargeDuration = 0.42;

    if (!finale.exploded) {
      const p = clamp(age / chargeDuration, 0, 1);
      const eased = easeInCubic(p);
      if (this.coreMesh && this.coreMaterial) {
        this.coreMesh.visible = true;
        this.coreMesh.position.set(finale.x, finale.y, 0);
        const scale = 6 + eased * 24;
        this.coreMesh.scale.set(scale, scale, 1);
        this.coreMaterial.uniforms.uBright.value = 0.12 + eased * 1.15;
        this.coreMaterial.uniforms.uColor.value.copy(finale.color);
      }
      // Polvo que se precipita hacia la estrella.
      for (let i = 0; i < 3; i += 1) {
        const angle = Math.random() * TAU;
        const radius = 90 + Math.random() * 90;
        const ox = finale.x + Math.cos(angle) * radius;
        const oy = finale.y + Math.sin(angle) * radius * 0.7;
        const travel = 0.55;
        this.spawnParticle(
          ox,
          oy,
          0.8,
          ((finale.x - ox) / travel) * 1.35,
          ((finale.y - oy) / travel) * 1.35,
          2.6,
          0,
          time,
          travel,
          1,
          0,
          finale.color,
        );
      }
      if (p >= 1) this.explode(time);
      return;
    }

    // Destello instantáneo y luego un remanente que se apaga con calma.
    const since = age - chargeDuration;
    if (this.coreMesh && this.coreMaterial) {
      const burst = Math.exp(-since * 7);
      const fade = Math.exp(-since * 0.7);
      this.coreMesh.position.set(finale.x, finale.y, 0);
      const scale = 22 + since * 6 + burst * 132;
      this.coreMesh.scale.set(scale, scale, 1);
      this.coreMaterial.uniforms.uBright.value = 0.05 + 0.22 * fade + burst * 1.9;
    }
    if (since > 9) {
      finale.finished = true;
      if (this.coreMesh) this.coreMesh.visible = false;
      this.finale = null;
    }
  }

  private explode(time: number) {
    const finale = this.finale;
    if (!finale) return;
    finale.exploded = true;
    this.state.flash = 0.55;
    this.state.flashX = 0.5 + finale.x / this.width;
    this.state.flashY = 0.5 + finale.y / this.height;

    const { x, y } = finale;
    const power = finale.power;
    const scale = Math.min(this.width, this.height) / 800;

    if (this.coreMaterial) this.coreMaterial.uniforms.uColor.value.copy(finale.color);

    // Aros de choque.
    this.spawnRing(x, y, Math.min(this.width, this.height) * 0.36, 1.05, 0.01, new THREE.Color("#ffffff"), 0.9);
    this.spawnRing(x, y, Math.min(this.width, this.height) * 0.3, 1.5, 0.02, finale.color, 0.32);

    // Escombros luminosos.
    const debris = 460 + Math.round(power * 2);
    for (let i = 0; i < debris; i += 1) {
      const angle = Math.random() * TAU;
      const speed = (80 + Math.random() * 380) * scale;
      const warm = Math.random();
      const color = warm < 0.45 ? finale.hot : warm < 0.8 ? finale.color : this.colorBurst;
      const sizeRoll = Math.random();
      this.spawnParticle(
        x,
        y,
        0.7,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        1.1 + Math.random() * 1.3,
        (Math.random() - 0.5) * 0.9,
        time,
        1 + Math.random() * 2.1,
        sizeRoll < 0.45 ? 2 : sizeRoll < 0.85 ? 3 : 4,
        Math.random() < 0.35 ? 1 : 0,
        color,
      );
    }
    for (let i = 0; i < 120; i += 1) {
      const angle = Math.random() * TAU;
      const speed = (20 + Math.random() * 110) * scale;
      this.spawnParticle(
        x,
        y,
        0.5,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        0.9,
        0,
        time + Math.random() * 0.25,
        1.8 + Math.random() * 2,
        3 + Math.random() * 4,
        1,
        finale.color,
      );
    }

    // Estrellas fugaces que escapan del estallido.
    for (let i = 0; i < 7; i += 1) {
      const angle = (i / 7) * TAU + Math.random() * 0.4;
      this.spawnShot({
        x,
        y,
        vx: Math.cos(angle) * (620 + Math.random() * 420),
        vy: Math.sin(angle) * (620 + Math.random() * 420),
        len: 95 + Math.random() * 70,
        width: 3,
        dur: 0.75 + Math.random() * 0.35,
        color: Math.random() < 0.5 ? finale.hot : finale.color,
      });
    }
    // Estelas cortas: dan al estallido la estructura de un fuego artificial.
    for (let i = 0; i < 58; i += 1) {
      const angle = Math.random() * TAU;
      const speed = (260 + Math.random() * 520) * scale;
      this.spawnShot({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: 18 + Math.random() * 42,
        width: 1.4 + Math.random() * 1.2,
        dur: 0.45 + Math.random() * 0.55,
        color: Math.random() < 0.35 ? finale.hot : Math.random() < 0.7 ? finale.color : this.colorBurst,
        trail: false,
      });
    }

    // Todo el cielo responde: las cuatro constelaciones se encienden.
    CONSTELLATIONS.forEach((_, index) => {
      this.pending.push({ index, at: time + 0.18 + index * 0.22 });
    });
  }

  // ---------------------------------------------------------------------------
  // Utilidades
  // ---------------------------------------------------------------------------

  private pickStarNear(x: number, y: number): StarRecord | null {
    let best: StarRecord | null = null;
    let bestScore = Infinity;
    for (const star of this.heroStars) {
      const dx = star.x - x;
      const dy = star.y - y;
      const distance = dx * dx + dy * dy;
      if (distance < 70 * 70) continue;
      const score = distance + Math.random() * 24000;
      if (score < bestScore) {
        bestScore = score;
        best = star;
      }
    }
    return best;
  }

  private pickFinaleCenter(): { x: number; y: number } {
    // La estrella estalla justo en el centro de la pantalla: la fase de carga
    // hace que el polvo converja ahí y la luz nazca en la mitad exacta.
    return { x: 0, y: 0 };
  }

  private spawnShot(options: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    len?: number;
    width?: number;
    dur?: number;
    color?: THREE.Color;
    sparkColor?: THREE.Color;
    trail?: boolean;
  }) {
    const shot = this.shots.find((item) => !item.active) ?? this.shots[0];
    shot.active = true;
    shot.x = options.x;
    shot.y = options.y;
    shot.vx = options.vx;
    shot.vy = options.vy;
    shot.len = options.len ?? 120;
    shot.width = options.width ?? 2.2;
    shot.born = this.time;
    shot.dur = options.dur ?? 1.2;
    shot.color.copy(options.color ?? new THREE.Color("#fff4dc"));
    shot.sparkColor.copy(options.sparkColor ?? this.colorAccent);
    shot.sparkTimer = 0;
    shot.trail = options.trail ?? true;
  }

  private spawnAmbientShot(short = false) {
    const fromLeft = Math.random() < 0.5;
    const startX = (fromLeft ? -0.55 : 0.55) * this.width + (Math.random() - 0.5) * this.width * 0.3;
    const startY = this.height * (0.1 + Math.random() * 0.55);
    const dirX = (fromLeft ? 1 : -1) * (0.6 + Math.random() * 0.5);
    const dirY = -0.35 - Math.random() * 0.45;
    const speed = 480 + Math.random() * 260;
    this.spawnShot({
      x: startX,
      y: startY,
      vx: dirX * speed,
      vy: dirY * speed,
      len: short ? 90 + Math.random() * 60 : 150 + Math.random() * 120,
      width: short ? 2.2 : 2.8,
      dur: short ? 0.9 : 1.3,
      color: new THREE.Color("#fff6e2"),
      sparkColor: Math.random() < 0.5 ? this.colorAccent : this.colorLine,
    });
  }

  private spawnRing(x: number, y: number, radius: number, dur: number, width: number, color: THREE.Color, alpha: number) {
    const ring = this.rings.find((item) => !item.active);
    if (!ring) return;
    ring.active = true;
    ring.start = this.time;
    ring.dur = dur;
    ring.radius = radius;
    ring.alpha = alpha;
    ring.mesh.visible = true;
    ring.mesh.position.set(x, y, 0);
    ring.material.uniforms.uWidth.value = width;
    ring.material.uniforms.uProgress.value = 0;
    ring.material.uniforms.uAlpha.value = alpha;
    (ring.material.uniforms.uColor.value as THREE.Color).copy(color);
  }

  private spawnParticle(
    x: number,
    y: number,
    depth: number,
    vx: number,
    vy: number,
    drag: number,
    curve: number,
    start: number,
    life: number,
    size: number,
    kind: number,
    color: THREE.Color,
  ) {
    const index = this.particleCursor;
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_CAPACITY;
    this.particlePositions[index * 3] = x;
    this.particlePositions[index * 3 + 1] = y;
    this.particlePositions[index * 3 + 2] = depth;
    this.particleVelocities[index * 4] = vx;
    this.particleVelocities[index * 4 + 1] = vy;
    this.particleVelocities[index * 4 + 2] = drag;
    this.particleVelocities[index * 4 + 3] = curve;
    this.particleStates[index * 4] = start;
    this.particleStates[index * 4 + 1] = life;
    this.particleStates[index * 4 + 2] = size;
    this.particleStates[index * 4 + 3] = kind;
    this.particleColors[index * 3] = color.r;
    this.particleColors[index * 3 + 1] = color.g;
    this.particleColors[index * 3 + 2] = color.b;
  }

  private flushParticles() {
    if (!this.particlePoints) return;
    const geometry = this.particlePoints.geometry;
    const attributes = ["position", "aVel", "aState", "aColor"] as const;
    for (const name of attributes) {
      const attribute = geometry.getAttribute(name) as THREE.BufferAttribute;
      attribute.needsUpdate = true;
    }
  }

  dispose() {
    this.group.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material?.dispose();
    });
  }
}
