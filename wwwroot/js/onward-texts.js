// Driver conversations: one thread component, used on a job and in the Texts list.
(() => {
    const root = document.getElementById('sf');
    if (!root) return;

    // All text goes through textContent, so messages and names are never parsed as HTML.
    function h(tag, props = {}, ...children) {
        const node = document.createElement(tag);
        for (const [key, value] of Object.entries(props)) {
            if (value === null || value === undefined || value === false) continue;
            if (key === 'class') node.className = value;
            else if (key.startsWith('on')) node[key] = value;
            else node.setAttribute(key, value === true ? '' : value);
        }
        node.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
        return node;
    }
    const button = (text, onclick, cls = '', props = {}) => h('button', { type: 'button', class: 'sf-btn ' + cls, onclick, ...props }, text);
    const icon = name => h('i', { class: 'bi bi-' + name, 'aria-hidden': 'true' });
    const token = () => root.querySelector('input[name=__RequestVerificationToken]')?.value || '';

    async function request(url, body) {
        const response = await fetch(url, body
            ? { method: 'POST', body, headers: { RequestVerificationToken: token() } }
            : { cache: 'no-store' });
        if (!response.ok || !(response.headers.get('content-type') || '').includes('json'))
            throw Error('Couldn’t reach the shop server. Reload the page and try again.');
        const result = await response.json();
        if (result && result.success === false) {
            const error = Error(result.message || 'That didn’t save.');
            error.result = result;
            throw error;
        }
        return result;
    }
    const post = (url, values) => request(url, new URLSearchParams(values));

    function when(iso) {
        const date = new Date(iso), now = new Date();
        return date.toDateString() === now.toDateString()
            ? date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
            : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }

    function newId() {
        if (crypto.randomUUID) return crypto.randomUUID();
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
        const hex = [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }

    const statusText = {
        pending: 'Sending…', sending: 'Sending…', accepted: 'Queued', scheduled: 'Scheduled', queued: 'Queued',
        sent: 'Sent', delivered: 'Delivered', read: 'Read', undelivered: 'Not delivered', failed: 'Not sent',
        canceled: 'Cancelled', unconfirmed: 'Not confirmed. Check before sending again.'
    };

    // Drafts survive switching tabs. The request id stays with a draft until the server has
    // recorded it, so a double tap or a dropped connection can't text the driver twice.
    const drafts = new Map();

    function quickReplies(info) {
        const name = info.contact.name.split(' ')[0], car = info.car || 'car';
        return [
            ['Car is ready', `Hi ${name}, your ${car} is ready for pickup.`],
            ['Need your OK', `Hi ${name}, we found something on your ${car}: [what we found]. OK to go ahead? Reply YES or NO.`],
            ['Waiting on a part', `Hi ${name}, your ${car} is waiting on a part. We’ll text you when it’s in.`],
            ['Still working', `Hi ${name}, we’re still working on your ${car}. We’ll text you when it’s ready.`]
        ];
    }

    // source: { vehicleId } or { threadId }
    function conversation(host, source, changed = () => {}) {
        let info = null, alive = true, shape = '', editing = false;
        const url = () => source.vehicleId
            ? '/OnwardText/ForVehicle?vehicleId=' + encodeURIComponent(source.vehicleId)
            : '/OnwardText/Thread?id=' + encodeURIComponent(source.threadId);
        const log = h('div', { class: 'sf-log', role: 'log', 'aria-label': 'Messages' });
        const error = h('p', { class: 'sf-error', role: 'alert' });

        function bubble(m) {
            const bad = ['failed', 'undelivered', 'unconfirmed'].includes(m.status);
            return h('div', { class: 'sf-msg ' + (m.inbound ? 'sf-in' : 'sf-out') + (bad ? ' sf-bad' : '') },
                h('p', {}, m.body),
                h('span', {}, m.inbound ? when(m.at) : [when(m.at), m.by, statusText[m.status] || m.status].filter(Boolean).join(', ')),
                m.problem && h('span', { class: 'sf-problem' }, m.problem));
        }

        function fillLog() {
            const bottom = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
            const count = log.childElementCount;
            log.replaceChildren(...(info.messages.length
                ? info.messages.map(bubble)
                : [h('p', { class: 'sf-empty' }, 'No texts yet.')]));
            if (bottom || count !== log.childElementCount) log.scrollTop = log.scrollHeight;
        }

        function consentForm() {
            const name = h('input', { class: 'sf-input', maxlength: '40', autocomplete: 'off', required: true });
            const phone = h('input', { class: 'sf-input', type: 'tel', inputmode: 'tel', autocomplete: 'off', placeholder: '(555) 555-0123', required: true });
            const how = h('select', { class: 'sf-input', required: true },
                h('option', { value: '' }, 'Choose how they agreed'),
                ['Asked in person', 'Asked by phone', 'Signed work order', 'Driver texted the shop'].map(x => h('option', { value: x }, x)));
            const agreed = h('input', { type: 'checkbox', required: true });
            if (info.contact) { name.value = info.contact.name; phone.value = info.contact.phone; }
            const save = h('button', { type: 'submit', class: 'sf-btn sf-primary sf-wide' }, 'Save driver');
            return h('form', { class: 'sf-consent', onsubmit: async event => {
                event.preventDefault();
                save.disabled = true;
                try {
                    await post('/OnwardText/SaveContact', { vehicleId: info.vehicleId, name: name.value, phone: phone.value, how: how.value, agreed: agreed.checked });
                    editing = false; shape = '';
                    await refresh();
                    changed();
                } catch (problem) { error.textContent = problem.message; save.disabled = false; }
            } },
                h('h3', {}, info.contact ? 'Change the driver’s number' : 'Who should we text?'),
                h('label', {}, 'Driver’s name', name),
                h('label', {}, 'Mobile number', phone),
                h('label', {}, 'How did they agree?', how),
                h('label', { class: 'sf-check' }, agreed, h('span', {}, 'They agreed to get texts from the shop about this vehicle.')),
                error, save,
                info.contact && button('Cancel', () => { editing = false; shape = ''; paint(); }, 'sf-wide'));
        }

        function composer() {
            const key = info.vehicleId;
            const draft = drafts.get(key) || { text: '', id: newId() };
            drafts.set(key, draft);
            const box = h('textarea', { class: 'sf-input', rows: '2', maxlength: String(info.max), 'aria-label': 'Message to ' + info.contact.name, placeholder: 'Text ' + info.contact.name.split(' ')[0] });
            box.value = draft.text;
            const preview = h('p', { class: 'sf-preview' });
            const send = h('button', { type: 'submit', class: 'sf-btn sf-primary sf-send' }, icon('send-fill'), ' Send');
            const update = () => {
                draft.text = box.value;
                send.disabled = !info.ready || !box.value.trim();
                preview.textContent = !info.ready ? '' : info.first
                    ? `First text to this number. It starts “${info.shop}:” and ends “${info.stopLine}”`
                    : `Starts with “${info.shop}:”`;
            };
            box.oninput = update;
            update();
            return h('form', { class: 'sf-composer', onsubmit: async event => {
                event.preventDefault();
                if (send.disabled) return;
                send.disabled = true; error.textContent = '';
                try {
                    await post('/OnwardText/Send', { vehicleId: info.vehicleId, body: draft.text, requestId: draft.id });
                    drafts.delete(key);
                    shape = '';
                    await refresh();
                } catch (problem) {
                    // Recorded means Twilio was asked. Keep the words, but it is now a new message.
                    if (problem.result?.recorded) draft.id = newId();
                    await refresh();
                    error.textContent = problem.message;
                    update();
                }
                changed();
            } },
                h('div', { class: 'sf-quick', role: 'group', 'aria-label': 'Quick messages' },
                    quickReplies(info).map(([label, text]) => button(label, () => {
                        box.value = text; update(); box.focus();
                        const at = text.indexOf('[');
                        if (at >= 0) box.setSelectionRange(at, text.indexOf(']') + 1);
                    }, 'sf-chip'))),
                preview, error,
                h('div', { class: 'sf-send-row' }, box, send));
        }

        function paint() {
            const head = info.contact && h('div', { class: 'sf-who' },
                h('div', {}, h('strong', {}, info.contact.name), h('span', {}, info.contact.phone)),
                h('a', { class: 'sf-btn', href: 'tel:' + info.contact.phone.replace(/[^\d+]/g, '') }, icon('telephone'), ' Call'),
                info.canEdit && h('details', { class: 'sf-more' },
                    h('summary', { class: 'sf-iconbtn', 'aria-label': 'Driver options' }, icon('three-dots')),
                    h('div', {},
                        h('p', {}, info.contact.consent),
                        button('Change number', () => { editing = true; shape = ''; paint(); }),
                        !info.optedOut && button('Stop texting this number', async () => {
                            if (!confirm('Stop texting this number? Only the driver can turn texts back on, by replying START.')) return;
                            try { await post('/OnwardText/OptOut', { vehicleId: info.vehicleId }); shape = ''; await refresh(); } catch (problem) { error.textContent = problem.message; }
                        }),
                        button('Remove from this vehicle', async () => {
                            if (!confirm('Remove this driver from the vehicle? Past messages are kept.')) return;
                            try { await post('/OnwardText/RemoveContact', { vehicleId: info.vehicleId }); shape = ''; await refresh(); changed(); } catch (problem) { error.textContent = problem.message; }
                        }))));
            const needsContact = !info.contact && info.canEdit;
            host.replaceChildren(h('div', { class: 'sf-chat' }, [
                head,
                !info.ready && h('p', { class: 'sf-note sf-warn' }, 'Texting isn’t set up yet, so nothing can be sent. The Texts tab lists what’s missing.'),
                info.optedOut && h('p', { class: 'sf-note sf-warn' }, 'This number opted out. To get texts again the driver has to reply START.'),
                editing || needsContact ? consentForm() : log,
                !editing && !needsContact && info.canSend && !info.optedOut ? composer() : null,
                !editing && !needsContact && !(info.canSend && !info.optedOut) ? error : null,
                !info.contact && !info.canEdit ? h('p', { class: 'sf-empty' }, 'No driver is linked to this conversation.') : null
            ].filter(Boolean)));
            if (!editing && !needsContact) { fillLog(); log.scrollTop = log.scrollHeight; }
        }

        async function refresh() {
            if (!alive) return;
            try {
                const next = await request(url());
                if (!alive) return;
                info = next;
                if (!source.vehicleId && info.vehicleId) source = { threadId: info.threadId };
                // Rebuild only when the setup changes, so typing is never interrupted.
                const nextShape = JSON.stringify([info.contact, info.optedOut, info.ready, info.canSend, info.first]);
                if (nextShape !== shape) { shape = nextShape; paint(); }
                else if (log.isConnected) fillLog();
                if (info.threadId && info.unread) {
                    await post('/OnwardText/MarkRead', { id: info.threadId });
                    changed();
                }
            } catch (problem) {
                if (!shape) host.replaceChildren(problem.result?.signIn ? signInNotice() : h('p', { class: 'sf-note sf-warn' }, problem.message));
                else error.textContent = problem.message;
            }
        }

        host.replaceChildren(h('p', { class: 'sf-empty' }, 'Loading messages…'));
        refresh();
        const timer = setInterval(() => { if (!document.hidden && !editing) refresh(); }, 7000);
        return { stop() { alive = false; clearInterval(timer); } };
    }

    function signInNotice() {
        return h('div', { class: 'sf-note sf-warn' },
            h('strong', {}, 'Texting needs sign-in'),
            h('p', {}, 'Without it, anyone with this web address could read drivers’ numbers and text them from your shop.'),
            h('p', {}, 'Go to Settings, then Admin, and choose Enable Authentication.'),
            h('a', { class: 'sf-btn', href: '/Home' }, 'Open settings'));
    }

    window.OnwardShop = { h, button, icon, request, post, when, conversation, signInNotice };
})();
