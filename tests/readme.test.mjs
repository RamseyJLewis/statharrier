import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const readme = read('README.md'), page = read('index.html'), workflow = read('.github/workflows/preview-ci.yml') + read('.github/workflows/safari-ci.yml');

test('README and page share the brand line, and neither hides that this is a preview', () => {
  const line = 'Plan the experiment. Know what the result means.';
  assert.ok(readme.includes(`**${line}**`)); assert.ok(page.includes(`>${line}<`));
  assert.match(readme, /not a finished private beta/); assert.match(page, /content="[^"]*Development preview\."/);
  for (const former of ['StatsHarrier', 'Harrier CX Systems']) assert.ok(!readme.includes(former) && !page.includes(former), former);
});

test('the technology the README lists is what the repository uses', () => {
  assert.ok(!existsSync(new URL('package.json', root)), 'README says there are no packages to install');
  assert.match(readme, /Node\.js 24/); assert.match(workflow, /node-version: '24'/);
  assert.match(readme, /Chrome, Firefox and Safari through WebDriver/); assert.match(workflow, /browser-check\.mjs/); for (const name of ['firefox', 'safari']) assert.ok(workflow.includes('cross-browser-check.mjs ' + name));
  for (const name of readdirSync(new URL('tests/fixtures/', root))) assert.equal(JSON.parse(read('tests/fixtures/' + name)).generator, 'SciPy 1.17.0', name);
  for (const name of ['app.mjs', 'stats-core.mjs', 'finite-sample.mjs', 'report.mjs', 'plan-link.mjs', 'examples.mjs', 'scale.mjs']) assert.doesNotMatch(read(name), /^import .* from '(?!\.\/)/m, name + ' must import only local modules');
});

test('every local link in the README opens a file', () => {
  for (const [, target] of readme.matchAll(/\]\((?!https?:|#)([^)]+)\)/g)) assert.ok(existsSync(new URL(target, root)), target);
});

test('the export versions the README names are the ones the code writes', () => {
  const results = read('report.mjs').match(/harrier-stats-results\/(\d+)/)[1], plan = read('app.mjs').match(/harrier-stats-plan\/(\d+)/)[1];
  assert.ok(readme.includes(`JSON (schema v${results})`)); assert.ok(readme.includes(`plans as local JSON (schema v${plan})`));
});
