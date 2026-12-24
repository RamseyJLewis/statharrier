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
  // TEMPORARY: how often does Enter get lost, and does releasing the keys help?
  if (browser === 'safari') {
    await run('window.keys = []; for (const t of ["keydown", "keyup", "click"]) document.addEventListener(t, e => keys.push([t, e.key ?? "", e.altKey, document.activeElement.id, document.hasFocus()].join("/")), true)');
    for (const release of [false, true, false, true]) {
      let lost = 0, noFocus = 0; const examples = [];
      for (let i = 0; i < 15; i++) {
        await run('keys.length = 0; document.querySelector("#tabQuick").click(); document.querySelector("#tabQuick").focus()');
        await press(OPTION, TAB); if (release) await command('DELETE', session + '/actions');
        for (let j = 0; j < 10 && await active() !== 'tabPlanner'; j++) await pause(50);
        if (await active() !== 'tabPlanner') { noFocus++; examples.push(await run('return keys.join(" ")')); continue; }
        await press(ENTER); if (release) await command('DELETE', session + '/actions');
        let open = false; for (let j = 0; j < 10 && !open; j++) { open = await run('return !document.querySelector("#plannerSection").hidden'); if (!open) await pause(50); }
        if (!open) { lost++; examples.push(await run('return keys.join(" ")')); }
        else if (i === 0) examples.push('ok: ' + await run('return keys.join(" ")'));
      }
      console.log('PROBE release', release, 'no focus', noFocus, 'Enter lost', lost, 'of 15', JSON.stringify(examples.slice(0, 3)));
    }
    await run('document.querySelector("#tabQuick").click()');
  }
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
  const saved = join(downloads, 'statharrier-plan.json');
  if (browser === 'safari') {
    // Safari cannot read a file that WebDriver chose, even on a page with no code of ours, so pass the
    // same contents as an in-memory file. Choosing a real file in Safari stays a manual check.
    await run('const data = new DataTransfer(), input = document.querySelector("#planFile"); data.items.add(new File([arguments[0]], "statharrier-plan.json", { type: "application/json" })); input.files = data.files; input.dispatchEvent(new Event("change", { bubbles: true }))', await readFile(saved, 'utf8'));
  } else await command('POST', `${session}/element/${await element('#planFile')}/value`, { text: saved });
  await until(() => run('return !document.querySelector("#linkedPlan").hidden'), 'The saved plan did not load');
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
  // Safari's driver has no print command, so printing from Safari stays a manual check.
  const pdf = browser === 'safari' ? null : Buffer.from(await command('POST', session + '/print', { shrinkToFit: true }), 'base64');
  if (pdf) assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  const requested = await run('return performance.getEntriesByType("resource").map(entry => entry.name)');
  assert.ok(requested.every(name => name.startsWith(url) || name.startsWith('blob:' + url)), JSON.stringify(requested));

  if (process.env.BROWSER_EVIDENCE_DIR) {
    await mkdir(process.env.BROWSER_EVIDENCE_DIR);
    if (pdf) await writeFile(join(process.env.BROWSER_EVIDENCE_DIR, `comparison-${browser}.pdf`), pdf, { flag: 'wx' });
    await writeFile(join(process.env.BROWSER_EVIDENCE_DIR, `comparison-${browser}.png`), Buffer.from(await command('GET', session + '/screenshot'), 'base64'), { flag: 'wx' });
  }
  console.log(`${browser} ${created.capabilities.browserVersion}: planner, comparison, exports, field errors and narrow layout passed. ${pdf ? 'Print passed.' : 'Not checked: print and choosing a real plan file.'}`);
} finally {
  if (session) await command('DELETE', session).catch(() => {});
  driver?.kill();
  server?.close();
  await rm(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
