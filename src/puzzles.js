import * as THREE from 'three';
import { floorY, FRONT_DOOR, WALL_T, DOOR_H } from './constants.js';
import { makePortraitTexture, makeRugTexture } from './textures.js';

const ease = (p) => p * p * (3 - 2 * p);

function makeKey() {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({
    color: 0xd4a437, metalness: 0.8, roughness: 0.3, emissive: 0x3a2a05
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 8, 14), gold);
  ring.position.x = -0.14;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 6), gold);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.x = 0.02;
  g.add(ring, shaft);
  for (let i = 0; i < 2; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.06, 0.02), gold);
    tooth.position.set(0.09 + i * 0.04, -0.03, 0);
    g.add(tooth);
  }
  g.scale.setScalar(1.5);
  return g;
}

export class Puzzles {
  constructor({ world, ui, audio, noise, player }) {
    this.world = world;
    this.ui = ui;
    this.audio = audio;
    this.noise = noise;
    this.player = player;

    this.items = []; // interactables
    this.tweens = [];
    this.keyMeshes = [];
    this.keysHeld = 0;
    this.locksOpened = 0;
    this.doorOpen = false;
    this.escaped = false;
    this.onEscape = null;

    this.buildPicture(); // key 1: floor 4, behind the portrait
    this.buildCupboard(); // key 2: floor 3, shelf in hidden room behind the cupboard
    this.buildCarpet(); // key 3: floor 2, under the carpet by the stairs
    this.buildFrontDoor(); // ground floor, 3 locks
    this.buildNotes();

    this.byTag = {};
    for (const it of this.items) if (it.tag) this.byTag[it.tag] = it;
    this.buildObjectives();
  }

  tween(dur, fn, done) {
    this.tweens.push({ t: 0, dur, fn, done });
  }

  refreshKeys() {
    this.ui.setKeys(this.keysHeld, this.locksOpened);
  }

