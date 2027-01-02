🌐 **English** | [简体中文](README.zh-CN.md)

<div align="center">

# 🎮 TV MiniGames 33 · TV Gamepad Mini-Games Collection

**A collection of 33 offline gamepad mini-games built for Android TV / TV boxes · open-source framework you can re-package and customize**

[![Platform](https://img.shields.io/badge/Platform-Android%20TV%20%7C%20Android%207.0%2B-brightgreen)](https://github.com/sunff2050/tv-minigames-33)
[![Resolution](https://img.shields.io/badge/Screen-1920%C3%971080%20FullHD-blue)](https://github.com/sunff2050/tv-minigames-33)
[![Games](https://img.shields.io/badge/Games-33%20Offline-orange)](https://github.com/sunff2050/tv-minigames-33)
[![Version](https://img.shields.io/badge/Version-v1.3.4%20(vc11)-purple)](https://github.com/sunff2050/tv-minigames-33/releases/latest)
[![License](https://img.shields.io/badge/Wrapper%20License-MIT-yellow)](LICENSE)

**[📥 One-click download of the official signed APK (v1.3.4)](https://github.com/sunff2050/tv-minigames-33/releases/download/v1.3.4/tv-minigames-33-v1.3.4.apk)** · **[📦 All Releases](https://github.com/sunff2050/tv-minigames-33/releases)**

</div>

---

## ✨ What is this?

**TV MiniGames 33** is an open-source gamepad game collection and self-developed game-container project built for **low-end Android TVs and set-top boxes**. Starting from publicly available web game prototypes, it has gone through **deep in-house secondary development, render-pipeline rewrites and dedicated Android big-screen / gamepad adaptation**, and has now evolved independently into a complete work optimized for low-power boxes.

It is both a **mature TV game app you can install and play right away**, and an **open-source base made for developers who want to Fork it and build their own version (re-packaging, reskinning, adding games, plugging in their own account / points / ads system)**.

### 🎯 Core highlights

- **📺 A real native big-screen TV experience**: landscape 1920×1080 fills the whole screen; the 17 portrait games are centered, with a high-resolution Chinese gameplay-and-button guide placed automatically on both sides — never stretched or distorted.
- **🕹 Gamepad and IR remote both supported**: no mouse, no touchscreen needed! The buttons are remapped into a unified gamepad contract (B never pops a menu during play, SELECT switches cards and seeds, START opens the menu), and the IR remote's D-pad / OK / Menu / Back keys work too.
- **⚡ Focused anti-lag work**: the render pipeline was optimized for the WebView software-rendering bottleneck on low-end TV boxes (such as the quad-core RK3566); in heavy scenes like Pond Tower Defense the measured frame rate improved substantially (see the measured data below).
- **🔌 Fully offline, zero network permission, zero ads**: the app **does not declare the `INTERNET` permission** — all 33 games' assets and sound effects live inside the APK, so everything plays with no connection, and there is no ad SDK whatsoever.
- **🧩 Modular and easy to extend**: the native shell is **pure Java (10 core classes)** and the game layer is **plain static HTML/CSS/JS** — no NDK, no heavy front-end build chain. Adding a game means dropping files into a folder plus one config line; the hall re-paginates and generates its instruction cards automatically.

---

## 📱 Supported platforms and ways to run

| Platform | Support | Notes |
| :--- | :--- | :--- |
| **Android TV / Android TV box** (recommended) | ⭐⭐⭐⭐⭐ Native focus | Designed for no touchscreen + gamepad/IR remote + 1080p landscape TVs (verified game by game on a real RK3566 / Android 11 device). |
| **PC (Windows / macOS / Linux)** | ✅ Two ways | ① Run the APK in the Android Studio TV emulator or any Android emulator; ② **play the web version with no install at all**: every game under `app/src/main/assets/games/` is a plain static web page, so open its `index.html` in Chrome / Edge and play. |
| **Regular Android phone / tablet** | ✅ Installs and runs | The APK installs directly (minSdk 24 / Android 7.0 and up). This project focuses on gamepad/remote interaction, so touch users are advised to treat it mainly as a base for re-development and add their own touch controls. |

---

## 🖼 On-device visuals and feature showcase

All of the images below are real 1080p on-device captures (not design mock-ups):

| START pause menu (resume / restart / back to hall) | Tower Defense guard battle on gamepad |
| :---: | :---: |
| <img src="screenshots/menu_overlay.jpg" width="440"/> | <img src="screenshots/pondtd_stress.jpg" width="440"/> |

| Garden tower defense on gamepad + dedicated mapping | Pond Town builder: yellow gamepad frame selecting a plot |
| :---: | :---: |
| <img src="screenshots/gardtd_pad.jpg" width="440"/> | <img src="screenshots/town_pad.jpg" width="440"/> |

### 🚀 Measured smoothness comparison (RK3566 TV box, on-device sampling)

Targeting the WebView software-draw bottleneck on the box, the draw filters, text layout, background redraws and effect frequency were all optimized. Measured changes in average frame rate for a few representative games:

| Game | Before (fps) | After (fps) | Optimization summary |
| :--- | :---: | :---: | :--- |
| **Pond Tower Defense (worst window of the 3× bug-swarm stress test)** | **29.9** | **42.1** (median frame interval back to 16.6 ms) | Replaced the expensive `ctx.filter` brightness filter with halo drawing, capped the concurrency of the coin-flight animation, merged refresh requests into the frame before rendering |
| **Snake Arena `snake` (v1.3.4 WebGL batched renderer)** | **8.8–10.6** | **55.40** (avg during play, ~5.3–6.5x) | Single WebGL canvas batching world+UI, spatial-grid hit checks, original art preserved |
| Gomoku `gomoku` | 11.5 | 46.3 | Cut pointless redraws and text measurement |
| Four-Track Rhythm `beat` | 4.9 | 18.7 | Viewport height unit fix (dvh→vh) and canvas redraw optimization |
| Frog Archer `archer` | 6.2 | 13.7 | Draw-path simplification and static-element caching |
| Mahjong Link `tiles` | 6.1 | 15.2 | Off-screen caching of the reed background + text-drawing optimization |
| Cosmic Pinball `cospin` | 12.8 | 22.2 | Leaner render loop |

> Honest note: because of the software-rasterization limits of a low-end box WebView, a few effects-heavy games (`neon`, `word`, `metro`, `deep`, etc.) still have room for improvement — community PRs to optimize them are very welcome!

---

## 🎯 Full catalogue of the 33 games (categories + real screenshots + controls)

The 33 games fall into **7 categories** by gameplay. Every entry lists its screen mode, what makes it fun, and its dedicated buttons (all of the controls below were verified game by game on a real device by injecting the same key codes):

**Category index:**

  - [1. Racing & Flight (4 games)](#cat-1)
  - [2. Action, Adventure & Platforming (6 games)](#cat-2)
  - [3. Endless Runners & Music Rhythm (5 games)](#cat-3)
  - [4. Arcade, Pinball & Amusement (5 games)](#cat-4)
  - [5. Board Games & Casual Puzzles (7 games)](#cat-5)
  - [6. Tower Defense, Building & Simulation (4 games)](#cat-6)
  - [7. Devour & .io Arena (2 games)](#cat-7)

<a id="cat-1"></a>
### 1. Racing & Flight (4 games)

Landscape racing and air combat with the speed dialled up to maximum: drift to bank nitrous, sprint through timed checkpoints, pitch and weave through rings. All of them are driven directly with the D-pad or a stick, and every screen fills 1080p edge to edge.

| Real-device shot | Game & screen mode | What makes it fun | Dedicated gamepad controls |
| :--- | :--- | :--- | :--- |
| <img src="screenshots/03_racer.jpg" width="300" alt="Neon Racer on device"/> | **Neon Racer**<br>`racer` · Landscape (fills the screen) | Beat the clock to reach checkpoints, drift to bank nitrous for a boost | D-pad: steering, throttle and brake<br>A/OK: start race / drift mid-race (hold)<br>X/Y/LB/RB: nitrous boost<br>B: brake · SELECT: confirm the start<br>When the countdown ends, the run is settled by score |
| <img src="screenshots/06_drift.jpg" width="300" alt="Drift Racer on device"/> | **Drift Racer**<br>`drift` · Landscape (fills the screen) | Three-lap circuit race, big scores from sliding drifts | Up: throttle · Down: brake · Left/Right: steer<br>A/OK: start/restart, handbrake drift mid-race<br>X/Y/LB/RB: nitrous boost<br>B: reset the car (press it when you leave the track)<br>After 3 laps, settled by finishing position and drift score |
| <img src="screenshots/22_neon.jpg" width="300" alt="NEON RUSH on device"/> | **NEON RUSH**<br>`neon` · Landscape (fills the screen) | Top-down neon circuit, sprint the line and fight for the top three | Left/Right: steer · Up: throttle · Down: brake<br>A/OK: start / hold mid-race to sprint<br>X / Y / B (hold): accelerate and sprint<br>Crossing the finish line settles by time and position<br>Drift the corners to bank nitrous for the sprint |
| <img src="screenshots/08_pilot.jpg" width="300" alt="Ring Pilot on device"/> | **Ring Pilot**<br>`pilot` · Landscape (fills the screen) | Fly a prop plane through a chain of gold rings to score | D-pad/stick: pitch and steer through the rings<br>X: more throttle · Y: less throttle<br>B: pull the nose up to climb<br>A/OK: pause/resume / restart after a crash<br>Rings add points; coins are paid out after the crash |

---

<a id="cat-2"></a>
### 2. Action, Adventure & Platforming (6 games)

Fist-and-kick fighting, an eight-boss pixel platformer, hopping uphill across lily pads, vine-swinging deliveries, wind-reading archery and deep-sea treasure runs — instant reflexes and combo chains matter here, and X/Y/LB/RB each have a clearly separated job.

| Real-device shot | Game & screen mode | What makes it fun | Dedicated gamepad controls |
| :--- | :--- | :--- | :--- |
| <img src="screenshots/05_fighter.jpg" width="300" alt="Frog Fighter on device"/> | **Frog Fighter**<br>`fighter` · Landscape (fills the screen) | Best-of-three fighting, beat the rival with punch-and-kick combos | Left/Right: move · Up: jump · Down: guard<br>A/OK: light punch (also starts the match on the title screen)<br>X: kick · Y: heavy punch · LB/RB: heavy kick<br>B: block/guard<br>SELECT: start the match / rematch |
| <img src="screenshots/25_doge.jpg" width="300" alt="Doge Man on device"/> | **Doge Man**<br>`doge` · Landscape (fills the screen) | Pixel platform run: beat eight bosses and take their weapons | Left/Right: move · Up: jump<br>A/OK: jump (also confirms in menus)<br>X / B: fire the equipped weapon<br>Y/RB: next weapon · LB/SELECT: previous weapon<br>Defeat a boss, seize its weapon and push on level by level |
| <img src="screenshots/11_leap.jpg" width="300" alt="Frog Leap on device"/> | **Frog Leap**<br>`leap` · Portrait (instructions on both sides) | Hop across lily pads climbing upward, stomp enemies and shoot balloons | Left/Right (hold): drift sideways in mid-air<br>A/OK: shoot / start from the title screen<br>X / B: shoot the balloons and enemies<br>Landing on pads in a row auto-hops you upward<br>Fall into the water and the run settles by height and score |
| <img src="screenshots/33_vine.jpg" width="300" alt="Vine Swing Delivery on device"/> | **Vine Swing Delivery**<br>`vine` · Landscape (fills the screen) | Swing along vines against the clock and carry parcels into the village | Hold A/OK: grab a vine and swing<br>Release A/OK: let go and fly toward the next vine<br>Left/Right: steer the swing and the flight path<br>X / B: also grab and release vines<br>The more households you deliver to in time, the higher the score |
| <img src="screenshots/15_archer.jpg" width="300" alt="Frog Archer on device"/> | **Frog Archer**<br>`archer` · Landscape (fills the screen) | Set angle and power, draw the bow and hit the bullseye — read the wind to clear levels | Up/Down: angle · Left/Right: power<br>A/OK / X / B: loose the arrow / start<br>The closer to the bullseye the more points; mind the wind<br>6 arrows per level, then the level settles by ring score<br>After clearing, press A for the next level |
| <img src="screenshots/09_deep.jpg" width="300" alt="Deep Sea Treasure on device"/> | **Deep Sea Treasure**<br>`deep` · Portrait (instructions on both sides) | Dive to collect coins and chests, and watch out for mines and running out of air | D-pad: steer the sub in four directions<br>A/OK: start the dive / restart<br>X / B / LB / RB: sonar ping to find treasure<br>Coins and chests add points, bubbles refill oxygen<br>Out of oxygen or hull damage settles the run by score |

---

<a id="cat-3"></a>
### 3. Endless Runners & Music Rhythm (5 games)

Three-lane running with lane switches, downhill skiing with chained jumps, a spinning disc tower you drop through, and four-lane rhythm tapping. The D-pad leads with A/X/B assisting jumps and slides, and the rhythm game puts the lanes on the shoulder buttons.

| Real-device shot | Game & screen mode | What makes it fun | Dedicated gamepad controls |
| :--- | :--- | :--- | :--- |
| <img src="screenshots/10_run.jpg" width="300" alt="Temple Dash on device"/> | **Temple Dash**<br>`run` · Portrait (instructions on both sides) | Three-lane runner with turns: jump and slide to dodge obstacles | Left/Right: change lane · Up: jump · Down: slide<br>A/OK: start/restart / jump while running<br>X: jump · B: slide under obstacles<br>Read the signs and turn left/right early<br>A missed turn or getting caught settles by distance |
| <img src="screenshots/29_metro.jpg" width="300" alt="Metro Frog Dash on device"/> | **Metro Frog Dash**<br>`metro` · Portrait (instructions on both sides) | Dodge the trains on three lanes, jump and slide, hoover up coins | Left/Right: change lane · Up: jump · Down: slide<br>A/OK: start/play again / jump while running<br>X: jump · B: slide under<br>Eat coins, dodge trains — the farther you run, the higher the score<br>Crashing to a stop settles by distance and coins |
| <img src="screenshots/30_ski.jpg" width="300" alt="Ski Sprint on device"/> | **Ski Sprint**<br>`ski` · Portrait (instructions on both sides) | Downhill run that builds chained jumps and scores mid-air tricks | A/OK: start the descent (on the start screen)<br>Up / Y / A: jump while skiing<br>X or B (hold): speed boost<br>Clearing obstacles while airborne scores more<br>Three crashes or reaching the bottom settles by score |
| <img src="screenshots/18_helix.jpg" width="300" alt="Spinning Tower on device"/> | **Spinning Tower**<br>`helix` · Portrait (instructions on both sides) | Rotate the disc tower so the frog drops through the gaps | Left/Right (hold): rotate the disc tower<br>A/OK: start / next level / replay<br>X: pause / resume<br>Line up the gap and chain jumps to smash platforms<br>Touching a red zone settles by floors descended |
| <img src="screenshots/24_beat.jpg" width="300" alt="Four-Track Rhythm on device"/> | **Four-Track Rhythm**<br>`beat` · Landscape (fills the screen) | Hit four lanes of notes on the beat, chain combos, chase top accuracy | Left/Down/Up/Right: the four lane keys<br>X: lane 2 · Y/B: lane 3<br>LB: lane 1 · RB: lane 4<br>A/OK: start playing / play another track<br>Notes score at the instant they reach the judgement line |

---

<a id="cat-4"></a>
### 4. Arcade, Pinball & Amusement (5 games)

A set of arcade-hall classics: two pinball tables (including the space one), brick breaker, a claw machine with a collection album, and cannon pond fishing. LB/RB work the left and right flaps, and launch actions are charge-and-release.

| Real-device shot | Game & screen mode | What makes it fun | Dedicated gamepad controls |
| :--- | :--- | :--- | :--- |
| <img src="screenshots/02_pinball.jpg" width="300" alt="Pinball on device"/> | **Pinball**<br>`pinball` · Portrait (instructions on both sides) | Catch the ball with the left and right flaps, charge the launch for high multipliers | Left/Right, LB/RB or X/Y: left and right flap<br>A/OK or B: hold to charge, release to launch<br>Down key: secondary charge-and-launch<br>SELECT: start game / serve the ball<br>Once the 3 balls are used, the game settles by score |
| <img src="screenshots/31_cospin.jpg" width="300" alt="Cosmic Pinball on device"/> | **Cosmic Pinball**<br>`cospin` · Portrait (instructions on both sides) | Space-themed pinball table with triple flaps and ball shots | Left / Right (or LB/RB): the side flaps<br>A/OK or B: hold to charge, release to launch<br>Down key: secondary charge-and-launch<br>Hit targets to build combo multipliers and special bonuses<br>Once the 3 balls are used, the game settles by score |
| <img src="screenshots/14_bricks.jpg" width="300" alt="Brick Breaker on device"/> | **Brick Breaker**<br>`bricks` · Portrait (instructions on both sides) | Return the ball on the paddle to break bricks, 3 lives to reach deeper levels | Left/Right or LB/RB: move the paddle to save the ball<br>A/OK: launch / fire the laser / start<br>X / B: also launch and fire<br>Clearing all bricks advances you automatically<br>Once the 3 balls are used, the run settles by total score |
| <img src="screenshots/19_claw.jpg" width="300" alt="Claw Machine on device"/> | **Claw Machine**<br>`claw` · Portrait (instructions on both sides) | Track the claw over the plush pile and drop the grabber for prizes | Up/Down/Left/Right: move the gantry to line up a toy<br>A/OK or Y: drop the claw / start<br>X or SELECT: open/close the collection album<br>B: close the album display case<br>After the 10 coins are used, settled by toys won |
| <img src="screenshots/16_fishing.jpg" width="300" alt="Pond Fishing on device"/> | **Pond Fishing**<br>`fishing` · Landscape (fills the screen) | Swing the cannon and cast nets at the fish — bigger fish, bigger bounty | Left/Right: rotate the cannon to aim<br>A/OK / X / B: fire the cannon / cast the net<br>Up/Down or SELECT: adjust the cannon multiplier<br>The round ends at 60 seconds or 40 fish<br>Bigger fish pay out a higher bounty and more points |

---

<a id="cat-5"></a>
### 5. Board Games & Casual Puzzles (7 games)

The slow-paced puzzle corner everyone in the family can pick up: Gomoku (with AI hints and undo), a Tic-Tac-Toe win-streak ladder, Gem Match 3, Watermelon Merge, Mahjong Link, Bubble Shooter and Word Search. A built-in cursor selects the cells, so you get precise control with no touchscreen.

| Real-device shot | Game & screen mode | What makes it fun | Dedicated gamepad controls |
| :--- | :--- | :--- | :--- |
| <img src="screenshots/01_gomoku.jpg" width="300" alt="Gomoku on device"/> | **Gomoku**<br>`gomoku` · Portrait (instructions on both sides) | Move the cursor with the D-pad and place stones; first to five in a row wins | D-pad: move the cursor cell by cell (long-press works)<br>A/OK: place a stone / start or play again<br>X: hint for one move · Y: undo a move<br>LB / RB / SELECT: switch level<br>B: undo (never opens the menu) |
| <img src="screenshots/27_ttt.jpg" width="300" alt="Tic-Tac-Toe Pro on device"/> | **Tic-Tac-Toe Pro**<br>`ttt` · Portrait (instructions on both sides) | A ladder of tic-tac-toe duels; win streaks bank stars | D-pad: move the cursor on the board<br>A/OK: place / start / next opponent<br>X: hint for one move · Y: undo a move<br>Three in a row wins; a draw still scores<br>The longer the win streak, the higher the multiplier and star count |
| <img src="screenshots/12_gems.jpg" width="300" alt="Gem Match 3 on device"/> | **Gem Match 3**<br>`gems` · Portrait (instructions on both sides) | Swap adjacent gems to match three and clear the level | D-pad: move the cursor on the board (long-press works)<br>A/OK: select a gem, then select a neighbour to swap<br>X / SELECT: hint for a move that clears<br>The hint marks the swappable pair<br>Out of moves settles the level against the target |
| <img src="screenshots/13_merge.jpg" width="300" alt="Watermelon Merge on device"/> | **Watermelon Merge**<br>`merge` · Portrait (instructions on both sides) | Aim left and right to drop fruit; equal pairs merge into something bigger | Left / Right: slide the drop position<br>A/OK or B: drop the fruit (also starts the game)<br>X or Down: also drops the fruit<br>Fruit of the same tier merge into a larger one<br>Overflowing the warning line settles the run by total score |
| <img src="screenshots/20_tiles.jpg" width="300" alt="Mahjong Link on device"/> | **Mahjong Link**<br>`tiles` · Portrait (instructions on both sides) | Pair identical free tiles and clear the whole stack to win stars | D-pad: move the highlight frame across the tiles<br>A/OK: match and clear / start / next round<br>X or SELECT: hint for one pair<br>Y: undo one move · B: reshuffle the board<br>When nothing can be matched, A shuffles automatically |
| <img src="screenshots/04_bubble.jpg" width="300" alt="Bubble Shooter on device"/> | **Bubble Shooter**<br>`bubble` · Landscape (fills the screen) | Aim and fire bubbles, match three to clear the board and advance | Left / Right (hold): rotate the aiming cannon<br>A/OK: fire a bubble<br>X / SELECT: swap the current and next bubble<br>Y or B: also swap bubbles<br>Clearing advances the level; reaching the top settles and pays coins |
| <img src="screenshots/28_word.jpg" width="300" alt="Word Search Grid on device"/> | **Word Search Grid**<br>`word` · Portrait (instructions on both sides) | Trace English words through the letter grid against the clock | D-pad: move between letters (long-press works)<br>A/OK: set the start/end point and confirm the word<br>X or SELECT: reveal one word as a hint<br>B: cancel the current letter chain<br>Find all the hinted words to clear the level and move on |

---

<a id="cat-6"></a>
### 6. Tower Defense, Building & Simulation (4 games)

The section that received the deepest gamepad work: the D-pad moves the yellow highlight frame / garden cells, A places, SELECT switches cards or tools, and the shoulder buttons adjust multipliers and seed order — so tower defense and city building, which normally demand a mouse, play smoothly on a gamepad alone. Plus a hardcore thrust-and-attitude docking simulation.

| Real-device shot | Game & screen mode | What makes it fun | Dedicated gamepad controls |
| :--- | :--- | :--- | :--- |
| <img src="screenshots/21_pondtd.jpg" width="300" alt="Pond Tower Defense on device"/> | **Pond Tower Defense**<br>`pondtd` · Landscape (fills the screen) | Array frog turrets across the map and stop the bug swarm from reaching the pads | D-pad: move the yellow frame to pick a cell (16×12)<br>SELECT or X: switch the turret card<br>A/OK: build a tower; on an existing tower, shows its details<br>Y: upgrade the tower in this cell · B: cancel / close the panel<br>LB: send a bug swarm · RB: cycle 1/2/3× speed |
| <img src="screenshots/23_gardtd.jpg" width="300" alt="Garden Tower Defense on device"/> | **Garden Tower Defense**<br>`gardtd` · Landscape (fills the screen) | Collect sun to plant defender turrets and hold the little garden | D-pad: move between the garden cells (long-press works)<br>A/OK: start the game / plant the selected plant<br>SELECT/X/RB: next seed · LB: previous seed<br>Y: collect all sun in one press<br>B: cancel the seed selection / close the dialog |
| <img src="screenshots/32_town.jpg" width="300" alt="Pond Town Builder on device"/> | **Pond Town Builder**<br>`town` · Landscape (fills the screen) | 60 seconds of free-form building to make the town prosper | D-pad: move the yellow frame to pick a plot (10×10)<br>SELECT/X/RB: next tool · LB: previous tool<br>A/OK: place the current building or road<br>Y: switch to the bulldozer (press A again to demolish)<br>B: pause / resume the town clock |
| <img src="screenshots/07_dock.jpg" width="300" alt="Space Docking on device"/> | **Space Docking**<br>`dock` · Portrait (instructions on both sides) | Trim thrust and attitude to dock with the station at low speed | Up/Down and forward/back: thrust · Left/Right: lateral translation<br>A/OK: start / retry / next level<br>LB/RB or Y: rotate the attitude<br>X: brake to slow down · B: small downward trim<br>SELECT: menu for switching levels |

---

<a id="cat-7"></a>
### 7. Devour & .io Arena (2 games)

Fast single-round matchups: 90 seconds of devouring everything to grow and fight for the top spot, or contesting food with AI snakes and outlasting them. Ideal for a quick round in a whole-family game night.

| Real-device shot | Game & screen mode | What makes it fun | Dedicated gamepad controls |
| :--- | :--- | :--- | :--- |
| <img src="screenshots/17_hole.jpg" width="300" alt="Black Hole Arena on device"/> | **Black Hole Arena**<br>`hole` · Landscape (fills the screen) | 90 seconds of swallowing everything to grow and become the biggest black hole | D-pad/stick (hold): move the black hole<br>A/OK: start / resume after a pause<br>Swallow the small objects first to grow, then the big ones<br>Moving in a direction exits the auto demo<br>At 90 seconds the round settles by size ranking |
| <img src="screenshots/26_snake.jpg" width="300" alt="Snake Arena on device"/> | **Snake Arena**<br>`snake` · Landscape (fills the screen) | Contest food with the AI snakes, outgrow them and be the last one alive | D-pad: turn in four directions (no reversing)<br>A/OK: start / play again<br>X or B: speed boost (costs length)<br>Eat faster and grow longer than the AI snakes to survive<br>Settled by length, kills and final placement |

---

## 🕹 Global gamepad & remote-control contract

### 1. Unified button design principles

- **A / OK**: confirm, start, primary action (shoot / jump / place / build).
- **B**: **pure in-game actions only (cancel, block, slide, shoot) — it never pops a menu during play!** (B means Back/Exit only when pressed on a hall card.)
- **X / Y / LB / RB**: per-game advanced actions (hint, upgrade, swap card, send a wave, nitrous, speed multiplier, and so on).
- **SELECT (the Back/View key)**: in game it handles the **cycle-style settings** (change tower-defense card, seed, tool, level, cannon multiplier); inside a menu dialog it acts as **confirm**.
- **START (or the MENU key on the remote)**: opens and closes the native pause menu in game (**Resume / Restart / Back to hall**); inside a menu, use the D-pad to select, A/SELECT to confirm, B/START to close and keep playing.
- **Remote BACK key**: also summons the menu in game (so a stray press never exits and loses your progress); in the hall it exits the collection.

### 2. How the hall works

| Key | What it does in the hall |
| :--- | :--- |
| D-pad / left stick | Moves the game-card focus (3-column grid, running off either edge wraps to the next page); from the first row, pressing Up enters the top player/manual bar |
| A / OK | Opens the selected game; in the top bar, switches player or opens the rules manual |
| LB / RB (keyboard PageUp/PageDown also work) | Previous page / next page (the hall has 6 pages of cards) |
| X or SELECT | Cycles the current player (used for score attribution) |
| START / MENU | Opens the **hall rules manual** (8 games' rule summaries per page; inside the manual, Left/Right or LB/RB turn pages, A/OK/B/BACK close it) |
| B or BACK | From the top bar, drops back to the cards; in the card area, exits the collection to the system launcher |

### 3. Native key-code reference (for people extending the project)

| Abstract action | Android KeyEvent constant (KeyCode) | In-game bridge event name |
| :--- | :--- | :--- |
| D-pad up/down/left/right | `DPAD_UP/DOWN/LEFT/RIGHT` (19/20/21/22) and `SYSTEM_NAVIGATION_*` | `"up" / "down" / "left" / "right"` |
| OK | `BUTTON_A`(96), `DPAD_CENTER`(23), `ENTER`(66), `NUMPAD_ENTER`(160), `SPACE`(62) | `"ok"` |
| B | `BUTTON_B`(97) | `"b"` |
| X | `BUTTON_X`(99) | `"x"` |
| Y | `BUTTON_Y`(100), `TAB`(61) | `"y"` |
| LB / RB | `BUTTON_L1`(102) / `BUTTON_R1`(103), also L2/R2(104/105), `PAGE_UP`(92)/`PAGE_DOWN`(93) | `"lb"` / `"rb"` |
| SELECT | `BUTTON_SELECT`(109) | `"sel"` |
| MANUAL (menu / manual) | `BUTTON_START`(108), `BUTTON_MODE`(110), `KEYCODE_MENU`(82) | Intercepted by the native layer to open the menu (in the hall it opens the manual) |
| BACK | `KEYCODE_BACK`(4) | Opens the in-game menu / back in the hall |

Volume up/down and mute are passed straight through to the system and are never intercepted by a game.

---

## 📥 Download & installation

### Install the signed APK directly (fastest)

1. Download **[tv-minigames-33-v1.3.4.apk](https://github.com/sunff2050/tv-minigames-33/releases/download/v1.3.4/tv-minigames-33-v1.3.4.apk)** (the latest build is always on the [Releases page](https://github.com/sunff2050/tv-minigames-33/releases)).
2. Verify the package:
   - File size: **4,335,055 bytes (about 4.33 MB)**
   - MD5: `f241d76e484081fc4034c9960f228c45`
3. Install it on the TV/box (either route works):
   - **USB stick**: copy the APK onto a USB drive, plug it into the TV and open it with the built-in file manager ("install unknown apps" must be allowed).
   - **ADB install** (recommended for developers):
     ```bash
     adb connect <tv-box-IP>:5555
     adb install -r tv-minigames-33-v1.3.4.apk
     ```
   - If some TV launchers do not show an icon for the newly installed app, start it straight from the shell:
     `adb shell am start -n com.family.minigames/.MainActivity`

**App info**: package `com.family.minigames` · version `1.3.4 (versionCode 11)` · minSdk 24 (Android 7.0) · targetSdk 34 (Android 14) · pure Java with no third-party native dependencies.

---

## 🛠 Customization & re-development guide (Fork-friendly)

This repository is written for developers who want to **ship their own branded TV game collection quickly**, so the barrier to re-development is deliberately very low.

### 1. Environment requirements

- **JDK 17**
- **Android SDK Platform 34** and **Build-Tools 34.0.0**
- **Gradle 8.7** (the official Gradle Wrapper is checked in; on a connected machine running `gradlew` / `gradlew.bat` downloads it automatically — a locally installed Gradle 8.7 works too)
- Android Gradle Plugin **8.5.2**, **no NDK / CMake required**

> Slow-network tip: if the Gradle Wrapper distribution downloads slowly, fetch `gradle-8.7-bin.zip` by hand and place it in the Gradle Wrapper cache directory, or simply build with your local `gradle` command.

### 2. One-command build

```bash
git clone https://github.com/sunff2050/tv-minigames-33.git
cd tv-minigames-33

# build the debug APK (debug signing included, install straight with adb)
./gradlew assembleDebug        # Windows: gradlew.bat assembleDebug
```

The debug APK is written to `app/build/outputs/apk/debug/app-debug.apk`.

### 3. Signed release build

**Option A (recommended, automatic signing)**: create `keystore.properties` in the project root (it is already listed in `.gitignore`, so git will not commit it):

```properties
storeFile=D:/path/to/your-release.keystore
storePassword=<your keystore password>
keyAlias=<your key alias>
keyPassword=<your key password>
```

Then run `./gradlew assembleRelease`; the signed artifact is generated at `app/build/outputs/apk/release/app-release.apk`.

**Option B (manual signing)**: run `./gradlew assembleRelease` without creating `keystore.properties`, then sign the output APK with the `zipalign` and `apksigner` tools that ship with the Android SDK.

### 4. Project layout and core modules

```text
tv-minigames-33/
├── app/
│   ├── build.gradle                  # single-module config (optional auto signing via keystore.properties)
│   └── src/main/
│       ├── AndroidManifest.xml       # no INTERNET permission; optional signature-level permission for family-shell integration
│       ├── java/com/family/
│       │   ├── minigames/             # native shell of the collection (pure Java)
│       │   │   ├── MainActivity.java  # hall Activity: fullscreen, D-pad repeat throttling, stick navigation
│       │   │   ├── HallView.java      # custom-drawn card hall (3x2 paging, vector icons, how-to-play manual, player switching)
│       │   │   ├── PlayActivity.java  # game container Activity: landscape/portrait layout, menu dialog, key interception and dispatch
│       │   │   ├── PadKeys.java       # physical key codes -> unified semantic actions (first file to edit when remapping)
│       │   │   ├── SidePanelView.java # draws the instruction panels on both sides of portrait games
│       │   │   ├── Games.java         # catalogue of 33 games with 5 instructions each (pure Java data class)
│       │   │   ├── MiniWebBridge.java # JavascriptInterface: bridge for web-side result / points / sound calls
│       │   │   ├── MiniStore.java     # local best scores, points and preferences storage
│       │   │   ├── RewardCore.java    # core rules for granting coins and points
│       │   │   └── StickNav.java      # left gamepad stick (MotionEvent axes) turned into directional navigation
│       │   ├── audio/AudioKit.java    # sound/BGM playback helper (optional shell audio service supported)
│       │   ├── coins/CoinReport.java  # optional: broadcast coin reports to an external family shell
│       │   └── score/ScoreReport.java # optional: broadcast score reports to an external family shell
│       ├── assets/games/
│       │   ├── bridge.js              # bridge script injected into every game HTML: gamepad event forwarding plus per-game adaptation
│       │   └── <game-id>/index.html    # 33 standalone offline HTML5 games (static assets, openable directly in a browser)
│       └── res/                      # app icons and string resources
└── screenshots/                      # compressed real-device screenshots used by the README
```

### 5. Common customization tasks

#### ➕ Add your own game (the 34th)

1. Put your offline web game into `app/src/main/assets/games/mygame/` and make sure the entry point is `index.html` (all images, audio and JS must use relative paths and no external CDN links, so it stays playable offline).
2. Append one entry at the end of the `ITEMS` array in `Games.java`:
   ```java
   new Item("mygame", "My New Game", "One-line summary of the gameplay",
           "mygame", false, 0xFF6EC6FF,   // folder name, portrait (false = landscape fullscreen / true = portrait with side panels), theme colour
           "D-pad: move",
           "A/OK: confirm or shoot",
           "B: cancel",
           "SELECT: switch mode",
           "START: open menu"),
   ```
3. Rebuild — the number of hall pages, the vector card layout, the manual pages and the hint at the bottom of the START menu are **all computed from `ITEMS.length`**, so no UI code needs changing.
4. If the game's original keyboard events do not line up with a gamepad, open `app/src/main/assets/games/bridge.js` and add a key-forwarding branch modelled on the existing `pondtd`/`gardtd`/`town` ones (note that changes to `bridge.js` must also be synced into the inline bridge block of each HTML file — see the warning below).

#### ⌨ Change the gamepad button mapping

- **Global key mapping**: edit `actionOf(int keyCode)` in `PadKeys.java` (it decides which physical key maps to OK/B/X/START and so on).
- **Inside a single game**: edit `app/src/main/assets/games/bridge.js` (by synthesizing keyboard events or by calling the game's own functions directly).
  - ⚠️ **Note**: for reliable offline loading, each game's `index.html` carries an inlined snapshot of `bridge.js`. After changing `bridge.js`, update the matching inline script block in each HTML file so the two stay consistent.

#### 🎨 Reskin / change the UI / resize

- Hall colours and card styling: `HallView.java` (drawn on a Canvas — change the palette and the rounded-rectangle parameters).
- Portrait side-panel width and font size: `SidePanelView.java` plus the WebView LayoutParams in `PlayActivity.java` (by default a portrait game is 576px wide and centered, with about 672px on each side for the instructions).

#### 🔗 Integration with the "family box" shell (optional, standalone by default)

This collection natively supports **being installed and run on its own**: scores and best records are stored locally (`MiniStore`) and coin rewards follow the internal rules.
If you separately install your own family master shell on the device (package `com.family.box`, signed with the same certificate), `CoinReport`/`ScoreReport`/`AudioKit` will sync coins and scores to it automatically through system broadcasts and a ContentProvider; **when no shell is installed, those calls are safely ignored — no crash, no dialog, and no network permission needed**. When you re-develop, you can also retarget `CoinReport`'s destination package name and broadcast Action to your own backend or host app.

### 6. Play the web games directly in a PC browser

No Android build needed: go into `app/src/main/assets/games/` and open any subfolder's `index.html` in a modern browser (for example `games/pondtd/index.html`, `games/doge/index.html`) to play the original web version.

---

## 🤝 Contributing

Issues and Pull Requests are welcome, especially:
- Adaptation solutions and measured frame-rate data for more Android boxes and chipsets (such as Amlogic S905 series, Rockchip RK series, Allwinner, etc.)
- More smoothness solutions for low-end TV boxes
- Button-compatibility tables for new gamepad models
- New offline HTML5 mini-games plus their gamepad adaptation

Before submitting code, please make sure: ① no network permission or external tracking SDK is introduced; ② any new game comes with a note on how it plays with a gamepad; ③ the basic flow was verified on a real device or emulator.

---

## 📄 Project Positioning, License & Credits

**Whose code is this?** This repository started from publicly available web game prototypes, but through our **deep in-house secondary development and continuous re-engineering** it has become an independent open-source work. The initial web prototypes of the 33 games came from public mini-games and open-source projects (many thanks to their original authors), yet after building our own Android TV native shell, gamepad/IR interaction layer, rewritten rendering and collision pipelines, low-end box batching and caching optimizations, landscape Chinese guides and an offline integration framework, **much of the engineering architecture and core game code in this repository today is fundamentally different from the original prototypes — this is our own work**.

**Why we open-source it**: many low-end Android boxes in the wild have limited horsepower and aging ecosystems, so dropping original web mini-games straight onto them simply does not run smoothly. By open-sourcing the rewrites and adaptations we built for low-power hardware, we want these lessons to be genuinely useful — **and we warmly welcome the community to use this codebase to adapt more Android boxes, chipsets and gamepads, and share back your measured results and compatibility notes**.

- **Our code and secondary-development contributions (MIT License)**: the Android native shell, hall and instruction UIs, gamepad/IR key-mapping bridge, plus the rendering/logic optimizations and new features we authored inside the games are all released under the **[MIT License](LICENSE)**. You are free to learn from, modify, re-package, adapt to more devices or integrate them into commercial projects (just keep the copyright notice).
- **Original prototypes and asset credits (preserved honestly)**: some games' basic gameplay concepts, initial web code and original artwork/assets come from third-party works whose original copyrights remain with their respective authors and teams (for example, *Doge Man* is by DScheezy; certain bundled audio or resource components keep the MIT licence they originally shipped with, and original licence files are preserved unchanged in matching subfolders such as `doge/assets/fx/LICENSE`). **We respect and never remove original credits**, and those pre-existing notices and licences continue to apply. If you plan to distribute the whole collection commercially, we recommend checking the licensing terms of any specific original assets.
