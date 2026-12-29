#!/usr/bin/env node
// Kreatorlab Motion 3D — MODE HP: the same films, made in a Claude chat (claude.ai on a phone or the web, with code
// execution) instead of on the buyer's own computer. Node built-ins only; every project gets this file.
//
// A chat sandbox differs from a computer in four ways, and this file handles all four for every style:
//   1. no GPU        → WebGL is drawn in software (swangle): from a third of a second a frame (a light style) to
//      10+ s (a full 3D scene at 1080×1920 on one CPU), measured by the first part;
//   2. no download of Remotion's own Chrome (a network set to "package managers only") → the sandbox's
//      preinstalled Chromium is linked where Remotion looks, or, when it has none, a Chromium that arrives
//      through the npm registry like any package (@sparticuz/chromium, Linux x64, with SwiftShader);
//   3. every shell command is stopped after about three minutes → a final is rendered in parts kept on disk, each
//      sized from the measured speed to end inside the command (gambarBertahap); when the time runs out the command
//      prints NOT FINISHED and exits 2, and the SAME command run again continues where it stopped;
//   4. a small machine (1–2 CPUs, about 3 GB) → a film longer than a minute is drawn at 30 fps (its style's own
//      30 fps timing, the one its preview uses), half the frames. Shorter films keep 60 fps.
// Nothing here changes anything on a computer (Claude Code, Codex, …): every branch starts with isChat().
//
//   node scripts/hp.mjs pasang            after `npm ci` (runs by itself as the project's postinstall): in a chat it
//                                         links the browser, sets software WebGL (.gl-mode) and puts the
//                                         part-by-part renderer in front of `npx remotion render`. Elsewhere: nothing.
//   node scripts/hp.mjs jalan -- <cmd…>   runs one step (e.g. `node scripts/make.mjs kopi --final`) with the
//                                         command's clock started, so the renderer knows how much time is left; exit 0
//                                         copies the new final MP4 to the chat's outputs (DELIVER: line), exit 2 =
//                                         NOT FINISHED → run the same line again.
//   node scripts/hp.mjs kirim <file.mp4>  copies a finished file to the chat's outputs
//   node scripts/hp.mjs status            what this sandbox is (mode, browser, budget)
// Overrides: KREATORLAB_MODE=chat|local, KREATORLAB_BUDGET=<seconds per command, 0 = no limit>,
//            KREATORLAB_HP_CHUNK=<most frames per part> (default: as many as fit the time left),
//            KREATORLAB_HP_FPS=60 (a long film keeps 60 fps in a chat) or 30 (any film at 30 fps),
//            KREATORLAB_BROWSER=<path to a Chromium to use>.
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

// where a chat shows files to the buyer (KREATORLAB_OUTPUTS only for testing on a computer)
export const CHAT_OUTPUTS = process.env.KREATORLAB_OUTPUTS || "/mnt/user-data/outputs";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

/** A Claude chat sandbox (claude.ai with code execution): /mnt/user-data/outputs exists. */
export function isChat() {
  const m = String(process.env.KREATORLAB_MODE ?? "").toLowerCase();
  if (m === "chat") return true;
  if (m === "local") return false;
  return fs.existsSync(CHAT_OUTPUTS);
}

// ------------------------------------------------------------------ the command's clock
// The sandbox counts from the moment the whole shell command started, not from this process. `jalan` passes that
// moment down as KREATORLAB_T0; without it, the oldest node/npm/shell ancestor's start time is used (Linux /proc).
function procStart(pid) {
  try {
    const stat = fs.readFileSync(`/proc/${pid}/stat`, "utf8");
    const f = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
    const ppid = Number(f[1]), ticks = Number(f[19]);
    const comm = stat.slice(stat.indexOf("(") + 1, stat.lastIndexOf(")"));
    const up = Number(fs.readFileSync("/proc/uptime", "utf8").split(" ")[0]);
    return { ppid, comm, start: Date.now() / 1000 - up + ticks / 100 };
  } catch {
    return null;
  }
}
function commandStart() {
  const t = Number(process.env.KREATORLAB_T0);
  if (Number.isFinite(t) && t > 0) return t;
  let start = Date.now() / 1000 - process.uptime();
  if (process.platform !== "linux") return start;
  // an ancestor older than one command's whole budget is a shell that stays open between commands: stop there
  const oldest = Date.now() / 1000 - (budget() || 180) - 15;
  let pid = process.ppid;
  for (let i = 0; i < 12 && pid > 1; i++) {
    const p = procStart(pid);
    if (!p || !/^(node|npm|npx|npm exec|sh|bash|dash|timeout|env)$/.test(p.comm) || p.start < oldest) break;
    start = Math.min(start, p.start);
    pid = p.ppid;
  }
  return start;
}
const T0 = commandStart();

