import * as THREE from 'three';
import './style.css';
import { World } from './world.js';
import { buildProps } from './props.js';
import { Player } from './player.js';
import { Granny } from './granny.js';
import { Puzzles } from './puzzles.js';
import { GameAudio } from './audio.js';
import { UI } from './ui.js';
import { Guide } from './guide.js';
import { Admin } from './admin.js';
import { ROOM_NAMES } from './constants.js';

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x040405);
scene.fog = new THREE.FogExp2(0x040405, 0.055);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 90);
scene.add(camera);

scene.add(new THREE.HemisphereLight(0x405070, 0x201810, 0.45));

// flashlight attached to the camera
const flash = new THREE.SpotLight(0xfff1d0, 45, 22, 0.55, 0.6, 1.6);
flash.position.set(0.1, -0.1, 0);
flash.target.position.set(0, 0, -5);
camera.add(flash);
camera.add(flash.target);

// A small pool of point lights that hop between the nearest ceiling lamps
const POOL = 4;
const pool = [];
for (let i = 0; i < POOL; i++) {
  const l = new THREE.PointLight(0xffd9a0, 0, 16, 2);
  scene.add(l);
  pool.push(l);
}

// ------------------------------------------------------------------ game
const audio = new GameAudio();
const ui = new UI();
const world = new World(scene);
buildProps(world);

const player = new Player(camera, world, audio);
const granny = new Granny(scene, world, audio);
const noise = (x, y, z, r) => granny.hear(x, y, z, r);
player.onNoise = noise;
const puzzles = new Puzzles({ world, ui, audio, noise, player });
const guide = new Guide(scene, world);
const admin = new Admin({
  onOpen: () => {
    document.exitPointerLock();
    ui.showPause(false);
  },
  onClose: () => {
    if (ended) return;
    audio.start();
    try {
      canvas.requestPointerLock();
    } catch (e) {
      ui.showPause(true);
    }
  },
  onSafe: (on) => {
    granny.setSafe(on);
    ui.toast(on ? 'Admin: Granny is harmless now' : 'Admin: Granny is dangerous again', 2200);
  },
  onGuide: (on) => guide.setEnabled(on)
});

let running = false;
let ended = false;
let time = 0;

granny.onCatch = () => {
  if (ended) return;
  ended = true;
  audio.sting();
  ui.showEnd(false);
  document.exitPointerLock();
};
puzzles.onEscape = () => {
  if (ended) return;
  ended = true;
  audio.chime();
  ui.showEnd(true);
  document.exitPointerLock();
};

// ----------------------------------------------------------------- input
const keys = { forward: false, back: false, left: false, right: false, run: false, crouch: false };
const keyMap = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'run', ShiftRight: 'run',
  KeyC: 'crouch'
};

window.addEventListener('keydown', (e) => {
  if (keyMap[e.code]) {
    keys[keyMap[e.code]] = true;
    e.preventDefault();
  }
  if ((e.code === 'Backquote' || e.code === 'F2') && !ended) {
    if (!e.repeat) admin.toggle();
    e.preventDefault();
    return;
  }
  if (e.repeat || !running || ended) return;
  if (e.code === 'KeyG') {
    guide.setEnabled(!guide.enabled);
    admin.syncGuide(guide.enabled);
    ui.toast(guide.enabled ? 'Guide line on' : 'Guide line off', 1200);
  } else if (e.code === 'KeyE') {
    if (ui.noteOpen) {
      ui.hideNote();
    } else {
      const t = puzzles.getTarget(player, camera);
      if (t) t.use();
    }
  } else if (e.code === 'KeyF') {
    flash.visible = !flash.visible;
  }
});
window.addEventListener('keyup', (e) => {
  if (keyMap[e.code]) keys[keyMap[e.code]] = false;
});
window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
});
document.addEventListener('mousemove', (e) => {
  if (running) player.look(e.movementX, e.movementY);
});

ui.el.start.addEventListener('click', () => {
  audio.start();
  canvas.requestPointerLock();
});
canvas.addEventListener('click', () => {
  if (!running && !ended) canvas.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  running = locked;
  if (locked) {
    ui.showPause(false);
  } else if (!ended) {
    for (const k in keys) keys[k] = false;
    if (!admin.open) ui.showPause(true);
  }
});

document.addEventListener('pointerlockerror', () => {
  if (!ended && !admin.open) ui.showPause(true);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ------------------------------------------------------------------ loop
function updateLights() {
  const cam = camera.position;
  const ranked = world.lamps
    .map((l) => ({ l, d: Math.hypot(l.x - cam.x, l.y - cam.y, l.z - cam.z) }))
    .filter((o) => o.l.on)
    .sort((a, b) => a.d - b.d)
    .slice(0, POOL);
  for (let i = 0; i < POOL; i++) {
    const light = pool[i];
    const o = ranked[i];
    if (!o) {
      light.intensity = 0;
      continue;
    }
    const flicker = Math.random() < 0.02 ? 0.3 : 1;
    light.position.set(o.l.x, o.l.y - 0.2, o.l.z);
    light.intensity = 18 * o.l.k * flicker;
  }
}

function update(dt) {
  time += dt;
  player.update(dt, keys);
  granny.update(dt, player);
  puzzles.update(dt, time);

  const obj = puzzles.getObjective();
  guide.update(dt, player, obj);
  ui.setObjective(obj ? `Step ${obj.step}/${obj.total}: ${obj.text}` : '');

  const pf = world.floorIndex(player.pos.y);
  world.setActiveFloor(pf);
  granny.model.group.visible = Math.abs(world.floorIndex(granny.pos.y) - pf) <= 1;
  updateLights();

  const target = puzzles.getTarget(player, camera);
  ui.setPrompt(ui.noteOpen ? 'Put the note down' : target ? target.label() : null);
  const room = world.roomIndex(player.pos.x);
  ui.setLocation(player.pos.z < 0 ? 'Outside' : `Floor ${pf + 1} - ${ROOM_NAMES[pf][room]}`);
  ui.setStamina(player.stamina, player.exhausted);

  const gd =
    Math.hypot(granny.pos.x - player.pos.x, granny.pos.z - player.pos.z) +
    Math.abs(granny.pos.y - player.pos.y) * 2;
  let danger = Math.max(0, 1 - gd / 14);
  if (granny.state === 'chase') danger = Math.max(danger, 0.8);
  if (granny.safe) danger = 0;
  ui.setDanger(danger);
  audio.update(dt, danger);
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (running && !ended) update(dt);
  renderer.render(scene, camera);
}
world.setActiveFloor(world.floorIndex(player.pos.y));
requestAnimationFrame(frame);
