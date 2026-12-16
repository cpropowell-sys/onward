const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const map = {};
const store = new Map();
const copied = [];
let allowClipboard = true, allowStorage = true, allowReplace = false;
const get = id => map[id] ??= {
    value:'', hidden:false, textContent:'', disabled:false, attrs:{},
    setAttribute(k,v){this.attrs[k]=v}, removeAttribute(k){delete this.attrs[k];if(k==='href')delete this.href},
    showModal(){this.open=true}, focus(){this.focused=true}, select(){this.selected=true}
};
const ctx = vm.createContext({
    URL, document:{getElementById:get,addEventListener(){}}, confirm:()=>allowReplace,
    localStorage:{
        getItem:k=>store.get(k)||null,
        setItem:(k,v)=>{if(!allowStorage)throw Error('blocked');store.set(k,v)}
    },
    navigator:{clipboard:{writeText: async s=>{if(!allowClipboard)throw Error('blocked');copied.push(s)}}}
});
vm.runInContext(fs.readFileSync('wwwroot/js/onward.js','utf8'),ctx);
const evalCode = s => vm.runInContext(s,ctx);
async function main() {
    const url = evalCode('onwardHttps');
    for (const bad of ['javascript:alert(1)','http://example.org','https://','https:///example.org','https://user:pw@example.org','https://example.org/a b','https://example.org\\@other.org']) assert.equal(url(bad),'');
    assert.equal(url(' https://example.org/video?t=10 '),'https://example.org/video?t=10');
    const review = evalCode('onwardReview');
    const first = {name:'2020 Honda Civic EX · ABC123',year:'2020',make:'Honda',model:'Civic',trim:'EX',work:'Engine oil change',time:'Jun 1',where:'Valley Auto',edit:'/Vehicle/Index?vehicleId=5',priority:'0'};
    review(first);
    assert.ok(get('owReview').open);
    assert.match(get('owDraft').value,/is due for Engine oil change/);
    assert.doesNotMatch(get('owDraft').value,/ABC123/);
    get('owDriver').value='Maya';get('owDriver').oninput();
    get('owOwner').value='Daniel';get('owOwner').oninput();
    assert.match(get('owDraft').value,/Hi Maya, it’s Daniel/);
    get('owVideo').value='https://example.org/oil';get('owVideo').onchange();
    assert.equal(get('owWatchVideo').href,'https://example.org/oil');
    assert.match(get('owDraft').value,/Service video: https:\/\/example.org\/oil/);
    get('owSaveVoice').onclick();
    assert.equal(store.get('onward.shop.voice.v1').includes('Maya'),false);
    get('owDraft').value+=' Thanks!';get('owDraft').oninput();
    get('owTone').value='direct';get('owTone').onchange();
    assert.match(get('owDraft').value,/Thanks!$/);
    get('owRefreshDraft').onclick();
    assert.match(get('owDraft').value,/Thanks!$/);
    allowReplace=true;get('owRefreshDraft').onclick();
    assert.doesNotMatch(get('owDraft').value,/Thanks!$/);
    await get('owCopy').onclick();
    assert.equal(copied[0],get('owDraft').value);
    assert.match(get('owFeedback').textContent,/Nothing was sent/);
    allowClipboard=false;await get('owCopy').onclick();assert.ok(get('owDraft').selected);
    get('owVideo').value='http://example.org/oil';get('owVideo').onchange();
    assert.ok(get('owWatchVideo').hidden);
    await get('owCopy').onclick();assert.equal(copied.length,1);
    review({...first,model:'Accord',work:'Tire rotation',priority:'2'});
    assert.equal(get('owDriver').value,'');
    assert.equal(get('owOwner').value,'Daniel');
    assert.equal(get('owVideo').value,'');
    assert.ok(get('owWatchVideo').hidden);
    get('owTone').value='custom';get('owTone').onchange();
    get('owOpening').value='Quick note from your shop.';get('owOpening').oninput();
    assert.match(get('owDraft').value,/Quick note from your shop/);
    allowStorage=false;get('owSaveVoice').onclick();assert.match(get('owFeedback').textContent,/page only/);
    review({...first,work:'Other service',time:''});
    assert.ok(get('owCopy').disabled);
    assert.equal(get('owDraft').value,'');
    console.log('Owner voice, service videos, draft isolation and copy safeguards passed');
}
main().catch(error=>{console.error(error);process.exitCode=1});