/** Seconds one command may run: about three minutes in a chat (165 s, a margin below the sandbox's stop), else 0 = no limit. */
export function budget() {
  const raw = process.env.KREATORLAB_BUDGET;
  const b = Number(raw);
  if (raw !== undefined && raw !== "" && Number.isFinite(b) && b >= 0) return b;
  return isChat() ? 165 : 0;
}
/** Seconds left in this command (Infinity without a budget). */
export const sisa = () => (budget() > 0 ? budget() - (Date.now() / 1000 - T0) : Infinity);
export const elapsed = () => Date.now() / 1000 - T0;

/** Exit 2 with the line the skill teaches: the same command again continues. */
export function belumSelesai(apa) {
  console.log(`\nNOT FINISHED (${apa}; ${Math.round(elapsed())} s used). Run the SAME command again to continue — finished parts are kept.`);
  process.exit(2);
}

// ------------------------------------------------------------------ parts sized to the time left
// One frame takes from a third of a second (a light style) to 10+ s (a full 3D scene at 1080×1920 on one CPU), so a
// fixed part size either wastes commands or never ends inside one. Each part is drawn by one renderMedia call, kept as
// <dir>/hp_<first>_<last>.<ext>, and sized from what this sandbox measured (laju.json: seconds a frame, seconds before
// the first frame) so it ends before the command is stopped. The finished parts join from f0 on without a gap.
const namaPart = (dir, a, b, ext) => path.join(dir, `hp_${String(a).padStart(6, "0")}_${String(b).padStart(6, "0")}.${ext}`);
function rantai(dir, f0, ext) {
  const ada = new Map();
  for (const n of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    const m = n.match(/^hp_(\d+)_(\d+)\.(\w+)$/);
    if (m && m[3] === ext && Number(m[2]) > (ada.get(Number(m[1])) ?? -1)) ada.set(Number(m[1]), Number(m[2]));
  }
  const parts = [];
  let a = f0;
  while (ada.has(a)) { parts.push([a, ada.get(a)]); a = ada.get(a) + 1; }
  return { parts, next: a };
}
/** True when `dir` holds parts drawn by gambarBertahap (a render that was started and can be continued). */
export const adaPart = (dir) => fs.existsSync(dir) && fs.readdirSync(dir).some((n) => /^hp_\d+_\d+\.\w+$/.test(n));

/**
 * Draws frames f0..f1 into `dir` part by part. `draw({ frameRange, outputLocation, onProgress })` renders one part
 * (pass all three to renderMedia). With a command budget (a chat) every part fits the time left and the command stops
 * with NOT FINISHED when the next one would not; without one, parts of `chunk` frames. Returns { files, made } once
 * every frame is drawn (files in order, for ffmpeg's concat).
 */
export async function gambarBertahap({ dir, f0, f1, ext = "mp4", label = "render", draw, chunk = 60 }) {
  fs.mkdirSync(dir, { recursive: true });
  const lajuPath = path.join(dir, "laju.json");
  let st = {};
  try { st = JSON.parse(fs.readFileSync(lajuPath, "utf8")); } catch {}
  const simpan = () => fs.writeFileSync(lajuPath, JSON.stringify(st));
  const timed = budget() > 0;
  const besar = Math.max(1, Number(process.env.KREATORLAB_HP_CHUNK) || (timed ? 900 : chunk));
  const total = f1 - f0 + 1;
  // a part cut off by the sandbox's stop leaves its .tmp file: it is drawn again, possibly with another size
  for (const n of fs.readdirSync(dir)) if (/^hp_\d+_\d+\.tmp\.\w+$/.test(n)) fs.rmSync(path.join(dir, n), { force: true });
  let { parts, next } = rantai(dir, f0, ext);
  // a heavier scene ahead (a cut to a fuller set) may draw slower than the parts so far: 30 % room, and a first guess
  // of 15 s a frame before anything is measured (measured on one CPU, NEKAT 1080×1920: 5–9 s a frame, 40–60 s start)
  const per = () => (st.sPerFrame ? st.sPerFrame * 1.3 : 15);
  const awal = () => st.startS ?? 45;
  const muat = () => Math.floor((sisa() - 15 - awal()) / per());
  const pct = () => Math.round(((next - f0) / total) * 100);
  const sisaInfo = () => {
    if (!st.sPerFrame) return "";
    const left = f1 - next + 1;
    const perRun = Math.max(1, Math.floor((budget() - 30 - awal()) / per()));
    return `, about ${Math.ceil((left * st.sPerFrame) / 60)} min of drawing left, about ${Math.ceil(left / perRun)} more runs`;
  };
  const laju = () => (st.sPerFrame ? ` · ${st.sPerFrame < 1 ? st.sPerFrame.toFixed(2) : st.sPerFrame.toFixed(1)} s a frame in this sandbox` : "");
  console.log(`MODE HP ${label}: ${pct()}% drawn (${next - f0}/${total} frames)${laju()}`);
  let made = 0;
  while (next <= f1) {
    let n = timed ? muat() : besar;
    if (n < 1 && made === 0) {
      // the steps before the drawing used up this command: stop cleanly; after two such runs in a row, draw one
      // frame anyway, so a long preparation can never stop the film forever
      if ((st.kosong ?? 0) < 2) { st.kosong = (st.kosong ?? 0) + 1; simpan(); belumSelesai(`${label} ${pct()}%: the steps before the drawing took this command's time`); }
      n = 1;
    } else if (n < 1) {
      belumSelesai(`${label} ${pct()}%${sisaInfo()}`);
    }
    const a = next, b = Math.min(f1, a + Math.min(n, besar) - 1);
    const file = namaPart(dir, a, b, ext);
    const tmp = file.replace(/\.(\w+)$/, ".tmp.$1");
    const t = Date.now();
    let tFirst = 0, tLast = 0;
    await draw({
      frameRange: [a, b], outputLocation: tmp,
      onProgress: ({ renderedFrames }) => {
        if (renderedFrames >= 1 && !tFirst) tFirst = Date.now();
        if (renderedFrames >= b - a + 1 && !tLast) tLast = Date.now();
      },
    });
    fs.renameSync(tmp, file);
    made++;
    // seconds a frame from the frames' own times; what is left (opening the page, encoding) is the start-up
    const dur = (Date.now() - t) / 1000, k = b - a + 1;
    const f = k > 1 && tFirst && tLast > tFirst ? (tLast - tFirst) / 1000 / (k - 1) : Math.max(0.05, (dur - (st.startS ?? 0)) / k);
    const s0 = Math.max(0, dur - f * k);
    // a slower measurement counts at once, a faster one halfway (the scenes ahead may be heavy again)
    st.sPerFrame = st.sPerFrame ? Math.max(f, (st.sPerFrame + f) / 2) : f;
    if (k > 1 || st.startS === undefined) st.startS = st.startS === undefined ? s0 : Math.max(s0, (st.startS + s0) / 2);
    st.kosong = 0;
    simpan();
    next = b + 1;
    parts.push([a, b]);
    console.log(`  frames ${a}-${b} in ${dur.toFixed(0)} s (${pct()}%)`);
  }
  return { files: parts.map(([a, b]) => namaPart(dir, a, b, ext)), made };
}

