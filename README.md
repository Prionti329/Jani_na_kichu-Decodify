# Decodify

**Decodify** is an expanded, polished 2D cyber-platformer built on **Phaser 3 + TypeScript + Vite** for the **Decode December: Online Preliminary Hackathon**.

Starting from the 2-level workshop kit, this project transforms **Decodify** into a cohesive 7-stage, 2-world platformer featuring custom movement mechanics (Double Jump, Phase Dash & Dash Crystals), original puzzle and hazard entities, procedural Web Audio SFX & synth music, a live HUD with speedrun ranking, and an optional OpenAI-compatible AI Cipher Lab with a 100% reliable offline procedural fallback.

---

## Game Objectives

- Guide **CipherRunner** across **World 1 (Cipher Meadows)** and **World 2 (Neon Core)** from Stage `1-1` through the final reactor `2-4`.
- Collect **Coins** (`+10 pts`) and seek out **3 hidden Data Fragments** (`◆`, `+100 pts`) in every stage to earn an **`S` Rank** clear grade.
- Decode **Cipher Terminals** to unlock matching **Laser Gates**, activate **Checkpoint Beacons**, survive **Crumble Bridges**, stomp **Walkers**, **Pulse Drones**, and **Charger Sentinels**, and reach each stage's Goal Flag.

---

## Levels

| World | ID | Name | Theme | Highlights |
| :--- | :--- | :--- | :--- | :--- |
| World 1 · Cipher Meadows | `1-1` | **First Steps** | `meadow` | Gentle movement onboarding, springs, checkpoint beacon, 3 Data Fragments |
| World 1 · Cipher Meadows | `1-2` | **The Toolkit** | `dusk` | Moving platforms, spring vaults, Nova NPC, hovering Pulse Drone, 3 Data Fragments |
| World 1 · Cipher Meadows | `1-3` | **Echo Cavern** | `cave` | Underground vertical climb, Crumble Bridges, Pulse Drones, Channel A Switch + Laser Gate, Wren NPC, Repair Heart |
| World 2 · Neon Core | `2-1` | **Skyline Relay** | `skyline` | High-altitude rooftops, Dash-Spring chains, Charger Sentinels, vertical/horizontal Drones, Byte NPC |
| World 2 · Neon Core | `2-2` | **The Decodify Spire** | `cyber` | Multi-tier cyber citadel with dual Channel A & B Cipher Switches, Laser Gates, Crumble Bridges, Sentinel gauntlets, Oracle NPC |
| World 2 · Neon Core | `2-3` | **Aurora Conduit** | `aurora` | Arctic signal towers, mid-air Dash Crystal chains, vertical/horizontal Drones, Channel A Switch + Gate, Glitch NPC |
| World 2 · Neon Core | `2-4` | **Reactor Zero** | `reactor` | Final volcanic reactor gauntlet: Dash Crystal leaps, dual Channel A & B Cipher Switches, Sentinels, Crumble Bridges, Byte NPC |
| Bonus Lab | `ai-lab` | **AI Cipher Lab** | dynamic | Runtime AI-generated (or deterministic seeded procedural) 48×15 challenge room launched via `[G]` on Level Select |

---

## New Mechanics & Custom Entities

### Hero Upgrades (`CipherRunner` in `src/content/player.ts`)
- **Double Jump**: Mid-air secondary jump (`tryAirJump`) with cyan pulse ring and synth chime.
- **Wall Slide & Wall Jump**: Cling and slide slowly down vertical walls with friction sparks, then kick off into a crisp wall-jump.
- **Phase Dash (`Shift` / `X` / `K` / Touch `⚡`)**: High-speed horizontal burst with zero gravity during dash, fading afterimage ghosts, brief dash invulnerability, and HUD recharge indicator.
- **Drop-Through One-Way Platforms (`S` / `ArrowDown`)**: Hold Down while standing on thin one-way ledges or crumble bridges to drop smoothly below.
- **Juice & Feedback**: Biome-matched tilesets & ambient particles, stomp combo multipliers (`x2`–`x4`), squash-and-stretch tweens, hitstop micro-pause, and floating score popups.

### Original Entities & Systems
- **Data Fragment (`data.fragment`)**: 3 rare diamond shards per stage (`+100 pts`), tracked in HUD, SaveManager, Result rank (`S`/`A`/`B`/`C`), and Level Select.
- **Cipher Switch & Laser Gate (`puzzle.switch` & `puzzle.gate`)**: Channel-linked (`"A"`, `"B"`) terminal puzzles that dissolve matching laser barriers when decoded.
- **Crumble Bridge (`platform.crumble`)**: Unstable glitch platforms that shake and vanish `650 ms` after being stepped on, then reform `2.2 s` later.
- **Checkpoint Beacon (`checkpoint`)**: Saves mid-level respawn coordinates so losing a life respawns you at the beacon without resetting switches or fragments.
- **Pulse Drone (`enemy.drone`)**: Gravity-free hovering drone patrolling horizontal or vertical sine paths across chasms (`150 pts`).
- **Charger Sentinel (`enemy.sentinel`)**: Armored patrol unit that telegraphs with an amber flash before lunging when it spots the hero (`200 pts`).
- **Repair Cell (`pickup.heart`)**: Restores 1 lost life (up to 3) or grants `+150 pts` at full health.
- **Dash Crystal (`pickup.dashCrystal`)**: Floating cyan energy crystal that immediately refills both Phase Dash and Double Jump mid-air, then respawns after `2.5 s` for aerial chaining.
- **Procedural Web Audio Synth (`src/core/audio.ts`)**: Self-contained synthesized SFX (jump, dash, coin, fragment, switch, checkpoint, stomp, hurt, complete) and looping chiptune BGM with persisted mute toggle (`M`).
- **Assist Mode**: Toggleable infinite-lives accessibility mode inside the Pause menu.

