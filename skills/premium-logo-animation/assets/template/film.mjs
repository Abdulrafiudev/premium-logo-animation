#!/usr/bin/env node
// The whole pipeline in one command-line tool. Run "node film.mjs" for help.
import fs from "fs"; import path from "path"; import http from "http"; import crypto from "crypto"; import { spawn, spawnSync } from "child_process"; import { fileURLToPath } from "url";
const ROOT = path.dirname(fileURLToPath(import.meta.url)), [cmd, film, ...rest] = process.argv.slice(2), flags = Object.fromEntries(rest.filter((a) => a.startsWith("--")).map((a) => { const [k, v] = a.slice(2).split("="); return [k, v ?? true]; })), args = rest.filter((a) => !a.startsWith("--"));
process.chdir(ROOT);
const HELP = `node film.mjs <command> <film> [options]

  doctor                       check that everything needed is installed
  new     <film> --from=solid  start a film from an empty stage: solid (3D) or flat (graphics)
                               --from=<folder> starts from a copy of an existing film
  logo    <film>               measure the logo, and write build/<film>/logo-check.png to look at
  stills  <film> 1.5,3,7.25    draw single moments (seconds) and a contact sheet   [--draft]  [--spp=8] cleaner drafts
  sound   <film>               compose and level the sound
  draft   <film>               the whole film, small and rough, with fresh sound and a contact sheet    [--from=s --to=s]
                               if only the sound changed, the picture is reused
  render  <film>               the full-quality picture, in one-second pieces; stop and restart any time
                               [--keep=0-8,12-14]  reuse pieces of an older version for those seconds
  finish  <film>               join picture and sound into out/, plus the short ident cut
  check   <film>               test the finished file: joins, jumps, final logo, gaps, hits, loudness   [--draft]
  all     <film>               logo, sound, render, finish, check

Films are folders in films/. Settings are in film.config.json.`;
const die = (m) => { console.error("\n" + m); process.exit(1); };
if (!cmd || cmd === "help" || cmd === "--help") { console.log(HELP); process.exit(0); }
const CONFIG = JSON.parse(fs.readFileSync("film.config.json", "utf8")), py = process.env.PYTHON || (fs.existsSync(".venv/bin/python") ? ".venv/bin/python" : process.platform === "win32" ? "python" : "python3");
const run = (c, a, o = {}) => { const r = spawnSync(c, a, { encoding: "utf8", maxBuffer: 1 << 28, ...o }); if (r.error) die(`${c} could not start: ${r.error.message}`); if (r.status && !o.soft) die(`${c} failed:\n${r.stderr || r.stdout}`); return r; };