// ------------------------------------------------------------------ project fingerprint + bundle cache
function hashTree(dir, h, contents) {
  if (!fs.existsSync(dir)) return;
  for (const name of fs.readdirSync(dir).sort()) {
    if (name === ".DS_Store" || name === "node_modules") continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) hashTree(p, h, contents);
    else h.update(`${path.relative(ROOT, p)}|${st.size}|${contents ? fs.readFileSync(p).toString("base64") : isiFile(p, st)}\n`);
  }
}
// public/ by content, not by time: a make script rewrites the same sound mix (public/stories/<id>/mix.wav) on every
// run, and a key that followed its time started the render from nothing on every "lanjut" (v2.4.3). Files over
// 64 MB keep size + time (reading them on every command would cost more than it saves).
const isiMemo = new Map();
function isiFile(p, st) {
  if (st.size > 64 * 1024 * 1024) return `t${st.mtimeMs}`;
  const k = `${p}|${st.size}|${st.mtimeMs}`;
  if (!isiMemo.has(k)) isiMemo.set(k, crypto.createHash("sha1").update(fs.readFileSync(p)).digest("hex"));
  return isiMemo.get(k);
}
/** Everything that changes the picture or the sound: src/ and public/ (contents), remotion.config.ts. */
export function kunciProyek() {
  const h = crypto.createHash("sha1");
  hashTree(path.join(ROOT, "src"), h, true);
  hashTree(path.join(ROOT, "public"), h, false);
  const cfg = path.join(ROOT, "remotion.config.ts");
  if (fs.existsSync(cfg)) h.update(fs.readFileSync(cfg));
  return h.digest("hex").slice(0, 16);
}

/** Bundle once; reuse out/hp/bundle while the project is unchanged (a chat re-runs the same step many times). */
export async function bundleTersimpan(entry = "src/index.ts") {
  const key = crypto.createHash("sha1").update(kunciProyek() + "|" + path.resolve(ROOT, entry)).digest("hex").slice(0, 16);
  const dir = path.join(ROOT, "out", "hp", "bundle");
  const stamp = path.join(dir, ".kreatorlab-key");
  if (fs.existsSync(stamp) && fs.readFileSync(stamp, "utf8") === key) return dir;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dir), { recursive: true });
  const { bundle } = await import("@remotion/bundler");
  const t = Date.now();
  const pub = path.join(ROOT, "public");
  const url = await bundle({ entryPoint: path.resolve(ROOT, entry), outDir: dir, ...(fs.existsSync(pub) ? { publicDir: pub } : {}), onProgress: () => {} });
  fs.writeFileSync(path.join(url, ".kreatorlab-key"), key);
  console.log(`(bundled in ${((Date.now() - t) / 1000).toFixed(0)} s, kept for the next runs)`);
  return url;
}

