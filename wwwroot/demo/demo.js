const el=id=>document.getElementById(id);
const stages=[
    ['Due','Review the service note','The service is due. Check what the driver was told before following up.','Preview the text'],
    ['Review','Preview the owner’s message','This is what the driver would read. The draft has not been sent.','Mark sample booked'],
    ['Booked','No follow-up needed','The sample driver booked an appointment. The reminder is no longer pending.','']
];
let stage=0,mode='quick';
if(new URLSearchParams(location.search).get('embed')==='1')document.body.classList.add('embedded');
function render(announce=false) {
    const [state,title,context,action]=stages[stage];
    for(let i=0;i<stages.length;i++) {
        if(i===stage)el('step-'+(i+1)).setAttribute('aria-current','step');
        else el('step-'+(i+1)).removeAttribute('aria-current');
    }
    el('sample-state').textContent=state;
    el('step-title').textContent=title;
    el('step-context').textContent=context;
    el('preview').hidden=stage!==1;
    el('mode-quick').setAttribute('aria-pressed',String(mode==='quick'));
    el('mode-why').setAttribute('aria-pressed',String(mode==='why'));
    el('why-clip').hidden=mode!=='why';
    if(stage!==1||mode!=='why')el('sample-video').pause();
    if(stage===1)el('sample-draft').textContent=mode==='why'
        ? 'Hey Maya, it’s Daniel at Sample Auto. We talked about rotating the Tacoma’s tires before your next trip. That helps the tread wear more evenly. I added a short explainer below if you want to see why. Want me to find a time this week?'
        : 'Hey Maya, it’s Daniel at Sample Auto. Your Tacoma is due for a tire rotation. Want me to find you a time this week?';
    el('suppressed').hidden=stage!==2;
    el('advance').textContent=action;
    el('advance').hidden=stage===2;
    el('reset').hidden=stage===0;
    if(announce)el('announcement').textContent=title+'. '+context;
}
el('advance').onclick=()=>{if(stage>=2)return;stage+=1;render(true);if(stage===2)el('reset').focus()};
el('reset').onclick=()=>{stage=0;render(true);el('advance').focus()};
for(const key of ['quick','why'])el('mode-'+key).onclick=()=>{mode=key;render(true)};
render();
