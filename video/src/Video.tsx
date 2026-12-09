import React from "react";
import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame } from "remotion";
import { loadFont as loadChakra } from "@remotion/google-fonts/ChakraPetch";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { CLIPS, WORDS, SCENES as AT, END } from "./words";
import { EVENTS as EV, FRAMES } from "./events";

const { fontFamily: CHAKRA } = loadChakra("normal", { weights: ["500", "600", "700"], subsets: ["latin"] });
const { fontFamily: MONO } = loadMono("normal", { weights: ["400", "500"], subsets: ["latin"] });

export const FPS = 30;
const fr = (t: number) => Math.round(t * FPS);
export const DURATION = fr(END) + Math.round(3.5 * FPS);

// Game palette.
const C = { bg: "#05080f", panel: "#0d1424", line: "#1e2a44", ink: "#eef3ff", sub: "#93a1bf", me: "#2fd6c4", gold: "#f6c445", foe: "#ff8a3d", red: "#ff4d6d" };

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const prog = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], { ...clamp, easing: ease });
const pop = (t: number, at: number, damping = 14) =>
  spring({ frame: Math.round((t - at) * FPS), fps: FPS, config: { damping, stiffness: 170, mass: 0.8 } });
const useT = () => useCurrentFrame() / FPS;
const W = (word: string, after: number) =>
  WORDS.find((w) => w.s >= after && w.t.replace(/[^A-Za-z0-9-]/g, "").toLowerCase().startsWith(word.toLowerCase()))?.s ?? after;

/* ---------- captions ---------- */
const SENTENCES = (() => {
  const out: { s: number; words: { t: string; s: number; e: number }[] }[] = [];
  let cur: { t: string; s: number; e: number }[] = [];
  for (const w of WORDS) {
    cur.push(w);
    if (/[.!?]$/.test(w.t) || cur.length >= 10) {
      out.push({ s: cur[0].s, words: cur });
      cur = [];
    }
  }
  if (cur.length) out.push({ s: cur[0].s, words: cur });
  return out;
})();

const Captions: React.FC<{ t: number }> = ({ t }) => {
  const i = SENTENCES.findIndex((x, k) => t >= x.s - 0.05 && t < (SENTENCES[k + 1]?.s ?? 999) - 0.05);
  if (i < 0 || t > END) return null;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 930, display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 8, padding: "0 200px" }}>
      {SENTENCES[i].words.map((w, k) => {
        const p = pop(t, w.s - 0.04, 16);
        const live = t >= w.s - 0.02 && t <= w.e + 0.12;
        return (
          <span key={k} style={{ fontFamily: CHAKRA, fontWeight: 700, fontSize: 44, color: live ? C.bg : C.ink, background: live ? C.me : "transparent", opacity: p, transform: `translateY(${(1 - p) * 12}px)`, padding: "0 10px", borderRadius: 6 }}>
            {w.t}
          </span>
        );
      })}
    </div>
  );
};

/* ---------- footage: real frames captured from the game ---------- */
const BOX_H = 860;
const BOX_W = (BOX_H * 1280) / 800;
const frameAt = (t: number, start: number, f0: number, f1: number, rate: number) =>
  Math.max(0, Math.min(f1, FRAMES - 1, Math.round(f0 + Math.max(0, t - start) * FPS * rate)));

const Footage: React.FC<{ t: number; start: number; f0: number; f1: number; rate?: number; zoom?: { x: number; y: number; s: number } }> = ({ t, start, f0, f1, rate = 1, zoom }) => {
  const f = frameAt(t, start, f0, f1, rate);
  const z = zoom ?? { x: 0.5, y: 0.5, s: 1 };
  return (
    <div style={{ position: "absolute", left: (1920 - BOX_W) / 2, top: 40, width: BOX_W, height: BOX_H, overflow: "hidden", borderRadius: 16, border: `2px solid ${C.line}`, boxShadow: "0 40px 90px -30px rgba(0,0,0,.8)" }}>
      <Img src={staticFile(`frames/f${String(f).padStart(5, "0")}.png`)} style={{ width: "100%", height: "100%", transform: `scale(${z.s})`, transformOrigin: `${z.x * 100}% ${z.y * 100}%` }} />
    </div>
  );
};

