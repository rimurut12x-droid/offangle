// Narration with the macOS "Samantha" voice: one clip per sentence, laid end to end with short
// pauses. Writes src/words.ts: CLIPS (audio placement), WORDS (caption timings), SCENES (start of each scene).
import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const RATE = process.env.RATE || '182';
// [scene, caption text, spoken text (optional)]
const S = [
  ['hook', 'This is OFF-ANGLE, a mini game for an esports booth.', 'This is Off Angle, a mini game for an esports booth.'],
  ['hook', 'Five rounds, under a minute, one finger.'],
  ['setup', 'Tap your side of the map to stand.'],
  ['setup', 'Then drag toward where you think attackers will appear. The bright cone is your pre-aim.', 'Then drag toward where you think attackers will appear. The bright cone is your pree-aim.'],
  ['play', 'Let go, and they walk in.'],
  ['play', 'Inside your cone, you fire first. A little off, it is close. Far off, you lose the trade.'],
  ['reveal', 'The reveal shows every route, where you first saw each attacker, and how many degrees off you were.'],
  ['miss', 'Hold the wrong angle, and you get traded out.'],
  ['ramp', 'Rounds ramp from two to four attackers, with flanks and arrivals at the same time.'],
  ['ramp', 'One lazy angle never covers everything.'],
  ['board', 'Everyone at the event plays the same daily course, so scores are comparable.'],
  ['board', 'Type your initials, and you are on today\'s board.'],
  ['staff', 'When nobody is playing, it runs an attract loop. Staff press S for games per hour, average game length, and a reset.'],
  ['tech', 'It is static files with no backend and no accounts, so it runs offline at the venue.'],
  ['tech', 'The duel simulation is plain code with unit tests, so the game and the tests run the same rules.'],
  ['close', 'Built and tested in JetBrains WebStorm.'],
  ['close', 'OFF-ANGLE. Hold the angle they walk into.', 'Off Angle. Hold the angle they walk into.'],
];

mkdirSync('public/vo', { recursive: true });
const clips = [];
const words = [];
const scenes = {};
let t = 0.6;
let prevScene = null;
S.forEach(([scene, text, spoken], i) => {
  if (prevScene && scene !== prevScene) t += 0.6;
  if (!(scene in scenes)) scenes[scene] = Number(Math.max(0, t - 0.3).toFixed(3));
  prevScene = scene;
  const aiff = `/tmp/oa_vo_${i}.aiff`;
  const wav = `public/vo/s${String(i).padStart(2, '0')}.wav`;
  execFileSync('/usr/bin/say', ['-v', 'Samantha', '-r', RATE, '-o', aiff, spoken || text]);
  execFileSync('/usr/bin/afconvert', ['-f', 'WAVE', '-d', 'LEI16@44100', aiff, wav]);
  const dur = Number(/estimated duration: ([\d.]+)/.exec(execFileSync('/usr/bin/afinfo', [wav]).toString())[1]);
  clips.push({ src: wav.replace('public/', ''), at: Number(t.toFixed(3)), dur: Number(dur.toFixed(3)) });
  const ws = text.split(' ');
  const weight = ws.map((w) => w.replace(/[^A-Za-z0-9]/g, '').length + 2);
  const total = weight.reduce((a, b) => a + b, 0);
  const pad = Math.min(0.12, dur * 0.05);
  let x = t + pad;
  ws.forEach((w, k) => {
    const d = (weight[k] / total) * (dur - 2 * pad);
    words.push({ t: w, s: Number(x.toFixed(3)), e: Number((x + d * 0.9).toFixed(3)) });
    x += d;
  });
  t += dur + 0.3;
});
console.log('narration ends at', t.toFixed(2), scenes);
writeFileSync('src/words.ts', `// Narration: macOS "Samantha" voice, one clip per sentence (make-voice.mjs). Word times are spread over each clip.\nexport const CLIPS = ${JSON.stringify(clips)};\nexport const WORDS = ${JSON.stringify(words)};\nexport const SCENES: Record<string, number> = ${JSON.stringify(scenes)};\nexport const END = ${t.toFixed(3)};\n`);
