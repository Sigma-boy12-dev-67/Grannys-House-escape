import * as THREE from 'three';
import {
  FLOORS, ROOMS, ROOM_W, DOOR_Z, STAIRS, STAIR, GRANNY_START, floorY
} from './constants.js';

// ---------------------------------------------------------------------------
// Navigation graph: room centres, doorways and both ends of every staircase.
// ---------------------------------------------------------------------------
export function buildNavGraph() {
  const nodes = [];
  const adj = [];
  const add = (x, y, z, floor) => {
    nodes.push({ x, y, z, floor });
    adj.push([]);
    return nodes.length - 1;
  };
  const link = (a, b) => {
    const d = Math.hypot(
      nodes[a].x - nodes[b].x,
      nodes[a].y - nodes[b].y,
      nodes[a].z - nodes[b].z
    );
    adj[a].push({ to: b, d });
    adj[b].push({ to: a, d });
  };

  const centers = [];
  const doors = [];
  for (let f = 0; f < FLOORS; f++) {
    centers[f] = [];
    doors[f] = [];
    for (let i = 0; i < ROOMS; i++) {
      centers[f][i] = add(i * ROOM_W + 5, floorY(f), 10, f);
    }
    for (let k = 1; k < ROOMS; k++) {
      doors[f][k] = add(k * ROOM_W, floorY(f), DOOR_Z[k], f);
    }
    for (let i = 0; i < ROOMS; i++) {
      if (i > 0) link(centers[f][i], doors[f][i]);
      if (i < ROOMS - 1) link(centers[f][i], doors[f][i + 1]);
    }
  }

  const zMid = (STAIR.z0 + STAIR.z1) / 2;
  for (const s of STAIRS) {
    const rx = s.room * ROOM_W;
    const top = add(rx + STAIR.dx - 0.8, floorY(s.from), zMid, s.from);
    const bot = add(rx + STAIR.dx + STAIR.len + 1.0, floorY(s.from - 1), zMid, s.from - 1);
    link(top, centers[s.from][s.room]);
    link(bot, centers[s.from - 1][s.room]);
    link(top, bot);
  }
  return { nodes, adj };
}

export function route(graph, from, to) {
  const { nodes, adj } = graph;
  const n = nodes.length;
  const dist = new Array(n).fill(Infinity);
  const prev = new Array(n).fill(-1);
  const done = new Array(n).fill(false);
  dist[from] = 0;
  for (;;) {
    let u = -1;
    let b = Infinity;
    for (let i = 0; i < n; i++) {
      if (!done[i] && dist[i] < b) {
        b = dist[i];
        u = i;
      }
    }
    if (u < 0 || u === to) break;
    done[u] = true;
    for (const e of adj[u]) {
      const nd = dist[u] + e.d;
      if (nd < dist[e.to]) {
        dist[e.to] = nd;
        prev[e.to] = u;
      }
    }
  }
  if (dist[to] === Infinity) return [];
  const path = [];
  for (let c = to; c !== -1; c = prev[c]) path.unshift(c);
  return path;
}

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d * t;
}

// ---------------------------------------------------------------------------
// Granny's body (primitives only)
// ---------------------------------------------------------------------------
function buildModel() {
  const group = new THREE.Group();
  const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, ...o });
  const dress = mat(0x6a4a5a);
  const skin = mat(0xc8a98c);
  const hair = mat(0xc9c9c9);
  const stock = mat(0x9a8a80);
  const wood = mat(0x7a5a38);

  const body = new THREE.Group();
  body.position.y = 0.95;
  body.rotation.x = 0.18; // hunched
  group.add(body);

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 0.75, 12), dress);
  skirt.position.y = -0.15;
  body.add(skirt);
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.5, 12), dress);
  torso.position.y = 0.4;
  body.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), skin);
  head.position.set(0, 0.88, 0.05);
  body.add(head);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), hair);
  hairCap.scale.set(1, 0.7, 1.05);
  hairCap.position.set(0, 0.97, 0.0);
  body.add(hairCap);
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), hair);
  bun.position.set(0, 1.05, -0.12);
  body.add(bun);

  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), eyeMat);
    eye.position.set(s * 0.06, 0.9, 0.19);
    body.add(eye);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 6), skin);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.86, 0.24);
  body.add(nose);

  const arms = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.27, 0.6, 0);
    pivot.rotation.x = -1.25;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, 0.08), dress);
    arm.position.y = -0.27;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), skin);
    hand.position.y = -0.56;
    pivot.add(arm, hand);
    if (s === 1) {
      const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.065, 0.75, 8), wood);
      bat.position.set(0, -0.7, 0.02);
      pivot.add(bat);
    }
    body.add(pivot);
    arms.push(pivot);
  }

  const legs = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.1, 0.5, 0);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), stock);
    leg.position.y = -0.25;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.2), mat(0x1a1a1a));
    shoe.position.set(0, -0.5, 0.04);
    pivot.add(leg, shoe);
    group.add(pivot);
    legs.push(pivot);
  }

  return { group, legs, arms };
}

