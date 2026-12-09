// Leaderboard and booth stats, kept in localStorage on the booth machine.

const KEY = 'offangle.v1';

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { scores: raw.scores || [], plays: raw.plays || [] };
  } catch {
    return { scores: [], plays: [] };
  }
}

function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage full or blocked: the game still works, it just forgets */
  }
}

export function addScore(name, score, day) {
  const data = load();
  data.scores.push({ name, score, day, ts: Date.now() });
  data.scores.sort((a, b) => b.score - a.score || a.ts - b.ts);
  data.scores = data.scores.slice(0, 200);
  save(data);
}

export function topScores(day, n = 10) {
  return load().scores.filter((s) => s.day === day).slice(0, n);
}

export function rankFor(score, day) {
  return load().scores.filter((s) => s.day === day && s.score > score).length + 1;
}

export function logPlay(play) {
  const data = load();
  data.plays.push(play);
  data.plays = data.plays.slice(-2000);
  save(data);
}

export function boothStats(day) {
  const plays = load().plays.filter((p) => p.day === day);
  const n = plays.length;
  const avg = (f) => (n ? plays.reduce((s, p) => s + f(p), 0) / n : 0);
  const kills = plays.reduce((s, p) => s + p.kills, 0);
  const pre = plays.reduce((s, p) => s + p.preAim, 0);
  return {
    games: n,
    avgSeconds: avg((p) => p.seconds),
    avgScore: avg((p) => p.score),
    preAimShare: kills ? pre / kills : 0,
    completed: plays.filter((p) => p.finished).length,
  };
}

export function resetDay(day) {
  const data = load();
  data.scores = data.scores.filter((s) => s.day !== day);
  data.plays = data.plays.filter((p) => p.day !== day);
  save(data);
}
