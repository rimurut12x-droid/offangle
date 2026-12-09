# OFF-ANGLE

**Hold the angle they walk into.** A booth mini game for esports events: five rounds, under a minute, one finger.

Play: **https://rimurut12x-droid.github.io/offangle/** (works on a touch screen, a laptop trackpad or a mouse)

Demo video (1:16): https://youtu.be/m4MR-GLh0Pw

Built for the Cloud9 x JetBrains "Sky's the Limit" Hackathon 2026, Category 3 (Event Mini Game).

## The idea

Every tactical shooter player knows the feeling: you were looking at the wrong doorway. Pros win those fights before they start by *pre-aiming*, holding the exact angle an opponent will walk into. OFF-ANGLE turns that one skill into a 50-second game you can play in a booth line.

Each round:

1. **Tap** inside your side of a top-down map to stand there.
2. **Drag** toward where you think attackers will appear, then let go. The bright cone is your pre-aim.
3. Attackers walk in. Every duel is decided by how far off your aim was when you first saw them:
   * inside the cone: you fire first, every time (**pre-aimed**)
   * a little off: you have to turn, and it is close
   * far off or behind you: you lose the trade
4. The reveal shows every route they took, where you first saw each attacker, and how many degrees off you were.

Rounds ramp from 2 to 4 attackers, with routes that split, flank and arrive at the same time, so one lazy angle does not cover everything.

## Built for a booth

| Booth problem | What OFF-ANGLE does |
| --- | --- |
| Long lines, short attention | 5 rounds, about 50 seconds, 7-second setup timer per round |
| Anyone walks up, no tutorial | One gesture: tap to stand, drag to aim. First-round hint card |
| Crowd watching | Large shapes and type, replay of each round, a clear "ROUND CLEARED / TRADED OUT" result |
| "Can I beat that score?" | Daily course: everyone at the event plays the same seeded rounds today, so scores are comparable. Top 5 on the attract screen, top 10 after each game |
| Nobody at the screen | Attract mode replays a demo round. End screens return to attract after 25 s idle |
| Staff need numbers | Press `S` on the title screen: games today, average game length, estimated games per hour, average score, pre-aim rate, and a reset button |
| No internet at the venue | Static files, no backend, no accounts. Scores live in the booth machine's localStorage |

## Controls

* **Touch / mouse:** tap to place, drag to aim, release to lock in.
* **Keyboard:** `W A S D` move, `← →` rotate (hold `Shift` for fine), `Enter` lock in. Type initials on the end screen.
* `M` mutes sound. `S` on the title screen toggles the staff panel.
* URL options: `?seed=anything` fixes the course (for a tournament or a stream), `?staff` opens the staff panel.

## Run it locally

No build step and no dependencies.

```bash
git clone https://github.com/rimurut12x-droid/offangle.git
cd offangle
python3 -m http.server 5177    # or: npx serve .
# open http://localhost:5177
```

Tests (Node 20+):

```bash
npm test
```

They check that every attacker route avoids walls, every standing zone has room, seeded courses are deterministic, and the duel rules hold (pre-aimed wins, facing away loses, scores stay in bounds).

## Built with WebStorm

The project is developed and run in JetBrains WebStorm. The committed `.idea/` folder holds the project setup and a shared `test` run configuration (npm `test`, Node's built-in test runner), and the game is served during development by WebStorm's built-in web server (`localhost:63342/offangle/index.html`), so there is no local tooling to install beyond the IDE and Node.

## How it works

* `src/sim.js`: round generation from a seed and the duel simulation. It steps the round at 120 Hz, finds the first moment each attacker has line of sight, then compares the defender's shot time (pre-aim 0.12 s, otherwise 0.18 s reaction plus turning at 300°/s) with the attacker's reaction (0.27 to 0.35 s). The defender handles duels one at a time, so two attackers arriving together is a real threat. Pure functions, no DOM, so the tests run the same code the game does.
* `src/geom.js`: line of sight (segment against wall rectangles), ray casting for the cone that stops at walls, path walking.
* `src/maps.js`: three hand-made layouts (Yard, Long Hall, Split), each also played mirrored, with four attacker routes per map.
* `src/render.js`: canvas drawing at a fixed 1280 x 800 logical size, scaled to any screen.
* `src/main.js`: screens (attract, setup, play, reveal, initials, leaderboard), input, timers.
* `src/storage.js`, `src/audio.js`: localStorage leaderboard and booth stats; sound effects synthesized with Web Audio (no audio files).

All names, art and sound are original. The game does not use any publisher's characters, maps or assets.

## License

MIT, see [LICENSE](LICENSE).
