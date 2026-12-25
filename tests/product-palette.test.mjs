import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const page=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=page.match(/<style>([\s\S]*?)<\/style>/)[1];
const root=css.match(/:root\s*\{([^}]+)\}/)[1];
const report=css.match(/#resultsWrap,#planResult\s*\{([^}]+)\}/)[1];
const colors=s=>Object.fromEntries([...s.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6}|#[0-9a-f]{3})\b/g)].map(m=>[m[1],m[2].length===4?'#'+m[2].slice(1).split('').map(c=>c+c).join(''):m[2]]));
function luminance(hex){return hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0)}
function contrast(a,b){const l=[luminance(a),luminance(b)].sort((x,y)=>y-x);return (l[0]+.05)/(l[1]+.05)}
test('lavender identity and dark/light focus contrast are consistent with the portal',()=>{
 const dark=colors(root), light=colors(report);
 assert.equal(dark.signal,'#b8a6e8');
 assert.equal(dark['signal-fill'],dark.signal);
 assert.equal(dark['signal-hover'],'#d6caf5');
 assert.equal(dark['bg-accent'],'#302b45');
 assert.equal(light.signal,'#655093');
 assert.equal(light['bg-accent'],'#f3effb');
 assert.match(css,/\.brand-mark\{[^}]*background:#a5d8ef/);
 assert.match(css,/button\.active:hover,#addBtn:hover,#planBtn:hover\{background:var\(--signal-hover\)\}/);
 assert.equal(dark['text-success'],'#a9d7bf');
 assert.equal(dark['text-danger'],'#ffb0b6');
 assert.equal(light['text-danger'],'#9f1239');
 for(const b of [dark['surface-0'],dark['surface-1'],dark['surface-2'],dark['bg-accent']]) assert.ok(contrast(dark.signal,b)>=4.5,b);
 for(const b of [dark['signal-fill'],dark['signal-hover']]) assert.ok(contrast('#101820',b)>=4.5,b);
 for(const b of [light['surface-0'],light['surface-1'],light['bg-accent']]) assert.ok(contrast(light.signal,b)>=4.5,b);
});
test('local product mark matches the canonical 0.3.2 StatHarrier asset',()=>{
 const bytes=readFileSync(new URL('../product-mark.png',import.meta.url));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'98b15a66238e22988d6229eb62db8efd621864b8fd743925ed5c14f278eca05f');
});
