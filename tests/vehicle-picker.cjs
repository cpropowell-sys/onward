// Run from the repository root with Node. No third-party test dependencies.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
class Element {
    constructor(data={}) {this.dataset=data;this.children=[];this.value='';}
    setAttribute(k,v){this[k]=v;}
    append(...items){this.children.push(...items);}
    replaceChildren(...items){this.children=items;}
    add(item){this.append(item);}
    querySelector(){return this.children[0];}
    click(){this.onclick();}
    focus(){this.focused=true;}
}
const document={addEventListener(){},querySelectorAll(){return [];},createElement:()=>new Element(),createTextNode:x=>x};
let selected,opened,target;
const context=vm.createContext({document,Option:class{},location:{assign:v=>target=v},showAddVehicleModal:v=>selected=v,viewVehicle:(id,tab)=>opened=[id,tab]});
for (const name of ['vehicles','onward']) vm.runInContext(fs.readFileSync('wwwroot/js/'+name+'.js','utf8'),context);
const ui=vm.runInContext('OnwardUI',context);
function render(rows){
    const els={},modes=['saved','catalog'].map(mode=>new Element({mode}));
    const desk={querySelector:id=>els[id]??=new Element(),querySelectorAll:q=>q==='.desk-job'?rows:modes};
    ui.picker(desk);
    function search(s){els['#owFindCar'].value=s;els['#owFindCar'].oninput();return els['#owTiles'].children;}
    return {els,search,modes};
}
const empty=render([]);
assert.equal(empty.els['#owTiles'].children.length,12);
empty.search('f150 2020 ford')[0].click();
assert.equal(selected.make,'Ford');assert.equal(selected.model,'F-150');assert.equal(selected.year,'2020');
assert.equal(empty.search('chevy silverado').length,2);
const trimResult=empty.search('2024 Toyota Tacoma TRD');
assert.equal(trimResult.length,1);
trimResult[0].click();
assert.equal(selected.model,'Tacoma');
assert.equal(selected.year,'2024');
assert.equal(selected.trim,undefined);
assert.equal(ui.kind('CR-V'),'suv');assert.equal(ui.kind('F-150'),'truck');
const car=(id,plate)=>{const row=new Element({make:'Honda',model:'Civic',vehicle:id,year:'2018',plate,trim:id==='7'?'EX':'LX',priority:id==='8'?'3':'1'});row.append(new Element());return row;};
const shop=render([car('7','ABC-123'),car('7','ABC-123'),car('8','ZZ99')]);
assert.equal(shop.search('LX civic 2018').length,1);
assert.equal(shop.search('civic').length,2);
assert.equal(ui.trimChoices('2018','Honda','Civic',[{make:'Honda',model:'Civic',year:'2018',trim:'EX-T'}])[0],'EX-T');
assert(ui.trimChoices('2020','Ford','F-150',[]).includes('Lariat'));
shop.els['#owFindCar'].onkeydown({key:'Enter',preventDefault(){}});
assert(!opened);assert(!target);
shop.search('abc123 civic')[0].click();assert.deepEqual(opened,[7,'reminder']);
shop.search('zz99')[0].click();assert.match(target,/vehicleId=8&tab=reminder&action=new-reminder/);
shop.modes[1].click();shop.search('civic')[0].click();assert.equal(selected.model,'Civic');
console.log('Vehicle picker checks passed');
