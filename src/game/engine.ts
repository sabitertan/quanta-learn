import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/* ------------------------------------------------------------------ */
/* Blocks & rules                                                      */
/* ------------------------------------------------------------------ */

export type Kind = 'cryo' | 'shield' | 'power' | 'wire' | 'qubit' | 'coupler' | 'readout';
export type Tool = Kind | 'pick' | 'wrench';
export type Fault = 'decohered' | 'miscalibrated' | 'leaky' | 'warm';

export interface BlockDef {
  name: string;
  cost: number;
  color: string;
  help: string;
}

export const BLOCKS: Record<Kind, BlockDef> = {
  cryo: { name: 'Dilution fridge', cost: 60, color: '#A8C4EC', help: 'Keeps qubits near 10 mK. Cools every qubit within 2 blocks. Each qubit adds heat load.' },
  power: { name: 'Control rack', cost: 40, color: '#0474C4', help: 'Generates the microwave pulses. Powers the control lines connected to it.' },
  wire: { name: 'Control line', cost: 4, color: '#5379AE', help: 'Carries pulses from a control rack. A qubit needs a powered line touching it.' },
  shield: { name: 'Shielding', cost: 15, color: '#2C444C', help: 'Blocks stray radiation and magnetic noise for qubits within 2 blocks.' },
  qubit: { name: 'Qubit', cost: 20, color: '#A8C4EC', help: 'Needs cold (a fridge within 2) and control (a powered line touching it). Qubits touching each other suffer crosstalk.' },
  coupler: { name: 'Coupler', cost: 8, color: '#0474C4', help: 'Place between two qubits in a straight line (qubit, coupler, qubit) to link them into the lattice.' },
  readout: { name: 'Readout resonator', cost: 10, color: '#5379AE', help: 'Touching a qubit, it improves measurement fidelity.' },
};

export const KINDS: Kind[] = ['cryo', 'power', 'wire', 'shield', 'qubit', 'coupler', 'readout'];

const REPAIR_COST: Partial<Record<Kind, number>> = { qubit: 5, cryo: 25, power: 10 };
const W = 20;
const D = 20;
const H = 8;
const DIRS: [number, number, number][] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];
export const MILESTONES: [number, string][] = [
  [2, 'First link! Two qubits can now be entangled.'],
  [4, '2×2 plaquette: the smallest piece of a surface code.'],
  [9, '3×3 patch: a distance-3 surface code!'],
  [25, '5×5 patch: distance-5. Errors are getting rarer…'],
  [49, '7×7 patch: roughly one decent logical qubit!'],
  [100, '10×10 lattice. Only 999,900 qubits to go.'],
];
const GOAL = 1000 * 1000;

interface Block {
  kind: Kind;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  /** Invisible full-cell box used for clicking, so small shapes are easy to hit. */
  hit: THREE.Mesh;
  ring?: THREE.Mesh;
  marker?: THREE.Sprite;
  fault: Fault | null;
  faultUntil: number;
  online: boolean;
  reasons: string[];
  phase: number;
}

export interface LogEntry {
  id: number;
  msg: string;
  tone: 'info' | 'bad' | 'good';
}

export interface Hud {
  funding: number;
  qubits: number;
  online: number;
  lattice: number;
  best: number;
  logical: number;
  temp: number;
  blackout: boolean;
  fidelity: number;
  goalPct: number;
  problems: number;
  hover: string | null;
  log: LogEntry[];
  toast: string | null;
}

const key = (x: number, y: number, z: number) => `${x},${y},${z}`;
const cheb = (a: Block, b: Block) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z));
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pickOne = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

const BEST_KEY = 'qubit-foundry-best';
function loadBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */

export class Foundry {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private raycaster = new THREE.Raycaster();
  private floor: THREE.Mesh;
  private ghost: THREE.LineSegments;
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private geos: Record<Kind, THREE.BufferGeometry>;
  private ringGeo = new THREE.TorusGeometry(0.42, 0.035, 8, 40);
  private hitGeo = new THREE.BoxGeometry(1, 1, 1);
  private hitMat = new THREE.MeshBasicMaterial();
  private markerTex: THREE.Texture;

