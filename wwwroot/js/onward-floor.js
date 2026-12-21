// Shop floor: a job list beside one open job (one screen at a time on a phone).
(() => {
    const root = document.getElementById('sf');
    if (!root || !window.OnwardShop) return;
    const { h, button, icon, request, post, when, conversation, signInNotice } = window.OnwardShop;
    const el = id => document.getElementById(id);
    const list = el('sfJobs'), threads = el('sfThreads'), detail = el('sfDetail'), dialog = el('sfDialog');
    const unit = root.dataset.unit;
    const wide = matchMedia('(min-width: 900px)');
    const stages = [['InProgress', 'In the bay'], ['Backlog', 'Up next'], ['Testing', 'Final check'], ['Done', 'Done today']];
    const stageName = Object.fromEntries(stages);
    let data = { jobs: [], cars: [], waitingReasons: [] };
    let inbox = null, inboxProblem = null, loaded = false;
    let mine = false, chat = null, shownKey = '', sheet = null;
    const noteDrafts = new Map();

    const remember = {
        get() { try { return localStorage.getItem('onward.tech') || ''; } catch { return ''; } },
        set(v) { try { localStorage.setItem('onward.tech', v); } catch { /* Name lasts for this page. */ } }
    };
    const nameBox = el('sfName');
    if (nameBox) { nameBox.value = remember.get(); nameBox.oninput = () => { remember.set(nameBox.value.trim()); renderList(); }; }
    const me = () => root.dataset.user || (nameBox ? nameBox.value.trim() : '');

    const isToday = iso => new Date(iso).toDateString() === new Date().toDateString();
    const stamp = () => new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    const distance = (value, car) => value > 0 ? value.toLocaleString() + ' ' + (car.hours ? 'h' : unit) : '';
    const initials = name => name.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    const unreadFor = vehicleId => (inbox?.threads || []).filter(t => t.unread && t.vehicles.includes(vehicleId)).reduce((n, t) => n + t.unread, 0);
    const say = text => { el('sfStatus').textContent = text; };

    function route() {
        const [section, id, tab] = location.hash.slice(1).split('/');
        if (section === 'job') return { section: 'jobs', job: Number(id), tab: tab || 'job' };
        if (section === 'text') return { section: 'texts', thread: id };
        return { section: section === 'texts' ? 'texts' : 'jobs' };
    }

    async function load() {
        const [board, texts] = await Promise.allSettled([request('/OnwardFloor/Board'), request('/OnwardText/Inbox')]);
        if (texts.status === 'fulfilled') { inbox = texts.value; inboxProblem = null; }
        else { inboxProblem = texts.reason; if (texts.reason.result?.signIn) inbox = null; }
        if (board.status === 'fulfilled') {
            data = board.value;
            data.jobs = data.jobs.filter(j => j.stage !== 'Done' || isToday(j.modified));
            loaded = true;
            say('');
        } else {
            say(board.reason.message);
            if (!loaded) list.replaceChildren(button('Try again', load));
        }
        renderList();
    }

    // ---------- Lists ----------

    function jobRow(job) {
        const unread = unreadFor(job.car.id);
        const selected = (route().job || shownJob()) === job.id;
        return h('a', { class: 'sf-row sf-' + job.stage, href: '#job/' + job.id, 'aria-current': selected ? 'true' : null },
            h('span', { class: 'sf-plate' }, job.car.plate),
            h('span', { class: 'sf-row-side' },
                job.priority === 'Critical' && job.stage !== 'Done' && h('span', { class: 'sf-tag sf-rush' }, 'Rush'),
                job.tech && h('span', { class: 'sf-avatar', title: job.tech, 'aria-label': 'Taken by ' + job.tech }, initials(job.tech))),
            h('strong', {}, job.title),
            h('span', { class: 'sf-row-car' }, job.car.name),
            (job.waiting || unread > 0) && h('span', { class: 'sf-row-flags' },
                job.waiting && h('span', { class: 'sf-tag sf-wait' }, 'Waiting on ' + job.waiting.toLowerCase()),
                unread > 0 && h('span', { class: 'sf-tag sf-new' }, unread === 1 ? 'New text' : unread + ' new texts')));
    }

    function visibleJobs() {
        const words = el('sfFind').value.toLowerCase().replace(/[-.]/g, '').split(/\s+/).filter(Boolean);
        const who = me().toLowerCase();
        return data.jobs.filter(job => {
            const text = [job.car.plate, job.car.name, job.title, job.tech].join(' ').toLowerCase().replace(/[-.]/g, '');
            return words.every(w => text.includes(w)) && (!mine || (who && job.tech.toLowerCase() === who));
        }).sort((a, b) => Number(Boolean(a.waiting)) - Number(Boolean(b.waiting)));
    }

    function renderList() {
        const at = route();
        root.dataset.section = at.section;
        root.querySelectorAll('.sf-switch a').forEach(a => a.toggleAttribute('data-on', a.dataset.section === at.section));
        const unread = (inbox?.threads || []).reduce((n, t) => n + t.unread, 0);
        el('sfUnread').hidden = !unread;
        el('sfUnread').textContent = unread;
        el('sfFilters').hidden = at.section !== 'jobs';
        list.hidden = at.section !== 'jobs';
        threads.hidden = at.section !== 'texts';
        if (at.section === 'texts') { renderThreads(); return; }
        if (!loaded) return;
        const scroll = list.parentElement.scrollTop, shown = visibleJobs();
        const searching = el('sfFind').value.trim() || mine;
        const groups = stages.map(([stage, title]) => {
            const jobs = shown.filter(j => j.stage === stage);
            if (!jobs.length) return null;
            return h('section', { 'aria-label': title },
                h('h2', { class: 'sf-' + stage }, h('i', { 'aria-hidden': 'true' }), title, ' ', h('span', {}, String(jobs.length))),
                jobs.map(jobRow));
        }).filter(Boolean);
        list.replaceChildren(...(groups.length ? groups : [h('p', { class: 'sf-empty' },
            mine && !me() ? 'Enter your name to see your jobs.' : searching ? 'No jobs match.' : 'No open jobs. Add one with New job.')]));
        list.parentElement.scrollTop = scroll;
    }

    function renderThreads() {
        if (inboxProblem?.result?.signIn) { threads.replaceChildren(signInNotice()); return; }
        if (!inbox) { threads.replaceChildren(h('p', { class: 'sf-empty' }, inboxProblem?.message || 'Loading messages…')); return; }
        const setup = !inbox.ready && h('div', { class: 'sf-note sf-warn' },
            h('strong', {}, 'Texting isn’t set up yet'),
            inbox.problems.length ? [
                h('p', {}, 'Add these under Variables on your host, then redeploy:'),
                h('ul', {}, inbox.problems.map(p => h('li', {}, p)))
            ] : h('p', {}, 'Ask the shop owner to finish setup.'),
            inbox.inboundUrl && h('p', {}, 'In Twilio, set the number’s incoming message webhook (HTTP POST) to ', h('code', {}, inbox.inboundUrl)));
        const rows = inbox.threads.map(t => h('a', { class: 'sf-thread' + (t.unread ? ' sf-unread' : ''), href: '#text/' + t.id, 'aria-current': route().thread === t.id ? 'true' : null },
            h('span', { class: 'sf-avatar' }, /^\(/.test(t.name) ? '?' : initials(t.name)),
            h('strong', {}, t.name),
            h('span', { class: 'sf-time' }, when(t.last.at)),
            h('span', { class: 'sf-snippet' }, (t.last.inbound ? '' : 'You: ') + t.last.body),
            h('span', { class: 'sf-row-flags' },
                t.plate && h('span', { class: 'sf-plate sf-plate-small' }, t.plate),
                t.optedOut && h('span', { class: 'sf-tag sf-wait' }, 'Opted out'),
                ['failed', 'undelivered', 'unconfirmed'].includes(t.last.status) && h('span', { class: 'sf-tag sf-rush' }, 'Check delivery'),
                t.unread > 0 && h('span', { class: 'sf-tag sf-new' }, t.unread + ' new'))));
        threads.replaceChildren(...[setup, ...(rows.length ? rows : [h('p', { class: 'sf-empty' }, 'No conversations yet. Open a job, choose Text, and add the driver’s number.')])].filter(Boolean));
    }

    // ---------- Detail ----------

    function shownJob() { return shownKey.startsWith('job:') ? Number(shownKey.split(':')[1]) : 0; }

    function closeChat() { chat?.stop(); chat = null; }

    function blank(text) {
        closeChat(); shownKey = ''; sheet = null;
        detail.replaceChildren(h('p', { class: 'sf-blank' }, text));
    }

    async function show() {
        const at = route();
        renderList();
        root.classList.toggle('sf-open', Boolean(at.job || at.thread));
        if (at.section === 'texts') {
            if (!at.thread) { blank('Pick a conversation.'); return; }
            if (shownKey !== 'text:' + at.thread) openThread(at.thread);
            return;
        }
        let id = at.job;
        if (!id && wide.matches) id = visibleJobs()[0]?.id;
        if (!id) { blank(loaded && !data.jobs.length ? 'Add your first job with New job.' : 'Pick a job.'); return; }
        await openJob(id, at.tab || 'job');
    }

    function openThread(id) {
        closeChat(); shownKey = 'text:' + id; sheet = null;
        const thread = inbox?.threads.find(t => t.id === id);
        const host = h('div', { class: 'sf-body sf-body-chat' });
        detail.replaceChildren(
            h('div', { class: 'sf-head' },
                h('a', { class: 'sf-iconbtn sf-backlink', href: '#texts', 'aria-label': 'Back to conversations' }, icon('chevron-left')),
                h('div', {}, h('h2', {}, thread?.name || 'Conversation'), thread?.plate && h('p', {}, thread.plate + '  ' + thread.car))),
            host);
        chat = conversation(host, { threadId: id }, load);
    }

    async function openJob(id, tab) {
        const key = `job:${id}:${tab}`;
        try {
            const info = await request('/OnwardFloor/Sheet?jobId=' + encodeURIComponent(id));
            const at = route();
            if (at.section !== 'jobs' || (at.job && at.job !== id)) return;
            const body = detail.querySelector('.sf-body');
            const scroll = shownKey === key && body ? body.scrollTop : 0;
            if (shownKey !== key) closeChat();
            shownKey = key; sheet = info;
            renderJob(info, tab);
            detail.querySelector('.sf-body').scrollTop = scroll;
            renderList();
        } catch (error) { blank(error.message); }
    }

    function problem(text) {
        const node = detail.querySelector('.sf-problem-line');
        if (node) node.textContent = text;
    }

    async function act(work) {
        const controls = [...detail.querySelectorAll('button, input[type=file]')];
        controls.forEach(b => b.disabled = true);
        try {
            await work();
            await load();
            await show();
        } catch (error) {
            controls.forEach(b => b.disabled = false);
            problem(error.message);
        }
    }

    const move = (job, stage, extra = {}) => post('/Vehicle/UpdatePlanRecordProgress', { planRecordId: job.id, planProgress: stage, ...extra });

    function start(job) {
        return act(async () => {
            if (me() && !job.tech) await post('/OnwardFloor/Claim', { jobId: job.id, tech: me() });
            await move(job, 'InProgress');
        });
    }

    function renderJob(info, tab) {
        const job = info.job, car = job.car, editable = info.canEdit && job.stage !== 'Done';
        const tabLink = (name, label) => h('a', { href: `#job/${job.id}/${name}`, 'aria-current': tab === name ? 'page' : null,
            onclick: event => { event.preventDefault(); history.replaceState(null, '', `#job/${job.id}/${name}`); show(); } }, label);
        const unread = unreadFor(car.id);
        const head = h('div', { class: 'sf-head' + (tab === 'text' ? ' sf-head-text' : '') },
            h('a', { class: 'sf-iconbtn sf-backlink', href: '#jobs', 'aria-label': 'Back to jobs' }, icon('chevron-left')),
            h('div', {},
                h('p', { class: 'sf-id' }, h('span', { class: 'sf-plate sf-plate-big' }, car.plate),
                    h('span', {}, car.name, info.mileage > 0 ? h('small', {}, distance(info.mileage, car)) : null)),
                h('h2', {}, job.title),
                h('p', { class: 'sf-meta' },
                    h('span', { class: 'sf-state sf-' + job.stage }, h('i', { 'aria-hidden': 'true' }), stageName[job.stage]),
                    job.priority === 'Critical' && h('span', { class: 'sf-tag sf-rush' }, 'Rush'),
                    job.tech && h('span', { class: 'sf-tag' }, job.tech),
                    editable && me() && job.tech.toLowerCase() !== me().toLowerCase()
                        ? button(job.tech ? 'Take over' : 'Take this job', () => act(() => post('/OnwardFloor/Claim', { jobId: job.id, tech: me() })), 'sf-link')
                        : null)));
        const tabs = h('nav', { class: 'sf-tabs', 'aria-label': 'Job sections' },
            tabLink('job', 'Job'), tabLink('car', 'Vehicle'), tabLink('text', unread ? `Text (${unread})` : 'Text'));
        tabs.lastChild.dataset.textTab = car.id;

        const existing = detail.querySelector('.sf-body-chat');
        if (tab === 'text' && existing && chat && existing.dataset.vehicle === String(car.id)) {
            // Keep the open conversation (and anything half typed) while the header updates.
            detail.replaceChildren(head, tabs, existing);
            return;
        }
        closeChat();
        const body = h('div', { class: 'sf-body' + (tab === 'text' ? ' sf-body-chat' : ''), 'data-vehicle': car.id });
        detail.replaceChildren(...[head, tabs, body, tab === 'text' ? null : actionBar(info)].filter(Boolean));
        if (tab === 'text') chat = conversation(body, { vehicleId: car.id }, () => load().then(() => {
            const link = detail.querySelector('[data-text-tab]');
            if (link) { const count = unreadFor(Number(link.dataset.textTab)); link.textContent = count ? `Text (${count})` : 'Text'; }
        }));
        else if (tab === 'car') body.append(specs(info), pastWork(info));
        else body.append(...[
            waiting(job, editable), alsoDue(info, editable), notes(info, editable), photos(info, editable)
        ].filter(Boolean));
    }

    function actionBar(info) {
        const job = info.job;
        let buttons;
        if (job.stage === 'Done') buttons = [h('p', { class: 'sf-done' }, icon('check-circle-fill'), ' Finished and saved to service history.')];
        else if (!info.canEdit) buttons = [h('p', { class: 'sf-done' }, 'You can view this job but not change it.')];
        else if (job.stage === 'Backlog') buttons = [button('Start job', () => start(job), 'sf-primary')];
        else buttons = [
            job.stage === 'InProgress'
                ? button('Final check', () => act(() => move(job, 'Testing')))
                : button('Back to the bay', () => act(() => move(job, 'InProgress'))),
            button('Finish job', () => finishDialog(info), 'sf-primary')
        ];
        return h('footer', { class: 'sf-actions' }, h('p', { class: 'sf-error sf-problem-line', role: 'alert' }), ...buttons);
    }

    function waiting(job, editable) {
        if (!editable) return job.waiting ? h('p', { class: 'sf-note sf-warn' }, 'Waiting on ' + job.waiting.toLowerCase()) : null;
        const choices = [['', 'Nothing'], ...data.waitingReasons.map(r => [r, r])];
        return h('section', {}, h('h3', {}, 'Waiting on'),
            h('div', { class: 'sf-seg sf-seg-wait', role: 'group', 'aria-label': 'Waiting on' }, choices.map(([value, label]) =>
                h('button', { type: 'button', 'aria-pressed': String(job.waiting === value),
                    onclick: () => act(() => post('/OnwardFloor/SetWaiting', { jobId: job.id, reason: value })) }, label))));
    }

    function alsoDue(info, editable) {
        const job = info.job;
        if (!info.reminders.length && !editable) return null;
        return h('section', {}, h('h3', {}, 'While it’s here'),
            info.reminders.map(r => h('div', { class: 'sf-due' },
                h('div', {}, h('strong', {}, r.title), h('span', { class: r.status === 'Overdue' && !r.added ? 'sf-overdue' : null },
                    !r.added ? r.status : !r.oneTime ? 'On this job'
                        : job.stage === 'Done' ? 'Done on this job. The one-time reminder is still set; clear it at the desk.' : 'On this job')),
                editable && button(r.added ? 'Remove' : 'Add to job',
                    () => act(() => post('/OnwardFloor/ToggleReminder', { jobId: job.id, reminderId: r.id }))))),
            !info.reminders.length && h('p', { class: 'sf-empty' }, 'No other service is due.'),
            info.canEdit && button('Found something else', () => newJobDialog(job.car.id, 'Customer approval'), 'sf-wide'));
    }

    // Job notes hold the description and the stamped notes mechanics add.
    function notes(info, editable) {
        const job = info.job, description = [], entries = [];
        for (const line of job.notes.split('\n').filter(Boolean)) {
            const match = line.match(/^\[([^\]·]+?)(?: · ([^\]]+))?\] (.*)$/);
            if (match) entries.push({ at: match[1], who: match[2] || '', text: match[3] });
            else if (!line.startsWith('Also: ')) description.push(line);
        }
        let composer = null;
        if (editable) {
            const box = h('textarea', { class: 'sf-input', rows: '2', maxlength: '500', 'aria-label': 'Add a note', placeholder: 'What you found or did' });
            box.value = noteDrafts.get(job.id) || '';
            box.oninput = () => noteDrafts.set(job.id, box.value);
            composer = h('div', { class: 'sf-addnote' }, box, button('Save note', () => {
                if (!box.value.trim()) { problem('Write a note first.'); box.focus(); return; }
                act(async () => {
                    await post('/OnwardFloor/AddNote', { jobId: job.id, note: box.value, tech: me(), stamp: stamp() });
                    noteDrafts.delete(job.id);
                });
            }));
        }
        return h('section', {}, h('h3', {}, 'Notes'),
            description.length ? h('p', { class: 'sf-description' }, description.join('\n')) : null,
            entries.map(n => h('div', { class: 'sf-entry' },
                h('span', { class: 'sf-avatar' }, n.who ? initials(n.who) : icon('pencil')),
                h('div', {}, h('p', {}, n.text), h('span', {}, [n.who, n.at].filter(Boolean).join(', '))))),
            !description.length && !entries.length && h('p', { class: 'sf-empty' }, 'No notes yet.'),
            composer);
    }

    function photos(info, editable) {
        if (!info.photos.length && !editable) return null;
        const camera = h('input', { type: 'file', accept: 'image/jpeg,image/png', multiple: true, id: 'sfPhoto', class: 'visually-hidden' });
        camera.onchange = () => act(async () => {
            const upload = new FormData();
            for (const file of camera.files) upload.append('file', file);
            const files = await request('/Files/HandleMultipleFileUpload', upload);
            if (!files.length) throw Error('That file type isn’t allowed. Use a JPG or PNG photo.');
            const body = new URLSearchParams({ jobId: info.job.id });
            files.forEach((f, i) => { body.set(`photos[${i}].name`, f.name); body.set(`photos[${i}].location`, f.location); });
            await request('/OnwardFloor/AddPhotos', body);
        });
        return h('section', {}, h('h3', {}, 'Photos'), h('div', { class: 'sf-photos' },
            info.photos.map(p => h('a', { href: p.location, target: '_blank', rel: 'noopener' },
                /\.(jpe?g|png)$/i.test(p.location) ? h('img', { src: p.location, alt: p.name || 'Job photo' }) : (p.name || 'Attachment'))),
            editable ? [camera, h('label', { for: 'sfPhoto', class: 'sf-addphoto' }, icon('camera'), 'Add photo')] : null));
    }

    function specs(info) {
        const car = info.job.car, section = h('section', {});
        const filled = info.specs.filter(s => s.value);
        function view() {
            section.replaceChildren(
                h('div', { class: 'sf-section-head' }, h('h3', {}, 'This vehicle takes'),
                    info.canEdit && button(filled.length ? 'Edit' : 'Record specs', edit)),
                filled.length
                    ? h('dl', { class: 'sf-specs' }, filled.map(s => h('div', { class: s.name === 'Heads up' ? 'sf-headsup' : null }, h('dt', {}, s.name), h('dd', {}, s.value))))
                    : h('p', { class: 'sf-empty' }, 'Nothing recorded. Enter it once and it shows on every job for this vehicle.'));
        }
        function edit() {
            const inputs = info.specs.map(s => {
                const input = h('input', { class: 'sf-input', maxlength: '120', autocomplete: 'off', id: 'sfSpec' + s.name.replace(/\s/g, '') });
                input.value = s.value;
                return [s.name, input];
            });
            const save = () => act(() => {
                const body = new URLSearchParams({ vehicleId: car.id });
                inputs.forEach(([name, input], i) => { body.set(`specs[${i}].name`, name); body.set(`specs[${i}].value`, input.value); });
                return request('/OnwardFloor/SaveSpecs', body);
            });
            section.replaceChildren(h('h3', {}, 'This vehicle takes'),
                h('p', { class: 'sf-hint' }, 'Use values from the service manual or door label.'),
                ...inputs.map(([name, input]) => h('label', {}, name, input)),
                h('p', { class: 'sf-error sf-problem-line', role: 'alert' }),
                h('div', { class: 'sf-row-buttons' }, button('Cancel', view), button('Save specs', save, 'sf-primary')));
        }
        view();
        return section;
    }

    function pastWork(info) {
        const car = info.job.car;
        return h('section', {}, h('h3', {}, 'Past work'),
            info.history.length ? info.history.map(x => h('div', { class: 'sf-history' },
                h('strong', {}, x.title),
                h('span', {}, [x.date, distance(x.mileage, car)].filter(Boolean).join(', ')),
                x.notes && h('p', {}, x.notes)))
                : h('p', { class: 'sf-empty' }, 'No service history yet.'),
            h('a', { href: '/Vehicle/Index?vehicleId=' + car.id }, 'Open the full vehicle record'));
    }

    // ---------- Dialogs ----------

    function openDialog(title, ...content) {
        dialog.replaceChildren(h('div', { class: 'sf-dialog-head' }, h('h2', { id: 'sfDialogTitle' }, title),
            button(icon('x-lg'), () => dialog.close(), 'sf-iconbtn', { 'aria-label': 'Close' })), ...content);
        dialog.setAttribute('aria-labelledby', 'sfDialogTitle');
        dialog.showModal();
    }

    function finishDialog(info) {
        const job = info.job, car = job.car, last = info.mileage;
        const reading = h('input', { type: 'number', min: '0', step: '1', inputmode: 'numeric', class: 'sf-input sf-reading', id: 'sfReading', placeholder: last ? String(last) : '' });
        const error = h('p', { class: 'sf-error', role: 'alert' });
        let confirmedLow = null;
        const submit = h('button', { type: 'submit', class: 'sf-btn sf-primary sf-wide' }, 'Finish job');
        openDialog('Finish ' + car.plate, h('form', { onsubmit: async event => {
            event.preventDefault();
            const value = reading.value.trim();
            if (!value && !car.odometerOptional) { error.textContent = 'Enter the ' + (car.hours ? 'hour meter' : 'odometer') + ' reading to finish.'; reading.focus(); return; }
            const number = Number(value || 0);
            if (!Number.isInteger(number) || number < 0 || number > 2000000000) { error.textContent = 'Enter a whole number.'; return; }
            if (value && number < last && confirmedLow !== number) {
                confirmedLow = number;
                error.textContent = 'That’s lower than the last reading of ' + last.toLocaleString() + '. Press Finish job again if it’s right.';
                return;
            }
            submit.disabled = true;
            try {
                await move(job, 'Done', { odometer: number });
                dialog.close();
                await load(); await show();
            } catch (problem) { error.textContent = problem.message; submit.disabled = false; }
        } },
            h('label', { for: 'sfReading' }, car.hours ? 'Hour meter now' : 'Odometer now (' + unit + ')'), reading,
            h('p', { class: 'sf-hint' }, last ? 'Last reading ' + distance(last, car) + '.' : 'No earlier reading.'),
            error, submit));
        reading.focus();
    }

    function newJobDialog(vehicleId = 0, waitingOn = '') {
        const car = h('select', { class: 'sf-input', id: 'sfCar', required: true }, h('option', { value: '' }, 'Choose a vehicle'),
            data.cars.map(c => h('option', { value: c.id }, c.plate + '  ' + c.name)));
        const work = h('input', { class: 'sf-input', id: 'sfWork', maxlength: '150', required: true, autocomplete: 'off', placeholder: 'For example, front brake pads' });
        const about = h('textarea', { class: 'sf-input', id: 'sfNotes', rows: '3', maxlength: '1000', placeholder: 'What the driver said, or what you saw' });
        const priority = h('select', { class: 'sf-input', id: 'sfPriority' },
            [['Critical', 'Rush'], ['Normal', 'Normal'], ['Low', 'When there’s time']].map(([v, t]) => h('option', { value: v, selected: v === 'Normal' }, t)));
        const stuck = h('select', { class: 'sf-input', id: 'sfWaiting' }, h('option', { value: '' }, 'Nothing, ready to work'),
            data.waitingReasons.map(r => h('option', { value: r }, r)));
        const error = h('p', { class: 'sf-error', role: 'alert' });
        const submit = h('button', { type: 'submit', class: 'sf-btn sf-primary sf-wide' }, 'Add job');
        car.value = vehicleId ? String(vehicleId) : '';
        stuck.value = waitingOn;
        openDialog(waitingOn ? 'Found something else' : 'New job', h('form', { onsubmit: async event => {
            event.preventDefault();
            submit.disabled = true;
            try {
                await post('/OnwardFloor/NewJob', { vehicleId: car.value, title: work.value, notes: about.value, priority: priority.value, waiting: stuck.value });
                dialog.close();
                await load(); await show();
                say('Job added.');
            } catch (problem) { error.textContent = problem.message; submit.disabled = false; }
        } },
            h('label', {}, 'Vehicle', car),
            h('p', { class: 'sf-hint' }, 'Not listed? ', h('a', { href: '/Home' }, 'Add it at the service desk'), '.'),
            h('label', {}, 'What needs doing', work),
            h('label', {}, 'Notes (optional)', about),
            h('div', { class: 'sf-two' }, h('label', {}, 'Priority', priority), h('label', {}, 'Waiting on', stuck)),
            error, submit));
        (vehicleId ? work : car).focus();
    }

    el('sfNew').onclick = () => newJobDialog();
    el('sfFind').oninput = renderList;
    root.querySelectorAll('[data-who]').forEach(b => b.onclick = () => {
        mine = b.dataset.who === 'mine';
        root.querySelectorAll('[data-who]').forEach(o => o.setAttribute('aria-pressed', String(o === b)));
        renderList();
    });
    addEventListener('hashchange', show);
    wide.addEventListener('change', show);

    // Other people change the board. Refresh it, but leave the open job alone while someone types.
    const busy = () => dialog.open || (detail.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));
    const refresh = async () => {
        if (document.hidden) return;
        await load();
        const at = route();
        if (at.section === 'jobs' && !busy() && sheet && (at.tab || 'job') === 'job') await openJob(sheet.job.id, 'job');
    };
    setInterval(refresh, 20000);
    document.addEventListener('visibilitychange', refresh);
    load().then(show);
})();