// ------------------------------------------------------------------ the sandbox's browser
/** A Chromium already on this machine (chat sandboxes ship one for Playwright), or null. */
export function findBrowser() {
  const forced = process.env.KREATORLAB_BROWSER;
  if (forced) return fs.existsSync(forced) ? forced : null;
  const roots = [process.env.PLAYWRIGHT_BROWSERS_PATH, "/opt/pw-browsers", path.join(os.homedir(), ".cache", "ms-playwright")];
  const layouts = [
    ["chromium_headless_shell-", ["chrome-headless-shell-linux64/chrome-headless-shell", "chrome-linux/headless_shell"]],
    ["chromium-", ["chrome-linux64/chrome", "chrome-linux/chrome"]],
  ];
  for (const root of roots) {
    if (!root || !fs.existsSync(root)) continue;
    let entries = [];
    try { entries = fs.readdirSync(root).sort().reverse(); } catch { continue; }
    for (const [prefix, subs] of layouts)
      for (const d of entries.filter((e) => e.startsWith(prefix)))
        for (const s of subs) if (fs.existsSync(path.join(root, d, s))) return path.join(root, d, s);
  }
  if (process.platform === "linux")
    for (const name of ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable"]) {
      const r = spawnSync("which", [name], { encoding: "utf8" });
      const p = r.status === 0 ? r.stdout.trim() : "";
      if (p && fs.existsSync(p)) return p;
    }
  return null;
}

// ------------------------------------------------------------------ a Chromium through the npm registry (v2.4.3)
// A chat whose network is "package managers only" reaches registry.npmjs.org (npm ci works) but not remotion.media
// (Remotion's own Chrome) nor Google's CDN, and a sandbox may have no Chromium of its own. @sparticuz/chromium is a
// chrome-headless-shell build for Linux x64 shipped INSIDE its npm package (brotli), with SwiftShader for software
// WebGL and the NSS/expat libraries a bare Linux lacks, so it arrives like any package: ≈ 75 MB once per chat
// sandbox, kept in ~/.cache/kreatorlab-chromium and shared by every project of that chat.
const NPM_BROWSER = "@sparticuz/chromium@158.0.0";
function npmBrowserDir() {
  const v = NPM_BROWSER.split("@").pop();
  for (const base of [path.join(os.homedir(), ".cache"), path.join(ROOT, ".kreatorlab-cache")]) {
    const d = path.join(base, "kreatorlab-chromium", v);
    try {
      fs.mkdirSync(d, { recursive: true });
      fs.accessSync(d, fs.constants.W_OK);
      return d;
    } catch {}
  }
  return null;
}
const brotliKe = (src, dst) => fs.writeFileSync(dst, zlib.brotliDecompressSync(fs.readFileSync(src)));
function untarBr(src, dir) {
  const tmp = path.join(dir, `.${path.basename(src)}.tar`);
  brotliKe(src, tmp);
  const r = spawnSync("tar", ["-xf", tmp, "-C", dir], { encoding: "utf8" });
  fs.rmSync(tmp, { force: true });
  if (r.status !== 0) throw new Error(`tar ${path.basename(src)}: ${(r.stderr || "").trim()}`);
}
/** Shared libraries `exe` needs and this machine lacks (ldd), [] when ldd itself is missing. */
function libsHilang(exe, extraLib) {
  const env = extraLib ? { ...process.env, LD_LIBRARY_PATH: [extraLib, process.env.LD_LIBRARY_PATH].filter(Boolean).join(":") } : process.env;
  const r = spawnSync("ldd", [exe], { encoding: "utf8", env });
  return [...String(r.stdout ?? "").matchAll(/^\s*(\S+)\s*=>\s*not found/gm)].map((m) => m[1]);
}
/** Unpacks the npm Chromium (once per sandbox). Returns { exe, why }: exe is the launcher, or null with the reason. */
export function npmBrowser() {
  if (process.platform !== "linux" || os.arch() !== "x64") return { exe: null, why: `no npm Chromium for ${process.platform}-${os.arch()}` };
  const dir = npmBrowserDir();
  if (!dir) return { exe: null, why: "no writable folder for the npm Chromium" };
  const launcher = path.join(dir, "chrome-headless-shell"), real = path.join(dir, "chrome"), ready = path.join(dir, ".ready");
  if (fs.existsSync(ready) && fs.existsSync(launcher)) return { exe: launcher, why: "npm Chromium (kept from earlier)" };
  try {
    const pack = path.join(dir, "pack");
    fs.mkdirSync(pack, { recursive: true });
    const tgz = () => fs.readdirSync(pack).find((f) => f.endsWith(".tgz"));
    if (!tgz()) {
      console.log(`(fetching Chromium through the npm registry: ${NPM_BROWSER}, ≈ 75 MB, once per chat)`);
      const r = spawnSync("npm", ["pack", NPM_BROWSER, "--pack-destination", pack, "--silent"], { encoding: "utf8", timeout: 240000 });
      if (r.status !== 0 || !tgz()) return { exe: null, why: `npm could not fetch ${NPM_BROWSER} (${(r.stderr || r.error?.message || "no file").trim().split("\n").pop()})` };
    }
    const t = spawnSync("tar", ["-xzf", path.join(pack, tgz()), "-C", pack, "package/bin"], { encoding: "utf8" });
    if (t.status !== 0) throw new Error(`tar: ${(t.stderr || "").trim()}`);
    const bin = path.join(pack, "package", "bin");
    brotliKe(path.join(bin, "chromium.br"), `${real}.tmp`);
    fs.chmodSync(`${real}.tmp`, 0o755);
    fs.renameSync(`${real}.tmp`, real);
    untarBr(path.join(bin, "swiftshader.tar.br"), dir); // libEGL / libGLESv2 / libvk_swiftshader next to the binary: WebGL
    untarBr(path.join(bin, "al2023.tar.br"), dir); // lib/: libnss3, libnspr4, libexpat … used only when the system lacks them
    fs.rmSync(pack, { recursive: true, force: true });
    const lib = path.join(dir, "lib");
    const miss = libsHilang(real);
    fs.rmSync(launcher, { force: true });
    if (miss.length) {
      const still = libsHilang(real, lib);
      if (still.length) return { exe: null, why: `the npm Chromium needs system libraries this sandbox lacks: ${still.join(", ")}` };
      fs.writeFileSync(launcher, `#!/bin/sh\nLD_LIBRARY_PATH="${lib}\${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" exec "${real}" "$@"\n`, { mode: 0o755 });
    } else fs.symlinkSync(real, launcher);
    fs.writeFileSync(ready, `${NPM_BROWSER}\n`);
    return { exe: launcher, why: "npm Chromium" };
  } catch (e) {
    return { exe: null, why: `the npm Chromium could not be unpacked (${String(e?.message ?? e).split("\n")[0]})` };
  }
}

