const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const g=vm.createContext({document:{addEventListener(){}}});
for(const f of ['vehicles','onward','onward-vehicle-directory'])
  vm.runInContext(fs.readFileSync('wwwroot/js/'+f+'.js','utf8'),g);
const search=vm.runInContext('onwardDirectorySearch',g), catalog=vm.runInContext('onwardDirectoryCatalog()',g);
assert(catalog.length>=200);
const a=search(catalog,'2024 Toyota Tacoma TRD','','catalog');
assert.equal(a.year,'2024');assert.deepEqual(Array.from(a.matches,m=>m.model),['Tacoma']);
const saved=[{make:'Ford',model:'Escape',key:'2025fordescapeabc123'}];
assert.equal(search(saved,'ABC-123','Ford','saved').matches.length,1);
assert.equal(search(saved,'2024 Escape','','saved').matches.length,0);
assert.equal(search(saved,'Escape','Toyota','saved').matches.length,0);
console.log('Vehicle directory model, year, plate and make search passed');
