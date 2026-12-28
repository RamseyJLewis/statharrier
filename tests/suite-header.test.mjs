import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
// The header is the only place that leads to the other products. Work here is kept in the page's memory,
// so those links open a new tab instead of replacing it.
const suite=['https://harriercx.com/','https://harriercx.com/tagharrier.html','https://signal.harriercx.com/','https://lift.harriercx.com/','https://stat.harriercx.com/','https://harriercx.com/getting-started.html'];
const product='StatHarrier';
test('the header links home, to every other tool and to the guide, in a new tab, and marks this one',async()=>{
 const html=await readFile(new URL('../index.html',import.meta.url),'utf8'),header=/<header[\s\S]*?<\/header>/.exec(html)[0];
 const links=[...header.matchAll(/<a [^>]*href="([^"]+)"[^>]*>/g)];
 assert.deepEqual(links.map(l=>l[1]),suite.filter(url=>!url.startsWith('https://'+product.replace('Harrier','').toLowerCase()+'.')));
 for(const [tag] of links){assert.match(tag,/target="_blank"/);assert.match(tag,/rel="noopener"/);}
 assert.equal((header.match(/\(opens in a new tab\)/g)??[]).length,links.length);
 const here=/<span class="hx-here" aria-current="page">([\s\S]*?)<\/li>/.exec(header)[1];assert.equal(here.replace(/<[^>]+>/g,''),product);
 assert.match(html,/<aside class="hx-preview[^>]*><strong>Development preview\.<\/strong>/);
});
