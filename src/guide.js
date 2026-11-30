import * as THREE from 'three';
import { buildNavGraph, route } from './granny.js';
import { STAIR, floorY } from './constants.js';

const MAX_SEG = 200;
const WIDTH = 0.5;
const LIFT = 0.06;

function arrowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 64);
  g.strokeStyle = '#59ff9a';
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(16, 10);
  g.lineTo(46, 32);
  g.lineTo(16, 54);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A glowing strip of moving arrows on the floor that leads to the current objective.
export class Guide {
  constructor(scene, world) {
    this.world = world;
    this.graph = buildNavGraph();
    this.enabled = true;
    this.timer = 0;
    this.lastStep = -1;
    this.pathPts = [];
    this.tex = arrowTexture();

    this.pos = new Float32Array(MAX_SEG * 6 * 3);
    this.uv = new Float32Array(MAX_SEG * 6 * 2);
    this.posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.uvAttr = new THREE.BufferAttribute(this.uv, 2).setUsage(THREE.DynamicDrawUsage);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', this.posAttr);
    geo.setAttribute('uv', this.uvAttr);
    geo.setDrawRange(0, 0);
    this.geo = geo;

    const mat = new THREE.MeshBasicMaterial({
      map: this.tex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (!this.enabled) this.mesh.visible = false;
  }

  nearest(p, needLOS = true) {
    const ns = this.graph.nodes;
    let best = 0;
    let bd = Infinity;
    for (let i = 0; i < ns.length; i++) {
      const n = ns[i];
      let d = Math.hypot(n.x - p.x, n.z - p.z) + Math.abs(n.y - p.y) * 2.5;
      if (needLOS && d < 25 && !this.world.hasLOS(p.x, p.z, n.x, n.z, (p.y + n.y) / 2)) d += 60;
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  // Turn node ids into points; stair links get extra points that follow the ramp.
  expand(ids) {
    const ns = this.graph.nodes;
    const zMid = (STAIR.z0 + STAIR.z1) / 2;
    const out = [];
    for (let i = 0; i < ids.length; i++) {
      const n = ns[ids[i]];
      if (i > 0) {
        const a = ns[ids[i - 1]];
        if (Math.abs(a.y - n.y) > 1) {
          const hi = a.y > n.y ? a : n;
          const r = this.world.ramps.find(
            (rp) => Math.abs(rp.U - hi.y) < 0.01 && Math.abs(rp.x0 - hi.x) < 1.5
          );
          if (r) {
            const p0 = { x: r.x0, y: r.U, z: zMid };
            const p1 = { x: r.x1, y: r.L, z: zMid };
            if (a === hi) out.push(p0, p1);
            else out.push(p1, p0);
          }
        }
      }
      out.push({ x: n.x, y: n.y, z: n.z });
    }
    return out;
  }

  rebuild(points) {
    const pos = this.pos;
    const uv = this.uv;
    let n = 0;
    let u = 0;
    for (let i = 0; i < points.length - 1 && n < MAX_SEG; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const flat = Math.hypot(dx, dz);
      if (flat < 0.05) continue;
      const len = Math.hypot(dx, b.y - a.y, dz);
      const sx = (-dz / flat) * (WIDTH / 2);
      const sz = (dx / flat) * (WIDTH / 2);
      const ya = a.y + LIFT;
      const yb = b.y + LIFT;
      const u0 = u / WIDTH;
      const u1 = (u + len) / WIDTH;
      u += len;

      const v = [
        [a.x - sx, ya, a.z - sz, u0, 0],
        [a.x + sx, ya, a.z + sz, u0, 1],
        [b.x + sx, yb, b.z + sz, u1, 1],
        [a.x - sx, ya, a.z - sz, u0, 0],
        [b.x + sx, yb, b.z + sz, u1, 1],
        [b.x - sx, yb, b.z - sz, u1, 0]
      ];
      for (let k = 0; k < 6; k++) {
        const o = (n * 6 + k) * 3;
        pos[o] = v[k][0];
        pos[o + 1] = v[k][1];
        pos[o + 2] = v[k][2];
        const q = (n * 6 + k) * 2;
        uv[q] = v[k][3];
        uv[q + 1] = v[k][4];
      }
      n++;
    }
    this.geo.setDrawRange(0, n * 6);
    this.posAttr.needsUpdate = true;
    this.uvAttr.needsUpdate = true;
  }

  update(dt, player, obj) {
    const show = this.enabled && !!obj;
    this.mesh.visible = show;
    if (!show) return;

    this.tex.offset.x -= dt * 1.4; // arrows flow toward the goal
    const p = player.pos;
    const goal = { x: obj.x, y: floorY(obj.floor), z: obj.z };

    this.timer -= dt;
    if (this.timer <= 0 || this.lastStep !== obj.step) {
      this.timer = 0.4;
      this.lastStep = obj.step;
      const from = this.nearest(p, true);
      const to = this.nearest(goal, false);
      this.pathPts = this.expand(route(this.graph, from, to));
    }

    let pts = [
      { x: p.x, y: p.y, z: p.z },
      ...this.pathPts,
      ...(obj.via || []).map((v) => ({ x: v.x, y: goal.y, z: v.z })),
      goal
    ];

    // Cut the line down to the furthest point we can already see in a straight line.
    for (let i = pts.length - 1; i >= 1; i--) {
      const q = pts[i];
      if (Math.abs(q.y - p.y) > 1.0) continue;
      if (Math.hypot(q.x - p.x, q.z - p.z) > 16) continue;
      if (this.world.hasLOS(p.x, p.z, q.x, q.z, p.y)) {
        pts = [pts[0], ...pts.slice(i)];
        break;
      }
    }
    this.rebuild(pts);
  }
}