  update(dt, time) {
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      tw.t += dt;
      const p = Math.min(1, tw.t / tw.dur);
      tw.fn(p);
      if (p >= 1) {
        this.tweens.splice(i, 1);
        if (tw.done) tw.done();
      }
    }
    for (const k of this.keyMeshes) {
      if (!k.visible) continue;
      k.rotation.y += dt * 1.5;
      k.position.y = k.userData.baseY + Math.sin(time * 2) * 0.03;
    }
    if (this.doorOpen && !this.escaped && this.player.pos.z < -0.7) {
      this.escaped = true;
      if (this.onEscape) this.onEscape();
    }
  }

  // Best interactable the player is looking at and close to.
  getTarget(player, camera) {
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    const eye = camera.position;
    let best = null;
    let bd = Infinity;
    for (const it of this.items) {
      if (!it.enabled) continue;
      if (!it.label()) continue;
      const dx = it.pos.x - eye.x, dy = it.pos.y - eye.y, dz = it.pos.z - eye.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > it.r) continue;
      if (Math.abs(it.pos.y - player.pos.y) > 3) continue;
      const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / d;
      if (dot < 0.4 && d > 0.8) continue;
      if (!this.world.hasLOS(eye.x, eye.z, it.pos.x, it.pos.z, player.pos.y)) continue;
      if (d < bd) {
        bd = d;
        best = it;
      }
    }
    return best;
  }

  makeKeyPickup(f, x, y, z, { visible, label, tag }) {
    const mesh = makeKey();
    mesh.position.set(x, y, z);
    mesh.userData.baseY = y;
    mesh.visible = visible;
    this.world.groups[f].add(mesh);
    this.keyMeshes.push(mesh);
    const item = {
      enabled: visible,
      pos: new THREE.Vector3(x, y, z),
      r: 2.4,
      tag,
      taken: false,
      label: () => label,
      use: () => {
        item.enabled = false;
        item.taken = true;
        mesh.visible = false;
        this.keysHeld++;
        this.refreshKeys();
        this.audio.chime();
        this.ui.toast(`Key found (${this.keysHeld + this.locksOpened}/3)`);
      }
    };
    this.items.push(item);
    return { mesh, item };
  }

  // ---- Key 1: behind the portrait (floor 4, Portrait Hall) --------------
  buildPicture() {
    const f = 3;
    const U = floorY(f);
    const x = 35;
    const y = U + 1.9;
    const wallZ = 20 - WALL_T / 2;

    const frameGroup = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.4, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x3b2412, roughness: 0.7 })
    );
    const canvas = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 1.2),
      new THREE.MeshStandardMaterial({ map: makePortraitTexture(), roughness: 0.9 })
    );
    canvas.rotation.y = Math.PI; // face the room (-z)
    canvas.position.z = -0.052;
    frameGroup.add(frame, canvas);
    frameGroup.position.set(x, y, wallZ - 0.06);
    this.world.groups[f].add(frameGroup);

    const niche = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.6, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x0b0b0b })
    );
    niche.position.set(x, y, wallZ - 0.02);
    niche.visible = false;
    this.world.groups[f].add(niche);

    const keyPick = this.makeKeyPickup(f, x, y - 0.02, wallZ - 0.2, {
      visible: false,
      tag: 'key1',
      label: 'Take the key'
    });

    const item = {
      enabled: true,
      pos: new THREE.Vector3(x, y, wallZ - 0.2),
      r: 2.8,
      tag: 'portrait',
      label: () => 'Take down the portrait',
      use: () => {
        item.enabled = false;
        this.audio.thump(0.6);
        this.noise(x, U, 19, 12);
        const startZ = wallZ - 0.06;
        this.tween(
          0.9,
          (p) => {
            const e = p * p;
            frameGroup.position.y = y - (y - (U + 0.55)) * e;
            frameGroup.position.z = startZ - 0.35 * e;
            frameGroup.rotation.x = -1.2 * e;
          },
          () => {
            niche.visible = true;
            keyPick.mesh.visible = true;
            keyPick.item.enabled = true;
            this.audio.thump(0.3);
            this.ui.toast('There was a key hidden behind it!');
          }
        );
      }
    };
    this.items.push(item);
  }

  // ---- Key 2: hidden closet behind the cupboard (floor 3, Dusty Study) ----
  buildCupboard() {
    const f = 2;
    const U = floorY(f);
    const world = this.world;
    const wm = world.mats.walls[f];
    const y0 = U;
    const y1 = U + 3.7;

    // closet walls: east wall, south piece (the opening is x 10.15 .. 12.65)
    world.solid(f, 13.85, 14.15, y0, y1, 15.85, 19.85, wm);
    world.solid(f, 12.65, 14.15, y0, y1, 15.85, 16.15, wm);
    // header above the opening so the closet is closed off from above
    world.solid(f, 10.15, 12.65, y0 + 2.45, y1, 15.85, 16.15, wm, { collide: false });

    // shelves on the back wall
    const wood = world.color(0x4a3220);
    for (const sy of [0.65, 1.2, 1.75]) {
      world.solid(f, 10.4, 13.6, U + sy, U + sy + 0.06, 19.2, 19.8, wood, { collide: false });
    }
    world.addCollider(10.4, 13.6, U, U + 2, 19.2, 19.8, 'shelf');
    // a few jars so the shelf looks lived in
    const jar = world.color(0x6a8a5a);
    for (let i = 0; i < 4; i++) {
      world.solid(f, 10.6 + i * 0.5, 10.8 + i * 0.5, U + 0.71, U + 1.0, 19.4, 19.6, jar, { collide: false });
    }
    world.lamps.push({ x: 12, y: U + 2.6, z: 17.7, floor: f, on: true, k: 0.55 });

    this.makeKeyPickup(f, 12, U + 1.38, 19.55, {
      visible: true,
      tag: 'key2',
      label: 'Take the key from the shelf'
    });

    // the heavy cupboard blocking the opening
    const cx = 11.4, cz = 15.3, w = 2.5, d = 0.9, h = 2.4;
    const group = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.8 });
    const darker = new THREE.MeshStandardMaterial({ color: 0x251810, roughness: 0.9 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xb89a50, metalness: 0.6, roughness: 0.4 });
    group.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), dark));
    for (const s of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(w / 2 - 0.15, h - 0.4, 0.03), darker);
      panel.position.set(s * (w / 4), 0, -d / 2 - 0.01);
      group.add(panel);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), brass);
      knob.position.set(s * 0.12, 0, -d / 2 - 0.05);
      group.add(knob);
    }
    group.position.set(cx, U + h / 2, cz);
    world.groups[f].add(group);

    const box = {
      x0: cx - w / 2, x1: cx + w / 2, y0: U, y1: U + h,
      z0: cz - d / 2, z1: cz + d / 2, on: true, tag: 'cupboard', mesh: null
    };
    world.boxes.push(box);

    const shift = 3.3;
    const item = {
      enabled: true,
      pos: new THREE.Vector3(cx, U + 1.3, cz - 1.1),
      r: 2.6,
      tag: 'cupboard',
      label: () => 'Push the heavy cupboard',
      use: () => {
        item.enabled = false;
        box.on = false;
        this.audio.creak(0.7);
        setTimeout(() => this.audio.creak(0.7), 700);
        this.noise(cx, U, cz, 14);
        this.tween(
          2.4,
          (p) => {
            group.position.x = cx + shift * ease(p);
          },
          () => {
            box.x0 += shift;
            box.x1 += shift;
            box.on = true;
            // make sure nobody ends up stuck inside the new position
            const pp = this.player.pos;
            let n = 0;
            while (world.isBlocked(pp.x, pp.z, pp.y, 0.35, 1.7) && n++ < 40) pp.z -= 0.1;
            this.audio.thump(0.5);
            this.ui.toast('A narrow space behind it...');
          }
        );
      }
    };
    this.items.push(item);
  }

  // ---- Key 3: under the carpet (floor 2, Stair Hall) ---------------------
  buildCarpet() {
    const f = 1;
    const U = floorY(f);
    const cx = 5, cz = 11, w = 3.2, d = 2.0;
    const dark = new THREE.MeshStandardMaterial({ color: 0x3a0f0f, roughness: 1 });
    const top = new THREE.MeshStandardMaterial({ map: makeRugTexture(), roughness: 1 });

    // pivot at the left edge so the rug rolls up toward the left
    const pivot = new THREE.Group();
    pivot.position.set(cx - w / 2, U + 0.02, cz);
    const rug = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), [dark, dark, top, dark, dark, dark]);
    rug.position.x = w / 2;
    pivot.add(rug);
    this.world.groups[f].add(pivot);

    const keyPick = this.makeKeyPickup(f, cx + 0.3, U + 0.14, cz, {
      visible: false,
      tag: 'key3',
      label: 'Take the key'
    });

    const item = {
      enabled: true,
      pos: new THREE.Vector3(cx, U + 0.15, cz),
      r: 3.2,
      tag: 'carpet',
      label: () => 'Lift the carpet',
      use: () => {
        item.enabled = false;
        this.audio.rustle();
        this.noise(cx, U, cz, 6);
        this.tween(
          1.2,
          (p) => {
            pivot.scale.x = 1 - 0.9 * ease(p);
          },
          () => {
            keyPick.mesh.visible = true;
            keyPick.item.enabled = true;
            this.ui.toast('Something shiny was under the carpet!');
          }
        );
      }
    };
    this.items.push(item);
  }

  // ---- Front door with 3 locks (ground floor, Entrance Hall) -------------
  buildFrontDoor() {
    const { x0, x1 } = FRONT_DOOR;
    const w = x1 - x0;
    const world = this.world;
    const wood = new THREE.MeshStandardMaterial({ color: 0x3d2616, roughness: 0.8 });
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x2b1a0e, roughness: 0.9 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.7, roughness: 0.35 });

    // door frame
    const frameMat = world.color(0x2a1a0e);
    world.solid(0, x0 - 0.1, x0, 0, DOOR_H + 0.1, -0.2, 0.2, frameMat, { collide: false });
    world.solid(0, x1, x1 + 0.1, 0, DOOR_H + 0.1, -0.2, 0.2, frameMat, { collide: false });
    world.solid(0, x0 - 0.1, x1 + 0.1, DOOR_H, DOOR_H + 0.1, -0.2, 0.2, frameMat, { collide: false });

    const door = new THREE.Group();
    door.position.set(x0, 0, 0);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w - 0.05, DOOR_H - 0.05, 0.1), wood);
    slab.position.set(w / 2, DOOR_H / 2, 0);
    door.add(slab);
    for (const py of [0.7, 1.95]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, 0.8, 0.02), panelMat);
      panel.position.set(w / 2, py, 0.055);
      door.add(panel);
    }
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), brass);
    handle.position.set(w - 0.2, 1.05, 0.1);
    door.add(handle);
    world.groups[0].add(door);

    const doorBox = {
      x0, x1, y0: 0, y1: DOOR_H, z0: -0.12, z1: 0.12, on: true, tag: 'frontdoor', mesh: null
    };
    world.boxes.push(doorBox);

    // three padlocks with indicator lights
    const locks = [];
    [0.8, 1.3, 1.8].forEach((ly) => {
      const lock = new THREE.Group();
      lock.position.set(w - 0.6, ly, 0.1);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.07), brass);
      const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 10, Math.PI), brass);
      shackle.position.y = 0.06;
      const lightMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), lightMat);
      light.position.set(-0.17, 0, 0);
      lock.add(body, shackle, light);
      door.add(lock);
      locks.push({ shackle, lightMat });
    });

    // porch light so the outside is not pitch black
    world.lamps.push({ x: 25, y: 2.8, z: -1.5, floor: 0, on: true, k: 0.8 });

    const item = {
      enabled: true,
      pos: new THREE.Vector3(x0 + w / 2, 1.3, 0.4),
      r: 3.0,
      label: () => {
        if (this.doorOpen) return null;
        if (this.keysHeld > 0) return `Use a key on the lock (${this.locksOpened}/3)`;
        return `Front door - locked (${this.locksOpened}/3 locks open)`;
      },
      use: () => {
        if (this.doorOpen) return;
        if (this.keysHeld <= 0) {
          this.ui.toast('Three padlocks. You need all three keys.');
          this.audio.clunk();
          return;
        }
        this.keysHeld--;
        const lk = locks[this.locksOpened];
        this.locksOpened++;
        lk.lightMat.color.set(0x33ff66);
        lk.shackle.position.y += 0.04;
        this.refreshKeys();
        this.audio.clunk();
        this.noise(25, 0, 2, 16);
        if (this.locksOpened >= 3) {
          this.doorOpen = true;
          doorBox.on = false;
          this.ui.toast('The door is open - RUN!');
          this.audio.thump(0.8);
          this.tween(1.6, (p) => {
            door.rotation.y = 1.75 * ease(p);
          });
        } else {
          this.ui.toast(`Lock ${this.locksOpened}/3 opened`);
        }
      }
    };
    this.items.push(item);
  }

  // ---- Hint notes ---------------------------------------------------------
  // ---- Step-by-step objectives (drive the guide line and the HUD text) -----
  buildObjectives() {
    const t = this.byTag;
    this.steps = [
      { text: 'Take down the portrait in the Portrait Hall (Floor 4)', x: 35, z: 18.4, floor: 3, done: () => !t.portrait.enabled },
      { text: 'Grab the key that was behind the portrait', x: 35, z: 18.6, floor: 3, done: () => t.key1.taken },
      { text: 'Push the heavy cupboard in the Dusty Study (Floor 3)', x: 11.4, z: 14.2, floor: 2, done: () => !t.cupboard.enabled },
      {
        text: 'Slip into the hidden room and take the key from the shelf',
        x: 12, z: 18.8, floor: 2,
        via: [{ x: 11.4, z: 14.4 }, { x: 11.4, z: 17.2 }],
        done: () => t.key2.taken
      },
      { text: 'Lift the carpet in the Stair Hall (Floor 2)', x: 5, z: 11, floor: 1, done: () => !t.carpet.enabled },
      { text: 'Take the key from under the carpet', x: 5.3, z: 11, floor: 1, done: () => t.key3.taken },
      { text: () => `Unlock the front door on Floor 1 (${this.locksOpened}/3)`, x: 25, z: 1.6, floor: 0, done: () => this.doorOpen },
      { text: 'Run outside!', x: 25, z: -3, floor: 0, done: () => this.escaped }
    ];
  }

  // The first step that is not finished yet, or null when everything is done.
  getObjective() {
    for (let i = 0; i < this.steps.length; i++) {
      const s = this.steps[i];
      if (!s.done()) {
        return {
          ...s,
          text: typeof s.text === 'function' ? s.text() : s.text,
          step: i + 1,
          total: this.steps.length
        };
      }
    }
    return null;
  }

  buildNotes() {
    const notes = [
      {
        f: 4, x: 27, z: 11.8,
        text:
          'Day 9. She locked the front door with THREE padlocks and hid the keys around the house. ' +
          'The first one is on the floor below this one, in the Portrait Hall. Her portrait never ' +
          'stops staring... but something is hidden behind it.'
      },
      {
        f: 3, x: 6.5, z: 11.5,
        text:
          'Floor 3. The Dusty Study has a heavy old cupboard against the wall. I heard her pushing ' +
          'it at night. There is a tiny room behind it, with a shelf, and a key. But the noise... ' +
          'she hears EVERYTHING.'
      },
      {
        f: 2, x: 36.5, z: 11.5,
        text:
          'The last key is in the Stair Hall on floor 2, hidden under the old carpet. Then down, ' +
          'down, down to the front door. Stay low. Do not run unless you must. Do not let her see you.'
      }
    ];
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xe8e0c8, roughness: 1 });
    notes.forEach((n, i) => {
      const y = floorY(n.f);
      const paper = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.01, 0.2), paperMat);
      paper.position.set(n.x, y + 0.03, n.z);
      paper.rotation.y = 0.4 + i;
      this.world.groups[n.f].add(paper);
      this.items.push({
        enabled: true,
        pos: new THREE.Vector3(n.x, y + 0.08, n.z),
        r: 3.0,
        label: () => 'Read the note',
        use: () => {
          this.audio.rustle();
          this.ui.showNote(n.text);
        }
      });
    });
  }
}
