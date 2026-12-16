const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class E {constructor(tag){this.tag=tag;this.children=[];this.dataset={};}append(x){this.children.push(x)}setAttribute(k,v){this[k]=v}}
const ctx=vm.createContext({document:{addEventListener(){},createElement:t=>new E(t)}});
for(const f of ['vehicles','onward']) vm.runInContext(fs.readFileSync('wwwroot/js/'+f+'.js','utf8'),ctx);
const ui=vm.runInContext('OnwardUI',ctx);
const makes=vm.runInContext('onwardMakes',ctx), common=vm.runInContext('onwardCommon',ctx);
assert.equal(makes.length,new Set(makes).size);
assert.ok(common.Mazda.includes('CX-50'));
assert.ok(common['Mercedes-Benz'].includes('GLC 300'));
for(const make of makes){
 const badge=ui.makeBadge(make);
 assert.equal(badge.hidden,undefined,make);
 const img=badge.children[0];
 assert.equal(img.tag,'img'); assert.equal(img.alt,'');
 assert.ok(fs.existsSync('wwwroot'+img.src),img.src);
}
assert.ok(ui.makeBadge('Custom mechanics make').hidden);
assert.ok(ui.makeBadge('constructor').hidden);
assert.deepEqual(Array.from(ui.trimChoices('2024','Acura','RDX',[])),[]);
assert.match(fs.readFileSync('wwwroot/js/onward.js','utf8'),/select\(list\.children\[current\]\.dataset\.value\)/);
console.log(makes.length+' catalog marks exist; manual entry, trim fallback and keyboard values checked');
