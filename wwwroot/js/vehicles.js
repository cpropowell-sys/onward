// Onward's vehicle components. Use fixed SVG geometry and text nodes for all record data.
const OnwardUI = (() => {
    const photoCatalog = [
        {"make":"nissan","model":"altima","year":2010,"trim":"2.5S Sedan","file":"nissan-altima-2010.webp"},
        {"make":"toyota","model":"tacoma","year":2018,"trim":"TRD Sport Double Cab","file":"toyota-tacoma-2018.webp"},
        {"make":"toyota","model":"prius","year":2024,"trim":"LE","file":"toyota-prius-2024.webp"},
        {"make":"toyota","model":"sienna","year":2022,"trim":"LE","file":"toyota-sienna-2022.webp"},
        {"make":"chevrolet","model":"equinox","year":2026,"trim":"Activ","file":"chevrolet-equinox-2026.webp"},
        {"make":"chevrolet","model":"tahoe","year":2023,"trim":"RST","file":"chevrolet-tahoe-2023.webp"},
        {"make":"ford","model":"escape","year":2025,"trim":"Hybrid ST-Line Select","file":"ford-escape-2025.webp"},
        {"make":"ford","model":"maverick","year":2023,"trim":"XLT","file":"ford-maverick-2023.webp"},
        {"make":"honda","model":"odyssey","year":2025,"trim":"","file":"honda-odyssey-2025.webp"},
        {"make":"ford","model":"escape","year":2022,"trim":"SEL","file":"ford-escape-2022.webp"},
        {"make":"ford","model":"escape","year":2019,"trim":"SE","file":"ford-escape-2019.webp"},
        {"make":"ford","model":"explorer","year":2025,"trim":"ST","file":"ford-explorer-2025.webp"},
        {"make":"toyota","model":"4runner","year":2025,"trim":"TRD Sport","file":"toyota-4runner-2025.webp"},
        {"make":"hyundai","model":"santafe","year":2024,"trim":"SEL","file":"hyundai-santa-fe-2024.webp"},
        {"make":"honda","model":"hrv","year":2023,"trim":"Sport","file":"honda-hr-v-2023.webp"},
        {"make":"chevrolet","model":"colorado","year":2024,"trim":"ZR2 Bison","file":"chevrolet-colorado-2024.webp"},
        {"make":"chevrolet","model":"silverado1500","year":2024,"trim":"LT Trail Boss","file":"chevrolet-silverado-1500-2024.webp"},
        {"make":"ford","model":"bronco","year":2023,"trim":"Base","file":"ford-bronco-2023.webp"},
        {"make":"ford","model":"f150","year":2025,"trim":"XLT","file":"ford-f-150-2025.webp"},
        {"make":"ford","model":"f150","year":2024,"trim":"Tremor","file":"ford-f-150-2024.webp"},
        {"make":"ford","model":"mustang","year":2025,"trim":"GT","file":"ford-mustang-2025.webp"},
        {"make":"ford","model":"ranger","year":2026,"trim":"XLT","file":"ford-ranger-2026.webp"},
        {"make":"gmc","model":"sierra1500","year":2024,"trim":"Elevation Crew Cab","file":"gmc-sierra-1500-2024.webp"},
        {"make":"honda","model":"accord","year":2023,"trim":"1.5T LX","file":"honda-accord-2023.webp"},
        {"make":"honda","model":"civic","year":2023,"trim":"Sport Sedan","file":"honda-civic-2023.webp"},
        {"make":"honda","model":"crv","year":2023,"trim":"EX AWD","file":"honda-cr-v-2023.webp"},
        {"make":"honda","model":"pilot","year":2024,"trim":"EX-L","file":"honda-pilot-2024.webp"},
        {"make":"hyundai","model":"tucson","year":2025,"trim":"Plug-In Hybrid SEL","file":"hyundai-tucson-2025.webp"},
        {"make":"jeep","model":"wrangler","year":2026,"trim":"Unlimited America 250 Edition","file":"jeep-wrangler-2026.webp"},
        {"make":"kia","model":"sportage","year":2025,"trim":"EX","file":"kia-sportage-2025.webp"},
        {"make":"lexus","model":"rx","year":2024,"trim":"500h F Sport Performance","file":"lexus-rx-2024.webp"},
        {"make":"mazda","model":"cx5","year":2025,"trim":"AWD Turbo","file":"mazda-cx-5-2025.webp"},
        {"make":"mazda","model":"cx50","year":2024,"trim":"Premium 4WD","file":"mazda-cx-50-2024.webp"},
        {"make":"nissan","model":"altima","year":2024,"trim":"SR","file":"nissan-altima-2024.webp"},
        {"make":"nissan","model":"frontier","year":2025,"trim":"Pro-4X","file":"nissan-frontier-2025.webp"},
        {"make":"nissan","model":"rogue","year":2024,"trim":"SV Moonroof","file":"nissan-rogue-2024.webp"},
        {"make":"ram","model":"1500","year":2026,"trim":"Laramie America 250 Edition","file":"ram-1500-2026.webp"},
        {"make":"subaru","model":"forester","year":2025,"trim":"Sport","file":"subaru-forester-2025.webp"},
        {"make":"subaru","model":"outback","year":2026,"trim":"Wilderness","file":"subaru-outback-2026.webp"},
        {"make":"tesla","model":"modely","year":2026,"trim":"Long Range","file":"tesla-model-y-2026.webp"},
        {"make":"toyota","model":"camry","year":2025,"trim":"SE","file":"toyota-camry-2025.webp"},
        {"make":"toyota","model":"corolla","year":2024,"trim":"LE","file":"toyota-corolla-2024.webp"},
        {"make":"toyota","model":"highlander","year":2024,"trim":"LE AWD","file":"toyota-highlander-2024.webp"},
        {"make":"toyota","model":"rav4","year":2024,"trim":"Hybrid Woodland Edition","file":"toyota-rav4-2024.webp"},
        {"make":"toyota","model":"tacoma","year":2024,"trim":"TRD Off-Road","file":"toyota-tacoma-2024.webp"},
        {"make":"toyota","model":"tundra","year":2023,"trim":"TRD Sport","file":"toyota-tundra-2023.webp"}
    ];
    function kind(model) {
        const k=onwardKey(model);
        if (/^(f[12345]50|silverado|sierra|tacoma|tundra|1500|2500|3500|ram|ranger|frontier|titan|colorado|canyon|gladiator|maverick|ridgeline|cybertruck)/.test(k)) return 'truck';
        if (/^(odyssey|sienna|transit|grandcaravan|promaster|sprinter|carnival|pacifica)/.test(k)) return 'van';
        if (/^(mustang|camaro|corvette|mx5|challenger|911|brz|gr86|370z)/.test(k)) return 'sport';
        if (/^(prius|golf|leaf|fit|soul|bolt|impreza|fiesta|yaris)/.test(k)) return 'hatch';
        if (/^(crv|hrv|pilot|passport|rav4|highlander|4runner|sequoia|explorer|escape|expedition|bronco|tahoe|suburban|equinox|rogue|pathfinder|wrangler|grandcherokee|cherokee|compass|tucson|santafe|kona|palisade|sportage|sorento|telluride|outback|forester|crosstrek|rx|gx|nx|model[xy]|yukon|acadia|terrain|durango|cx|tiguan|atlas|blazer|x[1-7]|q[3-8]|traverse)/.test(k)) return 'suv';
        return 'sedan';
    }
    const makeLogos = {"acura":"acura.svg","alfaromeo":"alfaromeo.svg","astonmartin":"astonmartin.svg","audi":"audi.svg","bentley":"bentley.svg","bmw":"bmw.svg","buick":"buick.png","cadillac":"cadillac.svg","chevrolet":"chevrolet.svg","chrysler":"chrysler.svg","daewoo":"daewoo.png","dodge":"dodge.png","ferrari":"ferrari.svg","fiat":"fiat.svg","ford":"ford.svg","genesis":"genesis.svg","gmc":"gmc.png","honda":"honda.svg","hummer":"hummer.svg","hyundai":"hyundai.svg","infiniti":"infiniti.svg","isuzu":"isuzu.svg","jaguar":"jaguar.svg","jeep":"jeep.svg","kia":"kia.svg","lamborghini":"lamborghini.svg","landrover":"landrover.svg","lexus":"lexus.png","lincoln":"lincoln.svg","lucid":"lucid.svg","maserati":"maserati.svg","mazda":"mazda.svg","mercedesbenz":"mercedesbenz.svg","mercury":"mercury.png","mini":"mini.svg","mitsubishi":"mitsubishi.svg","nissan":"nissan.svg","oldsmobile":"oldsmobile.png","polestar":"polestar.svg","pontiac":"pontiac.png","porsche":"porsche.svg","ram":"ram.svg","rivian":"rivian.svg","saab":"saab.png","saturn":"saturn.svg","scion":"scion.png","smart":"smart.svg","subaru":"subaru.svg","suzuki":"suzuki.svg","tesla":"tesla.svg","toyota":"toyota.svg","volkswagen":"volkswagen.svg","volvo":"volvo.svg"};
    function makeBadge(make) {
        const badge=document.createElement('span');
        badge.className='ow-marque';
        badge.setAttribute('aria-hidden','true');
        const slug=onwardKey(make), filename=Object.hasOwn(makeLogos,slug)?makeLogos[slug]:null;
        if (!filename) { badge.hidden=true; return badge; }
        badge.className+=' ow-marque-'+slug;
        const image=document.createElement('img');
        image.src='/vehicle-makes/'+filename;
        image.alt='';
        image.width=28;
        image.height=20;
        image.decoding='async';
        image.onerror=()=>{badge.hidden=true};
        badge.append(image);
        return badge;
    }
    function photoFor(make,model,year='',trim='',allowModelReference=false) {
        const makeAliases={chevy:'chevrolet',vw:'volkswagen',benz:'mercedesbenz',mercedes:'mercedesbenz'};
        const rawMake=onwardKey(make), modelKey=onwardKey(model);
        if (!rawMake || !modelKey) return null;
        const makeKey=makeAliases[rawMake] || rawMake;
        const modelAliases={lexusrx350:'rx',lexusrx450h:'rx',lexusrx500h:'rx',jeepwranglerunlimited:'wrangler',
            toyotapriusliftback:'prius'};
        const lookupMake=makeKey;
        const target=modelAliases[makeKey+modelKey] || modelKey;
        const list=photoCatalog.filter(p=>p.make===lookupMake && p.model===target).sort((a,b)=>b.year-a.year);
        const yearGiven=/^\d{4}$/.test(String(year));
        const exact=yearGiven?list.filter(p=>p.year===Number(year)):year?[]:list;
        return exact.find(p=>trim && onwardKey(p.trim)===onwardKey(trim)) || exact[0]
            || (allowModelReference && yearGiven ? list[0] : null) || null;
    }
    function car(make,model,year='',trim='',tile=false,allowModelReference=false) {
        const node=document.createElement('span');
        node.className='ow-motor';
        const photo=photoFor(make,model,year,trim,allowModelReference);
        if (!photo) {
            node.className+=' ow-motor-unavailable';
            if(tile)node.textContent='No reference photo';
            else node.hidden=true;
            return node;
        }
        const photoLabel=[photo.year,photo.trim].filter(Boolean).join(' ');
        const img=document.createElement('img');
        img.src='/vehicle-photos/'+photo.file;
        img.alt='';
        img.loading='lazy';
        img.decoding='async';
        img.width=640;
        img.height=480;
        node.title='Reference photo: '+[photo.year,make,model,photo.trim].filter(Boolean).join(' ');
        img.onerror=()=>{
            img.remove();
            if(tile) {node.replaceChildren();node.textContent='Photo unavailable';node.className+=' ow-motor-unavailable';}
            else node.hidden=true;
        };
        node.append(img);
        if(tile){
            const caption=document.createElement('span');
            caption.className='ow-photo-caption';
            caption.textContent=year && Number(year)!==photo.year
                ? 'Model reference · '+photoLabel
                : photoLabel+' shown';
            node.append(caption);
        }else node.setAttribute('aria-hidden','true');
        return node;
    }
    function decorate(root) {
        root.querySelectorAll('[data-ow-model]').forEach(el=>{
            // Unknown saved-vehicle years must not inherit the most recent image.
            const year=el.dataset.owYear||'unknown';
            el.replaceChildren(car(el.dataset.owMake,el.dataset.owModel,year,el.dataset.owTrim));
        });
    }
    function preview(el, make, model, year, trim) {
        el.replaceChildren();
        if (make) el.append(makeBadge(make));
        if (model && year) el.append(car(make,model,year,trim));
    }
    function intake(modal,year,make,model) {
        const trim=modal.querySelector('#inputTrim');
        const art=modal.querySelector('#owIntakeArt'),title=modal.querySelector('#owIntakeTitle');
        if(!art || !title)return;
        function display(){
            preview(art,make.value,model.value,year.value,trim?.value);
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
        const options=modelTrims[key]?.split('|') || [];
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
            if(!models.has(key)) {
                const reference=photoFor(make,model);
                const trims=[...trimChoices('',make,model,[]),reference?.trim,...photoCatalog
                    .filter(photo=>photo.make===reference?.make && photo.model===reference?.model)
                    .map(photo=>photo.trim)].filter(Boolean);
                models.set(key,{make,model,key:key+' '+onwardKey(trims.join(' '))});
            }
        };
        desk.querySelectorAll('.desk-job').forEach(row=>{
            const d=row.dataset;
            row.querySelector('.ow-row-art').replaceChildren(car(d.make,d.model,d.year||'unknown',d.trim));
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
        for(const make of onwardMakes) makes.set(onwardKey(make),make);
        for(const v of models.values()) makes.set(onwardKey(v.make),v.make);
        for(const m of [...makes.values()].sort())brand.add(new Option(m,m));
        let mode=saved.size?'saved':'catalog', limit=saved.size?6:12;
        function render(){
            const isSaved=mode==='saved';
            const q=input.value, year=q.match(/\b(?:19|20)\d{2}\b/)?.[0] || '';
            const matches=matchCars(Array.from(isSaved?saved.values():models.values()),isSaved?q:q.replace(year,''),brand.value);
            const visible=matches.slice(0,limit);
            el('owMakeMark').replaceChildren(makeBadge(brand.value));
            el('owClearPicker').hidden=!q.trim()&&!brand.value;
            for(const btn of modes)btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode));
            tiles.replaceChildren();
            for(const item of visible){
                const button=document.createElement('button');
                button.className='ow-tile';
                button.type='button';
                const top=document.createElement('span'),name=document.createElement('strong'),detail=document.createElement('span');
                top.className='ow-tile-identity';
                top.append(makeBadge(item.make),document.createTextNode(item.make));
                name.textContent=[item.model,item.trim].filter(Boolean).join(' ');
                detail.className='ow-tile-sub';
                detail.textContent=isSaved ? [item.year,item.plate].filter(Boolean).join(' · ') : (year?year+' · ':'')+'Add vehicle';
                const icon=document.createElement('i');
                icon.className='bi '+(isSaved?'bi-arrow-up-right':'bi-plus-lg');
                icon.setAttribute('aria-hidden','true');
                top.append(icon);
                button.append(car(item.make,item.model,(isSaved ? item.year || 'unknown' : year),item.trim,true,!isSaved),name,top,detail);
                button.onclick=()=>{
                    if (!isSaved) return showAddVehicleModal({make:item.make,model:item.model,year});
                    if (item.unplanned) return location.assign('/Vehicle/Index?vehicleId='+Number(item.id)+'&tab=reminder&action=new-reminder');
                    viewVehicle(Number(item.id),'reminder');
                };
                tiles.append(button);
            }
            if(!matches.length){
                const empty=document.createElement(isSaved?'button':'p');
                empty.className='ow-no-model';
                if(isSaved){
                    empty.type='button';
                    empty.textContent='No saved vehicle matches. Search new models →';
                    empty.onclick=()=>{mode='catalog';render();input.focus();};
                }else empty.textContent='No matching model. Try a shorter search or enter the vehicle manually.';
                tiles.append(empty);
            }
            const count=matches.length>limit?visible.length+' of '+matches.length:matches.length+' '+(matches.length===1?'match':'matches');
            el('owFound').textContent=brand.value?brand.value+' · '+count:count;
            more.hidden=matches.length<=limit;
        }
        function restart(){limit=mode==='saved'?6:12;render();}
        input.oninput=restart;
        brand.onchange=restart;
        el('owClearPicker').onclick=()=>{input.value='';brand.value='';restart();input.focus()};
        modes.forEach(b=>b.onclick=()=>{mode=b.dataset.mode;restart();});
        el('owManual').onclick=()=>showAddVehicleModal({make:brand.value,year:input.value.match(/\b(?:19|20)\d{2}\b/)?.[0]||''});
        input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const first=tiles.querySelector('button'); if(tiles.children.length===1 && first)first.click();else first?.focus();}};
        more.onclick=()=>{limit+=12;render();};
        render();
    }
    document.addEventListener('DOMContentLoaded',()=>decorate(document));
    document.addEventListener('keydown',e=>{
        if(e.key!=='/' || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input,textarea,select,[contenteditable],dialog,.modal') || document.querySelector('.modal.show,dialog[open]'))return;
        const input=document.getElementById('owFindCar');
        if(input?.getClientRects().length){e.preventDefault();input.focus();input.select();}
    });
    return {trimChoices,picker,makeBadge,car,intake,kind,matchCars,preview,photoFor};
})();