const Tag: React.FC<{ t: number; at: number; tone?: string; children: React.ReactNode }> = ({ t, at, tone = C.me, children }) => {
  const p = pop(t, at, 13);
  return (
    <div style={{ fontFamily: CHAKRA, fontWeight: 700, fontSize: 30, letterSpacing: "0.04em", color: C.bg, background: tone, padding: "8px 20px", borderRadius: 8, opacity: p, transform: `translateX(${(1 - p) * 30}px)`, boxShadow: "0 14px 30px -12px rgba(0,0,0,.7)" }}>
      {children}
    </div>
  );
};
const Tags: React.FC<{ t: number; items: { at: number; text: React.ReactNode; tone?: string }[] }> = ({ t, items }) => (
  <div style={{ position: "absolute", right: (1920 - BOX_W) / 2 + 28, top: 140, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 12 }}>
    {items.map((it, i) => (
      <Tag key={i} t={t} at={it.at} tone={it.tone}>{it.text}</Tag>
    ))}
  </div>
);

const Fade: React.FC<{ t: number; a: number; b?: number; children: React.ReactNode }> = ({ t, a, b = 999, children }) => {
  const o = Math.min(prog(t, a, a + 0.3), 1 - prog(t, b - 0.25, b));
  if (o <= 0) return null;
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

/* ---------- cards ---------- */
const TEST_LINES = [
  "✔ every route stays out of walls and inside the grid",
  "✔ every zone has room to stand",
  "✔ same seed gives the same rounds",
  "✔ shot time: pre-aimed is fastest, wide angles lose",
  "✔ holding the angle the attacker walks into wins the duel",
  "✔ facing the wrong way loses the duel",
  "✔ a full seeded game scores within bounds",
  "✔ geometry helpers",
  "ℹ tests 8  ·  pass 8  ·  fail 0",
];
const Tech: React.FC<{ t: number; at: number }> = ({ t, at }) => {
  const facts = [
    { k: "static files", v: "no backend, no accounts, works offline", at: W("static", at) },
    { k: "daily course", v: "seeded by the UTC date, same rounds for all", at: W("static", at) + 0.8 },
    { k: "sim.js", v: "120 Hz duels, line of sight against walls", at: W("duel", at) },
  ];
  const testAt = W("unit", at);
  return (
    <AbsoluteFill style={{ padding: "90px 150px", flexDirection: "row", gap: 60 }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 28, paddingTop: 40 }}>
        <div style={{ fontFamily: CHAKRA, fontWeight: 700, fontSize: 70, color: C.ink, opacity: pop(t, at) }}>Built for a booth</div>
        {facts.map((f, i) => {
          const p = pop(t, f.at, 13);
          return (
            <div key={i} style={{ opacity: p, transform: `translateY(${(1 - p) * 20}px)`, borderLeft: `6px solid ${C.me}`, paddingLeft: 24 }}>
              <div style={{ fontFamily: MONO, fontSize: 32, color: C.me }}>{f.k}</div>
              <div style={{ fontFamily: CHAKRA, fontWeight: 600, fontSize: 34, color: C.ink }}>{f.v}</div>
            </div>
          );
        })}
      </div>
      <div style={{ width: 900, height: 480, marginTop: 60, background: C.panel, border: `2px solid ${C.line}`, borderRadius: 16, padding: "26px 32px", opacity: pop(t, testAt - 0.6), fontFamily: MONO, fontSize: 22, lineHeight: 1.75 }}>
        <div style={{ color: C.sub }}>$ npm test</div>
        {TEST_LINES.map((l, i) => {
          const o = prog(t, testAt + i * 0.18, testAt + i * 0.18 + 0.15);
          return (
            <div key={i} style={{ color: l.startsWith("ℹ") ? C.gold : C.me, opacity: o, whiteSpace: "nowrap" }}>
              {l}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const Close: React.FC<{ t: number; at: number }> = ({ t, at }) => {
  const p = pop(t, at);
  const u = pop(t, W("OFF-ANGLE", at + 1) + 0.6);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 26, paddingBottom: 120 }}>
      <div style={{ fontFamily: MONO, fontSize: 30, color: C.sub, opacity: p }}>Built and tested in JetBrains WebStorm</div>
      <div style={{ fontFamily: CHAKRA, fontWeight: 700, fontSize: 200, letterSpacing: "0.01em", lineHeight: 1, opacity: p, transform: `scale(${0.9 + 0.1 * p})` }}>
        <span style={{ color: C.me }}>OFF</span>
        <span style={{ color: C.ink }}>-ANGLE</span>
      </div>
      <div style={{ fontFamily: CHAKRA, fontWeight: 600, fontSize: 56, color: C.ink, opacity: p }}>Hold the angle they walk into.</div>
      <div style={{ fontFamily: MONO, fontSize: 38, color: C.gold, opacity: u, transform: `translateY(${(1 - u) * 16}px)` }}>rimurut12x-droid.github.io/offangle</div>
      <div style={{ fontFamily: MONO, fontSize: 26, color: C.sub, opacity: u }}>open source · MIT · github.com/rimurut12x-droid/offangle</div>
    </AbsoluteFill>
  );
};

/* ---------- main ---------- */
export const Offangle: React.FC = () => {
  const t = useT();
  const S = AT;
  return (
    <AbsoluteFill style={{ background: `radial-gradient(1400px 600px at 50% -10%, #12203a 0%, transparent 60%), ${C.bg}` }}>
      {CLIPS.map((c, i) => (
        <Sequence key={i} from={fr(c.at)}>
          <Audio src={staticFile(c.src)} volume={1} />
        </Sequence>
      ))}

      <Fade t={t} a={-1} b={S.setup}>
        <Footage t={t} start={0} f0={EV.attract} f1={EV.start - 1} rate={0.75} />
        <Tags t={t} items={[{ at: W("Five", 0), text: "5 rounds" }, { at: W("under", 0), text: "under a minute" }, { at: W("one", W("under", 0)), text: "one finger", tone: C.gold }]} />
      </Fade>

      <Fade t={t} a={S.setup} b={S.play}>
        <Footage t={t} start={S.setup} f0={EV.setup0} f1={EV.lock0 - 1} rate={0.62} zoom={{ x: 0.1, y: 0.35, s: interpolate(t, [S.setup, S.play], [1, 1.25], clamp) }} />
        <Tags t={t} items={[{ at: W("Tap", S.setup), text: "tap to stand" }, { at: W("drag", S.setup), text: "drag to aim" }, { at: W("cone", S.setup), text: "cone = pre-aim", tone: C.gold }]} />
      </Fade>

      <Fade t={t} a={S.play} b={S.reveal}>
        <Footage t={t} start={S.play} f0={EV.lock0 - 6} f1={EV.reveal0 - 1} rate={0.35} />
        <Tags t={t} items={[{ at: W("Inside", S.play), text: "in the cone: you fire first", tone: C.gold }, { at: W("little", S.play), text: "a little off: close" }, { at: W("Far", S.play), text: "far off: you lose", tone: C.red }]} />
      </Fade>

      <Fade t={t} a={S.reveal} b={S.miss}>
        <Footage t={t} start={S.reveal} f0={EV.reveal0} f1={EV.setup1 - 1} rate={0.5} />
        <Tags t={t} items={[{ at: W("route", S.reveal), text: "every route" }, { at: W("first", S.reveal), text: "first-seen point" }, { at: W("degrees", S.reveal), text: "degrees off", tone: C.gold }]} />
      </Fade>

      <Fade t={t} a={S.miss} b={S.ramp}>
        <Footage t={t} start={S.miss} f0={EV.reveal1 - 75} f1={EV.reveal1 + 30} rate={1} />
        <Tags t={t} items={[{ at: W("traded", S.miss), text: "TRADED OUT", tone: C.red }]} />
      </Fade>

      <Fade t={t} a={S.ramp} b={S.board}>
        <Footage t={t} start={S.ramp} f0={EV.setup4 + 10} f1={EV.initials - 1} rate={1.1} />
        <Tags t={t} items={[{ at: W("two", S.ramp), text: "2 → 4 attackers" }, { at: W("flanks", S.ramp), text: "flanks + same-time arrivals", tone: C.gold }]} />
      </Fade>

      <Fade t={t} a={S.board} b={S.staff}>
        <Footage t={t} start={S.board} f0={EV.initials} f1={EV.attract2 - 1} rate={0.8} />
        <Tags t={t} items={[{ at: W("daily", S.board), text: "daily seeded course" }, { at: W("initials", S.board), text: "today's top 10", tone: C.gold }]} />
      </Fade>

      <Fade t={t} a={S.staff} b={S.tech}>
        <Footage t={t} start={S.staff} f0={EV.attract2} f1={EV.end - 1} rate={0.62} zoom={{ x: 0.95, y: 0.6, s: interpolate(t, [W("Staff", S.staff), W("Staff", S.staff) + 1.2], [1, 1.35], { ...clamp, easing: ease }) }} />
        <Tags t={t} items={[{ at: W("attract", S.staff), text: "attract loop" }, { at: W("Staff", S.staff), text: "staff panel: press S", tone: C.gold }]} />
      </Fade>

      <Fade t={t} a={S.tech} b={S.close}><Tech t={t} at={S.tech} /></Fade>
      <Fade t={t} a={S.close}><Close t={t} at={S.close + 0.1} /></Fade>
      <Captions t={t} />
    </AbsoluteFill>
  );
};
