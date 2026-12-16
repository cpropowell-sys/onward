const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context=vm.createContext({
  document:{addEventListener(){},createElement(tag){return {tag,children:[],append(...a){this.children.push(...a)},setAttribute(k,v){this[k]=v},replaceChildren(){this.children=[]},remove(){this.removed=true}}}}
});
for (const file of ['vehicles','onward']) vm.runInContext(fs.readFileSync('wwwroot/js/'+file+'.js','utf8'),context);
const ui=vm.runInContext('OnwardUI',context);
const tacoma=ui.photoFor('Toyota','Tacoma',2024);
assert.equal(tacoma.file,'toyota-tacoma-2024.webp');
assert.equal(ui.photoFor('Toyota','Tacoma',2018).year,2018);
assert.equal(ui.photoFor('Toyota','Tacoma',1997),null);
assert.equal(ui.photoFor('Toyota','Tacoma',2026,'',true).year,2024);
assert.equal(ui.photoFor('Chevy','Tahoe',2023).year,2023);
assert.equal(ui.photoFor('Honda','Odyssey',2025).year,2025);
assert.equal(ui.car('Toyota','Tacoma',2026,'',true,true).children[1].textContent,'Model reference · 2024 TRD Off-Road');
assert.equal(ui.car('Honda','Not a model',2026,'',true,true).textContent,'No reference photo');
assert.equal(ui.photoFor('Ford','F-150',2024,'Tremor').trim,'Tremor');
assert.equal(ui.photoFor('Ford','F150').year,2025);
assert.equal(ui.photoFor('Ford','F-150','unknown'),null);
assert.equal(ui.photoFor('Nissan','This model does not exist'),null);
const rendered=ui.car('Toyota','Tacoma',2024,'Limited',true);
assert.equal(rendered.children[0].tag,'img');
assert.match(rendered.children[1].textContent,/2024 TRD Off-Road shown/);
rendered.children[0].onerror();
assert.equal(rendered.textContent,'Photo unavailable');
assert.equal(ui.car('Toyota','Tacoma',1997,'',true).textContent,'No reference photo');
const credits=fs.readFileSync('wwwroot/vehicle-photos/credits.html','utf8');
for(const file of fs.readdirSync('wwwroot/vehicle-photos').filter(f=>f.endsWith('.webp'))){
  assert.ok(credits.includes(file),file+' has a credit entry');
  const data=fs.readFileSync('wwwroot/vehicle-photos/'+file);
  assert.equal(data.subarray(8,12).toString(),'WEBP');
  assert.ok(data.length < 110_000,file+' fits the tile budget');
}
console.log('Real photo selection, year matching, error states and credits passed');