/** Puts the sandbox's Chromium where Remotion looks for the Chrome it downloads itself, so no download is needed. */
function linkBrowser() {
  if (process.platform !== "linux") return "not linux";
  const platform = os.arch() === "arm64" ? "linux-arm64" : "linux64";
  const base = path.join(ROOT, "node_modules", ".remotion", "chrome-headless-shell");
  const shell = path.join(base, platform, `chrome-headless-shell-${platform}`);
  const own = path.join(shell, "chrome-headless-shell");
  if (fs.existsSync(own) && !fs.lstatSync(own).isSymbolicLink()) return "Remotion's own Chrome is already here";
  let exe = findBrowser(), why = "the sandbox's own Chromium";
  if (!exe) ({ exe, why } = npmBrowser());
  if (!exe) return `none found: ${why} (Remotion will try to download its own Chrome, which needs network access All domains)`;
  fs.mkdirSync(shell, { recursive: true });
  for (const name of ["headless_shell", "chrome-headless-shell"]) {
    const link = path.join(shell, name);
    fs.rmSync(link, { force: true });
    fs.symlinkSync(exe, link);
  }
  // the version Remotion expects, so it never deletes the folder to download again
  try {
    const bf = path.join(ROOT, "node_modules", "@remotion", "renderer", "dist", "browser", "get-chrome-download-url.js");
    const v = (fs.readFileSync(bf, "utf8").match(/TESTED_VERSION\s*=\s*['"]([^'"]+)['"]/) ?? [])[1];
    if (v) fs.writeFileSync(path.join(base, "VERSION"), `${v}-remotion-v3`);
  } catch {}
  return `${exe} (${why})`;
}

/** In a chat, before anything opens a browser: the link is there (a killed postinstall, a fresh node_modules). */
export function pastikanBrowser() {
  if (!isChat() || process.platform !== "linux" || process.env.KREATORLAB_BROWSER_SIAP === "1") return;
  process.env.KREATORLAB_BROWSER_SIAP = "1";
  const platform = os.arch() === "arm64" ? "linux-arm64" : "linux64";
  const shell = path.join(ROOT, "node_modules", ".remotion", "chrome-headless-shell", platform, `chrome-headless-shell-${platform}`);
  if (["headless_shell", "chrome-headless-shell"].some((n) => fs.existsSync(path.join(shell, n)))) return;
  console.log(`browser: ${linkBrowser()}`);
}

// ------------------------------------------------------------------ a long film's frame rate in a chat (v2.4.3)
/** Films longer than this many seconds are drawn at 30 fps in a chat: half the frames, half the render time. */
export const HP_PANJANG = 60;
/** The frame rate a chat plans for a film of `durasi` seconds made at `fps` (for estimates and plans; the render
 *  itself also needs the style's 30 fps twin, see fpsHp). Outside a chat: always `fps`. */
export function fpsHpRencana(durasi, fps = 60) {
  if (!isChat()) return fps;
  const paksa = Number(process.env.KREATORLAB_HP_FPS);
  if (process.env.KREATORLAB_HP_FPS && Number.isFinite(paksa) && paksa > 0) return Math.min(fps, paksa);
  return fps > 30 && durasi > HP_PANJANG ? 30 : fps;
}

/** In a chat, a long film is drawn at its style's own 30 fps timing. The final's preview twin (same component,
 *  same film, timed at 30 fps — every style's preview is drawn that way) gives the frame count; a twin that is
 *  missing or of another length keeps the film at its own rate. Returns the composition to render (unchanged
 *  outside a chat, for short films, and with KREATORLAB_HP_FPS=60). */
