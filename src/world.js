import * as THREE from 'three';
import {
  FLOORS, ROOMS, ROOM_W, ROOM_D, FLOOR_H, SLAB_T, WALL_T, WALL_H, HOUSE_W,
  DOOR_W, DOOR_H, DOOR_Z, STAIRS, STAIR, FRONT_DOOR, floorY
} from './constants.js';
import { makeMaterials } from './textures.js';

// BoxGeometry whose UVs are scaled by real size so textures tile evenly.
export function boxGeo(w, h, d, tile = 2) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  // face order: +x, -x, +y, -y, +z, -z
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = faces[f];
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, (uv.getX(idx) * su) / tile, (uv.getY(idx) * sv) / tile);
    }
  }
  uv.needsUpdate = true;
  return g;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class World {
  constructor(scene) {
    this.scene = scene;
    this.mats = makeMaterials();
    this.boxes = []; // collision boxes {x0,x1,y0,y1,z0,z1,on,tag}
    this.ramps = []; // staircases
    this.lamps = []; // ceiling lights (pooled at render time)
    this.holes = new Array(FLOORS).fill(null);
    this.groups = [];

    for (let f = 0; f < FLOORS; f++) {
      const g = new THREE.Group();
      g.name = 'floor' + f;
      scene.add(g);
      this.groups.push(g);
    }
    for (const s of STAIRS) {
      const rx = s.room * ROOM_W;
      this.holes[s.from] = {
        x0: rx + STAIR.dx,
        x1: rx + STAIR.dx + STAIR.len,
        z0: STAIR.z0,
        z1: STAIR.z1
      };
    }

    this.buildSlabs();
    this.buildWalls();
    this.buildStairs();
    this.buildLamps();
    this.buildGround();
  }

  color(hex) {
    return this.mats.color(hex);
  }

  // Create a box mesh (and optionally a collision box) in floor group f.
  solid(f, x0, x1, y0, y1, z0, z1, mat, opts = {}) {
    const mesh = new THREE.Mesh(boxGeo(x1 - x0, y1 - y0, z1 - z0), mat);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    if (!opts.dynamic) {
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
    }
    this.groups[f].add(mesh);
    let box = null;
    if (opts.collide !== false) {
      box = { x0, x1, y0, y1, z0, z1, on: true, tag: opts.tag || '', mesh };
      this.boxes.push(box);
    }
    return { mesh, box };
  }

  // Invisible collision box
  addCollider(x0, x1, y0, y1, z0, z1, tag = '') {
    const box = { x0, x1, y0, y1, z0, z1, on: true, tag, mesh: null };
    this.boxes.push(box);
    return box;
  }

  buildSlabs() {
    const m = this.mats;
    const slabMats = [m.slabSide, m.slabSide, m.floor, m.ceil, m.slabSide, m.slabSide];
    const x0 = -WALL_T / 2, x1 = HOUSE_W + WALL_T / 2;
    const z0 = -WALL_T / 2, z1 = ROOM_D + WALL_T / 2;
    for (let f = 0; f <= FLOORS; f++) {
      const g = Math.min(f, FLOORS - 1);
      const top = floorY(f);
      const bot = f === 0 ? top - 0.5 : top - SLAB_T;
      const hole = f < FLOORS ? this.holes[f] : null;
      const put = (a, b, c, d) => this.solid(g, a, b, bot, top, c, d, slabMats, { collide: false });
      if (!hole) {
        put(x0, x1, z0, z1);
      } else {
        put(x0, hole.x0, z0, z1);
        put(hole.x1, x1, z0, z1);
        put(hole.x0, hole.x1, z0, hole.z0);
        put(hole.x0, hole.x1, hole.z1, z1);
      }
    }
  }

  buildWalls() {
    const T = WALL_T;
    for (let f = 0; f < FLOORS; f++) {
      const y0 = floorY(f), y1 = y0 + WALL_H, wm = this.mats.walls[f];
      // outer walls: west, east, north
      this.solid(f, -T / 2, T / 2, y0, y1, -T / 2, ROOM_D + T / 2, wm);
      this.solid(f, HOUSE_W - T / 2, HOUSE_W + T / 2, y0, y1, -T / 2, ROOM_D + T / 2, wm);
      this.solid(f, -T / 2, HOUSE_W + T / 2, y0, y1, ROOM_D - T / 2, ROOM_D + T / 2, wm);
      // south wall (with the front door gap on the ground floor)
      if (f === 0) {
        this.solid(0, -T / 2, FRONT_DOOR.x0, y0, y1, -T / 2, T / 2, wm);
        this.solid(0, FRONT_DOOR.x1, HOUSE_W + T / 2, y0, y1, -T / 2, T / 2, wm);
        this.solid(0, FRONT_DOOR.x0, FRONT_DOOR.x1, y0 + DOOR_H, y1, -T / 2, T / 2, wm, { collide: false });
      } else {
        this.solid(f, -T / 2, HOUSE_W + T / 2, y0, y1, -T / 2, T / 2, wm);
      }
      // interior walls with a doorway each
      for (let k = 1; k < ROOMS; k++) {
        const x = k * ROOM_W;
        const dz = DOOR_Z[k];
        const a = dz - DOOR_W / 2, b = dz + DOOR_W / 2;
        this.solid(f, x - T / 2, x + T / 2, y0, y1, -T / 2, a, wm);
        this.solid(f, x - T / 2, x + T / 2, y0, y1, b, ROOM_D + T / 2, wm);
        this.solid(f, x - T / 2, x + T / 2, y0 + DOOR_H, y1, a, b, wm, { collide: false });
      }
    }
  }

  buildStairs() {
    const rail = this.color(0x2b1b10);
    for (const s of STAIRS) {
      const h = this.holes[s.from];
      const U = floorY(s.from);
      const L = U - FLOOR_H;
      const len = h.x1 - h.x0;
      this.ramps.push({
        x0: h.x0, x1: h.x1, z0: h.z0, z1: h.z1, U, L,
        H: (x) => U - ((x - h.x0) / len) * FLOOR_H
      });

      // solid-looking steps
      const N = STAIR.steps;
      const sw = len / N;
      for (let i = 0; i < N; i++) {
        const xa = h.x0 + i * sw;
        const top = U - (i + 0.5) * (FLOOR_H / N);
        this.solid(s.from, xa, xa + sw, L, top, h.z0, h.z1, this.mats.stair, { collide: false });
      }
      // side rails (full height so they also block the lower floor)
      this.solid(s.from, h.x0 + 1, h.x1, L, U + 1, h.z0 - 0.1, h.z0 + 0.1, rail);
      this.solid(s.from, h.x0 + 1, h.x1, L, U + 1, h.z1 - 0.1, h.z1 + 0.1, rail);
      // balustrade across the far hole edge on the upper floor
      this.solid(s.from, h.x1 - 0.05, h.x1 + 0.15, U, U + 1, h.z0 - 0.1, h.z1 + 0.1, rail);
    }
  }

  buildLamps() {
    const bulbGeo = new THREE.SphereGeometry(0.12, 8, 8);
    const cordGeo = new THREE.BoxGeometry(0.02, 0.4, 0.02);
    for (let f = 0; f < FLOORS; f++) {
      for (let i = 0; i < ROOMS; i++) {
        const on = (f * 5 + i * 3) % 7 !== 0;
        const x = i * ROOM_W + 5, y = floorY(f) + WALL_H - 0.25, z = 10;
        const bulb = new THREE.Mesh(
          bulbGeo,
          new THREE.MeshBasicMaterial({ color: on ? 0xffe2a8 : 0x222222 })
        );
        bulb.position.set(x, y, z);
        const cord = new THREE.Mesh(cordGeo, this.color(0x111111));
        cord.position.set(x, y + 0.3, z);
        this.groups[f].add(bulb, cord);
        this.lamps.push({ x, y, z, floor: f, on, k: 1 });
      }
    }
  }

  buildGround() {
    const geo = new THREE.PlaneGeometry(400, 400);
    const mat = new THREE.MeshStandardMaterial({ color: 0x1a2118, roughness: 1 });
    const ground = new THREE.Mesh(geo, mat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(HOUSE_W / 2, -0.02, ROOM_D / 2);
    this.scene.add(ground);
  }

  // ---- queries -------------------------------------------------------

  floorIndex(y) {
    return clamp(Math.floor((y + 1.0) / FLOOR_H), 0, FLOORS - 1);
  }

  roomIndex(x) {
    return clamp(Math.floor(x / ROOM_W), 0, ROOMS - 1);
  }

  setActiveFloor(f) {
    this.groups.forEach((g, i) => (g.visible = Math.abs(i - f) <= 1));
  }

  // Highest walkable surface at (x,z) that is at most 0.6 above `feet`.
  groundAt(x, z, feet) {
    let best = -Infinity;
    if (0 <= feet + 0.6) best = 0; // ground floor and the yard outside
    const inside = x >= 0 && x <= HOUSE_W && z >= 0 && z <= ROOM_D;
    if (inside) {
      for (let f = 1; f < FLOORS; f++) {
        const y = floorY(f);
        if (y > feet + 0.6) break;
        const h = this.holes[f];
        if (h && x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) continue;
        best = Math.max(best, y);
      }
    }
    for (const r of this.ramps) {
      if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) {
        const H = r.H(x);
        if (H <= feet + 0.6) best = Math.max(best, H);
      }
    }
    return best === -Infinity ? 0 : best;
  }

  // Circle (radius r, height h) vs walls/props, plus the underside of stairs.
  isBlocked(x, z, feet, r = 0.35, h = 1.7) {
    if (x < -20 || x > HOUSE_W + 20 || z < -20 || z > ROOM_D + 20) return true;
    for (const b of this.boxes) {
      if (!b.on) continue;
      if (feet + h <= b.y0 + 0.02 || feet >= b.y1 - 0.12) continue;
      const cx = clamp(x, b.x0, b.x1);
      const cz = clamp(z, b.z0, b.z1);
      const dx = x - cx, dz = z - cz;
      if (dx * dx + dz * dz < r * r) return true;
    }
    for (const rp of this.ramps) {
      if (x >= rp.x0 && x <= rp.x1 && z >= rp.z0 && z <= rp.z1) {
        const H = rp.H(x);
        if (H > feet + 0.6 && H < feet + 5) return true;
      }
    }
    return false;
  }

  // Keep an entity's feet glued to the ground; fall if nothing is below.
  snap(e, dt) {
    const g = this.groundAt(e.pos.x, e.pos.z, e.pos.y);
    if (g >= e.pos.y - 0.001 || e.pos.y - g < 0.6) {
      e.pos.y = g;
      e.vy = 0;
    } else {
      e.vy -= 20 * dt;
      e.pos.y = Math.max(g, e.pos.y + e.vy * dt);
    }
  }

  // 2D line of sight at roughly eye height `y + 1.2`.
  hasLOS(ax, az, bx, bz, y) {
    const hh = y + 1.2;
    for (const b of this.boxes) {
      if (!b.on || b.y0 >= hh || b.y1 <= hh) continue;
      if (segHitsBox(ax, az, bx, bz, b)) return false;
    }
    return true;
  }
}

function segHitsBox(ax, az, bx, bz, b) {
  let t0 = 0, t1 = 1;
  const axes = [
    [ax, bx - ax, b.x0, b.x1],
    [az, bz - az, b.z0, b.z1]
  ];
  for (const [p, d, mn, mx] of axes) {
    if (Math.abs(d) < 1e-8) {
      if (p < mn || p > mx) return false;
    } else {
      let ta = (mn - p) / d;
      let tb = (mx - p) / d;
      if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta);
      t1 = Math.min(t1, tb);
      if (t0 > t1) return false;
    }
  }
  return true;
}