if (cmd === "doctor") {
  let ok = true; const say = (good, name, fix) => { ok &&= good; console.log(`${good ? "ok     " : "MISSING"} ${name}${good ? "" : "\n        " + fix}`); };
  say(+process.versions.node.split(".")[0] >= 18, `Node ${process.versions.node}`, "Install Node 18 or newer");
  for (const t of ["ffmpeg", "ffprobe"]) say(!spawnSync(t, ["-version"]).error, t, "Install ffmpeg (macOS: brew install ffmpeg)");
  say(spawnSync(py, ["-c", "import numpy,scipy"]).status === 0, `Python with numpy and scipy (${py})`, "python3 -m venv .venv && .venv/bin/pip install numpy scipy");
  let pw = null; try { pw = await import("playwright-core"); } catch { } say(!!pw, "playwright-core", "npm install");
  if (pw) { try { const b = await launch(pw), p = await b.newPage(), g = await p.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"), d = g?.getExtension("WEBGL_debug_renderer_info"); return g ? g.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : g.RENDERER) : null; }); await b.close(); say(!!g, "Chrome with WebGL2", "Update Google Chrome"); console.log("        graphics: " + g); if (/swiftshader|llvmpipe|software/i.test(g || "")) console.log("        WARNING: no graphics card is being used. Drafts will be slow and a full render may take many hours."); } catch (e) { say(false, "Google Chrome", "Install Google Chrome, or set CHROME=/path/to/chrome\n        " + e.message.split("\n")[0]); } }
  process.exit(ok ? 0 : 1);
}
if (cmd === "new") {
  if (!film || !/^[a-z0-9-]+$/.test(film)) die("Give the film a short name in lowercase letters: node film.mjs new first-light --from=solid"); if (fs.existsSync(`films/${film}`)) die(`films/${film} already exists`);
  const from = flags.from || "solid", src = fs.existsSync(`blank/${from}/time.mjs`) ? `blank/${from}` : from; if (!fs.existsSync(`${src}/time.mjs`)) die(`--from must be solid, flat, or the folder of a film. There is no film in ${src}`);
  fs.cpSync(src, `films/${film}`, { recursive: true }); fs.copyFileSync("blank/idea.md", `films/${film}/idea.md`); console.log(`films/${film} is ready. Fill in films/${film}/idea.md first, then time.mjs, picture.js and score.py.`); process.exit(0);
}
const FILMS = fs.existsSync("films") ? fs.readdirSync("films").filter((f) => fs.existsSync(`films/${f}/time.mjs`)) : [];
if (!film || !FILMS.includes(film)) die(FILMS.length ? `Name a film: ${FILMS.join(", ")}` : "There is no film yet. Start one: node film.mjs new <name> --from=solid (or flat)");
const CFG = { ...CONFIG, ...(CONFIG.films?.[film] || {}) }, OUT = `build/${film}`, W = CFG.width || 1920, H = CFG.height || 1080; fs.mkdirSync(OUT, { recursive: true }); globalThis.FILM = film;
const time = async () => { if (!fs.existsSync(`${OUT}/logo.json`)) await logo(); return import(`./films/${film}/time.mjs`); };

// ---- a small local server for the page, and a browser to draw in
function launch(pw) { const a = ["--force-color-profile=srgb", "--enable-gpu", "--ignore-gpu-blocklist"]; if (process.platform === "darwin") a.push("--use-angle=metal"); return pw.chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), headless: true, args: a }); }
const TY = { html: "text/html", js: "text/javascript", mjs: "text/javascript", json: "application/json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", webp: "image/webp" }, sinks = {};
let browser = null, stopping = false; for (const g of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(g, async () => { if (stopping) return; stopping = true; await Promise.race([browser?.close(), new Promise((ok) => setTimeout(ok, 3000))]).catch(() => { }); console.error("\nStopped. Finished seconds are kept: run the same command to continue."); process.exit(130); });   // never leave a hidden browser behind
let pulse = { at: 0, what: "" };
/** Fails when nothing has moved for a while: a hung encoder or graphics driver gives no error of its own. */
const alive = (work) => new Promise((ok, no) => { pulse = { at: Date.now(), what: "starting" }; const limit = 1000 * (+flags.patience || 240), k = setInterval(() => { if (Date.now() - pulse.at > limit) { clearInterval(k); no(new Error(`stuck for ${limit / 1000} s while ${pulse.what}`)); } }, 2000); work.then((v) => { clearInterval(k); ok(v); }, (e) => { clearInterval(k); no(e); }); });
async function studio(query) {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]);
    if (u === "/beat") { let t = ""; q.on("data", (d) => t += d); q.on("end", () => { pulse = { at: Date.now(), what: t }; r.end("ok"); }); return; }
    if (q.method === "POST") { const c = []; q.on("data", (d) => c.push(d)); q.on("end", () => { const b = Buffer.concat(c); if (u.startsWith("/save/")) { fs.writeFileSync(`${OUT}/${path.basename(u)}`, b); return r.end("ok"); } const s = sinks[u]; if (!s) { r.writeHead(410); return r.end(); } if (s.write(b)) r.end("ok"); else s.once("drain", () => r.end("ok")); }); return; }
    const p = path.join(ROOT, u); if (!p.startsWith(ROOT + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TY[p.split(".").pop()] || "application/octet-stream", "cache-control": "no-store" }); fs.createReadStream(p).pipe(r); });
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok)); let pw; try { pw = await import("playwright-core"); } catch { die("playwright-core is missing. Run: npm install"); }
  const br = await launch(pw); browser = br; const pg = await br.newPage({ viewport: { width: 1280, height: 720 } }), errs = [];
  pg.on("pageerror", (e) => { errs.push(e.message); console.error("page error:", e.message.slice(0, 1200)); }); pg.on("console", (m) => { if (m.type() === "error" && !/favicon|404/.test(m.text())) console.error("page:", m.text().slice(0, 1200)); });
  await pg.goto(`http://127.0.0.1:${srv.address().port}/engine/page.html?film=${film}&${query}`);
  await pg.waitForFunction(() => window.isReady || window.failed, null, { timeout: 180000 }).catch(() => { }); if (!(await pg.evaluate(() => window.isReady))) { await br.close(); srv.close(); die("The film did not start: " + (await Promise.resolve(errs[0]) || "it took too long")); }
  return { pg, close: async () => { await Promise.race([br.close(), new Promise((ok) => setTimeout(ok, 8000))]); srv.closeAllConnections?.(); srv.close(); } };
}
const size = (draft) => draft ? `w=${Math.round(W / 2 / 2) * 2}&h=${Math.round(H / 2 / 2) * 2}&spp=${flags.spp || 4}` : `w=${W}&h=${H}&spp=${flags.spp || CFG.samples || 18}`;

