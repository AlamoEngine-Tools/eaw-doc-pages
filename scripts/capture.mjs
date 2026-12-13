// Takes the manual's captures of Empire at War Edit on Steve's Ewok Mod, one id at a time, into
// src/assets/editor/ under the names src/lib/captures.ts reads. scripts/captures.json lists them.
//
//   node scripts/capture.mjs list
//       every capture, taken or missing, with its setup
//   node scripts/capture.mjs workspace <start|finished> [--theme light|dark] [--vsix <file>]
//       unpacks that showcase state into .superpowers/capture/StevesEwokMod and opens it in a
//       VS Code with its own profile: Dark Modern (Light Modern with --theme light), font 14, no
//       minimap, no secondary side bar or chat, no other extensions, telemetry off. --vsix
//       installs the Empire at War Edit build to capture into that profile.
//   node scripts/capture.mjs shot <id> --theme light|dark
//       sizes the window to 1600x1000, counts down 3 s, and saves the theme's PNG
//   node scripts/capture.mjs record <id> --theme light|dark
//       sizes the window, counts down 3 s, records for the capture's seconds, and saves the
//       theme's 1200x750 WebM (VP9) with its last frame as the poster. Needs ffmpeg (PATH or FFMPEG).
//   node scripts/capture.mjs suite [<id> | <prefix>/ ...] [--theme light|dark] [--kind png|webm] [--list]
//       retakes the captures automatically, each from its brief's first step in both themes, through the
//       language server repository's UI harness (its npm run captures:docs; AET_LSP_REPO when that
//       repository is not ../PG.StarWarsGame.LSP). A capture whose checks fail is not saved and the
//       summary says what differed. Its windows open on a desktop of their own.
//
// Every capture is taken once per theme, so the site shows the one matching the reader's theme.
// The countdown is the time to switch to VS Code and get the mouse in place. Each capture's full
// brief: scripts/capture-briefs.md.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const assets = join(root, 'src', 'assets', 'editor');
const work = join(root, '.superpowers', 'capture');
const folder = join(work, 'StevesEwokMod');
const profile = join(work, 'profile');
const extensions = join(work, 'extensions');
const { captures } = JSON.parse(readFileSync(join(root, 'scripts', 'captures.json'), 'utf8'));

const [command, arg, ...rest] = process.argv.slice(2);
const option = (name) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
};
const capture = (id) => {
  const c = captures.find((x) => x.id === id);
  if (!c) throw new Error(`no capture '${id}' in scripts/captures.json`);
  return c;
};
const THEMES = ['light', 'dark'];
// The naming of src/lib/captures.ts: every capture in both themes.
const files = (c) => THEMES.flatMap((t) => (c.kind === 'webm' ? [`${c.id}.${t}.webm`, `${c.id}.${t}.poster.png`] : [`${c.id}.${t}.png`]));
const taken = (c) => files(c).every((f) => existsSync(join(assets, f)));
const theme = () => {
  const t = option('theme');
  if (!THEMES.includes(t)) throw new Error('add --theme light or --theme dark: every capture is taken once per theme');
  return t;
};

async function countdown(seconds = 3) {
  for (let s = seconds; s > 0; s--) {
    process.stdout.write(`${s}... `);
    await new Promise((r) => setTimeout(r, 1000));
  }
  process.stdout.write('\n');
}

/** Sizes the capture window and returns its visible bounds; with `out`, also saves a PNG. */
function captureWindow(out) {
  const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(root, 'scripts', 'capture-window.ps1'), '-Title', 'StevesEwokMod'];
  if (out) args.push('-Out', out);
  const [x, y, w, h] = execFileSync('powershell.exe', args, { encoding: 'utf8' }).trim().split(/\s+/).map(Number);
  return { x, y, w, h };
}

function ffmpeg(args) {
  const exe = process.env.FFMPEG || 'ffmpeg';
  const r = spawnSync(exe, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.error || r.status !== 0) throw new Error(`ffmpeg failed${r.error ? `: ${r.error.message}` : ''}`);
}