export async function fpsHp({ serveUrl, composition, inputProps = {}, envVariables = {} }) {
  if (!isChat()) return composition;
  const durasi = composition.durationInFrames / composition.fps;
  const target = fpsHpRencana(durasi, composition.fps);
  if (target >= composition.fps) return composition;
  const memoFile = path.join(ROOT, "out", "hp", "fps.json");
  let memo = {};
  try { memo = JSON.parse(fs.readFileSync(memoFile, "utf8")); } catch {}
  const key = crypto.createHash("sha1").update(JSON.stringify([kunciProyek(), composition.id, inputProps, target])).digest("hex").slice(0, 12);
  if (!(key in memo)) {
    const id = composition.id, names = [];
    const m = id.match(/^(.*?)Final(?:HD)?(Wide)?(?:HD)?$/);
    if (m) names.push(`${m[1]}PreviewSS${m[2] ?? ""}`, `${m[1]}Preview${m[2] ?? ""}`);
    const c = id.match(/^(.*)-final(?:HD)?$/);
    if (c) names.push(`${c[1]}-preview`);
    const { selectComposition } = await import("@remotion/renderer");
    memo[key] = null;
    for (const n of names) {
      try {
        const t = await selectComposition({ serveUrl, id: n, inputProps, envVariables, chromiumOptions: { gl: "swangle" }, logLevel: "error" });
        if (t.fps === target && Math.abs(t.durationInFrames / t.fps - durasi) < 0.1) { memo[key] = { id: n, durationInFrames: t.durationInFrames }; break; }
      } catch {}
    }
    fs.mkdirSync(path.dirname(memoFile), { recursive: true });
    fs.writeFileSync(memoFile, JSON.stringify(memo));
  }
  const twin = memo[key];
  if (!twin) {
    console.log(`MODE HP: ${composition.id} stays at ${composition.fps} fps (its style has no ${target} fps preview of the same length)`);
    return composition;
  }
  console.log(`MODE HP: a ${Math.round(durasi)} s film is drawn at ${target} fps in a chat (half the frames; timing as ${twin.id}). KREATORLAB_HP_FPS=${composition.fps} keeps ${composition.fps} fps.`);
  return { ...composition, fps: target, durationInFrames: twin.durationInFrames };
}

// ------------------------------------------------------------------ pasang (postinstall)
const SHIM = `#!/usr/bin/env node
// Kreatorlab MODE HP: in a Claude chat, \`remotion render\` of a video goes part by part (scripts/hp.mjs).
process.env.KREATORLAB_HP_SHIM = "1";
import("node:url").then((u) => import(new URL("../../scripts/hp.mjs", u.pathToFileURL(process.argv[1])).href));
`;
function pasang() {
  if (!isChat()) return; // a computer: nothing changes
  const lines = [];
  fs.writeFileSync(path.join(ROOT, ".gl-mode"), "swangle\n");
  lines.push("WebGL in software (.gl-mode = swangle)");
  lines.push(`browser: ${linkBrowser()}`);
  const bin = path.join(ROOT, "node_modules", ".bin", "remotion");
  const real = path.join(ROOT, "node_modules", "@remotion", "cli", "remotion-cli.js");
  if (fs.existsSync(real)) {
    fs.rmSync(bin, { force: true });
    fs.writeFileSync(bin, SHIM, { mode: 0o755 });
    lines.push("remotion render → part by part, resumable");
  }
  fs.writeFileSync(path.join(ROOT, ".kreatorlab-hp"), new Date().toISOString() + "\n");
  console.log(`MODE HP READY: ${lines.join(" · ")}`);
}

// ------------------------------------------------------------------ remotion render, part by part
const BOOL = new Set(["muted", "sequence", "overwrite"]);
const VALUE = new Set(["props", "concurrency", "frames", "gl", "crf", "x264-preset", "audio-bitrate", "log", "codec", "image-format", "jpeg-quality"]);

