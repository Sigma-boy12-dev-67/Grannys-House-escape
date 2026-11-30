# Granny's House - 3D Escape Game | escape granny

A Granny-style horror escape game built with **Three.js** + **Vite**. 5 floors, 5 rooms per floor,
3 keys, 3 locks on the front door, and one very angry old lady.

## Run locally

```bash
npm install
npm run dev
```

Open the URL Vite prints, click **Click to play**.

## Controls

| Key | Action |
| --- | --- |
| W A S D | Move |
| Mouse | Look |
| Shift | Run (loud, drains stamina) |
| C (hold) | Crouch (quiet, Granny sees you from less far away) |
| E | Interact / read notes |
| F | Flashlight on/off |
| G | Guide line on/off |
| ` or F2 | Admin panel (password) |

## The puzzle

You spawn on the **top floor (Floor 5)**. Granny starts on the **ground floor (Floor 1)**.
The front door (Floor 1, Entrance Hall) has **3 locks**:

1. **Floor 4** - Portrait Hall: take down the portrait; the key is hidden behind it.
2. **Floor 3** - Dusty Study: push the heavy cupboard; the hidden closet behind it has a key on a shelf.
3. **Floor 2** - Stair Hall: lift the carpet; the key is under it, next to the stairs down.

Use each key on the front door, then run outside. Notes lying around give hints.
Granny hears running, pushing furniture, and door locks. Crouch to sneak.

## Guide line

A glowing strip of arrows on the floor leads to the next step, and the banner at the top
says what to do ("Step 3/8: Push the heavy cupboard..."). It updates as you finish each step,
all the way to the front door and out. Press **G** to hide or show it.

## Admin panel

Press **`** (the key under Esc) or **F2**. Enter the password (default: `granny-admin-2026`), then:

- **Granny is safe**: she stops seeing, hearing and attacking you, turns into a see-through ghost,
  and you can walk straight through her. Untick it to make her dangerous again.
- **Guide line**: turn the guide on or off.

Change the password:

```bash
node scripts/hash-password.js "your new password"
```

Paste the printed hash into `src/adminConfig.js`.

Note: this is a client-side game, so the check runs in the browser. It keeps casual players
out, but anyone who digs through the page source can get around it. The game is single-player;
safe mode applies to whoever is playing in that browser tab.

## Deploy to GitHub Pages

1. Push this folder to a GitHub repo (branch `main`).
2. In the repo go to **Settings -> Pages -> Build and deployment -> Source: GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) builds and publishes on every push.

`vite.config.js` uses `base: './'`, so it works under `https://<user>.github.io/<repo>/`.

## Files

```
index.html                  HUD + overlays
package.json                scripts and dependencies (three, vite)
vite.config.js              Vite config
.github/workflows/deploy.yml  GitHub Pages deployment
src/main.js                 renderer, input, game loop
src/constants.js            house layout, stairs, room names
src/textures.js             procedural textures (no image files)
src/world.js                floors, walls, stairs, collision, ground height
src/props.js                furniture
src/player.js               first-person controller, stamina, noise
src/granny.js               Granny model, pathfinding, vision, hearing
src/puzzles.js              keys, cupboard, carpet, portrait, front door, notes
src/audio.js                procedural sound (WebAudio)
src/ui.js                   HUD helpers
src/guide.js                floor guide line
src/admin.js                password-protected admin panel
src/adminConfig.js          admin password hash
src/hash.js                 password hashing helper
scripts/hash-password.js    make a new password hash
src/style.css               HUD styles
```
