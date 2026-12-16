const $=id=>document.getElementById(id), dialog=document.querySelector('dialog'),form=document.querySelector('form');
const reasons={
'Tire rotation':'Rotating the tires helps them wear more evenly.',
'Engine oil change':'Fresh oil helps protect moving engine parts from wear.',
'Battery & charging test':'A test can catch a weak battery or a charging problem before you have trouble starting.',
'Spark plug service':'Worn plugs can cause misfires and rough starts.',
'Tire tread check':'A tread check can reveal uneven wear and reduced grip in rain.',
'Brake fluid check':'Brake fluid can absorb moisture over time. A check helps determine if it needs changing.',
'Coolant check':'Checking coolant level and condition helps identify overheating risks.',
'Transmission fluid check':'Checking the fluid helps catch leaks and lubrication problems early.',
'Ignition system check':'Checking plugs and coils helps identify causes of rough running.'
};
Object.keys(reasons).forEach(s=>form.elements.service.add(new Option(s,s)));
function day(offset=0){let d=new Date();d.setDate(d.getDate()+offset);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
const seed=[['Alex','2018 Nissan Altima',14,74550,75000],['Mia','2020 Honda Civic',0,60120,60000],['Sam','2019 Toyota Tacoma',21,'',''],['Jordan','2017 Ford Focus',35,97800,100000]].map(([driver,car,n,miles,target],i)=>({driver,car,date:day(n),miles,target,service:Object.keys(reasons)[i],shop:'Valley Auto · San Diego, CA',booking:'',sample:true}));
const storageKey='onward.service.v1';
let rows=seed,current=0,editing,body='',storageAvailable=true;
try {
 const saved=JSON.parse(localStorage.getItem(storageKey)||'null');
 if(Array.isArray(saved)) rows=saved.filter(r=>r&&typeof r.driver==='string'&&typeof r.car==='string'&&typeof r.date==='string'&&Object.hasOwn(reasons,r.service));
} catch { storageAvailable=false; }
const num=n=>Number(n).toLocaleString('en-US');
const dateText=r=>new Date(r.date+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
const hit=r=>Boolean(r.target&&String(r.miles)!==''&&r.miles!=null&&+r.miles>=+r.target);
const state=r=>r.done?'Completed':hit(r)||r.date<=day()?'Due now':'Upcoming';
const foldSearch=s=>String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
const show=(id,yes)=>{$(id).hidden=!yes};
const previewMakeLogos={"acura":"acura.svg","alfaromeo":"alfaromeo.svg","astonmartin":"astonmartin.svg","audi":"audi.svg","bentley":"bentley.svg","bmw":"bmw.svg","buick":"buick.png","cadillac":"cadillac.svg","chevrolet":"chevrolet.svg","chrysler":"chrysler.svg","daewoo":"daewoo.png","dodge":"dodge.png","ferrari":"ferrari.svg","fiat":"fiat.svg","ford":"ford.svg","genesis":"genesis.svg","gmc":"gmc.png","honda":"honda.svg","hummer":"hummer.svg","hyundai":"hyundai.svg","infiniti":"infiniti.svg","isuzu":"isuzu.svg","jaguar":"jaguar.svg","jeep":"jeep.svg","kia":"kia.svg","lamborghini":"lamborghini.svg","landrover":"landrover.svg","lexus":"lexus.png","lincoln":"lincoln.svg","lucid":"lucid.svg","maserati":"maserati.svg","mazda":"mazda.svg","mercedesbenz":"mercedesbenz.svg","mercury":"mercury.png","mini":"mini.svg","mitsubishi":"mitsubishi.svg","nissan":"nissan.svg","oldsmobile":"oldsmobile.png","polestar":"polestar.svg","pontiac":"pontiac.png","porsche":"porsche.svg","ram":"ram.svg","rivian":"rivian.svg","saab":"saab.png","saturn":"saturn.svg","scion":"scion.png","smart":"smart.svg","subaru":"subaru.svg","suzuki":"suzuki.svg","tesla":"tesla.svg","toyota":"toyota.svg","volkswagen":"volkswagen.svg","volvo":"volvo.svg"};
function makeLogo(car) {
 const name=String(car||'').toLowerCase().replace(/^\s*(?:19|20)\d{2}\s+/, '').replace(/[^a-z0-9]/g,'');
 const key=Object.keys(previewMakeLogos).sort((a,b)=>b.length-a.length).find(k=>name.startsWith(k));
 if(!key)return null;
 const img=document.createElement('img');img.className='preview-marque';img.src='/vehicle-makes/'+previewMakeLogos[key];img.alt='';img.decoding='async';
 img.onerror=()=>img.remove();return img;
}
function save(notice){
 try{localStorage.setItem(storageKey,JSON.stringify(rows));storageAvailable=true}catch{storageAvailable=false}
 render();
 if(notice) $('feedback').textContent=notice+(storageAvailable?'':' Changes last only while this page is open.');
}
function render(){
 $('feedback').textContent='';
 const list=$('choices');
 const restoreChoice=list.contains(document.activeElement);
 list.replaceChildren();
 const terms=foldSearch($('search').value).trim().split(/\s+/).filter(Boolean);
 const filter=$('filter').selectedIndex ? $('filter').value : '';
 const rank={'Due now':0,'Upcoming':1,'Completed':2};
 const visible=rows.map((r,i)=>i).filter(i=>{
  const r=rows[i], hay=foldSearch([r.driver,r.car,r.service,r.shop].join(' '));
  return (!filter||state(r)===filter)&&terms.every(t=>hay.includes(t));
 }).sort((a,b)=>rank[state(rows[a])]-rank[state(rows[b])]||rows[a].date.localeCompare(rows[b].date)||a-b);
 if(!visible.includes(current)) current=visible[0];
 $('count').textContent=visible.length+' '+(visible.length===1?'reminder':'reminders')+(terms.length||filter?' shown':'');
 $('storage-note').textContent=storageAvailable?'Browser-only preview · Nothing sends automatically':'Storage unavailable · Changes stay on this page only';
 let selected;
 for(const i of visible){
  const r=rows[i], b=document.createElement('button'),sub=document.createElement('span');
  b.type='button'; b.textContent=r.service; sub.textContent=[r.driver,r.car,state(r)==='Upcoming'?dateText(r):state(r)].join(' · '); const logo=makeLogo(r.car);if(logo)sub.prepend(logo);b.append(sub);
  b.setAttribute('aria-pressed',String(i===current)); b.setAttribute('aria-controls','settings');
  b.onclick=()=>{current=i;render();if(matchMedia('(max-width: 820px)').matches)$('heading').focus()};
  list.append(b);if(i===current) selected=b;
 }
 const r=rows[current];
 if(restoreChoice&&selected)selected.focus({preventScroll:true});
 show('manage',!!r);show('buttons',!!r&&!r.done);show('facts',!!r);show('draft',!!r&&!r.done);
 show('status',!!r);show('clear',!r&&Boolean(terms.length||filter));
 $('heading').textContent=r?r.service:(terms.length||filter?'No matching reminders':'No reminders yet');
 $('record-meta').textContent=r?r.driver+' · '+r.car:(terms.length||filter?'Try a different search or clear your filters.':'Add a reminder to get started.');
 $('status').textContent='';$('message').textContent='';body='';
 if(!r)return;
 const gap=r.target-r.miles, status=state(r);
 $('status').textContent=(r.sample?'Sample · ':'')+status+(r.target&&String(r.miles)!==''&&r.miles!=null?' · '+(gap>0?num(gap)+' mi left':gap===0?'Target reached':num(-gap)+' mi past target'):'');
 $('done').textContent=r.done?'Reopen':'Mark complete';
 const when=(hit(r)?'Mileage target reached. Service date: ':r.date<=day()?'Service date reached: ':'By ')+dateText(r)+(r.target?' or '+num(r.target)+' miles, whichever comes first':'');
 $('fact-when').textContent=when;
 $('fact-where').textContent=r.shop;
 $('fact-why').textContent=reasons[r.service];
 body='Hi '+r.driver+', here’s a service reminder for your '+r.car+'.\n\nWhat: '+r.service+'\nWhen: '+when+'.\nWhy: '+reasons[r.service]+'\nWhere: '+r.shop+'\n\n'+(r.booking?'Book a visit: '+r.booking:'Reply to arrange a time with us.');
 $('message').textContent=body;
}
function clearFilters(){ $('search').value=''; $('filter').selectedIndex=0; }
$('search').oninput=render;
$('clear').onclick=()=>{clearFilters();render();$('search').focus()};
function openForm(i){editing=i;form.reset();let r=rows[i]||{date:day(30)};for(let [key,v] of Object.entries(r))if(form.elements[key])form.elements[key].value=v;dialog.showModal()}
$('edit').onclick=()=>openForm(current);$('add').onclick=()=>openForm(-1);$('cancel').onclick=()=>dialog.close();
form.onsubmit=e=>{e.preventDefault();let r=Object.fromEntries(new FormData(form));for(let k in r)r[k]=r[k].trim();for(let k of ['driver','car','shop'])if(!r[k]){form.elements[k].value='';form.reportValidity();return}
if(editing<0){rows.unshift(r);current=0}else rows[editing]={...rows[editing],...r};
clearFilters();dialog.close();save(editing<0?'Reminder added.':'Reminder updated.');$('heading').focus()};
$('sample').onclick=e=>{let i=rows.findIndex(r=>r.sample&&r.service==='Tire rotation');if(i<0){e.preventDefault();openForm(-1);return}current=i;clearFilters();render()};
$('filter').onchange=render;
$('remove').onclick=()=>{if(confirm('Delete this reminder?')){rows.splice(current,1);current=undefined;save('Reminder deleted.');$('heading').focus()}};
$('done').onclick=()=>{let r=rows[current];if(!r)return;r.done=!r.done;save(r.done?'Reminder marked complete.':'Reminder reopened.');$('heading').focus()};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(body);$('feedback').textContent='Message copied.'}catch{let range=document.createRange();range.selectNodeContents($('message'));getSelection().removeAllRanges();getSelection().addRange(range);$('feedback').textContent='Message selected. Use Copy on your device.'}};
const esc=s=>s.replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/[,;]/g,m=>'\\'+m);
function fold(line){let out='',n=0;for(let c of line){let bytes=new TextEncoder().encode(c).length;if(n+bytes>74){out+='\r\n ';n=1}out+=c;n+=bytes}return out}
$('calendar').onclick=()=>{
 let r=rows[current];if(!r||r.done)return;const d=state(r)==='Due now'?day():r.date;
 let lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Onward//Service//EN','BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@onward','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART:'+d.replaceAll('-','')+'T090000','DURATION:PT15M','TRANSP:TRANSPARENT','SUMMARY:'+esc('Schedule '+r.service+' — '+r.car),'LOCATION:'+esc(r.shop),'DESCRIPTION:'+esc(body)];
 for(let trigger of ['-P7D','PT0S'])lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+esc(r.service),'TRIGGER:'+trigger,'END:VALARM');
 lines.push('END:VEVENT','END:VCALENDAR','');
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.map(fold).join('\r\n')],{type:'text/calendar;charset=utf-8'}));a.download='Onward-reminder.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);$('feedback').textContent='Import the file to add a 9 AM reminder for '+dateText({date:d})+'. Past alerts may be skipped.'};
render();document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