async function logo() {
  if (!CFG.logo || !fs.existsSync(CFG.logo)) die(`Put the logo file in place first: "logo" in film.config.json says ${CFG.logo}`);
  const s = await studio("analyse=1"), i = await s.pg.evaluate(([c, w, h]) => window.analyse(c, w, h), [CFG, W, H]).catch((e) => die(e.message)); await s.close();
  console.log(`logo: ${i.container ? "sits in a container" : "bare mark"}, ${i.parts} part${i.parts > 1 ? "s" : ""}, stroke about ${(i.stroke * 2).toFixed(1)} units, longest ride ${i.routeLength.toFixed(0)} units, colours ${i.colors.join(" ")}, ends on ${i.end}`); if (i.pieces.length > 1 && i.pieces.length < 12) console.log("  parts, left to right (centre, width x height, in logo units): " + i.pieces.map((p) => `${p.at.join(",")} ${p.size.join("x")}`).join(" | ")); i.warnings.forEach((w) => console.log("  note: " + w)); console.log(`  look at ${OUT}/logo-check.png (mark black, container grey, route pink) and ${OUT}/plate.png (the final frame)`);
}
async function stills() {
  const T = await time(), L = (args[0] || die("Give the moments in seconds: 1.5,3,7.25")).split(",").map(Number), dir = `${OUT}/stills`; fs.mkdirSync(dir, { recursive: true }); const s = await studio(size(flags.draft)), files = [], took = [];
  for (const [n, t] of L.entries()) { const t0 = Date.now(), b = await s.pg.evaluate(async (i) => { await window.draw(i); const c = document.getElementById("gl"); return c.toDataURL("image/jpeg", .94); }, Math.min(T.TOTAL - 1, Math.round(t * 60))); const f = `${dir}/${t.toFixed(2).padStart(6, "0")}.jpg`; fs.writeFileSync(f, Buffer.from(b.split(",")[1], "base64")); files.push(f); if (n) took.push(Date.now() - t0); }   // the first picture also pays for the start-up
  await s.close(); sheet(files, `${OUT}/sheet.jpg`); console.log(`${files.length} stills in ${dir}, sheet in ${OUT}/sheet.jpg (left to right, top to bottom: ${L.join(", ")})`);
  if (took.length && !flags.spp) { const per = took.reduce((a, b) => a + b, 0) / took.length / 1000, m = per * T.TOTAL / 60; console.log(`${per.toFixed(1)} s a picture: ${flags.draft ? "a draft" : "the finished film"} would take about ${m < 90 ? Math.max(1, Math.round(m)) + " min" : (m / 60).toFixed(1) + " hours"}${!flags.draft && m > 60 ? ". That is too slow, and it can crash the graphics card: see Speed in references/engine.md" : ""}`); }
}
function sheet(files, out) { const n = files.length, c = Math.min(4, Math.ceil(Math.sqrt(n))), w = Math.max(480, Math.floor(1920 / c)), h = Math.round(w * H / W / 2) * 2; if (n === 1) return fs.copyFileSync(files[0], out); run("ffmpeg", ["-v", "error", "-y", ...files.flatMap((f) => ["-i", f]), "-filter_complex", files.map((_, i) => `[${i}]scale=${w}:${h}[s${i}];`).join("") + files.map((_, i) => `[s${i}]`).join("") + `xstack=inputs=${n}:layout=${files.map((_, i) => `${(i % c) * w}_${Math.floor(i / c) * h}`).join("|")}:fill=black`, "-update", "1", out]); }

