import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
const root = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..');
const sandbox={window:{}};
vm.runInNewContext(readFileSync(join(root,'catalog.js'),'utf8'),sandbox,{timeout:500});
const rows=sandbox.window.ATLAS;
assert.equal(rows.length,100);
assert.equal(new Set(rows.map(r=>r.paper+'|'+r.figure)).size,100);
const hits={Nature:0,Cell:0,Science:0,CS:0};const files=new Set();
for(let i=0;i<rows.length;i++){
  const r=rows[i];
  assert.equal(r.n,i+1);assert(r.title && r.transfer && /^https?:\/\//.test(r.links.original));
  hits[r.family]++;
  assert(r.media.t, 'Missing transfer: '+r.n);
  assert(r.withheld ? !r.media.c&&!r.media.r&&!r.media.o : Boolean(r.media.c||(r.media.r&&r.media.o)), 'Invalid original-side display: '+r.n);
  for(const [role,asset] of Object.entries(r.media)){
    assert.equal(asset.src,'media/'+String(r.n).padStart(3,'0')+'-'+role+'.webp');
    assert(asset.w>=100&&asset.h>=100&&asset.w<=2360&&asset.h<=2050);
    const raw=readFileSync(join(root,asset.src));
    assert.equal(raw.toString('ascii',0,4),'RIFF');assert.equal(raw.toString('ascii',8,12),'WEBP');
    assert.equal(raw.readUInt32LE(4)+8,raw.length);
    assert(!files.has(asset.src)); files.add(asset.src);
  }
}
assert.deepEqual(hits,{Nature:18,Cell:18,Science:30,CS:34});
assert.equal(readdirSync(join(root,'media')).length,files.size);
assert(existsSync(join(root,'.nojekyll')));
console.log(JSON.stringify({cases:rows.length,transfers:rows.filter(x=>x.media.t).length,visibleOriginalSide:rows.filter(x=>!x.withheld).length,webp:files.size,families:hits}));
