import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
// The header leads to the other products in the same tab, like navigation within one site.
// Results that exist only on the page make the browser ask first; see app.mjs.
const suite=['https://harriercx.com/','https://harriercx.com/tagharrier.html','https://signal.harriercx.com/','https://lift.harriercx.com/','https://stat.harriercx.com/','https://harriercx.com/getting-started.html'];
const product='StatHarrier';
test('the header links home, to every other tool and to the guide, in the same tab, and marks this one',async()=>{
 const html=await readFile(new URL('../index.html',import.meta.url),'utf8'),header=/<header[\s\S]*?<\/header>/.exec(html)[0];
 const links=[...header.matchAll(/<a [^>]*href="([^"]+)"[^>]*>/g)];
 assert.deepEqual(links.map(l=>l[1]),suite.filter(url=>!url.startsWith('https://'+product.replace('Harrier','').toLowerCase()+'.')));
 assert.doesNotMatch(header,/target=|new tab/);
 const here=/<span class="hx-here" aria-current="page">([\s\S]*?)<\/li>/.exec(header)[1];assert.equal(here.replace(/<[^>]+>/g,''),product);
 assert.match(html,/<aside class="hx-preview[^>]*><strong>Development preview\.<\/strong>/);
});