  private blocks = new Map<string, Block>();
  private meshToBlock = new Map<THREE.Object3D, Block>();
  private particles: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number }[] = [];
  private waves: { mesh: THREE.Mesh; age: number }[] = [];

  private tool: Tool = 'qubit';
  private funding = 350;
  private best = loadBest();
  private lattice = 0;
  private temp = 10;
  private fidelity = 99.9;
  private blackoutUntil = 0;
  private heliumUntil = 0;
  private nextBig = 40;
  private startTime = performance.now() / 1000;
  private lastTick = 0;
  private lastEvent = 0;
  private reached = new Set<number>();
  private log: LogEntry[] = [];
  private logId = 0;
  private toast: { msg: string; until: number } | null = null;
  private hoverInfo: string | null = null;
  private raf = 0;
  private down: { x: number; y: number; t: number; button: number } | null = null;
  private resizeObs: ResizeObserver;
  private disposed = false;

  constructor(
    private container: HTMLElement,
    private onHud: (h: Hud) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.setClearColor('#1d2132');
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    this.camera.position.set(9, 10, 12);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, 1, 0);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI / 2.1;
    this.controls.minDistance = 5;
    this.controls.maxDistance = 45;
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };

    this.scene.fog = new THREE.Fog('#1d2132', 35, 80);
    this.hemi = new THREE.HemisphereLight('#dbe6f7', '#262B40', 1.0);
    this.sun = new THREE.DirectionalLight('#ffffff', 1.3);
    this.sun.position.set(8, 16, 6);
    this.scene.add(this.hemi, this.sun);

    // Lab floor
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: '#262B40', roughness: 0.9 }));
    this.floor.rotation.x = -Math.PI / 2;
    this.scene.add(this.floor);
    const grid = new THREE.GridHelper(W, W, '#5379AE', '#2C444C');
    grid.position.y = 0.002;
    this.scene.add(grid);
    const outer = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#1a1e2e', roughness: 1 }));
    outer.rotation.x = -Math.PI / 2;
    outer.position.y = -0.01;
    this.scene.add(outer);

    this.geos = {
      cryo: new THREE.BoxGeometry(0.96, 0.96, 0.96),
      power: new THREE.BoxGeometry(0.96, 0.96, 0.96),
      shield: new THREE.BoxGeometry(0.96, 0.96, 0.96),
      wire: new THREE.BoxGeometry(0.44, 0.44, 0.44),
      qubit: new THREE.SphereGeometry(0.3, 24, 16),
      coupler: new THREE.OctahedronGeometry(0.3),
      readout: new THREE.CylinderGeometry(0.26, 0.26, 0.8, 20),
    };

    this.ghost = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02)), new THREE.LineBasicMaterial({ color: '#A8C4EC' }));
    this.ghost.visible = false;
    this.scene.add(this.ghost);

    this.markerTex = makeMarkerTexture();

    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerleave', this.onPointerLeave);
    el.addEventListener('contextmenu', this.onContextMenu);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.resize();

    this.buildStarterLab();
    this.startTime = this.now();
    this.nextBig = this.now() + 40; // first disaster ~40 s after the game opens
    this.say('Welcome to the foundry. Your starter lab has 2 linked qubits. Grow the lattice!', 'info');
    this.raf = requestAnimationFrame(this.frame);
  }

  /* ---------------- public API ---------------- */

  setTool(t: Tool) {
    this.tool = t;
    (this.ghost.material as THREE.LineBasicMaterial).color.set(t === 'pick' ? '#ffffff' : t === 'wrench' ? '#0474C4' : '#A8C4EC');
  }

  reset() {
    [...this.blocks.values()].forEach((b) => this.removeBlock(b));
    this.funding = 350;
    this.blackoutUntil = 0;
    this.heliumUntil = 0;
    this.reached.clear();
    this.startTime = this.now();
    this.nextBig = this.now() + 40;
    this.log = [];
    this.buildStarterLab();
    this.say('Fresh lab. Good luck…', 'info');
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerleave', this.onPointerLeave);
    el.removeEventListener('contextmenu', this.onContextMenu);
    this.controls.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose?.();
    });
    Object.values(this.geos).forEach((g) => g.dispose());
    this.hitGeo.dispose();
    this.hitMat.dispose();
    this.markerTex.dispose();
    this.renderer.dispose();
    el.remove();
  }

  /* ---------------- world editing ---------------- */

  private now() {
    return performance.now() / 1000;
  }

  private cellToWorld(x: number, y: number, z: number) {
    return new THREE.Vector3(x - W / 2 + 0.5, y + 0.5, z - D / 2 + 0.5);
  }

  private inBounds(x: number, y: number, z: number) {
    return x >= 0 && x < W && z >= 0 && z < D && y >= 0 && y < H;
  }

  private addBlock(kind: Kind, x: number, y: number, z: number, free = false): Block | null {
    if (!this.inBounds(x, y, z) || this.blocks.has(key(x, y, z))) return null;
    const cost = BLOCKS[kind].cost;
    if (!free) {
      if (this.funding < cost) {
        this.say(`Not enough funding for a ${BLOCKS[kind].name} ($${cost}). Wait for the next grant payment.`, 'bad');
        return null;
      }
      this.funding -= cost;
    }
    const mat = new THREE.MeshStandardMaterial({
      color: BLOCKS[kind].color,
      roughness: kind === 'shield' ? 0.35 : 0.5,
      metalness: kind === 'shield' || kind === 'cryo' ? 0.6 : 0.2,
      emissive: kind === 'power' ? '#0474C4' : '#000000',
      emissiveIntensity: kind === 'power' ? 0.6 : 0,
    });
    const mesh = new THREE.Mesh(this.geos[kind], mat);
    mesh.position.copy(this.cellToWorld(x, y, z));
    const hit = new THREE.Mesh(this.hitGeo, this.hitMat);
    hit.visible = false; // raycasts still hit invisible meshes
    hit.position.copy(mesh.position);
    this.scene.add(hit);
    const b: Block = { kind, x, y, z, mesh, mat, hit, fault: null, faultUntil: 0, online: false, reasons: [], phase: Math.random() * 6 };
    if (kind === 'qubit') {
      const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshStandardMaterial({ color: '#0474C4', emissive: '#0474C4', emissiveIntensity: 0.6 }));
      ring.rotation.x = Math.PI / 2;
      mesh.add(ring);
      b.ring = ring;
    }
    mesh.scale.setScalar(0.01);
    this.scene.add(mesh);
    this.blocks.set(key(x, y, z), b);
    this.meshToBlock.set(hit, b);
    return b;
  }

  private removeBlock(b: Block, burst = false) {
    if (burst) this.burst(b.mesh.position, BLOCKS[b.kind].color);
    this.scene.remove(b.mesh, b.hit);
    b.mat.dispose();
    if (b.ring) (b.ring.material as THREE.Material).dispose();
    this.blocks.delete(key(b.x, b.y, b.z));
    this.meshToBlock.delete(b.hit);
  }

  private buildStarterLab() {
    const add = (k: Kind, x: number, y: number, z: number) => this.addBlock(k, x, y, z, true);
    add('cryo', 10, 0, 10);
    add('power', 6, 0, 8);
    [
      [7, 8],
      [8, 8],
      [9, 8],
      [9, 9],
      [9, 10],
      [10, 9],
      [11, 9],
      [11, 10],
    ].forEach(([x, z]) => add('wire', x, 0, z));
    add('qubit', 9, 1, 10);
    add('coupler', 10, 1, 10);
    add('qubit', 11, 1, 10);
    add('shield', 10, 0, 12);
  }

  /* ---------------- input ---------------- */

  private onContextMenu = (e: Event) => e.preventDefault();

  private onPointerDown = (e: PointerEvent) => {
    this.down = { x: e.clientX, y: e.clientY, t: performance.now(), button: e.button };
  };

  private onPointerUp = (e: PointerEvent) => {
    const d = this.down;
    this.down = null;
    if (!d) return;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (moved > 6 || performance.now() - d.t > 500) return; // that was a camera drag
    const target = this.target(e);
    if (!target) return;
    const tool: Tool = d.button === 2 ? 'pick' : this.tool;
    if (tool === 'pick') {
      if (target.block) {
        const refund = Math.floor(BLOCKS[target.block.kind].cost / 2);
        this.funding += refund;
        this.removeBlock(target.block, true);
      }
    } else if (tool === 'wrench') {
      if (target.block) this.repair(target.block);
    } else if (target.place) {
      const [x, y, z] = target.place;
      this.addBlock(tool, x, y, z);
    }
    this.updateGhost(e);
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.down) return;
    this.updateGhost(e);
  };

  private onPointerLeave = () => {
    this.ghost.visible = false;
    this.hoverInfo = null;
  };

  private target(e: PointerEvent): { block?: Block; place?: [number, number, number] } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects([...this.meshToBlock.keys(), this.floor], false);
    const h = hits[0];
    if (!h) return null;
    if (h.object === this.floor) {
      const x = Math.floor(h.point.x + W / 2);
      const z = Math.floor(h.point.z + D / 2);
      return this.inBounds(x, 0, z) && !this.blocks.has(key(x, 0, z)) ? { place: [x, 0, z] } : null;
    }
    const block = this.meshToBlock.get(h.object)!;
    const d = h.point.clone().sub(block.mesh.position);
    const ax = [Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)];
    const i = ax.indexOf(Math.max(...ax));
    const dir = [0, 0, 0];
    dir[i] = Math.sign([d.x, d.y, d.z][i]) || 1;
    const p: [number, number, number] = [block.x + dir[0], block.y + dir[1], block.z + dir[2]];
    const free = this.inBounds(...p) && !this.blocks.has(key(...p));
    return { block, place: free ? p : undefined };
  }

  private updateGhost(e: PointerEvent) {
    const t = this.target(e);
    this.hoverInfo = null;
    if (!t) {
      this.ghost.visible = false;
      return;
    }
    if (t.block) this.hoverInfo = this.describe(t.block);
    if (this.tool === 'pick' || this.tool === 'wrench') {
      if (t.block) {
        this.ghost.position.copy(t.block.mesh.position);
        this.ghost.visible = true;
      } else this.ghost.visible = false;
    } else if (t.place) {
      this.ghost.position.copy(this.cellToWorld(...t.place));
      this.ghost.visible = true;
    } else this.ghost.visible = false;
  }

  private describe(b: Block): string {
    const name = BLOCKS[b.kind].name;
    if (b.fault) return `${name}: ${faultText(b.fault)}`;
    if (b.kind === 'qubit') return b.online ? `Qubit: online${b.reasons.length ? ` (${b.reasons.join(', ')})` : ''}` : `Qubit: offline (${b.reasons.join(', ')})`;
    if (b.kind === 'power' && this.now() < this.blackoutUntil) return 'Control rack: no power! Use the wrench to reboot.';
    return `${name}: ${BLOCKS[b.kind].help}`;
  }

  private repair(b: Block) {
    if (b.kind === 'power' && this.now() < this.blackoutUntil) {
      this.blackoutUntil = 0;
      this.say('You rebooted the control racks. Power is back!', 'good');
      return;
    }
    if (!b.fault) {
      this.say(`Nothing to fix on this ${BLOCKS[b.kind].name.toLowerCase()}.`, 'info');
      return;
    }
    const cost = REPAIR_COST[b.kind] ?? 5;
    if (this.funding < cost) {
      this.say(`Repairs cost $${cost}. Not enough funding!`, 'bad');
      return;
    }
    this.funding -= cost;
    const what = b.fault;
    b.fault = null;
    this.setMarker(b, false);
    this.say(what === 'warm' ? 'Fridge repaired. Cooling back down to 10 mK.' : 'Qubit recalibrated. Gates look clean again.', 'good');
  }

  /* ---------------- simulation ---------------- */

  private compute() {
    const now = this.now();
    const all = [...this.blocks.values()];
    for (const b of all) {
      if (b.fault === 'decohered' && now > b.faultUntil) {
        b.fault = null;
        this.setMarker(b, false);
      }
    }
    const blackout = now < this.blackoutUntil;

    // Power flows from racks through control lines
    const powered = new Set<string>();
    if (!blackout) {
      const queue = all.filter((b) => b.kind === 'power' && !b.fault);
      queue.forEach((b) => powered.add(key(b.x, b.y, b.z)));
      while (queue.length) {
        const b = queue.shift()!;
        for (const [dx, dy, dz] of DIRS) {
          const k = key(b.x + dx, b.y + dy, b.z + dz);
          const n = this.blocks.get(k);
          if (n && n.kind === 'wire' && !powered.has(k)) {
            powered.add(k);
            queue.push(n);
          }
        }
      }
    }

    const cryos = all.filter((b) => b.kind === 'cryo' && !b.fault);
    const shields = all.filter((b) => b.kind === 'shield');
    const qubits = all.filter((b) => b.kind === 'qubit');
    const helium = now < this.heliumUntil ? 2 : 1;
    this.temp = cryos.length === 0 ? 300000 : 10 + (5 * qubits.length * helium) / cryos.length;

    let fidSum = 0;
    for (const q of qubits) {
      const reasons: string[] = [];
      const neighbors = DIRS.map(([dx, dy, dz]) => this.blocks.get(key(q.x + dx, q.y + dy, q.z + dz)));
      const cold = cryos.some((c) => cheb(c, q) <= 2);
      const hasPower = DIRS.some(([dx, dy, dz]) => powered.has(key(q.x + dx, q.y + dy, q.z + dz)));
      const crosstalk = neighbors.some((n) => n?.kind === 'qubit');
      const readout = neighbors.some((n) => n?.kind === 'readout');
      const shielded = shields.some((s) => cheb(s, q) <= 2);
      if (!cold) reasons.push(cryos.length ? 'too warm: no working fridge within 2 blocks' : 'too warm: no working fridge');
      if (!hasPower) reasons.push(blackout ? 'blackout' : 'no powered control line touching it');
      if (this.temp > 60) reasons.push(`fridge overloaded (${Math.round(this.temp)} mK)`);
      if (crosstalk) reasons.push('crosstalk with a touching qubit');
      if (!readout) reasons.push('no readout resonator');
      if (!shielded) reasons.push('unshielded');
      q.online = cold && hasPower && !q.fault && this.temp <= 60;
      q.reasons = q.online ? reasons.filter((r) => r.startsWith('crosstalk') || r.startsWith('no readout') || r === 'unshielded') : reasons;
      if (q.online) fidSum += 99.9 - (readout ? 0 : 0.4) - (crosstalk ? 1.5 : 0) - Math.max(0, this.temp - 20) * 0.05;
    }
    const online = qubits.filter((q) => q.online);
    this.fidelity = online.length ? fidSum / online.length : 0;

    // Lattice: online qubits linked by a coupler between them
    const seen = new Set<Block>();
    let largest = 0;
    for (const q of online) {
      if (seen.has(q)) continue;
      let size = 0;
      const stack = [q];
      seen.add(q);
      while (stack.length) {
        const a = stack.pop()!;
        size++;
        for (const [dx, dy, dz] of DIRS) {
          const c = this.blocks.get(key(a.x + dx, a.y + dy, a.z + dz));
          const n = this.blocks.get(key(a.x + 2 * dx, a.y + 2 * dy, a.z + 2 * dz));
          if (c?.kind === 'coupler' && n?.kind === 'qubit' && n.online && !seen.has(n)) {
            seen.add(n);
            stack.push(n);
          }
        }
      }
      largest = Math.max(largest, size);
    }
    this.lattice = largest;
    if (largest > this.best) {
      this.best = largest;
      try {
        localStorage.setItem(BEST_KEY, String(largest));
      } catch {
        /* ignore */
      }
    }
    for (const [n, msg] of MILESTONES) {
      if (largest >= n && !this.reached.has(n)) {
        this.reached.add(n);
        if (n > 2) {
          this.toast = { msg: `🏆 ${msg}`, until: now + 4 };
          this.say(msg, 'good');
        }
      }
    }
    return { qubits, online };
  }

  /** Once a second: small random faults, plus a big disaster every so often. */
  private events(qubits: Block[], online: Block[]) {
    const now = this.now();
    const n = qubits.length;
    this.funding += 2 + this.lattice * 0.5;
    if (n < 2 || now - this.startTime < 15) return;

    const shields = [...this.blocks.values()].filter((b) => b.kind === 'shield');
    let deco = 0;
    for (const q of online) {
      const shielded = shields.some((s) => cheb(s, q) <= 2);
      const crosstalk = DIRS.some(([dx, dy, dz]) => this.blocks.get(key(q.x + dx, q.y + dy, q.z + dz))?.kind === 'qubit');
      if (Math.random() < 0.004 + (shielded ? 0 : 0.012) + (this.temp > 40 ? 0.03 : 0)) {
        this.decohere(q);
        deco++;
      } else if (Math.random() < 0.0025 + (crosstalk ? 0.025 : 0)) {
        this.fault(q, 'miscalibrated');
        this.say(`A qubit is taking gates wrong${crosstalk ? ' (crosstalk from its neighbour)' : ''}. Recalibrate it with the wrench.`, 'bad');
      } else if (Math.random() < 0.0012) {
        this.fault(q, 'leaky');
        this.say('A qubit leaked out of |0⟩/|1⟩ into a higher energy level. Wrench it back.', 'bad');
      }
    }
    if (deco) this.say(`${deco} qubit${deco > 1 ? 's' : ''} decohered from stray noise.`, 'bad');

    if (now > this.nextBig) {
      this.disaster(qubits);
      this.nextBig = now + Math.max(7, 28 - n * 0.4) * rand(0.7, 1.3);
    }
  }

  private disaster(qubits: Block[]) {
    const now = this.now();
    const all = [...this.blocks.values()];
    const cryos = all.filter((b) => b.kind === 'cryo' && !b.fault);
    const wires = all.filter((b) => b.kind === 'wire');
    const options: (() => void)[] = [
      () => {
        const center = pickOne(qubits);
        this.wave(center.mesh.position);
        const shields = all.filter((b) => b.kind === 'shield');
        let hit = 0;
        qubits.forEach((q) => {
          if (cheb(q, center) > 3) return;
          const shielded = shields.some((s) => cheb(s, q) <= 2);
          if (Math.random() < (shielded ? 0.25 : 0.95)) {
            this.decohere(q, 8);
            hit++;
          }
        });
        this.say(`☄️ Cosmic ray burst! ${hit} qubit${hit === 1 ? '' : 's'} lost coherence. Shielding helps.`, 'bad');
        this.toast = { msg: '☄️ Cosmic ray burst!', until: now + 2.5 };
      },
      () => {
        if (!cryos.length) return;
        const c = pickOne(cryos);
        this.fault(c, 'warm');
        this.say('🧊 A dilution fridge failed and is warming up! Fix it with the wrench.', 'bad');
        this.toast = { msg: '🧊 Cooling failure!', until: now + 2.5 };
      },
      () => {
        this.blackoutUntil = now + 12;
        this.say('⚡ Power outage! The control racks are down. Wrench a rack to reboot, or wait it out.', 'bad');
        this.toast = { msg: '⚡ Power outage!', until: now + 2.5 };
      },
      () => {
        if (!wires.length) return;
        const w = pickOne(wires);
        this.removeBlock(w, true);
        this.say('🔌 A visiting VIP tripped over a control line and unplugged it.', 'bad');
      },
      () => {
        let hit = 0;
        qubits.forEach((q) => {
          if (Math.random() < 0.4) {
            this.decohere(q, 5);
            hit++;
          }
        });
        this.say(`🏗️ Construction next door! Vibrations decohered ${hit} qubits.`, 'bad');
        this.toast = { msg: '🏗️ Vibrations!', until: now + 2.5 };
      },
      () => {
        this.heliumUntil = now + 20;
        this.say('🎈 Helium-3 delivery delayed. Fridges run at half strength for 20 s.', 'bad');
      },
      () => {
        const victims = [...qubits].sort(() => Math.random() - 0.5).slice(0, 3);
        victims.forEach((q) => this.fault(q, 'miscalibrated'));
        this.say(`📉 Calibration drift overnight: ${victims.length} qubits now take gates wrong.`, 'bad');
      },
      () => {
        if (Math.random() < 0.4) {
          this.funding += 150;
          this.say('💰 Grant approved! +$150.', 'good');
        } else {
          this.funding = Math.max(0, this.funding - 80);
          this.say('📝 Budget audit: −$80.', 'bad');
        }
      },
    ];
    pickOne(options)();
  }

  private decohere(q: Block, seconds = rand(3, 7)) {
    if (q.fault && q.fault !== 'decohered') return;
    this.fault(q, 'decohered');
    q.faultUntil = this.now() + seconds;
  }

  private fault(b: Block, f: Fault) {
    if (b.fault && b.fault !== 'decohered') return;
    b.fault = f;
    this.setMarker(b, f !== 'decohered');
  }

  private setMarker(b: Block, on: boolean) {
    if (on && !b.marker) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.markerTex, depthTest: false }));
      s.scale.setScalar(0.55);
      s.position.y = 0.95;
      s.renderOrder = 10;
      b.mesh.add(s);
      b.marker = s;
    } else if (!on && b.marker) {
      b.mesh.remove(b.marker);
      b.marker.material.dispose();
      b.marker = undefined;
    }
  }

  /* ---------------- effects ---------------- */

  private burst(pos: THREE.Vector3, color: string) {
    const geo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    for (let i = 0; i < 10; i++) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, transparent: true }));
      mesh.position.copy(pos);
      this.scene.add(mesh);
      this.particles.push({ mesh, vel: new THREE.Vector3(rand(-2, 2), rand(1, 4), rand(-2, 2)), life: 0.7 });
    }
  }

  private wave(pos: THREE.Vector3) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.MeshBasicMaterial({ color: '#A8C4EC', wireframe: true, transparent: true, opacity: 0.5, depthWrite: false }),
    );
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.waves.push({ mesh, age: 0 });
  }

  private say(msg: string, tone: LogEntry['tone']) {
    this.log = [{ id: ++this.logId, msg, tone }, ...this.log].slice(0, 7);
  }

  /* ---------------- loop ---------------- */

  private resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private frame = (ms: number) => {
    if (this.disposed) return;
    const t = ms / 1000;
    const dt = Math.min(0.05, t - (this.lastTick || t));
    this.lastTick = t;

    if (t - this.lastEvent >= 1 || !this.lastEvent) {
      const { qubits, online } = this.compute();
      if (this.lastEvent) this.events(qubits, online);
      this.lastEvent = t;
      this.emitHud(qubits.length, online.length);
    } else if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) {
      const { qubits, online } = this.compute();
      this.emitHud(qubits.length, online.length);
    }

    const blackout = this.now() < this.blackoutUntil;
    this.hemi.intensity += ((blackout ? 0.25 : 1.0) - this.hemi.intensity) * 0.08;
    this.sun.intensity += ((blackout ? 0.2 : 1.3) - this.sun.intensity) * 0.08;

    for (const b of this.blocks.values()) {
      const s = b.mesh.scale.x;
      if (s < 1) b.mesh.scale.setScalar(Math.min(1, s + dt * 6));
      const base = this.cellToWorld(b.x, b.y, b.z);
      b.mesh.position.copy(base);
      if (b.marker) b.marker.position.y = 0.95 + Math.sin(t * 4) * 0.06;

      if (b.kind === 'qubit') {
        const ringMat = b.ring!.material as THREE.MeshStandardMaterial;
        if (b.fault === 'decohered') {
          b.mesh.position.add(new THREE.Vector3(rand(-0.05, 0.05), rand(-0.05, 0.05), rand(-0.05, 0.05)));
          b.mat.color.set('#5379AE');
          b.mat.emissive.set('#ffffff');
          b.mat.emissiveIntensity = Math.random() * 0.5;
        } else if (b.fault === 'miscalibrated') {
          b.mat.color.set('#5379AE');
          b.mat.emissive.set('#0474C4');
          b.mat.emissiveIntensity = Math.sin(t * 14) > 0 ? 1.4 : 0;
          b.ring!.rotation.y = Math.sin(t * 9) * 0.6;
        } else if (b.fault === 'leaky') {
          b.mesh.scale.setScalar(0.85 + Math.sin(t * 6) * 0.2);
          b.mat.emissive.set('#A8C4EC');
          b.mat.emissiveIntensity = 0.3;
        } else if (b.online) {
          b.mat.color.set('#A8C4EC');
          b.mat.emissive.set('#A8C4EC');
          b.mat.emissiveIntensity = 0.9 + Math.sin(t * 3 + b.phase) * 0.3;
          b.ring!.rotation.y = 0;
          b.ring!.rotation.z = t * 1.5 + b.phase;
        } else {
          b.mat.color.set('#2C444C');
          b.mat.emissive.set('#06457F');
          b.mat.emissiveIntensity = 0.15;
        }
        ringMat.emissiveIntensity = b.online ? 0.9 : 0.1;
      } else if (b.kind === 'cryo') {
        if (b.fault === 'warm') {
          b.mat.color.set('#2C444C');
          b.mat.emissive.set('#ffffff');
          b.mat.emissiveIntensity = (Math.sin(t * 5) + 1) * 0.15;
        } else {
          b.mat.color.set('#A8C4EC');
          b.mat.emissiveIntensity = 0;
        }
      } else if (b.kind === 'power') {
        b.mat.emissiveIntensity = blackout ? 0 : 0.5 + Math.sin(t * 2 + b.phase) * 0.15;
      }
    }

    for (const p of this.particles) {
      p.life -= dt;
      p.vel.y -= 9 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      (p.mesh.material as THREE.MeshStandardMaterial).opacity = Math.max(0, p.life / 0.7);
    }
    this.particles = this.particles.filter((p) => {
      if (p.life > 0) return true;
      this.scene.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
      return false;
    });
    for (const w of this.waves) {
      w.age += dt;
      w.mesh.scale.setScalar(0.3 + w.age * 3.5);
      (w.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.5 - w.age * 0.45);
    }
    this.waves = this.waves.filter((w) => {
      if (w.age < 1.1) return true;
      this.scene.remove(w.mesh);
      w.mesh.geometry.dispose();
      (w.mesh.material as THREE.Material).dispose();
      return false;
    });

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.frame);
  };

  private emitHud(qubits: number, online: number) {
    const now = this.now();
    if (this.toast && now > this.toast.until) this.toast = null;
    const problems = [...this.blocks.values()].filter((b) => b.fault && b.fault !== 'decohered').length + (now < this.blackoutUntil ? 1 : 0);
    this.onHud({
      funding: Math.floor(this.funding),
      qubits,
      online,
      lattice: this.lattice,
      best: this.best,
      logical: Math.floor(this.lattice / 49),
      temp: this.temp,
      blackout: now < this.blackoutUntil,
      fidelity: this.fidelity,
      goalPct: (this.lattice / GOAL) * 100,
      problems,
      hover: this.hoverInfo,
      log: this.log,
      toast: this.toast?.msg ?? null,
    });
  }
}

function faultText(f: Fault) {
  switch (f) {
    case 'decohered':
      return 'decohered. It will recover on its own in a few seconds.';
    case 'miscalibrated':
      return 'taking gates wrong! Recalibrate with the wrench.';
    case 'leaky':
      return 'leaked out of the qubit states. Fix with the wrench.';
    case 'warm':
      return 'failed and warming up! Repair with the wrench.';
  }
}

function makeMarkerTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#A8C4EC';
  g.beginPath();
  g.arc(32, 32, 28, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#262B40';
  g.font = 'bold 44px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('!', 32, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
