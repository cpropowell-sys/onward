// Onward's vehicle components. Use fixed SVG geometry and text nodes for all record data.
const OnwardUI = (() => {
    const profiles = {
        truck:['M7 40V22H57L65 7H99L119 23L147 26Q154 27 154 34V42H7Z','M62 21L69 10H82V21ZM86 10H98L113 21H86Z','M12 25H55M57 21V39M84 22V39M113 22V33'],
        suv:['M6 40V24L13 10Q16 7 23 7H94Q100 7 104 11L122 23L148 27Q154 29 154 35V42H6Z','M14 22L20 11H44V22ZM48 11H75V22H48ZM79 11H95L114 22H79Z','M47 23V36M77 23V39M114 23V32M16 6H91'],
        hatch:['M11 41V26L23 11Q25 9 35 9H88Q96 9 103 14L120 25L143 29Q149 30 149 40L141 43H19Z','M22 24L32 13H66V24ZM70 13H91Q96 13 114 24H70Z','M40 26V32M68 25V40M111 25V32'],
        van:['M7 41V14Q7 6 16 6H102Q108 6 112 12L127 25L148 29Q154 31 154 42Z','M14 11H45V24H14ZM49 11H79V24H49ZM83 11H104L120 24H83Z','M47 25V37M81 25V39M114 25V32'],
        sport:['M5 42L9 30L42 24L64 16Q78 12 96 15L121 27L149 31L156 40L145 43H16Z','M48 25L68 18Q81 15 95 18L112 26Z','M57 27L62 39H101L110 27'],
        sedan:['M5 41L7 28L29 25L51 14Q55 12 65 12H91Q99 12 105 16L122 26L147 29Q155 30 155 41L143 43H14Z','M37 25L56 16H73V25ZM77 16H93Q99 16 115 25H77Z','M44 26L51 39M75 25V40M111 26V35']
    };
    function kind(model) {
        const k=onwardKey(model);
        if (/^(f[12345]50|silverado|sierra|tacoma|tundra|1500|2500|3500|ram|ranger|frontier|titan|colorado|canyon|gladiator|maverick|ridgeline|cybertruck)/.test(k)) return 'truck';
        if (/^(odyssey|sienna|transit|grandcaravan|promaster|sprinter|carnival|pacifica)/.test(k)) return 'van';
        if (/^(mustang|camaro|corvette|mx5|challenger|911|brz|gr86|370z)/.test(k)) return 'sport';
        if (/^(prius|golf|leaf|fit|soul|bolt|impreza|fiesta|yaris)/.test(k)) return 'hatch';
        if (/^(crv|hrv|pilot|passport|rav4|highlander|4runner|sequoia|explorer|escape|expedition|bronco|tahoe|suburban|equinox|rogue|pathfinder|wrangler|grandcherokee|cherokee|compass|tucson|santafe|kona|palisade|sportage|sorento|telluride|outback|forester|crosstrek|rx|gx|nx|model[xy]|yukon|acadia|terrain|durango|cx|tiguan|atlas|blazer|x[1-7]|q[3-8]|traverse)/.test(k)) return 'suv';
        return 'sedan';
    }
    function makeBadge(make) {
        const badge=document.createElement('span');
        badge.className='ow-marque';
        badge.setAttribute('aria-hidden','true');
        const codes={chevrolet:'CH',toyota:'TY',tesla:'TS',volkswagen:'VW',mercedesbenz:'MB',honda:'HN',hyundai:'HY',subaru:'SB',nissan:'NS',ford:'FD',lexus:'LX',mazda:'MZ',landrover:'LR'};
        badge.textContent=codes[onwardKey(make)] || make.slice(0,3).toUpperCase();
        return badge;
    }
    function car(make,model) {
        const type=kind(model), [body,glass,seams]=profiles[type];
        const paints=['#97b9ac','#db9569','#b3bdca','#779fb2','#d6b26c','#97a6bf'];
        const paint=paints[Array.from(onwardKey(make+model)).reduce((a,c)=>a+c.charCodeAt(0),0)%paints.length];
        const node=document.createElement('span');
        node.className='ow-motor';
        node.setAttribute('aria-hidden','true');
        node.innerHTML=`<svg viewBox="0 0 160 58" fill="none" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="80" cy="50" rx="74" ry="3" fill="#12362a" opacity=".14"/>
          <g stroke="#203837" stroke-width="1.4" stroke-linejoin="round">
            <path d="${body}" fill="${paint}"/>
            <path d="${glass}" fill="#254445"/>
            <path d="${seams}" opacity=".6"/>
            <path d="M49 36H109" stroke="#fff" opacity=".58"/><path d="M53 42H107" stroke-width="3"/>
            <path d="M89 28h6m-33 0h6" stroke-linecap="round"/>
            <path d="M10 31h8v4h-8" fill="#be5e4e"/><path d="M140 31h10v4h-8Z" fill="#fffad9"/>
          </g>
          ${[32,126].map(x=>`<g transform="translate(${x} 41)"><circle r="11" fill="#162927"/><circle r="7" fill="#dbe2db"/><circle r="4.5" stroke="#536860" stroke-dasharray="2 2" stroke-width="3"/><circle r="2" fill="#162927"/></g>`).join('')}
        </svg>`;
        return node;
    }
    function decorate(root) {
        root.querySelectorAll('[data-ow-model]').forEach(el=>el.replaceChildren(car(el.dataset.owMake,el.dataset.owModel)));
    }
    function preview(el, make, model) {
        el.replaceChildren();
        if (make) el.append(makeBadge(make));
        if (model) el.append(car(make,model));
    }
    function intake(modal,year,make,model) {
        const trim=modal.querySelector('#inputTrim');
        const art=modal.querySelector('#owIntakeArt'),title=modal.querySelector('#owIntakeTitle');
        if(!art || !title)return;
        function display(){
            preview(art,make.value,model.value);
            title.textContent=[year.value,make.value,model.value,trim?.value].filter(Boolean).join(' ') || 'Vehicle details';
        }
        for(const el of [year,make,model,trim].filter(Boolean))el.addEventListener('input',display);
        display();
    }
    // Suggestions are editable. Never assign trim or infer maintenance from a badge.
    const modelTrims = {
        hondacivic:'LX|Sport|EX|EX-L|Touring|Sport Touring|Si|Type R',
        hondaaccord:'LX|Sport|EX|EX-L|Touring|Sport-L',
        hondacrv:'LX|EX|EX-L|Touring|Sport|Sport Touring',
        toyotacamry:'L|LE|SE|XLE|XSE|TRD',
        toyotacorolla:'L|LE|SE|XLE|XSE|S',
        toyotarav4:'LE|XLE|XLE Premium|SE|XSE|Adventure|Limited|TRD Off-Road',
        toyotatacoma:'SR|SR5|TRD Sport|TRD Off-Road|Limited|TRD Pro|Trailhunter',
        toyotatundra:'SR|SR5|Limited|Platinum|1794 Edition|TRD Pro|Capstone',
        fordf150:'XL|XLT|Lariat|King Ranch|Platinum|Limited|Tremor|Raptor|STX',
        fordmustang:'EcoBoost|EcoBoost Premium|GT|GT Premium|Dark Horse',
        chevroletsilverado1500:'WT|Custom|LT|RST|LTZ|Trail Boss|High Country|ZR2',
        nissanaltima:'S|SR|SV|SL|Platinum|2.5 S|3.5 SR',
        jeepwrangler:'Sport|Sport S|Willys|Sahara|Rubicon',
        ram1500:'Tradesman|Big Horn|Laramie|Rebel|Limited|TRX',
        gmcsierra1500:'Pro|SLE|SLT|Elevation|AT4|Denali'
    };
    function trimChoices(year,make,model,records) {
        const key=onwardKey(make+model);
        if(!make || !model)return [];
        const known=records.filter(v=>onwardKey(v.make+v.model)===key && v.year===String(year)).map(v=>v.trim).filter(Boolean);
        const options=modelTrims[key]?.split('|') || ['Base','Sport','Limited','Premium','Touring'];
        return Array.from(new Map([...known,...options].map(t=>[onwardKey(t),t])).values());
    }
    function matchCars(records,query,make) {
        const alias={vw:'volkswagen',chevy:'chevrolet',benz:'mercedesbenz'};
        const terms=query.trim().split(/\s+/).map(onwardKey).filter(Boolean);
        return records.filter(v => (!make || onwardKey(make)===onwardKey(v.make)) &&
            terms.every(w => v.key.includes(w) || (alias[w] && onwardKey(v.make)===alias[w])));
    }
    function picker(desk) {
        const el=id=>desk.querySelector('#'+id);
        const saved=new Map(),models=new Map();
        const addModel=(make,model)=>{
            if(!make || !model)return;
            const key=onwardKey(make+' '+model);
            if(!models.has(key))models.set(key,{make,model,key});
        };
        desk.querySelectorAll('.desk-job').forEach(row=>{
            const d=row.dataset;
            row.querySelector('.ow-row-art').replaceChildren(car(d.make,d.model));
            if(saved.has(d.vehicle))return;
            const record={make:d.make,model:d.model,trim:d.trim,year:d.year,plate:[...new Set([d.plate,d.ref].filter(Boolean))].join(" · "),id:d.vehicle,unplanned:d.priority==="3",
                key:onwardKey([d.year,d.make,d.model,d.trim,d.plate,d.ref].join(' '))};
            saved.set(d.vehicle,record);
            addModel(d.make,d.model);
        });
        decorate(document);
        for (const [make,model] of [['Toyota','Camry'],['Ford','F-150'],['Honda','CR-V'],['Nissan','Altima'],['Chevrolet','Silverado 1500'],['Toyota','Tacoma'],['Honda','Civic'],['Tesla','Model Y'],['Jeep','Wrangler'],['Toyota','Corolla'],['Ford','Mustang'],['Subaru','Outback']]) addModel(make,model);
        Object.entries(onwardCommon).forEach(([make,items])=>items.split('|').forEach(m=>addModel(make,m)));
        const input=el('owFindCar'),brand=el('owBrandFilter'),tiles=el('owTiles'),more=el('owMoreCars');
        const modes=desk.querySelectorAll('[data-mode]');
        const makes=new Map();
        for(const v of models.values()) makes.set(onwardKey(v.make),v.make);
        for(const m of [...makes.values()].sort())brand.add(new Option(m,m));
        let mode=saved.size?'saved':'catalog', limit=saved.size?6:12;
        function render(){
            const isSaved=mode==='saved';
            const q=input.value, year=q.match(/\b(?:19|20)\d{2}\b/)?.[0] || '';
            const matches=matchCars(Array.from(isSaved?saved.values():models.values()),isSaved?q:q.replace(year,''),brand.value);
            const visible=matches.slice(0,limit);
            for(const btn of modes)btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode));
            tiles.replaceChildren();
            for(const item of visible){
                const button=document.createElement('button');
                button.className='ow-tile';
                button.type='button';
                const top=document.createElement('span'),name=document.createElement('strong'),detail=document.createElement('span');
                top.className='ow-tile-top';
                top.append(makeBadge(item.make),document.createTextNode(item.make));
                name.textContent=[item.model,item.trim].filter(Boolean).join(' ');
                detail.className='ow-tile-sub';
                detail.textContent=isSaved ? [item.year,item.plate].filter(Boolean).join(' · ') : (year?year+' · ':'')+'Add vehicle';
                const icon=document.createElement('i');
                icon.className='bi '+(isSaved?'bi-arrow-up-right':'bi-plus-lg');
                top.append(icon);
                button.append(top,car(item.make,item.model),name,detail);
                button.onclick=()=>{
                    if (!isSaved) return showAddVehicleModal({make:item.make,model:item.model,year});
                    if (item.unplanned) return location.assign('/Vehicle/Index?vehicleId='+Number(item.id)+'&tab=reminder&action=new-reminder');
                    viewVehicle(Number(item.id),'reminder');
                };
                tiles.append(button);
            }
            if(!matches.length){
                const empty=document.createElement('button');
                empty.type='button';
                empty.className='ow-no-model';
                empty.textContent=isSaved?'No saved vehicle matches. Search new models →':'Model missing? Enter it manually →';
                empty.onclick=()=>{if(isSaved){mode='catalog';render();}else el('owManual').click();};
                tiles.append(empty);
            }
            el('owFound').textContent=matches.length>limit?visible.length+' of '+matches.length:matches.length+' '+(matches.length===1?'match':'matches');
            more.hidden=matches.length<=limit;
        }
        function restart(){limit=saved.size?6:12;render();}
        input.oninput=restart;
        brand.onchange=restart;
        modes.forEach(b=>b.onclick=()=>{mode=b.dataset.mode;restart();});
        el('owManual').onclick=()=>showAddVehicleModal({make:brand.value,year:input.value.match(/\b(?:19|20)\d{2}\b/)?.[0]||''});
        input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const first=tiles.querySelector('button'); if(tiles.children.length===1)first?.click();else first?.focus();}};
        more.onclick=()=>{limit+=12;render();};
        render();
    }
    document.addEventListener('DOMContentLoaded',()=>decorate(document));
    document.addEventListener('keydown',e=>{
        if(e.key!=='/' || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input,textarea,select,[contenteditable],dialog,.modal') || document.querySelector('.modal.show,dialog[open]'))return;
        const input=document.getElementById('owFindCar');
        if(input?.getClientRects().length){e.preventDefault();input.focus();input.select();}
    });
    return {trimChoices,picker,makeBadge,car,intake,kind,matchCars,preview};
})();
