const onwardServices = [
        ['Engine oil change', 'Fresh oil helps protect moving engine parts from wear.'],
        ['Coolant check', 'Checking coolant level and condition helps identify overheating risks.'],
        ['Brake fluid check', 'Brake fluid absorbs moisture over time. A test helps determine when it needs changing.'],
        ['Transmission fluid check', 'A fluid check can reveal leaks or signs of wear.'],
        ['Tire rotation', 'Rotation helps tires wear more evenly.'],
        ['Tire tread check', 'A tread check can reveal uneven wear and reduced grip in rain.'],
        ['Spark plug service', 'Worn spark plugs can cause rough starts or misfires.'],
        ['Ignition system check', 'Checking plugs and coils can help explain rough running.'],
        ['Battery and charging test', 'Testing can catch a weak battery or charging problem before a missed start.']
    ];
const onwardKey = text => String(text || '').normalize('NFD').toLowerCase().replace(/[\u0300-\u036f\s._-]/g,'');
function onwardCategory(s) {
    if (/tires?|tyres?|tread|wheel/i.test(s)) return 'Tires';
    if (/battery|batteries|charging|alternator/i.test(s)) return 'Battery';
    if (/ignition|spark|coil/i.test(s)) return 'Ignition';
    if (/oil|coolant|fluid|antifreeze/i.test(s)) return 'Fluids';
    return 'Other';
}
function onwardLocation() {
    try { return localStorage.getItem('onward.shop') || ''; } catch { return ''; }
}
function onwardShopSettings() {
    const form = document.getElementById('owShopForm');
    if (!form) return;
    const input = form.querySelector('input');
    input.value = onwardLocation();
    try {
        const key='onward.settings.restore';
        const restored=JSON.parse(sessionStorage.getItem(key)||'null');
        sessionStorage.removeItem(key);
        if(restored && Date.now()-restored.time<15000){
            if(typeof restored.booking==='string')input.value=restored.booking.slice(0,input.maxLength);
            requestAnimationFrame(()=>{
                if(!form.isConnected)return;
                const control=document.getElementById(restored.focus);
                if(control?.closest('#settings-tab-pane')&&!control.disabled)control.focus({preventScroll:true});
                if(Number.isFinite(restored.scroll))window.scrollTo(0,restored.scroll);
            });
        }
    } catch { /* Normal settings still work without browser storage. */ }

    form.onsubmit = e => {
        e.preventDefault();
        try {
            localStorage.setItem('onward.shop',input.value.trim());
            form.querySelector('span').textContent = 'Saved on this browser.';
        } catch { form.querySelector('span').textContent = 'Browser storage is unavailable.'; }
    };
}
function onwardTemplateMatches(query) {
    const terms=String(query||'').trim().split(/\s+/).map(onwardKey).filter(Boolean);
    return onwardServices.map(([title,reason],index)=>({title,reason,index,group:onwardCategory(title)}))
        .filter(item=>terms.every(term=>onwardKey([item.title,item.reason,item.group].join(' ')).includes(term)));
}
async function onwardLibrary(templateIndex=null,vehicleId=null) {
    const el=id=>document.getElementById(id);
    const menu=el('owCatalog'),cars=el('owCar'),use=el('owUse'),hint=el('owLibraryHint');
    const search=el('owTemplateSearch'),clear=el('owTemplateClear'),count=el('owTemplateCount');
    let selected=Number.isInteger(templateIndex)&&onwardServices[templateIndex]?templateIndex:0;
    function writePreview() {
        const template=selected===null?null:onwardServices[selected];
        el('owTemplateBuilder').hidden=!template;
        el('owTitle').textContent=template?.[0]||'Choose a service';
        el('owReason').textContent=template?.[1]||'Try another search to find a template.';
        use.disabled=!cars.value||!template;
        const display=cars.value?cars.selectedOptions[0].textContent.split(' · ')[0]:'vehicle';
        const voice=onwardSavedVoice();
        const owner=onwardLine(voice.owner,45);
        const greeting=owner?'Hi there, it’s '+owner+' from the shop.':'Hi there,';
        el('owSampleText').textContent=template
            ? greeting+' Your '+display+' is coming up on '+template[0].toLowerCase()+'. '+template[1]+' Want me to help find a time?'
            : 'Select a template for a sample message.';
    }
    function render() {
        const results=onwardTemplateMatches(search.value);
        if(!results.some(r=>r.index===selected))selected=results[0]?.index??null;
        clear.hidden=!search.value;
        menu.replaceChildren();
        for(const group of ['Fluids','Tires','Ignition','Battery','Other']) {
            const matches=results.filter(item=>item.group===group);
            if(!matches.length)continue;
            const heading=document.createElement('h3');heading.textContent=group;menu.append(heading);
            for(const item of matches) {
                const btn=document.createElement('button');btn.type='button';btn.textContent=item.title;
                btn.setAttribute('aria-pressed',String(selected===item.index));
                btn.onclick=()=>{
                    selected=item.index;
                    menu.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
                    writePreview();
                };
                menu.append(btn);
            }
        }
        count.textContent=results.length+' '+(results.length===1?'template':'templates');
        if(!results.length){const p=document.createElement('p');p.textContent='No matching templates. Try a different service.';menu.append(p)}
        writePreview();
    }
    search.oninput=render;
    clear.onclick=()=>{search.value='';render();search.focus()};
    cars.replaceChildren(new Option('Choose a vehicle',''));
    hint.textContent='Loading vehicles…';
    const selectedArt=document.createElement('div');selectedArt.className='ow-selected-car';
    cars.parentElement.querySelector('.ow-selected-car')?.remove();cars.before(selectedArt);
    cars.onchange=()=>{
        const record=cars.selectedOptions[0]?.dataset;
        OnwardUI.preview(selectedArt,record?.make,record?.model,record?.year,record?.trim);
        writePreview();
    };
    use.onclick=()=>{
        if(cars.value&&selected!==null) location.assign('/Vehicle/Index?vehicleId='+encodeURIComponent(cars.value)+'&tab=reminder&action=new-reminder&template='+selected);
    };
    el('owAddCar').onclick=()=>showAddVehicleModal(selected===null?{}:{template:selected});
    render();
    try {
        const res=await fetch('/Home/ServiceVehicles');
        if(!res.ok)throw Error();
        const vehicles=await res.json();
        if(cars.previousElementSibling!==selectedArt)return;
        for(const v of vehicles) {
            const option=new Option(v.name??v.Name,v.id??v.Id);
            Object.assign(option.dataset,{make:v.make??v.Make??'',model:v.model??v.Model??'',year:v.year??v.Year??'',trim:v.trim??v.Trim??''});
            cars.add(option);
        }
        if(vehicleId!=null){cars.value=String(vehicleId);cars.onchange()}
        hint.textContent=vehicles.length?'Confirm the service interval before saving.':'Add a vehicle to use this template.';
    } catch { if(cars.previousElementSibling===selectedArt)hint.textContent='Couldn’t load vehicles. Reopen Templates to retry.'; }
}
const onwardVoiceKey = 'onward.shop.voice.v1';
let onwardSessionVoice = {owner:'',tone:'warm',opening:'',videos:{}};
function onwardHttps(value) {
    const text = String(value ?? '').trim();
    if (!text || text.length > 500 || !/^https:\/\/[^/]/i.test(text) || /[\s\\]/u.test(text)) return '';
    try {
        const url = new URL(text);
        if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return '';
        return url.href;
    } catch { return ''; }
}
const onwardLine = (value,max) => String(value ?? '').replace(/\s+/gu,' ').trim().slice(0,max);
function onwardDriverText(job, voice) {
    if (!job.work || !job.time || !job.where || !job.why) return '';
    const driver = onwardLine(voice.driver,40), owner = onwardLine(voice.owner,45);
    const name = onwardLine(job.vehicle,130), service = onwardLine(job.work,150);
    const greet = driver ? 'Hi '+driver+',' : 'Hi there,';
    const who = owner ? " it’s "+owner+" from the shop." : '';
    const custom = voice.tone === 'custom' ? onwardLine(voice.opening,160) : '';
    const status = job.due ? ' is due for ' : ' is coming up on ';
    const line = voice.tone === 'direct' ? name+' · '+service : 'Your '+name+status+service+'.';
    const when = 'When: '+job.time, where = 'Where: '+job.where, why = 'Why: '+job.why;
    const video = onwardHttps(voice.video);
    return [greet+who+(custom?' '+custom:''),line,when,where,why,
        ...(video?['Service video: '+video]:[]),
        voice.tone === 'direct' ? 'Reply to book a visit.' : 'Want me to help find a time? Just reply.'].join('\n');
}
function onwardSavedVoice() {
    try {
        const raw = localStorage.getItem(onwardVoiceKey);
        if (raw) {
            const s = JSON.parse(raw);
            if (s && typeof s === 'object' && !Array.isArray(s)) return s;
        }
    } catch { /* Session defaults are still available. */ }
    return onwardSessionVoice;
}
function onwardReview(d) {
    const el = id => document.getElementById(id);
    const where = d.where || onwardLocation(), why = d.why || onwardServices.find(([t])=>t===d.work)?.[1];
    const vehicle = [d.year,d.make,d.model,d.trim].filter(Boolean).join(' ') || (d.name || '').split(' · ')[0];
    el('owReviewTitle').textContent = d.work;
    el('owVehicle').textContent = vehicle;
    el('owWhen').textContent = d.time || 'Add a service date or mileage target';
    el('owWhere').textContent = where || 'Add your shop location in Settings';
    el('owWhy').textContent = why || 'Add a Why: line to the reminder notes';
    el('owEdit').href = d.edit;
    const copy = el('owCopy'), msg = el('owDraft'), note = el('owFeedback');
    const driver = el('owDriver'), owner = el('owOwner'), tone = el('owTone'), opening = el('owOpening');
    const video = el('owVideo'), watch = el('owWatchVideo'), counter = el('owDraftCount');
    const refresh = el('owRefreshDraft'), save = el('owSaveVoice'), saved = onwardSavedVoice();
    const serviceKey = '$'+onwardLine(d.work,150).toLowerCase();
    const videos = saved.videos && typeof saved.videos === 'object' && !Array.isArray(saved.videos) ? {...saved.videos} : {};
    const job = {vehicle,work:d.work,time:d.time,where,why,due:String(d.priority)==='0'};
    driver.value = '';
    owner.value = onwardLine(saved.owner,45);
    tone.value = ['warm','direct','custom'].includes(saved.tone) ? saved.tone : 'warm';
    opening.value = onwardLine(saved.opening,160);
    video.value = onwardHttps(videos[serviceKey]);
    const toggleOpening = () => { el('owOpeningLabel').hidden = opening.hidden = tone.value !== 'custom'; };
    const count = () => {
        counter.textContent = msg.value ? [...msg.value].length+' characters' : '';
        copy.disabled = !job.work || !job.time || !job.where || !job.why || !msg.value.trim();
    };
    const values = () => ({driver:driver.value,owner:owner.value,tone:tone.value,opening:opening.value,video:video.value});
    const videoError = () => Boolean(video.value.trim() && !onwardHttps(video.value));
    const invalidVideo = () => {
        note.textContent = 'Use a valid HTTPS video link, or leave the field blank.';
        video.setAttribute('aria-invalid','true');
        video.focus();
    };
    let manualEdit=false;
    function build() {
        const link = onwardHttps(video.value);
        watch.hidden = !link;
        if (link) watch.href = link; else watch.removeAttribute('href');
        video.removeAttribute('aria-invalid');
        msg.value = onwardDriverText(job, values());
        manualEdit=false;
        msg.disabled = !job.work || !job.time || !job.where || !job.why;
        note.textContent = msg.disabled ? 'Complete the missing reminder details before copying.' : '';
        count();
    }
    msg.oninput = () => {manualEdit=true;count()};
    const refreshWhenClean = () => {
        if(videoError()) {
            watch.hidden=true;
            watch.removeAttribute('href');
            note.textContent='Use a valid HTTPS video link, or leave the field blank.';
            return;
        }
        if (!manualEdit) build();
        else note.textContent='Update preview to apply the new settings to your edited draft.';
    };
    driver.oninput = owner.oninput = opening.oninput = refreshWhenClean;
    tone.onchange = () => {toggleOpening();refreshWhenClean()};
    video.onchange = refreshWhenClean;
    refresh.onclick = () => {
        if (videoError()) {invalidVideo();return}
        if (manualEdit && !confirm('Replace your edited text with a new preview?')) return;
        build();
    };
    save.onclick = () => {
        if (videoError()) {invalidVideo();return}
        video.removeAttribute('aria-invalid');
        const v = values(), link = onwardHttps(v.video);
        if (link) videos[serviceKey] = link; else delete videos[serviceKey];
        onwardSessionVoice = {owner:onwardLine(v.owner,45),tone:v.tone,opening:onwardLine(v.opening,160),videos};
        try {
            localStorage.setItem(onwardVoiceKey,JSON.stringify(onwardSessionVoice));
            note.textContent = 'Shop defaults saved in this browser. No driver name saved.';
        } catch { note.textContent = 'Browser storage unavailable. Defaults are kept for this page only.'; }
    };
    copy.onclick = async () => {
        if (copy.disabled) return;
        if (videoError()) {invalidVideo();return}
        try { await navigator.clipboard.writeText(msg.value); note.textContent = 'Copied. Nothing was sent.'; }
        catch { msg.focus();msg.select(); note.textContent = 'Text selected. Use Copy on your device.'; }
    };
    toggleOpening();
    build();
    el('owReview').showModal();
}