async function remotionShim(argv) {
  const real = path.join(ROOT, "node_modules", "@remotion", "cli", "remotion-cli.js");
  const [cmd, ...rest] = argv;
  const glFlag = (a) => (["render", "still", "compositions", "benchmark"].includes(cmd) && !a.some((x) => x === "--gl" || x.startsWith("--gl=")) ? [...a, "--gl=swangle"] : a);
  // in a chat, never more browser tabs than CPUs: Remotion refuses `--concurrency=2` on a 1-CPU sandbox
  const cores = os.availableParallelism?.() ?? os.cpus().length;
  const fit = (a) => a.map((x) => (/^--concurrency=\d+$/.test(x) ? `--concurrency=${Math.max(1, Math.min(cores, Number(x.slice(14))))}` : x));
  const pass = (a) => {
    const r = spawnSync(process.execPath, [real, ...(isChat() ? fit(a) : a)], { stdio: "inherit" });
    process.exit(r.status ?? 1);
  };
  if (isChat()) pastikanBrowser();
  // `remotion bundle <entry> --out-dir=<dir>` in a chat (a make script's timing sample): the kept bundle, linked —
  // bundling again costs a minute of a three-minute command, on every run
  if (isChat() && cmd === "bundle") {
    const entry = rest.find((a) => !a.startsWith("--")) ?? "src/index.ts";
    const outDir = (rest.find((a) => a.startsWith("--out-dir=")) ?? "").slice(10);
    if (outDir && fs.existsSync(path.resolve(entry)) && fs.statSync(path.resolve(entry)).isFile()) {
      const kept = await bundleTersimpan(entry);
      fs.rmSync(outDir, { recursive: true, force: true });
      fs.symlinkSync(path.resolve(kept), path.resolve(outDir), "dir");
      process.exit(0);
    }
  }
  if (!isChat() || cmd !== "render") pass([cmd, ...(isChat() ? glFlag(rest) : rest)]);

  const flags = {}, pos = [];
  for (const a of rest) {
    if (!a.startsWith("--")) { pos.push(a); continue; }
    const [k, ...v] = a.slice(2).split("=");
    if (BOOL.has(k) && !v.length) flags[k] = true;
    else if (VALUE.has(k) && v.length) flags[k] = v.join("=");
    else pass([cmd, ...glFlag(rest)]); // a flag this renderer does not know: Remotion's own CLI, in one go
  }
  const [entry, comp, out] = pos.length === 3 ? pos : pos.length === 2 && fs.existsSync(path.join(ROOT, "src", "index.ts")) ? ["src/index.ts", ...pos] : [];
  const video = out && /\.(mp4|mov|mkv)$/i.test(out) && !flags.sequence && (!flags.codec || flags.codec === "h264");
  if (!entry || !video) pass([cmd, ...glFlag(rest)]);

  const { renderMedia, selectComposition } = await import("@remotion/renderer");
  const serveUrl = fs.existsSync(entry) && fs.statSync(entry).isDirectory() ? path.resolve(entry) : await bundleTersimpan(entry);
  const propsRaw = flags.props ? (fs.existsSync(flags.props) ? fs.readFileSync(flags.props, "utf8") : flags.props) : "{}";
  const inputProps = JSON.parse(propsRaw);
  // the CLI hands REMOTION_* variables to the scenes (render profile: REMOTION_KREATORLAB_QUALITY)
  const envVariables = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith("REMOTION_")));
  const gl = flags.gl ?? "swangle";
  const asli = await selectComposition({ serveUrl, id: comp, inputProps, envVariables, chromiumOptions: { gl }, logLevel: "error" });
  // a long film: 30 fps (fpsHp); a --frames range the caller counted at the film's own rate is mapped onto it
  const composition = await fpsHp({ serveUrl, composition: asli, inputProps, envVariables });
  const k = composition.fps / asli.fps;
  const [g0, g1] = flags.frames
    ? (flags.frames.includes("-") ? flags.frames.split("-").map(Number) : [Number(flags.frames), Number(flags.frames)])
    : [0, asli.durationInFrames - 1];
  const f0 = k === 1 ? g0 : Math.min(composition.durationInFrames - 1, Math.ceil(g0 * k));
  const f1 = k === 1 ? g1 : Math.max(f0, Math.min(composition.durationInFrames, Math.ceil((g1 + 1) * k)) - 1);
  const muted = !!flags.muted;
  const conc = Math.max(1, Math.min(Number(flags.concurrency) || 2, os.availableParallelism?.() ?? os.cpus().length, 2));
  const crf = flags.crf !== undefined ? Number(flags.crf) : undefined;

  const key = crypto.createHash("sha1")
    .update(JSON.stringify([kunciProyek(), comp, propsRaw, f0, f1, composition.fps, muted, crf, flags["x264-preset"], flags["image-format"], flags["jpeg-quality"], gl, envVariables]))
    .digest("hex").slice(0, 12);
  const work = path.join(ROOT, "out", "hp", `render-${key}`);
  fs.mkdirSync(work, { recursive: true });
  const ext = muted ? "mp4" : "mkv";
  console.log(`MODE HP render ${comp}: ${f1 - f0 + 1} frames, ${composition.width}×${composition.height} @ ${composition.fps} fps, software WebGL`);
  const { files, made } = await gambarBertahap({
    dir: work, f0, f1, ext, label: `render ${comp}`,
    draw: ({ frameRange, outputLocation, onProgress }) => renderMedia({
      composition, serveUrl, inputProps, envVariables, outputLocation, frameRange, onProgress, overwrite: true, logLevel: "error",
      codec: muted ? "h264" : "h264-mkv", ...(muted ? { muted: true } : { audioCodec: "pcm-16" }),
      ...(crf !== undefined ? { crf } : {}), ...(flags["x264-preset"] ? { x264Preset: flags["x264-preset"] } : {}),
      pixelFormat: "yuv420p", imageFormat: flags["image-format"] ?? "jpeg", jpegQuality: Number(flags["jpeg-quality"] ?? 95),
      concurrency: conc, chromiumOptions: { gl }, timeoutInMilliseconds: 300000,
    }),
  });
  if (made > 0 && sisa() < 15) belumSelesai("all parts drawn, joining them next");
  const list = path.join(work, "list.txt");
  fs.writeFileSync(list, files.map((f) => `file '${path.basename(f)}'`).join("\n") + "\n");
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  const audio = muted ? ["-an"] : ["-c:a", "aac", "-b:a", flags["audio-bitrate"] ?? "320k", "-ar", "48000"];
  const j = spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-c:v", "copy", ...audio, ...(/\.mp4$/i.test(out) ? ["-movflags", "+faststart"] : []), path.resolve(out)], { encoding: "utf8" });
  if (j.status !== 0) { console.error(`joining the parts failed (they are kept in ${work}):\n${j.stderr}`); process.exit(1); }
  fs.rmSync(work, { recursive: true, force: true });
  console.log(`MODE HP render done: ${out}`);
  process.exit(0);
}