---

## Controls

| Action | Keys / Input |
| :--- | :--- |
| Move Left / Right | `A` / `D` or `ArrowLeft` / `ArrowRight` |
| Jump / Double Jump | `Space`, `W`, `Z`, or `ArrowUp` |
| Phase Dash | `Shift`, `X`, or `K` (or Touch `⚡`) |
| Drop Through One-Way Ledge | `S` or `ArrowDown` |
| Pause / Resume | `Esc` or `P` (then `Q` in Pause to quit to Level Select) |
| Restart Stage | `R` (press `R` twice on Title screen to reset saved progress) |
| Mute / Unmute Audio | `M` (or click the HUD speaker icon) |
| Tactical AI / Offline Hint | `H` during gameplay |
| Live Physics Tuning Panel | `~` (backtick) |
| **Judge Shortcut — Unlock All Levels** | **`U`** on Level Select |
| **Launch AI Cipher Lab** | **`G`** on Level Select (or click the button) |

Touch devices automatically display on-screen Left, Right, Dash (`⚡`), and Jump (`⤒`) controls.

---

## Technologies Used

- **Phaser `3.90.0`** (Arcade Physics, Scenes, Tweens, Particle Emitters, Canvas Textures)
- **TypeScript `5.9.3`** (strict mode)
- **Vite `8.4.1`** (dev server, `/llm` AI proxy, portable `./` static bundle)
- **Web Audio API** (zero-dependency procedural SFX & chiptune BGM)
- **Vitest `5.1.2`** & **Playwright `1.65.2`** (unit tests, level validation, E2E smoke tests)

---

## Prerequisites & How to Run

1. **Install Node.js `22.12+` LTS** (required by Vite 8). Verify with:
   ```bash
   node -v
   ```
2. **Install dependencies**:
   ```bash
   npm install
   ```
   *(On Windows PowerShell, if `npm` scripts are blocked by execution policy, use `npm.cmd install`.)*
3. **Start the development server**:
   ```bash
   npm run dev
   ```
4. Open the printed `http://localhost:5173` URL in your browser, click the canvas if needed, and press `Enter` twice to play.

### Verification & Build Commands

```bash
npm run validate    # Validate every level JSON map, bounds, legend, spawn, and goal
npm run typecheck   # Strict TypeScript type checking (tsc --noEmit)
npm test            # Run Vitest unit test suite
npm run build       # Build production bundle into dist/
npm run check       # Full pre-submission gate (identity, secret scan, validate, typecheck, test, build)
```

---

## AI Integration & Offline Fallback

The optional AI Bonus features live in `src/ai/cipherAi.ts` and use `src/ai/client.ts`:

1. **Dynamic Context-Aware NPC Dialogue**: On level start, `fetchDynamicNpcLines()` asynchronously queries the configured OpenAI-compatible `/v1` endpoint (or local FreeLLMAPI gateway via Vite's `/llm` proxy) with the current level name, theme, and player death count, updating NPC lines via `Npc.setLines()` once ready.
2. **AI Cipher Lab (`[G]` on Level Select)**: `generateAiOrFallbackLevel()` requests a `LevelDef` JSON room, validates it strictly through `validateLevel()`, retries once with validator error feedback if malformed, registers it via `registerLevel()`, and launches it immediately.
3. **Tactical AI Coach (`[H]` during gameplay)**: `fetchTacticalHint()` provides a stage-aware tip based on current deaths and fragments found, falling back immediately offline to handcrafted tips per stage.

### Guaranteed Offline Behavior
- No API keys are hardcoded in `src/`, and `.env.local` is gitignored.
- If the AI endpoint is offline, unconfigured, or times out, **gameplay never stalls or crashes**:
  - NPCs immediately use their authored lines from level JSON.
  - The AI Cipher Lab seamlessly falls back to `buildProceduralCipherLevel(seed)`, generating a deterministic, validated, playable 48×15 cyber stage offline.

To enable live AI locally during development:
```bash
cp .env.example .env.local
# Edit .env.local with your local FreeLLMAPI or OpenAI-compatible /v1 URL and key
npm run dev
```

---

## Asset Credits

- **Sprites, Tiles, Icons, and Particles**: 100% original procedural Canvas 2D pixel art generated at boot in `src/core/textures.ts` (zero external image downloads, no third-party asset licenses required).
- **Sound Effects & Background Music**: 100% procedural Web Audio API synthesis in `src/core/audio.ts` (zero external audio files).
- **Starter Architecture**: Built on the official **Decodify** Hackathon Starter Kit (`Phaser 3 + TypeScript + Vite`).