const onwardCommon = {
    Honda:'Accord|Civic|CR-V|HR-V|Pilot|Odyssey|Ridgeline|Fit|Passport',
    Toyota:'Camry|Corolla|Corolla Cross|Prius|RAV4|Tacoma|Tundra|Highlander|4Runner|Sienna|Sequoia',
    Ford:'F-150|F-250|F-350|Mustang|Explorer|Escape|Expedition|Transit|Ranger|Bronco|Bronco Sport|Maverick',
    Chevrolet:'Silverado 1500|Silverado 2500|Malibu|Colorado|Tahoe|Suburban|Equinox|Traverse|Trax|Blazer|Camaro|Corvette',
    Nissan:'Altima|Sentra|Maxima|Frontier|Titan|Rogue|Pathfinder|Versa|Leaf',
    Jeep:'Wrangler|Grand Cherokee|Cherokee|Gladiator|Compass',
    Hyundai:'Sonata|Elantra|Tucson|Santa Fe|Kona|Palisade|Santa Cruz|IONIQ 5|IONIQ 6',
    Kia:'Optima|Soul|Sportage|Sorento|Telluride|Forte|K4|K5|Carnival|EV6|EV9',
    Subaru:'Outback|Forester|Impreza|Crosstrek|WRX|Legacy|Ascent|BRZ|Solterra',
    Lexus:'RX 350|ES 350|IS 250|GX 460|RX 450h',
    Tesla:'Model 3|Model Y|Model S|Model X|Cybertruck',
    GMC:'Sierra 1500|Yukon|Canyon|Acadia|Terrain',
    Ram:'1500|2500|3500|ProMaster', Dodge:'Charger|Challenger|Durango|Grand Caravan|Ram 1500',
    Mazda:'Mazda3|Mazda6|CX-5|CX-30|CX-50|CX-70|CX-90|MX-5', Volkswagen:'Golf|GTI|Jetta|Passat|Tiguan|Atlas|Taos|ID.4|ID. Buzz',
    Acura:'Integra|TLX|MDX|RDX|ZDX', Audi:'A3|A4|A5|A6|Q3|Q5|Q7|Q8', BMW:'330i|M3|430i|530i|X1|X3|X5|X7|i4|iX',
    'Mercedes-Benz':'C 300|E 350|S 500|GLA 250|GLB 250|GLC 300|GLE 350|GLS 450|Sprinter',
    Volvo:'S60|V60|XC40|XC60|XC90|EX30|EX90', Rivian:'R1S|R1T', Cadillac:'CT4|CT5|XT4|XT5|XT6|Escalade|Lyriq',
    Buick:'Enclave|Encore|Encore GX|Envision|Envista', Genesis:'G70|G80|G90|GV60|GV70|GV80',
    Mitsubishi:'Outlander|Outlander Sport|Eclipse Cross|Mirage', Infiniti:'Q50|QX50|QX55|QX60|QX80', Lincoln:'Corsair|Nautilus|Aviator|Navigator'
};
const onwardMakes = [...new Set([...Object.keys(onwardCommon),...'Acura|Alfa Romeo|Aston Martin|Audi|Bentley|BMW|Buick|Cadillac|Chrysler|Daewoo|Ferrari|Fiat|Genesis|Hummer|Infiniti|Isuzu|Jaguar|Lamborghini|Land Rover|Lincoln|Lucid|Maserati|Mercedes-Benz|Mercury|MINI|Mitsubishi|Oldsmobile|Polestar|Pontiac|Porsche|Rivian|Saab|Saturn|Scion|Smart|Suzuki|Volvo'.split('|')])];
const onwardModels = new Map();
function onwardMatches(list, query) {
    const key = onwardKey(query);
    const words = query.trim().split(/\s+/).map(onwardKey);
    const alias = {vw:'Volkswagen',chevy:'Chevrolet',benz:'Mercedes-Benz',mercedes:'Mercedes-Benz'};
    return list.filter(x=>onwardKey(x).includes(key) || words.every(w=>onwardKey(x).includes(w)) || alias[key]===x)
        .sort((a,b)=>Number(onwardKey(b).startsWith(key))-Number(onwardKey(a).startsWith(key)));
}
function onwardCombo(input, options) {
    const wrap = document.createElement('div'), list = document.createElement('div'), arrow = document.createElement('button');
    wrap.className='ow-combo';
    input.before(wrap);
    wrap.append(input,arrow,list);
    arrow.type='button';
    arrow.setAttribute('aria-label','Show '+input.id.slice(5)+' options');
    arrow.innerHTML='<i class="bi bi-chevron-down"></i>';
    list.className='ow-options';
    list.id=input.id+'-list';
    list.hidden=true;
    list.setAttribute('role','listbox');
    input.setAttribute('role','combobox');
    input.setAttribute('aria-controls',list.id);
    input.setAttribute('aria-autocomplete','list');
    let current=-1;
    function hide() {
        list.hidden=true;
        current=-1;
        input.setAttribute('aria-expanded','false');
        input.removeAttribute('aria-activedescendant');
    }
    function select(text) {
        input.value=text;
        input.dispatchEvent(new Event('input',{bubbles:true}));
        input.dispatchEvent(new Event('change',{bubbles:true}));
        hide();
        const form=input.closest('.ow-intake');
        const order=['inputYear','inputMake','inputModel','inputTrim','inputLicensePlate'];
        const next=order.slice(order.indexOf(input.id)+1).map(id=>form?.querySelector('#'+id)).find(el=>el && !el.value);
        if(next && form.closest('#addVehicleModal')){
            next.focus();
            if(next.id!=='inputLicensePlate')next.click();
        }
    }
    function show(all=false) {
        const matches=onwardMatches(options(),all?'':input.value);
        current=-1;
        list.replaceChildren();
        input.removeAttribute('aria-activedescendant');
        matches.forEach((text,i)=>{
            const item=document.createElement('div');
            item.id=list.id+'-'+i;
            item.dataset.value=text;
            item.setAttribute('aria-selected','false');
            item.setAttribute('role','option');
            item.textContent=text;
            if(input.id==='inputMake') item.prepend(OnwardUI.makeBadge(text));
            if(input.id==='inputModel') item.prepend(OnwardUI.makeBadge(input.closest('.ow-intake').querySelector('#inputMake').value));
            item.onmousedown=e=>e.preventDefault();
            item.onclick=()=>select(text);
            list.append(item);
        });
        if (!matches.length) list.textContent='No suggestions. You can type your own.';
        const bounds=wrap.getBoundingClientRect();
        const viewport=window.visualViewport;
        const viewTop=viewport?.offsetTop || 0, viewBottom=viewTop+(viewport?.height || window.innerHeight);
        const above=bounds.top-viewTop-12, below=viewBottom-bounds.bottom-12;
        const opensUp=below<170 && above>below;
        list.classList.toggle('ow-options-up',opensUp);
        list.style.setProperty('--ow-option-space',Math.max(64,Math.floor(opensUp?above:below))+'px');
        list.hidden=false;
        list.scrollTop=0;
        input.setAttribute('aria-expanded','true');
    }
    hide();
    input.addEventListener('input',()=>show());
    input.addEventListener('click',()=>show(true));
    input.addEventListener('focus',()=>{ if (!input.value) show(true); });
    arrow.onmousedown=e=>e.preventDefault();
    arrow.onclick=()=>{const closed=list.hidden;input.focus();if(closed)show(true);else hide();};
    input.addEventListener('blur',()=>setTimeout(hide,160));
    input.addEventListener('keydown',e=>{
        if (e.ctrlKey || e.metaKey) return;
        if(e.key==='Escape' && !list.hidden){ e.stopPropagation();hide();return; }
        if(e.key==='Enter' && !list.hidden){e.preventDefault();if(current>=0)select(list.children[current].dataset.value);else hide();return;}
        if(!['ArrowDown','ArrowUp'].includes(e.key))return;
        e.preventDefault();
        if(list.hidden)show(true);
        const items=Array.from(list.children);
        if(!items.length)return;
        current=(current+(e.key==='ArrowDown'?1:current===-1?0:-1)+items.length)%items.length;
        items.forEach((item,i)=>item.setAttribute('aria-selected',String(i===current)));
        items[current].scrollIntoView({block:'nearest'});
        input.setAttribute('aria-activedescendant',items[current].id);
    });
    return ()=>{if(!list.hidden)show();};
}
function onwardIntake(modal) {
    const year=modal.querySelector('#inputYear'),make=modal.querySelector('#inputMake'),model=modal.querySelector('#inputModel');
    if(!year || !make || !model || year.closest('.ow-combo'))return;
    OnwardUI.intake(modal,year,make,model);
    const extra=modal.querySelector('.ow-advanced');
    if (extra && extra.querySelector('input:checked')) extra.open=true;
    const hint=modal.querySelector('#owModelHint');
    const latest=new Date().getFullYear()+1;
    onwardCombo(year,()=>Array.from({length:latest-1899},(_,i)=>String(latest-i)));
    onwardCombo(make,()=>onwardMakes);
    const trim=modal.querySelector('#inputTrim');
    if(trim){
        const saved=Array.from(document.querySelectorAll('#desk .desk-job[data-trim]'),row=>row.dataset);
        const refreshTrim=onwardCombo(trim,()=>OnwardUI.trimChoices(year.value,make.value,model.value,saved));
        for(const field of [year,make,model])field.addEventListener('input',refreshTrim);
    }
    const brand=()=>onwardMakes.find(m=>onwardKey(m)===onwardKey(make.value));
    const key=()=>brand()+'|'+year.value;
    const refresh=onwardCombo(model,()=>onwardModels.get(key()) || onwardCommon[brand()]?.split('|') || []);
    let timer, request;
    function update() {
        clearTimeout(timer);
        request?.abort();
        refresh();
        const manufacturer=brand(), target=key(), y=Number(year.value);
        hint.textContent='Suggestions only. You can type any model.';
        if(!manufacturer || !Number.isInteger(y) || y<1981 || y>latest)return;
        if(onwardModels.has(target)){hint.textContent='Suggestions for '+y+' '+manufacturer;return;}
        timer=setTimeout(async()=>{
            request=new AbortController();
            const cancel=request;
            const timeout=setTimeout(()=>cancel.abort(),5000);
            try {
                const res=await fetch('https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear/make/'+encodeURIComponent(manufacturer)+'/modelyear/'+y+'?format=json',{signal:cancel.signal,referrerPolicy:'no-referrer'});
                if(!res.ok)throw Error();
                const models=Array.from(new Set((await res.json()).Results.map(r=>r.Model_Name).filter(Boolean))).sort();
                if(models.length && key()===target){
                    onwardModels.set(target,models);
                    hint.textContent='Suggestions for '+y+' '+manufacturer+' from NHTSA';
                    refresh();
                }
            } catch { /* Keep local suggestions and manual entry available. */ }
            finally {clearTimeout(timeout);}
        },350);
    }
    year.addEventListener('input',update);
    make.addEventListener('input',update);
    update();
}
document.addEventListener('show.bs.modal',event=>onwardIntake(event.target));
