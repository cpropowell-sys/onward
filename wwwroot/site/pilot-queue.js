(() => {
  'use strict';
  const mount = document.getElementById('onward-private-queue');
  if (!mount || mount.dataset.ready) return;
  mount.dataset.ready = 'true';
  const tickets = [
    {driver:'Mia', car:'2020 Honda Civic', service:'Engine oil change', due:'Now · 60,120 mi recorded', reason:'Fresh oil helps protect moving engine parts from wear.', status:'Call today', note:'Requested a call after lunch.'},
    {driver:'Alex', car:'2018 Nissan Altima', service:'Tire rotation', due:'At 75,000 mi · 450 mi left', reason:'Rotating the tires helps them wear more evenly.', status:'Call today', note:'Asked for available times.'},
    {driver:'Sam', car:'2019 Toyota Tacoma', service:'Battery & charging test', due:'At the next visit', reason:'A test can catch a weak battery before it causes starting trouble.', status:'Later', note:'Asked to revisit this in a week.'}
  ];
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate()+1);
  const next = tomorrow.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
  const groups=['Call today','Later','Handled'];
  const location='Valley Auto · San Diego, CA';
  let group=groups[0], selected=0;
  mount.innerHTML=`
    <style>
      #onward-private-queue{color:#183c30;font:16px/1.45 Geist,Arial,sans-serif}
      #onward-private-queue .oq-wrap{display:grid;grid-template-columns:minmax(0,.94fr) minmax(0,1.18fr);gap:16px;padding:clamp(12px,2.8vw,34px);background:#eff1f3;border-radius:22px}
      #onward-private-queue .oq-pane{border-radius:16px;background:#fff;border:1px solid #dce1e6;min-width:0;padding:clamp(14px,2.5vw,28px)}
      #onward-private-queue h3{font:500 clamp(24px,3vw,32px)/1.14 Geist,Arial,sans-serif;letter-spacing:-.045em}
      #onward-private-queue p{font:inherit;max-width:none;color:#51635b;margin:8px 0 16px}
      #onward-private-queue .oq-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      #onward-private-queue button{border-radius:10px;min-height:44px;border:1px solid #dce1e6;padding:10px 13px;color:#183c30;background:white;line-height:1.25;font-size:14px;cursor:pointer;font-weight:550}
      #onward-private-queue button:hover{background:#f2f4f6;color:#182126}
      #onward-private-queue button[aria-pressed=true]{background:#edf0f3;color:#182126;border-color:#64748b}
      #onward-private-queue button:focus-visible{outline:2px solid #334155;outline-offset:2px}
      #onward-private-queue .oq-main{background:#123c2d;border-color:#123c2d;color:white}
      #onward-private-queue .oq-main:hover{background:#334155;color:white}
      #onward-private-queue .oq-records{display:grid;gap:8px;margin-top:16px}
      #onward-private-queue .oq-records button{display:grid;gap:5px;text-align:left;width:100%;padding:14px;font:600 16px/1.4 Geist,Arial,sans-serif}
      #onward-private-queue .oq-records span{font-size:14px;color:#52616a;font-weight:400}
      #onward-private-queue dl{margin:0 0 18px}
      #onward-private-queue .oq-line{display:grid;grid-template-columns:4rem minmax(0,1fr);border-bottom:1px solid #e1e5e9;gap:8px;padding:12px 0}
      #onward-private-queue dt{font-weight:600}
      #onward-private-queue dd{margin:0}
      #onward-private-queue .oq-status{font-size:14px;min-height:1.5em;margin:12px 0 0}
      #onward-private-queue .oq-pane [hidden]{display:none!important}
      @media(max-width:820px){#onward-private-queue .oq-wrap{grid-template-columns:minmax(0,1fr);gap:10px}#onward-private-queue button{padding-inline:10px}}
    </style>
    <div class="oq-wrap">
      <div class="oq-pane">
        <h3>Follow up today</h3>
        <p>Sample calls only. Nothing is sent or booked.</p>
        <div class="oq-actions" role="group" aria-label="Callback status" data-oq="filters"></div>
        <div class="oq-records" data-oq="records"></div>
      </div>
      <div class="oq-pane">
        <div data-oq="detail">
          <h3 data-oq="title"></h3>
          <p data-oq="note"></p>
          <dl data-oq="info"></dl>
          <div class="oq-actions" data-oq="actions"></div>
        </div>
        <p class="oq-status" role="status" aria-live="polite" data-oq="status"></p>
      </div>
    </div>`;
  const node=k=>mount.querySelector('[data-oq="'+k+'"]');
  const create=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
  const action=(text,fn,pressed)=>{
    const b=create('button',text);b.type='button';b.onclick=fn;
    if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));return b;
  };
  const filters=groups.map(g=>action(g,()=>{group=g;selected=-1;render();},group===g));
  node('filters').append(...filters);
  function move(status,notice){
    const item=tickets[selected];
    item.status=status;
    if(status==='Later')item.follow='Call '+next;
    else delete item.follow;
    render(item.driver+': '+notice);
    filters[groups.indexOf(group)].focus({preventScroll:true});
  }
  function render(notice=''){
    node('status').textContent=notice;
    groups.forEach((g,i)=>{
      filters[i].textContent=g+' ('+tickets.filter(t=>t.status===g).length+')';
      filters[i].setAttribute('aria-pressed',String(group===g));
    });
    const records=node('records');records.replaceChildren();
    if(tickets[selected]?.status!==group)selected=tickets.findIndex(t=>t.status===group);
    tickets.forEach((t,i)=>{
      if(t.status!==group)return;
      const button=action(t.driver+' · '+t.car,()=>{
        selected=i;render();
        records.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      },selected===i);
      button.append(create('span',[t.service,t.follow].filter(Boolean).join(' · ')));records.append(button);
    });
    const t=tickets[selected];
    node('title').textContent=t?t.service:'Nothing here right now';
    node('note').textContent=t?t.driver+' · '+t.car+'. '+(t.follow||t.note):'Choose another list to review the remaining calls.';
    node('info').replaceChildren();node('actions').replaceChildren();
    if(!t)return;
    for(const [key,value] of [['When',t.due],['Where',location],['Why',t.reason]]){
      const row=document.createElement('div');row.className='oq-line';
      row.append(create('dt',key),create('dd',value));node('info').append(row);
    }
    if(group!=='Call today')node('actions').append(action('Move to today',()=>move('Call today','moved to today.')));
    if(group==='Call today')node('actions').append(action('Snooze until tomorrow',()=>move('Later','snoozed until '+next+'.')));
    if(group!=='Handled'){
      const done=action('Mark handled',()=>move('Handled','marked handled. No reminder sent.'));
      done.className='oq-main';node('actions').append(done);
    }
  }
  render();
})();
