# OFF-ANGLE: Devpost submission text

Category: **Category 3, Event Mini Game**

* Play: https://rimurut12x-droid.github.io/offangle/
* Code: https://github.com/rimurut12x-droid/offangle (MIT)
* Video: https://youtu.be/m4MR-GLh0Pw

## Tagline

Hold the angle they walk into. A 50-second, one-finger booth game about pre-aiming.

## Inspiration

Every tactical shooter player knows the feeling: you were looking at the wrong doorway. Pros win those fights before they start by pre-aiming, holding the exact angle an opponent will walk into. It is the most important habit in the genre and almost nobody outside the scene knows it exists. We wanted a booth game that teaches that one idea in under a minute, works for someone who has never held a mouse in a match, and still gives regulars a score worth chasing.

## What it does

Each of the five rounds is a top-down map:

1. Tap inside your side of the map to stand there.
2. Drag toward where you think attackers will appear, then let go. The bright cone is your pre-aim.
3. Attackers walk their routes. Every duel is decided by how far off your aim was at the moment you first saw them: inside the cone you fire first every time, a little off is a close trade, far off or facing away loses.
4. The reveal shows every route, the point where you first saw each attacker, and how many degrees off you were.

Rounds ramp from 2 to 4 attackers, with flanks and attackers arriving at the same time, so one lazy angle never covers everything.

Built for the booth:

* **Short lines:** about 50 seconds per game, a 7-second setup timer per round, one gesture to learn.
* **Comparable scores:** the course is seeded by the UTC date, so everyone at the event plays the same rounds that day. Initials go on a top-10 board, the top 5 show on the attract screen.
* **Nobody at the screen:** an attract loop replays a demo round; end screens return to it after 25 seconds idle.
* **Staff numbers:** press `S` on the title screen for games today, average game length, estimated games per hour, average score, pre-aim rate and a reset button.
* **Venue Wi-Fi:** static files, no backend, no accounts. Scores live in the booth machine's localStorage. `?seed=` fixes the course for a stream or a side tournament.

## How we built it

Plain JavaScript modules and a single canvas, no framework and no build step.

* `sim.js` generates rounds from a seed and simulates the duels at 120 Hz. For each attacker it finds the first moment of line of sight (segment against wall rectangles), then compares the defender's shot time (0.12 s when pre-aimed, otherwise 0.18 s reaction plus turning at 300 degrees per second) with the attacker's reaction time. The defender takes duels one at a time, so two attackers arriving together is a real threat.
* `render.js` draws the map, a view cone ray-cast so it stops at walls, playback and the reveal at a fixed 1280 x 800 logical size scaled to any screen.
* `main.js` runs the screens (attract, setup, play, reveal, initials, leaderboard), touch, mouse and keyboard input, and idle timers.
* Sound effects are synthesized with Web Audio, so there are no audio files.
* The simulation is pure functions with no DOM, so the 8 unit tests (Node's built-in test runner) run the exact rules the game runs: routes never cross walls, zones have room to stand, seeds are deterministic, a pre-aimed defender wins and a defender facing away loses.

### JetBrains tool used

The project is set up and run in **JetBrains WebStorm**. The repository includes the `.idea/` project files and a shared `test` run configuration (npm `test`), which is how the tests are run in the IDE, and the game is served during development by WebStorm's built-in web server. The code was written with the help of an AI coding assistant; WebStorm was the IDE used to open, run and test the project.

## Challenges we ran into

* **Balance.** The first version was too slow and too forgiving: standing in the middle and aiming at nothing cleared every round. We tuned attacker speed, reaction times and the pre-aim window until a careless game lands around 700 to 1,500 points and a well-read game reaches about 2,600.
* **Making the cone honest.** A plain wedge drew over walls and promised sight lines that did not exist. Ray casting the cone against the walls made the picture match the simulation.
* **Readable reveals.** Labels for attackers seen close together overlapped, so the reveal nudges them apart.

## Accomplishments that we're proud of

* One gesture and no tutorial, yet the reveal shows exactly why a duel was lost, down to the degree, so the lesson is visible after a single round.
* The game and the tests share the same simulation code, so balance changes are checked, not guessed.
* It runs anywhere a browser runs, offline, with nothing to install.

## What we learned

A booth game is mostly operations: line length, idle screens, resets and a score people can compare. The game design has to fit inside those constraints.

## What's next

* A two-screen "caster view" for the crowd while the player sets up.
* Event-specific map packs loaded from a JSON file.
* Exporting the day's stats as CSV for the booth team.

## Built with

javascript, html5-canvas, web-audio-api, node.js, webstorm

## Demo video

Under 3 minutes, captured from the real game: every frame is read from the game's canvas while it runs on a fixed 30 fps clock, with real pointer and keyboard input. The placements were chosen with the game's own simulation, and one round is deliberately played badly to show a loss. Narration is a synthesized voice. There is no music.
