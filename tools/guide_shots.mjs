// ビルドガイドの絵と共有のカードを、シミュレーターで撮る（task guide:shots）。 撮るものは guide/v1/shots.json。
// ガイドを手元で配り、画面なしの Chrome を DevTools の口で動かす。 素材は設計のリポジトリの task catalog が書く。
import {spawn} from 'node:child_process';
import {createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {dirname, extname, join, normalize, resolve} from 'node:path';

const GUIDE = resolve(import.meta.dirname, '..', 'guide', 'v1');
const DOCS = join(GUIDE, 'docs');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DEBUG_PORT = 9341;
const READY_TIMEOUT_MS = 300000;
const POLL_MS = 500;
const JPEG_QUALITY = 88;
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png'};

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// 図の素材（設計のリポジトリの task guide:assets が書く・全部の形で公開しない）。 /guide-assets/ で配る
const GUIDE_ASSETS = resolve(process.env.KBD_GUIDE_ASSETS || join(import.meta.dirname, '..', '..', 'tty-x-type02', 'build', 'guide', 'assets'));
const PRIVATE = '/guide-assets/';

// ガイドの docs/ と図の素材を配る（撮るあいだだけ）
function serve() {
  const server = createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const [root, rest] = url.startsWith(PRIVATE) ? [GUIDE_ASSETS, url.slice(PRIVATE.length)] : [DOCS, url];
    const path = normalize(join(root, rest));
    if (!path.startsWith(root) || !existsSync(path)) return res.writeHead(404).end();
    res.writeHead(200, {'content-type': TYPES[extname(path)] || 'application/octet-stream'});
    createReadStream(path).pipe(res);
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

async function launch() {
  const profile = mkdtempSync(join(tmpdir(), 'guide-shots-'));
  const args = ['--headless=new', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, 'about:blank'];
  const chrome = spawn(CHROME, args, {stdio: 'ignore'});
  for (let i = 0; i < 40; i++) {
    try { await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/version`); return chrome; } catch { await sleep(POLL_MS); }
  }
  chrome.kill();
  throw new Error('Chrome が立ち上がらない（CHROME で場所を指す）');
}

// DevTools の口（1 つのタブ）
async function connect(url) {
  const target = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/new?${encodeURIComponent(url)}`, {method: 'PUT'})).json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done) => ws.addEventListener('open', done));
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.method === 'Runtime.exceptionThrown' && process.env.DEBUG) console.log('  ページのエラー', m.params.exceptionDetails.exception?.description);
    if (pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
  });
  const send = (method, params = {}) => new Promise((done) => { pending.set(++id, done); ws.send(JSON.stringify({id, method, params})); });
  return {send, close: async () => { await send('Target.closeTarget', {targetId: target.id}); ws.close(); }};
}

async function waitReady(send) {
  for (let t = 0; t < READY_TIMEOUT_MS; t += POLL_MS) {
    const r = await send('Runtime.evaluate', {expression: 'document.body.dataset.ready', returnByValue: true});
    if (r?.result?.value === '1') return;
    if (process.env.DEBUG && t % 10000 === 0) {
      const probe = await send('Runtime.evaluate', {expression: "[location.href, !!document.querySelector('#loading'), document.querySelector('#loading i')?.style.width].join(' | ')", returnByValue: true});
      console.log('  待っている', probe?.result?.value);
    }
    await sleep(POLL_MS);
  }
  throw new Error('シミュレーターが撮ってよい印を付けない（素材が無いか、読み込みに失敗）');
}

async function shoot(base, shot) {
  const [w, h] = shot.size;
  // タブを前に出し（後ろのタブは描画が止まる）、画面の大きさを決めてから開く（寄る計算がその大きさで済む）
  const tab = await connect('about:blank');
  await tab.send('Runtime.enable');
  await tab.send('Network.setCacheDisabled', {cacheDisabled: true});   // 前に読んだ古い素材や JS で撮らない
  await tab.send('Page.bringToFront');
  await tab.send('Emulation.setDeviceMetricsOverride', {width: w, height: h, deviceScaleFactor: 1, mobile: false});
  await tab.send('Page.navigate', {url: `${base}/simulator/${shot.page || 'index.html'}?${shot.query}${shot.page ? `&assets=${PRIVATE}` : ''}#${shot.hash || ''}`});
  await waitReady(tab.send);
  const jpeg = shot.out.endsWith('.jpg');
  const png = await tab.send('Page.captureScreenshot', jpeg ? {format: 'jpeg', quality: JPEG_QUALITY} : {format: 'png'});
  mkdirSync(dirname(join(GUIDE, shot.out)), {recursive: true});
  writeFileSync(join(GUIDE, shot.out), Buffer.from(png.data, 'base64'));
  await tab.close();
  console.log(`  ${shot.out}`);
}

const {shots} = JSON.parse(readFileSync(join(GUIDE, 'shots.json'), 'utf8'));
if (!existsSync(join(DOCS, 'simulator', 'assets', 'catalog.json'))) throw new Error('素材が無い（設計のリポジトリで task catalog）');
if (!existsSync(join(GUIDE_ASSETS, 'catalog.json'))) throw new Error(`図の素材が無い: ${GUIDE_ASSETS}（設計のリポジトリで task guide:assets・KBD_GUIDE_ASSETS で場所を指す）`);
const server = await serve(), chrome = await launch();
try {
  // ONLY=kit,ffc で、出力の名前にその語を含む絵だけ撮る（図を直しているとき）
  const only = process.env.ONLY?.split(',');
  for (const s of shots.filter((x) => !only || only.some((w) => x.out.includes(w)))) await shoot(`http://127.0.0.1:${server.address().port}`, s);
} finally {
  chrome.kill();
  server.close();
}
