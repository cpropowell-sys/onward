(() => {
    'use strict';
    const el = id => document.getElementById(id);
    const panel = el('ow-vehicle-preview'), vehicle = el('ow-vehicle'), service = el('ow-service');
    const scenario = el('ow-scenario'), hint = el('ow-service-hint');
    let version = 0, car = '', saved = false;

    function preview() {
        const outcome = scenario.selectedOptions[0], job = service.selectedOptions[0];
        const show = outcome?.value === 'due' && !!job?.value && !!car;
        const timing = job?.dataset.timing;
        el('ow-choice').textContent = job ? [car, job.value, timing].filter(Boolean).join(' · ') : hint.textContent;
        el('ow-pilot-decision').textContent = job?.value ? outcome?.dataset.decision || '' : '';
        el('ow-pilot-explanation').textContent = job?.value ? outcome?.dataset.explanation || '' : job ? hint.textContent : '';
        el('ow-pilot-draft').hidden = !show;
        const draft = el('ow-draft-text');
        draft.textContent = '';
        if (!show) return;

        const why = onwardServices.find(([name]) => name === job.value)?.[1];
        const vehicleName = car === 'Vehicle' ? 'vehicle' : car;
        const intro = 'Hi! A reminder for your ' + vehicleName + ': ' + job.value + '.';
        const when = timing ? 'Service target: ' + timing + '.' : '';
        draft.textContent = [intro, when, why,
            timing ? 'Want to find a time for a visit?' : 'Want to review the timing together?'].filter(Boolean).join('\n');
    }

    function addChoices(label, choices) {
        if (!choices.length) return;
        const group = document.createElement('optgroup');
        group.label = label;
        for (const item of choices) {
            const option = new Option([item.service, item.timing].filter(Boolean).join(' · '), item.service);
            option.dataset.timing = item.timing || '';
            group.append(option);
        }
        service.append(group);
    }

    async function selectVehicle() {
        const selection = ++version;
        const option = vehicle.selectedOptions[0];
        car = option.dataset.car || '';
        saved = !car;
        service.replaceChildren();
        service.disabled = true;
        hint.textContent = 'Loading reminders…';
        preview();
        let jobs = [];
        if (saved) {
            try {
                const token = el('ow-scenario').form.elements.namedItem('__RequestVerificationToken').value;
                const response = await fetch(panel.dataset.url, {
                    method: 'POST', cache: 'no-store', redirect: 'error',
                    body: new URLSearchParams({vehicleId: option.value, __RequestVerificationToken: token})
                });
                if (!response.ok) throw Error();
                const data = await response.json();
                if (selection !== version) return;
                car = data.label;
                jobs = data.choices;
            } catch {
                if (selection !== version) return;
                hint.textContent = 'Couldn’t load this vehicle. Choose another or refresh the planner.';
                preview();
                return;
            }
        }
        if (saved && !jobs.length) {
            const prompt = new Option('Choose a service', '');
            prompt.disabled = true;
            service.append(prompt);
        }
        addChoices('Saved reminders', jobs);
        addChoices('Service templates', onwardServices.map(([service]) => ({ service })));
        service.disabled = false;
        service.selectedIndex = 0;
        if (!saved) service.value = ({'example-civic':'Engine oil change','example-tacoma':'Tire rotation',
            'example-rav4':'Battery and charging test'})[option.value];
        updateService();
    }

    function updateService() {
        hint.textContent = !saved ? 'Example vehicle · service template'
            : !service.value ? 'No saved reminders. Choose a template to preview one.'
            : service.selectedOptions[0]?.parentElement.label === 'Saved reminders'
                ? service.selectedOptions[0]?.dataset.timing
                    ? 'Saved reminder · check the target before following up.'
                    : 'Saved reminder · no service target recorded.'
                : 'Template only · no saved timing used.';
        preview();
    }

    panel.hidden = false;
    vehicle.addEventListener('change', selectVehicle);
    service.addEventListener('change', updateService);
    scenario.addEventListener('change', preview);
    window.addEventListener('pageshow', event => { if (event.persisted) selectVehicle(); });
    selectVehicle();
})();
