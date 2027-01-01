# Bellwild · The Five Wardens

[Play Bellwild in your browser](https://bellwild-five-wardens.vercel.app/)

Explore five connected regions as a knight with a sword and shield. Challenge the wardens in any order. Each victory changes how you fight, and every power stays active for the rest of your journey.

## First encounter

From the campfire, follow the trail to the right toward the fallen bell. Watch the Hermit's claws and raise your shield just before impact to parry. When it leaps, leave the red circle and dodge the white shockwave that follows. Fill the thin stagger bar below the boss's health to break its guard. When **NOW!** appears, move in and unleash a flurry.

## Controls

| Action | Keyboard or mouse |
| --- | --- |
| Move | WASD or arrow keys |
| Three-hit sword combo | Hold J or left click |
| Flurry | F |
| Dash, including during a sword swing | Shift or L |
| Roll | Space |
| Guard or parry | K or right click |
| Drink a healing flask | Q |
| Rest, claim a blessing or start a rematch | E |
| View the map and sword powers | M |
| Toggle all audio | V |
| Pause or resume | Esc or P |

**Touch controls.** Play in landscape, drag on the left to move and tap the action buttons on the right. The double arrow triggers a dash. The three blades trigger a flurry.

**Dodging.** Hold a direction while dashing to interrupt a combo or flurry. With no direction held, you dash away from the boss. A dash costs 18 stamina and recharges in 0.65 seconds. A roll costs 20 stamina. A flurry costs 25 stamina and normally recharges in 4.6 seconds.

## Wardens and rewards

| Region | Warden | Attacks to watch | Permanent sword power |
| --- | --- | --- | --- |
| Sunbell Hollow | The Bell Hermit | Pincers, leap and shockwave | **Bell Echo** extends finisher reach and adds 7 damage. |
| Amberwood | The Briar King | Antler charge and thorn bursts | **Briar Heart** restores 4 HP when a finisher lands. |
| Moonfen | The Moonweaver | Diving strikes and glowing projectiles | **Moon Blade** adds a fifth hit to flurries. |
| Orchid Marsh | The Jade Coil | Venom pools, fang lunges and tail sweeps | **Jade Edge** adds 12 damage to the first hit within 2.2 seconds of a dash. |
| Cinder Rise | The Ashwing | Meteors, fire waves and burning dives | **Ember Haste** reduces flurry cooldown to 2.6 seconds. |

Red diamonds on the map mark wardens. Campfires refill health and flasks. Gold diamonds mark shrines, each granting 15 maximum HP and 2 extra damage per hit. Leaving a fight resets the boss's health. Press **E** at the center of a cleared arena to fight again with your current powers. Each reward can be earned once.

Resting at a campfire, claiming a blessing or defeating a warden saves progress in local storage for the current browser and site. Saves include the last camp, victories and blessings. Active fights reset on reload. Private browsing or opening the game at a different address may make an earlier save unavailable.

## Build and run

To run the checked-in version, use Python 3 from the project root.

```sh
python3 build.py --hosted
python3 -m http.server 3000 --directory build
```

Open [localhost on port 3000](http://localhost:3000/). The generated `build/index.html` includes the terrain, audio and WebAssembly module. You can also open that file offline. Browser policies may limit saves for local files.

### Languages and architecture

| Language | Responsibility |
| --- | --- |
| [Blood](https://blood-lang.org/) | [Game simulation](src/bellwild.blood) at 120 Hz, movement, attacks, collisions, enemy behavior and progression. Compiles to WebAssembly. |
| JavaScript | [Rendering and input](web/game.js), [animated 3D models](web/models.js), [terrain](web/world.js), [interface](web/ui.js) and [Web Audio](web/audio.js). |
| HTML and CSS | [Page and canvas layout](web/shell.html). |
| Python | [Build and packaging](build.py) and [browser tests](tests/browser.py). |

The renderer projects articulated meshes into a depth buffer and uses a second projection for ground shadows. GitHub Linguist does not currently recognize `.blood` files, so the repository language chart omits the simulation source.

### Recompile the simulation

Use Blood 0.0.28, Clang and LLD 19, and Python 3.

```sh
blood load .
blood check
blood lint
python3 build.py --release-assets
```

Commit the updated module and source digest in `runtime/` after editing Blood. The hosted build checks this digest before packaging. Vercel uses `python3 build.py --hosted` and serves the `build/` directory.

Use `python3 build.py --web-only` for web changes after an initial build. When terrain generation changes, run `python3 build.py --web-only --bake` and commit the updated `web/atlas.json`. Baking requires Chromium and Python Playwright. Use `--live` to generate terrain at runtime during development.

### Tests

After building, use Node.js for the simulation tests and Python Playwright with Chromium on your PATH for the browser tests.

```sh
python3 tests/release.py
node tests/play.mjs
python3 tests/browser.py
```

The tests cover all five encounters, dash cancels, sword powers, hazards, saves, rematches, audio playback, keyboard controls and touch input.

To check a downloaded production page, run `python3 tests/release.py path/to/index.html`. This checks the English page and sharing metadata, scans for Devanagari text, and compares both embedded audio files with the originals.

## Audio credits

- **The Bell Hermit** is the original instrumental track generated for Bellwild with OpenAI Sound. It loops during warden encounters.
- **[Hit Swing Sword Small 3](https://freesound.org/s/547041/)** by CogFireStudios, Freesound sound 547041, is the supplied WAV used on confirmed sword hits. The game adjusts playback gain and keeps the sample intact.
- Web Audio synthesizes the wind, footsteps, misses, parries and other cues. The browser enables sound after your first input.
