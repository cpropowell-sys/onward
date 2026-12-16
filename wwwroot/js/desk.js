function initOnwardDesk() {
    const desk = document.getElementById('desk');
    if (!desk) return;
    const gallery = document.getElementById('garageContainer');
    const view = desk.querySelector('#deskView');
    if (view) view.onclick = () => {
        const photos = gallery.hidden;
        gallery.hidden = !photos;
        desk.querySelector('#deskQueue').hidden = photos;
        view.setAttribute('aria-pressed', String(photos));
        view.textContent = photos ? 'Service queue' : 'Photo view';
        if (photos) gallery.querySelectorAll('[data-desk-src]').forEach(img => {
            if (img.dataset.deskSrc) img.src = img.dataset.deskSrc;
            img.removeAttribute('data-desk-src');
        });
    };
    const search = desk.querySelector('#deskSearch');
    if (!search) return;
    const filters = desk.querySelectorAll('[data-filter]');
    const normalize = value => value.toLowerCase().replace(/[\s-]+/g, '');
    const jobs = Array.from(desk.querySelectorAll('.desk-job'), row => ({
        row, key: normalize(row.dataset.find), priority: row.dataset.priority
    }));
    let priority = 'all';
    function update() {
        const query = normalize(search.value);
        const cars = new Set();
        let reminders = 0;
        for (const job of jobs) {
            const match = (priority === 'all' || priority === job.priority) && job.key.includes(query);
            job.row.hidden = !match;
            if (match) {
                cars.add(job.row.dataset.vehicle);
                if (job.priority !== '3') reminders++;
            }
        }
        filters.forEach(btn => btn.setAttribute('aria-pressed', String(priority === btn.dataset.filter)));
        desk.querySelector('#deskCount').textContent = cars.size + (cars.size === 1 ? ' vehicle' : ' vehicles') + ' · ' + reminders + (reminders === 1 ? ' reminder' : ' reminders');
        desk.querySelector('#deskEmpty').hidden = cars.size > 0;
    }
    filters.forEach(btn => btn.onclick = () => { priority = btn.dataset.filter; update(); });
    search.oninput = update;
    desk.querySelector('#deskEmpty button').onclick = () => { search.value = ''; priority = 'all'; update(); search.focus(); };
    update();
}