// ---------------------------------------------------------------------------
// Granny AI: patrol -> investigate noises -> chase when she sees you.
// ---------------------------------------------------------------------------
export class Granny {
  constructor(scene, world, audio) {
    this.world = world;
    this.audio = audio;
    this.graph = buildNavGraph();
    this.model = buildModel();
    scene.add(this.model.group);

    this.pos = new THREE.Vector3(GRANNY_START.x, floorY(GRANNY_START.floor), GRANNY_START.z);
    this.vy = 0;
    this.heading = 0;
    this.state = 'patrol'; // patrol | investigate | chase
    this.path = [];
    this.goalNode = -1;
    this.wait = 4; // gives the player a few seconds at the start
    this.hunchT = 45; // every so often she heads toward your floor
    this.loseTimer = 0;
    this.lastSeen = new THREE.Vector3();
    this.recalcT = 0;
    this.noDirect = 0;
    this.stuckT = 0;
    this.stepT = 0;
    this.walkPhase = 0;
    this.sees = false;
    this.onCatch = null;
    this.safe = false; // admin: harmless ghost mode
  }

  nearestNode(p, visible = true) {
    const ns = this.graph.nodes;
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < ns.length; i++) {
      const n = ns[i];
      let d = Math.hypot(n.x - p.x, n.z - p.z) + Math.abs(n.y - p.y) * 2.5;
      if (visible && d < 25 && !this.world.hasLOS(p.x, p.z, n.x, n.z, (p.y + n.y) / 2)) d += 60;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  setGoal(idx) {
    this.goalNode = idx;
    this.path = route(this.graph, this.nearestNode(this.pos), idx);
  }

  // Admin safe mode: she never sees, hears or catches you, and looks like a ghost.
  setSafe(on) {
    this.safe = !!on;
    if (this.safe) {
      this.state = 'patrol';
      this.path = [];
      this.goalNode = -1;
      this.wait = 1;
      this.sees = false;
      this.loseTimer = 0;
    }
    this.model.group.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        m.transparent = this.safe;
        m.opacity = this.safe ? 0.35 : 1;
        m.depthWrite = !this.safe;
        m.needsUpdate = true;
      }
    });
  }

  // Called by the game whenever something makes a noise.
  hear(x, y, z, radius) {
    if (this.safe || this.state === 'chase') return;
    const d = Math.hypot(x - this.pos.x, z - this.pos.z) + Math.abs(y - this.pos.y) * 3;
    if (d > radius) return;
    this.state = 'investigate';
    this.setGoal(this.nearestNode({ x, y, z }, false));
  }

  pickGoal(p, toPlayer) {
    const ns = this.graph.nodes;
    let goal;
    if (toPlayer) {
      goal = this.nearestNode(p, false);
    } else {
      const same = [];
      ns.forEach((n, i) => {
        if (Math.abs(n.y - p.y) < 2.5) same.push(i);
      });
      const pool = same.length && Math.random() < 0.5 ? same : ns.map((_, i) => i);
      goal = pool[Math.floor(Math.random() * pool.length)];
    }
    this.state = 'patrol';
    this.setGoal(goal);
  }

  moveToward(tx, tz, speed, dt) {
    const dx = tx - this.pos.x;
    const dz = tz - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-4) return 0;
    const sx = dx / d;
    const sz = dz / d;
    const stepL = Math.min(d, speed * dt);
    this.heading = lerpAngle(this.heading, Math.atan2(sx, sz), Math.min(1, dt * 8));
    let moved = 0;
    const nx = this.pos.x + sx * stepL;
    if (!this.world.isBlocked(nx, this.pos.z, this.pos.y, 0.4, 1.7)) {
      this.pos.x = nx;
      moved += Math.abs(sx * stepL);
    }
    const nz = this.pos.z + sz * stepL;
    if (!this.world.isBlocked(this.pos.x, nz, this.pos.y, 0.4, 1.7)) {
      this.pos.z = nz;
      moved += Math.abs(sz * stepL);
    }
    return moved;
  }

  followPath(dt, speed) {
    if (!this.path.length) return 0;
    const n = this.graph.nodes[this.path[0]];
    const d = Math.hypot(n.x - this.pos.x, n.z - this.pos.z);
    if (d < 0.45) {
      this.path.shift();
      return 0;
    }
    return this.moveToward(n.x, n.z, speed, dt);
  }

  update(dt, player) {
    const w = this.world;
    const p = player.pos;
    const dx = p.x - this.pos.x;
    const dz = p.z - this.pos.z;
    const dy = Math.abs(p.y - this.pos.y);
    const dist = Math.hypot(dx, dz);

    // --- vision: a cone in front of her, shorter range if you crouch ---
    let sees = false;
    const range = player.crouching ? 6 : 13;
    if (!this.safe && dy < 2.2 && dist < range) {
      const dot =
        dist > 0.01 ? (Math.sin(this.heading) * dx + Math.cos(this.heading) * dz) / dist : 1;
      if (dist < 2.5 || dot > 0.3) {
        sees = w.hasLOS(this.pos.x, this.pos.z, p.x, p.z, (this.pos.y + p.y) / 2);
      }
    }
    this.sees = sees;

    if (sees) {
      if (this.state !== 'chase') this.audio.sting();
      this.state = 'chase';
      this.lastSeen.copy(p);
      this.loseTimer = 0;
    } else if (this.state === 'chase') {
      this.loseTimer += dt;
      if (this.loseTimer > 7) {
        this.state = 'patrol';
        this.path = [];
        this.goalNode = -1;
        this.wait = 1.5;
      }
    }

    // --- movement ---
    let moved = 0;
    let speed = 1.7;
    let wantMove = false;
    this.noDirect = Math.max(0, this.noDirect - dt);

    if (this.state === 'chase') {
      speed = 3.7;
      wantMove = true;
      if (sees && dist < 5 && dy < 1.1 && this.noDirect <= 0) {
        moved = this.moveToward(p.x, p.z, speed, dt);
        if (moved < speed * dt * 0.15) this.noDirect = 1.0;
        this.path = [];
        this.goalNode = -1;
      } else {
        this.recalcT -= dt;
        if (this.recalcT <= 0) {
          this.recalcT = 0.4;
          const target = sees ? p : this.lastSeen;
          const g = this.nearestNode(target, false);
          if (g !== this.goalNode || !this.path.length) this.setGoal(g);
        }
        moved = this.followPath(dt, speed);
      }
    } else {
      speed = this.state === 'investigate' ? 2.6 : 1.7;
      if (this.path.length) {
        wantMove = true;
        moved = this.followPath(dt, speed);
        if (!this.path.length) {
          this.wait = this.state === 'investigate' ? 2.5 : 1.5 + Math.random() * 2.5;
          this.state = 'patrol';
        }
      } else {
        this.wait -= dt;
        this.hunchT -= dt;
        if (this.wait <= 0) {
          const hunch = this.hunchT <= 0;
          if (hunch) this.hunchT = 40 + Math.random() * 30;
          this.pickGoal(p, hunch);
        }
      }
    }

    // --- stuck protection: hop to the next waypoint ---
    if (wantMove && moved < speed * dt * 0.15) this.stuckT += dt;
    else this.stuckT = 0;
    if (this.stuckT > 1.8) {
      this.stuckT = 0;
      if (this.path.length) {
        const n = this.graph.nodes[this.path[0]];
        this.pos.set(n.x, n.y, n.z);
        this.path.shift();
      }
    }

    w.snap(this, dt);

    // --- visuals ---
    const m = this.model;
    m.group.position.copy(this.pos);
    m.group.rotation.y = this.heading;
    if (moved > 0.001) this.walkPhase += moved * 5;
    const swing = moved > 0.001 ? Math.sin(this.walkPhase) * 0.6 : 0;
    m.legs[0].rotation.x = swing;
    m.legs[1].rotation.x = -swing;
    m.arms[0].rotation.x = -1.25 + swing * 0.15;
    m.arms[1].rotation.x = -1.25 - swing * 0.15;

    // --- footsteps heard by the player ---
    this.stepT += moved;
    if (this.stepT > 0.9) {
      this.stepT = 0;
      const d3 = Math.hypot(dx, dz) + dy * 3;
      this.audio.grannyStep(d3);
    }

    // --- caught! ---
    if (!this.safe && dist < 1.15 && dy < 1.4 && this.state === 'chase' && this.onCatch) this.onCatch();
  }
}