// ------------------------------------------------------------------ kirim / jalan / status
/** Copies a finished file to the chat's outputs, so the buyer can play and save it. */
export function kirim(file) {
  if (!fs.existsSync(file)) { console.error(`not found: ${file}`); return null; }
  if (!fs.existsSync(CHAT_OUTPUTS)) { console.log(`(not a chat: the file stays at ${file})`); return null; }
  // a long film drawn at 30 fps keeps no "_60fps" in its delivered name
  const rate = String(spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", file], { encoding: "utf8" }).stdout ?? "").trim().split("/").map(Number);
  const fps = rate.length === 2 && rate[1] ? Math.round(rate[0] / rate[1]) : null;
  const to = path.join(CHAT_OUTPUTS, fps ? path.basename(file).replace(/_\d+fps(?=\.\w+$)/, `_${fps}fps`) : path.basename(file));
  fs.copyFileSync(file, to);
  console.log(`DELIVER: ${to}  (present this file in the chat)`);
  return to;
}

function newestFinal(since) {
  const outDir = path.join(ROOT, "out");
  const hits = [];
  const walk = (d) => {
    for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!/^(hp|seg.*|qa|smoke|stills?|sampel|parts?|tmp)$/i.test(e.name)) walk(p); continue; }
      if (!/\.mp4$/i.test(e.name) || /(preview|sampel|sample|tmp|raw|joined|_mux|silent|draft)/i.test(e.name)) continue;
      const st = fs.statSync(p);
      if (st.mtimeMs / 1000 >= since - 1) hits.push([st.mtimeMs, p]);
    }
  };
  walk(outDir);
  return hits.sort((a, b) => b[0] - a[0])[0]?.[1] ?? null;
}

function jalan(cmd) {
  if (!cmd.length) { console.error("usage: node scripts/hp.mjs jalan -- <command …>"); process.exit(1); }
  const t0 = Date.now() / 1000;
  const r = spawnSync(cmd[0], cmd.slice(1), { stdio: "inherit", env: { ...process.env, KREATORLAB_T0: String(t0) } });
  if (r.status === 2) {
    console.log("BELUM SELESAI → run the same `node scripts/hp.mjs jalan -- …` line again (finished parts are kept).");
    process.exit(2);
  }
  if (r.status !== 0) process.exit(r.status ?? 1);
  if (isChat()) {
    const f = newestFinal(t0);
    if (f) kirim(f);
  }
  process.exit(0);
}

function status() {
  const b = budget();
  console.log(`Mode: ${isChat() ? "Claude chat sandbox (MODE HP)" : "computer"}`);
  console.log(`Budget per command: ${b ? `${b} s` : "no limit"} · CPU ${os.availableParallelism?.() ?? os.cpus().length} · RAM ${Math.round(os.totalmem() / 1024 ** 3)} GB · ${process.platform}-${os.arch()}`);
  const npm = isChat() ? npmBrowserDir() : null;
  const npmReady = npm && fs.existsSync(path.join(npm, ".ready")) ? path.join(npm, "chrome-headless-shell") : null;
  console.log(`Browser: ${findBrowser() ?? npmReady ?? "none preinstalled (pasang fetches one through npm)"} · installed for this project: ${fs.existsSync(path.join(ROOT, ".kreatorlab-hp")) ? "yes" : "no (run node scripts/hp.mjs pasang after npm ci)"}`);
  if (isChat()) console.log(`Frame rate in this chat: films up to ${HP_PANJANG} s at 60 fps, longer ones at ${fpsHpRencana(HP_PANJANG + 1)} fps`);
}

const self = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (process.env.KREATORLAB_HP_SHIM === "1") {
  delete process.env.KREATORLAB_HP_SHIM;
  await remotionShim(process.argv.slice(2));
} else if (self) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "pasang") pasang();
  else if (cmd === "jalan") jalan(rest[0] === "--" ? rest.slice(1) : rest);
  else if (cmd === "kirim") { if (!kirim(path.resolve(rest[0] ?? ""))) process.exit(1); }
  else if (cmd === "status") status();
  else { console.error("usage: node scripts/hp.mjs pasang | jalan -- <cmd…> | kirim <file.mp4> | status"); process.exit(1); }
}
