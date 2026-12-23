// The main user journeys in Firefox or Safari, using standard WebDriver commands only.
// Usage: node scripts/cross-browser-check.mjs firefox|safari
// Uses the browser and driver already on the machine; no package install.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildPreview } from './build-preview.mjs';

const browser = process.argv[2];
if (!['firefox', 'safari'].includes(browser)) throw Error('Choose firefox or safari.');
const MIME = { html: 'text/html; charset=utf-8', mjs: 'text/javascript; charset=utf-8', png: 'image/png' };
const TAB = '\uE004', OPTION = '\uE00A', ENTER = '\uE007';
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

async function freePort() {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  probe.close(); await once(probe, 'close');
  return port;
}

const tmp = await mkdtemp(join(tmpdir(), `harrier-${browser}-`));
const preview = join(tmp, 'preview'), ownDownloads = join(tmp, 'downloads');
// Safari always saves to the user's Downloads folder, so it is only run on a fresh CI machine.
const downloads = browser === 'safari' ? join(homedir(), 'Downloads') : ownDownloads;
let server, driver, session, base;
async function command(method, path, body) {
  const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
  const { value } = await response.json();
  if (!response.ok) throw Error(`WebDriver ${method} ${path}: ${String(value?.message ?? response.status).slice(0, 600)}`);
  return value;
}
try {
  await buildPreview(preview); await mkdir(ownDownloads);
  const files = new Set((await readdir(preview)).filter(name => name !== 'preview-manifest.json'));
  server = createServer(async (request, response) => {
    const name = request.url === '/' ? 'index.html' : request.url.slice(1);
    if (!files.has(name)) return response.writeHead(404).end();
    response.writeHead(200, { 'Content-Type': MIME[name.split('.').pop()], 'Cache-Control': 'no-store' }).end(await readFile(join(preview, name)));
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/`;

  const port = await freePort();
  base = 'http://127.0.0.1:' + port;
  const geckodriver = process.env.GECKODRIVER_BIN || (process.env.GECKOWEBDRIVER ? join(process.env.GECKOWEBDRIVER, 'geckodriver') : 'geckodriver');
  driver = browser === 'safari'
    ? spawn('safaridriver', ['--port', String(port)], { stdio: 'inherit' })
    : spawn(geckodriver, ['--host', '127.0.0.1', '--port', String(port)], { stdio: 'ignore' });
  let failed = null; driver.once('error', error => { failed = error; });
  for (let i = 0; ; i++) {
    if (failed) throw failed;
    if (await command('GET', '/status').then(status => status.ready, () => false)) break;
    if (i > 100) throw Error('The browser driver did not start');
    await pause(100);
  }
  const options = browser === 'safari' ? {} : { 'moz:firefoxOptions': {
    args: ['-headless'],
    prefs: {
      'browser.download.folderList': 2, 'browser.download.dir': downloads, 'browser.helperApps.neverAsk.saveToDisk': 'application/json,text/markdown,text/csv',
      // Sends ordinary page traffic other than the loopback preview to a closed port.
      // This is not network isolation: Firefox may have other background paths.
      'network.proxy.type': 1, 'network.proxy.http': '127.0.0.1', 'network.proxy.http_port': 9, 'network.proxy.ssl': '127.0.0.1', 'network.proxy.ssl_port': 9, 'network.proxy.no_proxies_on': '127.0.0.1',
    },
  } };
  const created = await command('POST', '/session', { capabilities: { alwaysMatch: { browserName: browser, ...options } } });
  session = '/session/' + created.sessionId;

  const run = (script, ...args) => command('POST', session + '/execute/sync', { script, args });
  const element = async selector => Object.values(await command('POST', session + '/element', { using: 'css selector', value: selector }))[0];
  const click = async selector => command('POST', `${session}/element/${await element(selector)}/click`, {});
  const text = selector => run('return document.querySelector(arguments[0]).textContent', selector);
  const count = selector => run('return document.querySelectorAll(arguments[0]).length', selector);
  const active = () => run('return document.activeElement.id');
  const type = async (selector, value) => {
    const id = await element(selector);
    await command('POST', `${session}/element/${id}/clear`, {});
    await command('POST', `${session}/element/${id}/value`, { text: String(value) });
  };
  const press = async (...keys) => command('POST', session + '/actions', { actions: [{ type: 'key', id: 'keyboard', actions: [...keys.map(value => ({ type: 'keyDown', value })), ...keys.toReversed().map(value => ({ type: 'keyUp', value }))] }] });
  const download = async (selector, name) => {
    await click(selector);
    for (let i = 0; i < 80; i++) { const body = await readFile(join(downloads, name), 'utf8').catch(() => ''); if (body) return body; await pause(100); }
    throw Error('No download: ' + name);
  };

  // Safari can act on a key press just after WebDriver returns, so wait for the state.
  const until = async (check, message) => {
    for (let i = 0; i < 60; i++) { if (await check()) return; await pause(100); }
    throw Error(message);
  };

  await command('POST', session + '/url', { url });
  // Keyboard only: reach the planner tab and open it.
  await run('document.querySelector("#tabQuick").focus()');
  // By default Safari's Tab key skips buttons, and Option+Tab reaches them.
  await (browser === 'safari' ? press(OPTION, TAB) : press(TAB)); await until(async () => await active() === 'tabPlanner', 'Tab did not reach the planner tab');
  await press(ENTER); await until(() => run('return !document.querySelector("#plannerSection").hidden'), 'Enter did not open the planner');
  await click('#planBtn');
  assert.match(await text('#planMetrics'), /3,841/); assert.match(await text('#planCheck'), /not an exact test/); assert.equal(await count('#detectableRows tr'), 6);
  const plan = JSON.parse(await download('#exportPlan', 'statharrier-plan.json'));
  assert.equal(plan.aSize, 3841); assert.equal(plan.finiteSample.status, 'enumerated');

  // Load the plan file just saved.
  await click('#tabQuick');
  const loadPlan = async path => {
    await run('document.querySelector("#planFileStatus").textContent = ""');
    await command('POST', `${session}/element/${await element('#planFile')}/value`, { text: path });
    for (let i = 0; i < 60; i++) {
      const { shown, status } = await run('return { shown: !document.querySelector("#linkedPlan").hidden, status: document.querySelector("#planFileStatus").textContent }');
      if (shown) return 'loaded';
      if (status) return status;
      await pause(100);
    }
    return 'nothing happened';
  };
  const saved = join(downloads, 'statharrier-plan.json'), result = await loadPlan(saved);
  if (result !== 'loaded') {
    // TEMPORARY probe.
    const inPage = await run('const d = new DataTransfer(); d.items.add(new File([arguments[0]], "p.json")); const i = document.querySelector("#planFile"); document.querySelector("#planFileStatus").textContent = ""; i.files = d.files; i.dispatchEvent(new Event("change")); return i.files.length', await readFile(saved, 'utf8')); await pause(1500);
    console.log('PROBE in-memory file with our code', inPage, await run('return { shown: !document.querySelector("#linkedPlan").hidden, status: document.querySelector("#planFileStatus").textContent }'));
    let received; const bare = createServer((q, r) => { if (q.method === 'POST') { const c = []; q.on('data', x => c.push(x)).on('end', () => { received = Buffer.concat(c).length; r.end('ok'); }); } else r.setHeader('Content-Type', 'text/html').end('<!doctype html><title>bare</title><input type=file id=f>'); }).listen(0, '127.0.0.1');
    await once(bare, 'listening'); await command('POST', session + '/url', { url: `http://127.0.0.1:${bare.address().port}/` });
    await command('POST', `${session}/element/${await element('#f')}/value`, { text: saved });
    console.log('PROBE bare page, no StatHarrier code or CSP', JSON.stringify(await command('POST', session + '/execute/async', { args: [], script: 'const done = arguments[0], f = document.querySelector("#f").files[0], t = p => p.then(String, e => e.name + ": " + e.message); (async () => done({ size: f.size, text: (await t(f.text())).length < 80 ? await t(f.text()) : "read", reader: await new Promise(r => { const x = new FileReader(); x.onload = () => r("read"); x.onerror = () => r(x.error.name); x.readAsText(f); }), upload: await t(fetch("/", { method: "POST", body: f }).then(r => r.status)) }))()' }).catch(e => e.message)), 'server got', received);
    bare.close(); await command('POST', session + '/url', { url }); await click('#tabQuick');
    // Say whether only the Downloads folder is the problem. This still fails either way.
    const copy = join(tmp, 'copy.json'); await writeFile(copy, await readFile(saved));
    throw Error(`The saved plan did not load: ${result} The same file from another folder: ${await loadPlan(copy)}`);
  }
  assert.match(await text('#linkedPlanText'), /3,841 control/);
  for (const [id, value] of Object.entries({ testName: 'Synthetic <b>', aSize: 1000, aOrders: 100, bSize: 1000, bOrders: 130, comparisonSplit: 50 })) await type('#' + id, value);
  await click('#addBtn');
  assert.match(await text('#readings'), /Early look: this has 2,000 of 7,682 planned/);
  assert.match(await text('#bodyRows'), /3\.00 pp/); assert.match(await text('#bodyRows'), /0\.0355/); assert.equal(await count('#bodyRows b'), 0);
  assert.match(await download('#exportReport', 'statharrier-report.md'), /^# StatHarrier experiment report/);
  await type('#aOrders', 5000); await click('#addBtn');
  assert.equal(await active(), 'aOrders'); assert.match(await text('#compareStatus'), /Control converters must be a whole number/);

  // Desktop windows have a minimum width, so this is not a phone or zoom check. Check the stacked layout just below its 760px breakpoint.
  await command('POST', session + '/window/rect', { width: 600, height: 900 });
  const layout = await run('return { width: innerWidth, content: document.documentElement.scrollWidth, cell: getComputedStyle(document.querySelector("#resultsTable td")).display }');
  assert.ok(layout.width <= 760, JSON.stringify(layout)); assert.ok(layout.content <= layout.width + 1, JSON.stringify(layout)); assert.equal(layout.cell, 'block');
  const pdf = Buffer.from(await command('POST', session + '/print', { shrinkToFit: true }), 'base64');
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  const requested = await run('return performance.getEntriesByType("resource").map(entry => entry.name)');
  assert.ok(requested.every(name => name.startsWith(url) || name.startsWith('blob:' + url)), JSON.stringify(requested));

  if (process.env.BROWSER_EVIDENCE_DIR) {
    await mkdir(process.env.BROWSER_EVIDENCE_DIR);
    await writeFile(join(process.env.BROWSER_EVIDENCE_DIR, `comparison-${browser}.pdf`), pdf, { flag: 'wx' });
    await writeFile(join(process.env.BROWSER_EVIDENCE_DIR, `comparison-${browser}.png`), Buffer.from(await command('GET', session + '/screenshot'), 'base64'), { flag: 'wx' });
  }
  console.log(`${browser} ${created.capabilities.browserVersion}: planner, comparison, exports, field errors, narrow layout and print passed.`);
} finally {
  if (session) await command('DELETE', session).catch(() => {});
  driver?.kill();
  server?.close();
  await rm(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
