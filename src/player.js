import * as THREE from 'three';
import { PLAYER_START, floorY } from './constants.js';

const RADIUS = 0.35;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Player {
  constructor(camera, world, audio) {
    this.camera = camera;
    this.world = world;
    this.audio = audio;
    this.pos = new THREE.Vector3(PLAYER_START.x, floorY(PLAYER_START.floor), PLAYER_START.z);
    this.yaw = 0;
    this.pitch = 0;
    this.vy = 0;
    this.height = 1.7;
    this.stamina = 1;
    this.exhausted = false;
    this.crouching = false;
    this.running = false;
    this.stepDist = 0;
    this.bob = 0;
    this.onNoise = null; // (x, y, z, radius) => void
  }

  look(dx, dy) {
    this.yaw -= dx * 0.0022;
    this.pitch = clamp(this.pitch - dy * 0.0022, -1.45, 1.45);
  }

  update(dt, keys) {
    this.crouching = !!keys.crouch;
    const targetH = this.crouching ? 1.0 : 1.7;
    this.height += (targetH - this.height) * Math.min(1, dt * 10);

    let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let mz = (keys.forward ? 1 : 0) - (keys.back ? 1 : 0);
    const moving = mx !== 0 || mz !== 0;

    let speed = this.crouching ? 1.6 : 3.2;
    const wantRun =
      keys.run && moving && !this.crouching && this.stamina > 0.02 && !this.exhausted;
    this.running = wantRun;
    if (wantRun) {
      speed = 5.4;
      this.stamina -= dt * 0.17;
      if (this.stamina <= 0) {
        this.stamina = 0;
        this.exhausted = true;
      }
    } else {
      this.stamina = Math.min(1, this.stamina + dt * (moving ? 0.08 : 0.16));
      if (this.exhausted && this.stamina > 0.25) this.exhausted = false;
    }

    if (moving) {
      const l = Math.hypot(mx, mz);
      mx /= l;
      mz /= l;
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      const vx = (-sin * mz + cos * mx) * speed * dt;
      const vz = (-cos * mz - sin * mx) * speed * dt;
      const h = this.crouching ? 1.0 : 1.7;

      const nx = this.pos.x + vx;
      if (!this.world.isBlocked(nx, this.pos.z, this.pos.y, RADIUS, h)) this.pos.x = nx;
      const nz = this.pos.z + vz;
      if (!this.world.isBlocked(this.pos.x, nz, this.pos.y, RADIUS, h)) this.pos.z = nz;

      // footsteps (and the noise Granny can hear)
      this.stepDist += speed * dt;
      const stride = wantRun ? 1.7 : this.crouching ? 1.4 : 1.25;
      if (this.stepDist > stride) {
        this.stepDist = 0;
        this.audio.step(wantRun ? 1 : this.crouching ? 0.15 : 0.5);
        if (this.onNoise) {
          this.onNoise(this.pos.x, this.pos.y, this.pos.z, wantRun ? 12 : this.crouching ? 1.5 : 4.5);
        }
      }
      this.bob += dt * speed * 2.2;
    }

    this.world.snap(this, dt);

    const eyeY = this.pos.y + this.height - 0.15 + (moving ? Math.sin(this.bob) * 0.03 : 0);
    this.camera.position.set(this.pos.x, eyeY, this.pos.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
