let onwardDirectoryState;
function onwardDirectoryCatalog(){
    return Object.entries(onwardCommon).flatMap(([make,models])=>models.split('|').map(model=>{
        const photo=OnwardUI.photoFor(make,model);
        const trims=OnwardUI.trimChoices('',make,model,[]);
        return {make,model,key:onwardKey([make,model,photo?.trim,...trims].filter(Boolean).join(' '))};
    }));
}
function onwardDirectorySearch(records,query,make,mode){
    const year=(query.match(/\b(?:19|20)\d{2}\b/)||[])[0]||'';
    const matches=OnwardUI.matchCars(records,mode==='catalog' ? query.replace(year,'') : query,make);
    return {matches,year};
}
async function loadOnwardVehicleDirectory(selectSaved=false){
    const pane=document.getElementById('vehicles-tab-pane');
    if(!pane)return;
    const el=id=>pane.querySelector('#'+id);
    const q=el('owDirectoryQuery'),make=el('owDirectoryMake'),status=el('owDirectoryStatus');
    const list=el('owDirectoryResults'), more=el('owDirectoryMore'),retry=el('owDirectoryRetry'), modes=pane.querySelectorAll('[data-directory-mode]');
    if(!onwardDirectoryState){
        onwardDirectoryState={catalog:onwardDirectoryCatalog(),saved:[],mode:'saved',limit:18,last:0,initialized:false,loading:false,failed:false};
    }
    const st=onwardDirectoryState;
    function filters(){
        const available=st.mode==='saved'?st.saved:st.catalog;
        const value=make.value;
        make.replaceChildren(new Option('All makes',''));
        for(const m of [...new Set(available.map(v=>v.make))].sort())make.add(new Option(m,m));
        if([...make.options].some(option=>option.value===value))make.value=value;
    }
    function display(){
        const isSaved=st.mode==='saved';
        const {matches,year}=onwardDirectorySearch(isSaved?st.saved:st.catalog,q.value,make.value,st.mode);
        modes.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.directoryMode===st.mode)));
        list.replaceChildren();more.hidden=matches.length<=st.limit;retry.hidden=!st.failed;
        if(isSaved && st.loading){status.textContent='Loading shop vehicles…';return}
        if(isSaved && st.failed){status.textContent='Couldn’t load shop vehicles. Try again, or browse models.';return}
        status.textContent=matches.length
            ? (matches.length>st.limit?'Showing '+st.limit+' of ':'')+matches.length+(isSaved?' shop vehicles':' models')
            : (isSaved?(st.saved.length?'No vehicles match those filters.':'No shop vehicles yet. Choose Add by model to get started.'):'No models match. Try a shorter search or enter the vehicle manually.');
        for(const v of matches.slice(0,st.limit)){
            const card=document.createElement(isSaved?'a':'button'),body=document.createElement('span'),name=document.createElement('strong'),detail=document.createElement('span');
            card.className='ow-directory-card';
            if(isSaved)card.href='/Vehicle/Index?vehicleId='+encodeURIComponent(v.id);
            else {card.type='button';card.onclick=()=>showAddVehicleModal({make:v.make,model:v.model,year})}
            name.textContent=[isSaved?v.year:year,v.make,v.model,v.trim].filter(Boolean).join(' ');
            detail.textContent=isSaved?v.reference||'Open vehicle':'Choose this model';
            body.append(name,detail);
            const reference=OnwardUI.car(v.make,v.model,isSaved ? v.year || 'unknown' : year,v.trim);
            if(!reference.hidden)card.append(reference);
            card.append(OnwardUI.makeBadge(v.make),body);
            list.append(card);
        }
    }
    function setMode(mode){st.mode=mode;st.limit=18;make.value='';filters();display()}
    if(selectSaved)setMode('saved');
    q.oninput=()=>{st.limit=18;display()};make.onchange=()=>{st.limit=18;display()};
    modes.forEach(button=>button.onclick=()=>setMode(button.dataset.directoryMode));
    more.onclick=()=>{st.limit+=18;display()};
    retry.onclick=()=>loadOnwardVehicleDirectory();
    el('owDirectoryManual').onclick=()=>showAddVehicleModal({make:make.value,year:onwardDirectorySearch([],q.value,make.value,'catalog').year});
    const request=++st.last;
    st.controller?.abort();
    const controller=new AbortController();
    st.controller=controller;
    const timeout=setTimeout(()=>controller.abort(),8000);
    st.loading=true;st.failed=false;filters();display();
    try {
        const res=await fetch('/Home/ServiceVehicles',{signal:controller.signal});
        if(!res.ok)throw Error();
        const data=await res.json();
        if(request!==st.last)return;
        st.saved=data.filter(v=>Number.isInteger(Number(v.id))&&Number(v.id)>0&&v.make&&v.model).map(v=>({...v,
            key:onwardKey(v.name), reference:String(v.name||'').split(' · ')[1]||''}));
        if(!st.initialized&&!st.saved.length&&st.mode==='saved')st.mode='catalog';
        st.initialized=true;
    } catch {if(request===st.last)st.failed=true}
    finally {
        clearTimeout(timeout);
        if(request===st.last){st.controller=null;st.loading=false;filters();display()}
    }
}