function workspace(state) {
  if (!['start', 'finished'].includes(state)) throw new Error('workspace takes start or finished');
  const ref = state === 'start' ? 'showcase-start' : 'HEAD';
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  const zip = join(work, `${state}.zip`);
  execFileSync('git', ['archive', '--format=zip', '-o', zip, `${ref}:showcase/StevesEwokMod`], { cwd: root });
  execFileSync('powershell.exe', ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${zip}' -DestinationPath '${folder}' -Force`]);
  rmSync(zip);
  const settings = join(profile, 'User', 'settings.json');
  mkdirSync(dirname(settings), { recursive: true });
  writeFileSync(
    settings,
    JSON.stringify(
      {
        'workbench.colorTheme': option('theme') === 'light' ? 'Default Light Modern' : 'Default Dark Modern',
        'workbench.startupEditor': 'none',
        'workbench.tips.enabled': false,
        'workbench.secondarySideBar.defaultVisibility': 'hidden',
        'workbench.layoutControl.enabled': false,
        'chat.disableAIFeatures': true,
        'editor.fontSize': 14,
        'editor.minimap.enabled': false,
        'breadcrumbs.enabled': true,
        'window.zoomLevel': 0,
        'window.title': '${rootName}${separator}${activeEditorShort}',
        'window.restoreWindows': 'none',
        'telemetry.telemetryLevel': 'off',
        'update.mode': 'none',
        'extensions.autoUpdate': false,
        'extensions.ignoreRecommendations': true,
      },
      null,
      2,
    ),
  );
  const code = ['--user-data-dir', profile, '--extensions-dir', extensions];
  const vsix = option('vsix');
  if (vsix) execFileSync('code', [...code, '--install-extension', resolve(vsix), '--force'], { stdio: 'inherit', shell: true });
  spawnSync('code', [...code, '--new-window', folder], { stdio: 'inherit', shell: true });
  console.log(`Opened ${state} in ${folder}. Installed extensions:`);
  execFileSync('code', [...code, '--list-extensions', '--show-versions'], { stdio: 'inherit', shell: true });
}

async function shot(id) {
  const c = capture(id);
  if (c.kind === 'webm') throw new Error(`${id} is a recording: use record`);
  const out = join(assets, `${id}.${theme()}.png`);
  mkdirSync(dirname(out), { recursive: true });
  console.log(`Setup: ${c.setup}`);
  await countdown();
  const { w, h } = captureWindow(out);
  console.log(`Saved ${out} (${w}x${h})`);
}

async function record(id) {
  const c = capture(id);
  if (c.kind !== 'webm') throw new Error(`${id} is a screenshot: use shot`);
  const t = theme();
  const out = join(assets, `${id}.${t}.webm`);
  const poster = join(assets, `${id}.${t}.poster.png`);
  const raw = join(work, 'raw.mkv');
  mkdirSync(dirname(out), { recursive: true });
  mkdirSync(work, { recursive: true });
  console.log(`Setup: ${c.setup}`);
  const { x, y, w, h } = captureWindow();
  await countdown();
  console.log(`Recording ${c.seconds} s...`);
  // Lossless first, so the VP9 encode can't drop frames while the screen is recorded.
  ffmpeg(['-f', 'gdigrab', '-framerate', '30', '-offset_x', `${x}`, '-offset_y', `${y}`, '-video_size', `${w}x${h}`, '-t', `${c.seconds}`, '-i', 'desktop', '-c:v', 'ffv1', raw]);
  ffmpeg(['-i', raw, '-vf', 'scale=1200:750:flags=lanczos', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', '-row-mt', '1', '-an', out]);
  ffmpeg(['-sseof', '-0.2', '-i', out, '-frames:v', '1', '-update', '1', poster]);
  rmSync(raw);
  console.log(`Saved ${out} and ${poster}`);
}

/** Runs the language server repository's capture suite on this repository. */
function suite(args) {
  const lsp = process.env.AET_LSP_REPO ?? resolve(root, '..', 'PG.StarWarsGame.LSP');
  const client = join(lsp, 'PG.StarWarsGame.LSP.Client.VSCode', 'aet-eaw-edit');
  const runner = join(client, 'ui-test', 'doc-captures', 'run.mjs');
  if (!existsSync(runner)) throw new Error(`no capture suite at ${runner}: set AET_LSP_REPO to the language server repository`);
  const r = spawnSync(process.execPath, [runner, ...args], { cwd: client, stdio: 'inherit', env: { ...process.env, AET_DOCS_REPO: root } });
  process.exitCode = r.status ?? 1;
}

switch (command) {
  case 'list':
    for (const c of captures) {
      console.log(`${taken(c) ? 'taken  ' : 'missing'} ${c.id.padEnd(30)} ${c.kind.padEnd(7)} ${c.state.padEnd(9)} ${c.maintainer ? '(debug build) ' : ''}${c.setup}`);
    }
    console.log(`${captures.filter(taken).length} of ${captures.length} taken`);
    break;
  case 'workspace':
    workspace(arg);
    break;
  case 'shot':
    await shot(arg);
    break;
  case 'record':
    await record(arg);
    break;
  case 'suite':
    suite(process.argv.slice(3));
    break;
  default:
    console.log('Usage: node scripts/capture.mjs list | workspace <start|finished> [--theme light|dark] [--vsix <file>] | shot <id> --theme light|dark | record <id> --theme light|dark | suite [<id> ...] [--theme light|dark] [--kind png|webm] [--list]');
    process.exitCode = command ? 1 : 0;
}
