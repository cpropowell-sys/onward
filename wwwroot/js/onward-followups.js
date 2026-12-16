// A shop user's callback checklist. Only reminder IDs, reasons and dates stay in browser storage.
const onwardFollowReasons = Object.freeze({deferred:'Customer deferred work',approval:'Waiting for approval',parts:'Waiting for parts',update:'Promised status update'});
function onwardFollowDay(offset=0, now=new Date()) {
    const d=new Date(now); d.setDate(d.getDate()+offset);
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function onwardSnoozeDay(date, now=new Date()) {
    if(date<=onwardFollowDay(0,now))return onwardFollowDay(7,now);
    // A future callback moves forward from its planned local date, not from today.
    const [year,month,day]=date.split('-').map(Number);
    return onwardFollowDay(7,new Date(year,month-1,day,12));
}
function onwardFollowMode(entry, today) {
    if(entry.state==='booked'||entry.state==='closed')return 'closed';
    return entry.date>today?'later':'today';
}
function onwardFollowClean(raw) {
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
    return Object.fromEntries(Object.entries(raw).filter(([id,v])=>/^\d+:\d+$/.test(id)&&v&&
        Object.hasOwn(onwardFollowReasons,v.reason)&&['open','booked','closed'].includes(v.state)&&
        /^\d{4}-\d{2}-\d{2}$/.test(v.date)).map(([id,v])=>[id,{state:v.state,reason:v.reason,date:v.date}]));
}
function initOnwardFollowups(desk, rows) {
    const el=id=>desk.querySelector('#'+id), items=el('owFollowItems');
    if(!items)return;
    const storage='onward.followups.v1', mode=el('owFollowMode'), feedback=el('owFollowFeedback');
    const dialog=el('owFollowDialog'), date=el('owFollowDate'), reason=el('owFollowReason');
    const active=new Map(rows.filter(row=>/^\d+$/.test(row.dataset.reminder)).map(row=>[row.dataset.vehicle+':'+row.dataset.reminder,row]));
    let entries={}, selected=null;
    try { entries=onwardFollowClean(JSON.parse(localStorage.getItem(storage)||'{}')); } catch {}
    function put(id,value,message) {
        const next={...entries,[id]:value};
        try { localStorage.setItem(storage,JSON.stringify(next)); feedback.textContent=message; }
        catch { feedback.textContent=message+' Browser storage is unavailable; this will reset when you reload.'; }
        entries=next; render();
    }
    function action(text,fn) {
        const button=document.createElement('button'); button.type='button';button.textContent=text;button.onclick=fn;return button;
    }
    function render() {
        const today=onwardFollowDay();
        const list=Array.from(active).filter(([id])=>entries[id]).sort(([a],[b])=>entries[a].date.localeCompare(entries[b].date));
        const due=list.filter(([id])=>onwardFollowMode(entries[id],today)==='today').length;
        el('owFollowCount').textContent=due+(due===1?' callback due':' callbacks due');
        const matches=list.filter(([id])=>onwardFollowMode(entries[id],today)===mode.value);
        items.replaceChildren();
        if(!matches.length) {
            const empty=document.createElement('p');
            empty.textContent=mode.value==='today'?'No callbacks due. Use Plan follow-up on a reminder to add one.':mode.value==='later'?'No snoozed callbacks.':'No booked or closed callbacks.';
            items.append(empty);
        }
        for(const [id,row] of matches) {
            const entry=entries[id], article=document.createElement('article'), info=document.createElement('div'), title=document.createElement('strong'), sub=document.createElement('p'), actions=document.createElement('div');
            article.className='ow-follow-row';actions.className='ow-follow-actions';
            title.textContent=row.dataset.work||'Follow-up';
            const state=entry.state==='booked'?'Marked booked':entry.state==='closed'?'Closed':onwardFollowReasons[entry.reason];
            sub.textContent=[row.dataset.name,state,entry.date].filter(Boolean).join(' · ');
            info.append(title,sub);
            const apply=(patch,message)=>{put(id,{...entry,...patch},message);mode.focus()};
            if(entry.state==='open') {
                actions.append(action('Prep text',()=>onwardReview(row.dataset)),
                    action('Snooze 7 days',()=>{
                        const nextDate=onwardSnoozeDay(entry.date);
                        apply({date:nextDate},'Snoozed until '+nextDate+'.');
                    }),
                    action('Mark booked',()=>apply({state:'booked'},'Marked booked here. No appointment was created.')),
                    action('Close',()=>apply({state:'closed'},'Callback closed.')));
            } else actions.append(action('Reopen',()=>apply({state:'open',date:today},'Callback reopened for today.')));
            article.append(info,actions);items.append(article);
        }
    }
    for(const [id,row] of active) {
        const button=row.querySelector('.ow-plan-follow');
        if(!button)continue;
        button.onclick=()=>{
            selected=id;
            el('owFollowService').textContent=[row.dataset.work,row.dataset.name].filter(Boolean).join(' · ');
            date.value=entries[id]?.date||onwardFollowDay();
            reason.value=entries[id]?.reason||'deferred';
            dialog.showModal();
        };
    }
    el('owFollowCancel').onclick=()=>dialog.close();
    el('owFollowForm').onsubmit=e=>{
        e.preventDefault();
        if(!active.has(selected)||!date.reportValidity()||!Object.hasOwn(onwardFollowReasons,reason.value))return;
        dialog.close();
        mode.value=date.value>onwardFollowDay()?'later':'today';
        put(selected,{date:date.value,reason:reason.value,state:'open'},'Follow-up saved on this browser.');
    };
    mode.onchange=render; render();
}
