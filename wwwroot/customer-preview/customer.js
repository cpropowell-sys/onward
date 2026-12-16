'use strict';
const get=id=>document.getElementById(id);
const responses={
    request:['Please send me a few available times.','Times requested','The shop would check availability. No appointment has been made.'],
    snooze:['Please check back with me in 7 days.','Reminder requested','The shop would see your preferred follow-up. No reminder has been scheduled.'],
    ack:['I already took care of the rotation. Thanks!','Marked handled','The shop would know not to follow up. No service record has changed.']
};
const actions=document.querySelectorAll('[data-action]');
function showReply(key){
    const choice=responses[key];
    get('reply').textContent=choice?choice[0]:'';
    get('reply').hidden=get('reset').hidden=!choice;
    get('replyState').textContent=choice?choice[1]:'For review';
    get('stage').textContent=choice?'Preview · '+choice[1]:'Waiting for your reply';
    get('feedback').textContent=choice?'Not sent. '+choice[2]:'Choose a response to see what the shop would receive.';
    actions.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.action===key)));
}
actions.forEach(button=>button.onclick=()=>showReply(button.dataset.action));
get('reset').onclick=()=>{showReply('');actions[0].focus()};
showReply('');
const tips={apple:'On iPhone, use Share in Safari to bookmark the visit.',android:'On Android, open the Chrome menu and tap the star to bookmark the visit.',other:'Use your browser’s bookmark option to keep the visit handy.'};
get('device').onchange=()=>{get('tip').textContent=tips[get('device').value]||''};
get('device').value='';
const colorMode=window.matchMedia('(prefers-color-scheme: dark)');
const syncTheme=()=>{document.documentElement.dataset.bsTheme=colorMode.matches?'dark':'light'};
syncTheme();
colorMode.addEventListener?.('change',syncTheme);