/** Everything the picture depends on. A piece made from different sources is never reused by accident. */
const sources = (small = false) => { const h = crypto.createHash("sha1"), add = (f) => h.update(fs.readFileSync(f)); for (const f of fs.readdirSync("engine").sort()) if (/\.m?js$/.test(f)) add(`engine/${f}`); for (const f of fs.readdirSync(`films/${film}`).sort()) if (/\.m?js$/.test(f)) add(`films/${film}/${f}`); add(`${OUT}/logo.json`); add(`${OUT}/plate.png`); h.update(size(small)); return h.digest("hex").slice(0, 12); };
const frames = (f) => { const r = spawnSync("ffprobe", ["-v", "error", "-f", "h264", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", f], { encoding: "utf8" }); return +r.stdout.trim().split(/\D/)[0] || 0; };
async function pieces(dir, draft, F0, F1, usable) {
  fs.mkdirSync(dir, { recursive: true }); const todo = []; for (let a = Math.floor(F0 / 60) * 60; a < F1; a += 60) { const f = `${dir}/${String(a).padStart(5, "0")}.h264`; if (!usable(a, f)) todo.push([a, f]); }
  if (!todo.length) return; const T = await time(); let s = await studio(size(draft) + (flags.noenc ? "&noenc=1" : "")), t0 = Date.now(); const raw = await s.pg.evaluate(() => !window.encoderConfig); console.log(`${todo.length} pieces to render on ${await s.pg.evaluate(() => window.gpu)}${raw ? " (no H.264 encoder in the browser; ffmpeg encodes instead)" : ""}`);
  let ff = raw, tries = 0;                                    // ff: ffmpeg encodes instead of the browser
  for (let n = 0; n < todo.length; n++) { const [a, f] = todo[n], b = Math.min(T.TOTAL, a + 60), tmp = `${dir}/part.tmp`;
    const e = spawn("ffmpeg", ff ? ["-v", "error", "-y", "-f", "mjpeg", "-framerate", "60", "-i", "-", "-vf", "scale=in_range=pc:out_range=tv:out_color_matrix=bt709", "-c:v", "libx264", "-preset", "fast", "-crf", "13", "-pix_fmt", "yuv420p", "-g", "30", "-f", "h264", tmp] : ["-v", "error", "-y", "-f", "h264", "-framerate", "60", "-i", "-", "-c", "copy", "-f", "h264", tmp], { stdio: ["pipe", "inherit", "inherit"] }), done = new Promise((ok) => e.on("close", ok)); e.stdin.on("error", () => { }); sinks["/enc"] = e.stdin;
    const bad = await alive(s.pg.evaluate(([x, y]) => window.run(x, y, "/enc"), [a, b])).then(() => null, (x) => x.message.split("\n")[0]); e.stdin.end(); await done;
    if (stopping) await new Promise(() => { });
    const got = bad ? 0 : frames(tmp);
    if (got !== b - a) {                                       // video encoders and graphics drivers do fail now and then: start a fresh browser, then try the other encoder
      const why = bad || `${got} frames instead of ${b - a}`; await s.close().catch(() => { });
      if (++tries > 2) die(`Rendering stopped at ${a / 60}s: ${why}\nRun the same command again to continue from here.`);
      if (tries === 2) ff = true; console.log(`  second ${a / 60} failed (${why}); trying again${tries === 2 ? " with ffmpeg as the encoder" : ""}`); s = await studio(size(draft) + (ff ? "&noenc=1" : "")); n--; continue; }
    tries = 0; fs.renameSync(tmp, f); fs.writeFileSync(f + ".src", SRC); const el = (Date.now() - t0) / 1000, left = Math.round(el / (n + 1) * (todo.length - n - 1)); console.log(`  ${(a / 60).toFixed(0)}s done, about ${left > 90 ? Math.round(left / 60) + " min" : left + " s"} left`); }
  await s.close();
}
let SRC = "";
async function render() {
  if (flags.draft || flags.from || flags.to) die(`"render" always makes the whole film in full quality. For a quick look: node film.mjs draft ${film}` + (flags.from || flags.to ? ` --from=${flags.from || 0} --to=${flags.to || "end"}` : ""));
  const T = await time(); SRC = sources(); const keep = (flags.keep || "").toString().split(",").filter(Boolean).map((r) => r.split("-").map(Number)), kept = [], old = [];
  await pieces(`${OUT}/pieces`, false, 0, T.TOTAL, (a, f) => { if (!fs.existsSync(f)) return false; const s = fs.existsSync(f + ".src") ? fs.readFileSync(f + ".src", "utf8") : ""; if (s === SRC) return true; const t = a / 60; if (keep.some(([x, y]) => t >= x && t < (y ?? x + 1))) { kept.push(t); return true; } old.push(t); return false; });
  if (old.length) console.log(`re-rendered because the film changed: seconds ${old.join(", ")}`); if (kept.length) console.log(`kept from an older version, as asked: seconds ${kept.join(", ")}. "check" will show whether the joins still match.`);
  join(`${OUT}/pieces`, T.TOTAL, `${OUT}/picture.h264`); console.log(`picture ready: ${OUT}/picture.h264`);
}
function join(dir, total, out, from = 0) { const L = []; for (let a = from; a < total; a += 60) L.push(fs.readFileSync(`${dir}/${String(a).padStart(5, "0")}.h264`)); fs.writeFileSync(out, Buffer.concat(L)); }
async function sound() {
  const T = await time(); fs.writeFileSync(`${OUT}/cues.json`, JSON.stringify({ key: CFG.key || 0, ...T.cues() })); const r = run(py, ["-u", `films/${film}/score.py`, film], { env: { ...process.env, PYTHONPATH: path.join(ROOT, "engine"), PYTHONDONTWRITEBYTECODE: "1" } }); console.log(r.stdout.trim());
  // one fixed gain to about -14 LUFS, then a peak limiter: loud enough for social, never squashed
  const lufs = +(run("ffmpeg", ["-nostdin", "-i", `${OUT}/raw.wav`, "-af", "ebur128", "-f", "null", "-"]).stderr.match(/I:\s+(-?[\d.]+) LUFS/g) || []).pop()?.match(/-?[\d.]+/)[0]; run("ffmpeg", ["-v", "error", "-y", "-i", `${OUT}/raw.wav`, "-af", `volume=${(-14 - lufs).toFixed(2)}dB,aresample=192000,alimiter=limit=0.66:attack=2:release=60:level=0,aresample=48000`, "-c:a", "pcm_s24le", `${OUT}/mix.wav`]); console.log(`sound ready: ${OUT}/mix.wav`);
}
const X = ["-c:v", "libx264", "-preset", "slow", "-crf", "15", "-maxrate", "50M", "-bufsize", "70M", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart"];
const names = (T) => { const n = `${CFG.name || "Logo"} - ${T.TITLE || film}`.replace(/[\/\\:]/g, "-"); return { full: `out/${n}.mp4`, ident: `out/${n} (${T.IDENT ? Math.round(T.IDENT[1] - T.IDENT[0]) : 0} seconds).mp4`, draft: `out/${n} DRAFT.mp4`, draftIdent: `out/${n} DRAFT (${T.IDENT ? Math.round(T.IDENT[1] - T.IDENT[0]) : 0} seconds).mp4` }; };
async function draft() {
  const T = await time(); await sound(); const F0 = Math.floor(+(flags.from || 0)) * 60, F1 = Math.min(T.TOTAL, Math.ceil(+(flags.to || T.LEN)) * 60), dir = `${OUT}/draft`; SRC = sources(true); await pieces(dir, true, F0, F1, (a, f) => fs.existsSync(f) && fs.existsSync(f + ".src") && fs.readFileSync(f + ".src", "utf8") === SRC); join(dir, F1, `${OUT}/draft.h264`, F0); fs.mkdirSync("out", { recursive: true });
  const part = flags.from || flags.to, o = part ? names(T).draft.replace(".mp4", ` ${F0 / 60}-${F1 / 60}s.mp4`) : names(T).draft; run("ffmpeg", ["-v", "error", "-y", "-f", "h264", "-framerate", "60", "-i", `${OUT}/draft.h264`, "-ss", String(F0 / 60), "-i", `${OUT}/mix.wav`, "-vf", "setpts=N/(60*TB)", "-r", "60", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", o]); console.log(`draft ready: ${o}`); const every = (F1 - F0) / 60 / 24, cs = `${OUT}/draft-sheet.jpg`; run("ffmpeg", ["-v", "error", "-y", "-i", o, "-vf", `fps=${(1 / every).toFixed(5)},scale=${W >= H ? "480:-2" : "240:-2"}:in_color_matrix=bt709:out_color_matrix=bt601:out_range=pc,tile=${W >= H ? "4x6" : "8x3"}`, "-frames:v", "1", "-update", "1", cs]); console.log(`contact sheet: ${cs} (one picture every ${every.toFixed(2)} s)`);
  if (T.IDENT && !flags.from && !flags.to) { const [a, b] = T.IDENT, q = names(T).draftIdent; run("ffmpeg", ["-v", "error", "-y", "-ss", String(a), "-t", String(b - a), "-i", o, "-af", `afade=t=in:d=0.015,afade=t=out:st=${b - a - .7}:d=0.7`, "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", q]); console.log(`short cut:   ${q}`); }
}
async function finish() {
  const T = await time(), n = names(T), V = ["-f", "h264", "-framerate", "60", "-i", `${OUT}/picture.h264`, "-i", `${OUT}/mix.wav`]; for (const f of [`${OUT}/picture.h264`, `${OUT}/mix.wav`]) if (!fs.existsSync(f)) die(`${f} is missing: run "${f.endsWith("wav") ? "sound" : "render"}" first`); fs.mkdirSync("out", { recursive: true });
  run("ffmpeg", ["-v", "error", "-y", ...V, "-vf", "setpts=N/(60*TB)", "-r", "60", ...X, "-shortest", n.full]); console.log("film:  " + n.full);
  if (T.IDENT) { const [a, b] = T.IDENT; run("ffmpeg", ["-v", "error", "-y", ...V, "-filter_complex", `[0]setpts=N/(60*TB),trim=${a}:${b},setpts=PTS-STARTPTS[v];[1]atrim=${a}:${b},asetpts=PTS-STARTPTS,afade=t=in:d=0.015,afade=t=out:st=${b - a - .7}:d=0.7[a]`, "-map", "[v]", "-map", "[a]", "-r", "60", ...X, n.ident]); console.log("ident: " + n.ident); }
}
async function check() { const T = await time(), n = names(T); if (flags.draft) [n.full, n.ident] = [n.draft, n.draftIdent]; if (!fs.existsSync(n.full)) die(flags.draft ? "Nothing to check yet: run draft first" : "Nothing to check yet: run render, sound and finish first, or add --draft to check the draft"); fs.writeFileSync(`${OUT}/check.json`, JSON.stringify({ file: n.full, ident: T.IDENT ? n.ident : null, plate: `${OUT}/plate.png`, total: T.TOTAL, planned: T.PLANNED || [], beat: T.BEAT, bar0: T.BAR0, hits: T.HITS || [], raw: `${OUT}/raw.wav`, small: W >= H ? [480, Math.round(240 * H / W) * 2] : [Math.round(240 * W / H) * 2, 480], pulse: T.PULSE !== false, idea: T.IDEA || "", left: ["idea.md", "time.mjs", "picture.js", "score.py"].flatMap((f) => { const p = `films/${film}/${f}`; return fs.existsSync(p) ? fs.readFileSync(p, "utf8").split("\n").flatMap((l, i) => l.includes("PLACEHOLDER") && !l.includes("every line marked") ? [`${f}:${i + 1}`] : []) : []; }) })); const r = run(py, ["engine/check.py", `${OUT}/check.json`], { soft: true, env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }); console.log((r.stdout + r.stderr).trim()); process.exitCode = r.status; }

const DO = { logo, stills, sound, draft, render, finish, check, all: async () => { await logo(); await sound(); await render(); await finish(); await check(); } };
if (!DO[cmd]) die(HELP); await DO[cmd]();
