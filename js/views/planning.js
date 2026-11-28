'use strict';
/* Rendez-vous : fenêtre d'édition partagée */
const Appt = {
  open(a, after) {
    a = Object.assign({ status: 'prevu' }, a);
    const isNew = !a.id;
    const svc = Store.all('services');
    const fields = [
      { n: 'title', l: 'Prestation', req: true, v: a.title, ph: 'Ex. Vidange + filtre', t: 'text' },
      { t: 'html', html: `<span class="small muted">Prestations rapides</span><div class="row" style="gap:6px;margin-top:4px">${svc.slice(0, 8).map(s => `<button type="button" class="btn sm" data-mact="svc" data-id="${s.id}">${U.esc(s.label)}</button>`).join('')}</div>` },
      { n: 'clientId', l: 'Client', t: 'select', raw: UI.clientOpts(a.clientId), half: true, ch: 'client', req: true },
      { n: 'vehicleId', l: 'Véhicule', t: 'select', raw: UI.vehOpts(a.clientId, a.vehicleId), half: true },
      { n: 'date', l: 'Date', t: 'date', v: a.date, req: true, half: true },
      { n: 'employeeId', l: 'Mécanicien', t: 'select', raw: UI.empOpts(a.employeeId), half: true, req: true },
      { n: 'start', l: 'Début', t: 'time', v: a.start, req: true, half: true, step: 900 },
      { n: 'end', l: 'Fin', t: 'time', v: a.end, req: true, half: true, step: 900 },
      { n: 'status', l: 'Statut', t: 'select', opts: Object.entries(REF.appt).map(([k, v]) => [k, v[0]]), v: a.status, half: true },
      { n: 'notes', l: 'Notes', t: 'textarea', v: a.notes },
    ];
    const actions = [];
    if (!isNew) actions.push({ label: 'Supprimer', cls: 'danger', icon: 'trash', onClick: () => { Store.del('appointments', a.id); UI.toast('Rendez-vous supprimé'); App.render(); } });
    if (!isNew && a.workOrderId) actions.push({ label: 'Ouvrir l’OR', icon: 'wrench', onClick: () => App.go('#/or/' + a.workOrderId) });
    actions.push('|', { label: 'Annuler' });
    const save = (m, mkWo) => {
      const v = UI.read(m); if (!v) return false;
      if (U.hm2min(v.end) <= U.hm2min(v.start)) { UI.toast('L’heure de fin doit suivre le début', 'alert'); return false; }
      const lv = D.onLeave(v.employeeId, v.date); if (lv) UI.toast(`${D.empFirst(v.employeeId)} est absent ce jour (${REF.leaveType[lv.type]})`, 'alert');
      Object.assign(a, v); Store.put('appointments', a);
      if (mkWo) {
        const wo = WO.build({ clientId: a.clientId, vehicleId: a.vehicleId, complaint: a.title + (a.notes ? ' — ' + a.notes : ''), plannedDate: a.date, employeeIds: [a.employeeId] });
        const sv = svc.find(s => s.label === a.title); if (sv) wo.tasks.push({ id: U.uid(), label: sv.label, hours: sv.hours, employeeId: a.employeeId, done: false });
        Store.put('workOrders', wo); a.workOrderId = wo.id; Store.put('appointments', a);
        UI.toast(`${wo.number} créé`); App.go('#/or/' + wo.id); return;
      }
      UI.toast(isNew ? 'Rendez-vous créé' : 'Rendez-vous mis à jour');
      after ? after(a) : App.render();
    };
    if (!a.workOrderId) actions.push({ label: 'Enregistrer + créer l’OR', onClick: m => save(m, true) });
    actions.push({ label: isNew ? 'Créer' : 'Enregistrer', cls: 'primary', onClick: m => save(m, false) });
    UI.modal({
      title: isNew ? 'Nouveau rendez-vous' : 'Rendez-vous', body: UI.form(fields), actions, wide: true,
      on: {
        client: (el, e, m) => UI.linkClientVeh(m),
        svc: (el, e, m) => {
          const s = Store.get('services', el.dataset.id); m.querySelector('[name=title]').value = s.label;
          const st = m.querySelector('[name=start]').value || '09:00'; m.querySelector('[name=end]').value = U.min2hm(U.hm2min(st) + Math.max(30, Math.ceil(s.hours * 60 / 15) * 15));
        },
      },
    });
  },
};

App.views.planning = {
  title: 'Planning',
  H0: 7, H1: 19, PX: 54,
  render() {
    const st = App.st('planning');
    st.date = st.date || U.today(); st.mode = st.mode || 'semaine'; st.emp = st.emp || 'all';
    const { H0, H1, PX } = this;
    const today = U.today();
    let cols, title;
    if (st.mode === 'semaine') {
      const ws = U.weekStart(st.date);
      cols = [0, 1, 2, 3, 4, 5].map(i => { const d = U.addDays(ws, i); return { key: d, date: d, head: `<span class="faint">${U.cap(U.date(d, { weekday: 'short' }).replace('.', ''))}</span><span class="d">${+d.slice(8)}</span>`, today: d === today, filter: a => a.date === d && (st.emp === 'all' || a.employeeId === st.emp) }; });
      const we = U.addDays(ws, 5);
      title = `${U.date(ws, { day: 'numeric', month: 'long' })} – ${U.date(we, { day: 'numeric', month: 'long', year: 'numeric' })}`;
    } else {
      const d = st.date;
      cols = D.activeEmps().map(e => { const lv = D.onLeave(e.id, d); return { key: e.id, date: d, emp: e.id, off: lv ? REF.leaveType[lv.type] : (!e.schedule?.[U.dow(d)]?.on ? 'Repos' : ''), head: `<div class="who">${UI.avatar(e, 'sm')}${U.esc(e.firstName)}</div>`, today: false, filter: a => a.date === d && a.employeeId === e.id }; });
      title = U.cap(U.dateFull(d));
    }
    const hours = []; for (let h = H0; h <= H1; h++) hours.push(h);
    const height = (H1 - H0) * PX;
    const all = Store.all('appointments');
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const colHtml = cols.map(c => {
      const evs = all.filter(c.filter).sort(U.by('start'));
      // répartition en couloirs pour les chevauchements
      // groupes d'événements qui se chevauchent, puis couloirs dans chaque groupe
      let group = [], gEnd = -1; const groups = [];
      evs.forEach(ev => { const s = U.hm2min(ev.start); if (s >= gEnd && group.length) { groups.push(group); group = []; } group.push(ev); gEnd = Math.max(gEnd, U.hm2min(ev.end)); });
      if (group.length) groups.push(group);
      const byEmp = st.mode === 'semaine' && st.emp === 'all'; const ae = D.activeEmps().map(e => e.id);
      if (byEmp) evs.forEach(ev => { ev._lane = Math.max(0, ae.indexOf(ev.employeeId)); ev._n = ae.length; }); else groups.forEach(g => { const lanes = []; g.forEach(ev => { let i = lanes.findIndex(end => end <= U.hm2min(ev.start)); if (i < 0) { i = lanes.length; lanes.push(0); } lanes[i] = U.hm2min(ev.end); ev._lane = i; }); g.forEach(ev => ev._n = lanes.length); });
      const inner = evs.map(ev => {
        const s = U.hm2min(ev.start), e = U.hm2min(ev.end); const emp = D.emp(ev.employeeId); const v = D.veh(ev.vehicleId);
        const top = (s - H0 * 60) / 60 * PX, h = Math.max(22, (e - s) / 60 * PX - 2);
        return `<div class="ev ${ev.status === 'termine' ? 'done' : ''}" data-act="ev" data-id="${ev.id}" title="${U.esc(`${ev.title} · ${ev.start}–${ev.end} · ${emp ? emp.firstName : ''} · ${v ? v.plate : ''} ${D.clientName(ev.clientId)}`)}" style="--c:${emp ? emp.color : '#8e8e93'};top:${top}px;height:${h}px;left:calc(${ev._lane * 100 / ev._n}% + 3px);width:calc(${100 / ev._n}% - 6px)"><b>${U.esc(ev.title)}</b><span class="ev-t">${ev.start}–${ev.end}${st.mode === 'semaine' && emp && !byEmp ? ' · ' + U.esc(emp.firstName) : ''}</span>${h > 50 && !byEmp ? `<div class="ev-t">${U.esc(v ? v.plate + ' · ' + v.brand + ' ' + v.model : D.clientName(ev.clientId))}</div>` : ''}</div>`;
      }).join('');
      const nowL = c.date === today && nowMin >= H0 * 60 && nowMin <= H1 * 60 ? `<div class="now-line" style="top:${(nowMin - H0 * 60) / 60 * PX}px"></div>` : '';
      return `<div class="cal-col ${c.off ? 'off' : ''}" data-act="slot" data-date="${c.date}" data-emp="${c.emp || ''}" style="height:${height}px;background-size:100% ${PX}px">${c.off ? `<div class="off-lbl">${U.esc(c.off)}</div>` : ''}${inner}${nowL}</div>`;
    }).join('');
    const tmpl = `56px repeat(${cols.length}, minmax(120px, 1fr))`;
    const legend = D.activeEmps().map(e => `<span><i style="background:${e.color}"></i>${U.esc(e.firstName)}</span>`).join('');
    const dayAppts = all.filter(a => cols.some(c => c.filter(a)));
    const load = D.activeEmps().map(e => { const mins = U.sum(dayAppts.filter(a => a.employeeId === e.id), a => U.hm2min(a.end) - U.hm2min(a.start)); const cap = U.sum(cols.map(c => c.date).filter((d, i, arr) => arr.indexOf(d) === i), d => D.plannedMin(e, d)); return `<div class="hbar"><span class="row" style="gap:8px">${UI.avatar(e, 'sm')}${U.esc(e.firstName)}</span><div class="track"><i style="width:${cap ? Math.min(100, mins / cap * 100) : 0}%;background:${e.color}"></i></div><span class="num small muted">${U.dur(mins * 60000)} / ${U.dur(cap * 60000)}</span></div>`; }).join('');
    return `${UI.head('Planning', U.esc(title), `${UI.btn('', 'prev', '', 'chevL', 'aria-label="Précédent"')}${UI.btn('Aujourd’hui', 'today')}${UI.btn('', 'next', '', 'chevR', 'aria-label="Suivant"')}${UI.btn('Nouveau RDV', 'add', 'primary', 'plus')}`)}
      <div class="toolbar">${UI.seg('mode', [['semaine', 'Semaine'], ['jour', 'Jour · par mécanicien']], st.mode)}
        ${st.mode === 'semaine' ? `<select class="input" style="width:auto" data-change="emp">${UI.opts([['all', 'Tous les mécaniciens'], ...D.activeEmps().map(e => [e.id, e.firstName + ' ' + e.lastName])], st.emp)}</select>` : `<input type="date" class="input" style="width:auto" value="${st.date}" data-change="date">`}
        <div class="legend grow" style="justify-content:flex-end">${legend}</div></div>
      <div class="card flush"><div class="cal-wrap"><div class="cal" style="grid-template-columns:${tmpl}">
        <div class="cal-head"></div>${cols.map(c => `<div class="cal-head ${c.today ? 'today' : ''}" ${st.mode === 'semaine' ? `data-act="day" data-d="${c.date}" style="cursor:pointer"` : ''}>${c.head}</div>`).join('')}
        <div class="cal-hours" style="height:${height}px">${hours.map(h => `<div style="top:${(h - H0) * PX}px">${h}:00</div>`).join('')}</div>${colHtml}
      </div></div></div>
      <div class="grid g2 mt"><div class="card"><div class="card-head"><h3>Charge planifiée ${st.mode === 'semaine' ? 'de la semaine' : 'du jour'}</h3></div>${load}<p class="small faint">Temps de rendez-vous planifié par rapport aux heures de présence prévues (hors congés).</p></div>
      <div class="card"><div class="card-head"><h3>Sans rendez-vous</h3></div>${(() => { const w = Store.all('workOrders').filter(x => ['planifie', 'attente_pieces'].includes(x.status) && !all.some(a => a.workOrderId === x.id)); return w.length ? `<ul class="list">${w.map(x => `<li class="click" data-act="planWo" data-id="${x.id}">${UI.plate(D.veh(x.vehicleId)?.plate)}<div class="l-main"><div class="l-title">${U.esc(x.number)} · ${U.esc(D.vehName(x.vehicleId))}</div><div class="l-sub">${U.esc(x.complaint)}</div></div><span class="btn sm">Planifier</span></li>`).join('')}</ul>` : UI.empty('Tous les OR ouverts sont planifiés', 'check'); })()}</div></div>
      <p class="small faint mt-s">Astuce : cliquez dans une colonne vide pour créer un rendez-vous à cette heure.</p>`;
  },
  actions: {
    mode(el) { App.st().mode = el.dataset.v; App.render(); },
    emp(el) { App.st().emp = el.value; App.render(); },
    date(el) { if (el.value) { App.st().date = el.value; App.render(); } },
    day(el) { const s = App.st(); s.date = el.dataset.d; s.mode = 'jour'; App.render(); },
    prev() { const s = App.st(); s.date = U.addDays(s.date, s.mode === 'semaine' ? -7 : -1); App.render(); },
    next() { const s = App.st(); s.date = U.addDays(s.date, s.mode === 'semaine' ? 7 : 1); App.render(); },
    today() { App.st().date = U.today(); App.render(); },
    add() { const s = App.st(); Appt.open({ date: s.date, start: '09:00', end: '10:00', employeeId: s.emp !== 'all' ? s.emp : '' }); },
    ev(el, e) { e.stopPropagation(); Appt.open(Store.get('appointments', el.dataset.id)); },
    slot(el, e) {
      if (e.target.closest('.ev') || el.classList.contains('off')) return;
      const r = el.getBoundingClientRect(); const v = App.views.planning;
      let m = Math.floor(((e.clientY - r.top) / v.PX * 60 + v.H0 * 60) / 30) * 30;
      m = Math.max(v.H0 * 60, Math.min(m, v.H1 * 60 - 60));
      const s = App.st();
      Appt.open({ date: el.dataset.date, start: U.min2hm(m), end: U.min2hm(m + 60), employeeId: el.dataset.emp || (s.emp !== 'all' ? s.emp : '') });
    },
    planWo(el) { const w = Store.get('workOrders', el.dataset.id); const h = D.woTotals(w).hours || 1; Appt.open({ date: w.plannedDate && w.plannedDate >= U.today() ? w.plannedDate : U.today(), start: '09:00', end: U.min2hm(540 + Math.ceil(h * 4) * 15), clientId: w.clientId, vehicleId: w.vehicleId, employeeId: w.employeeIds?.[0], title: w.complaint, workOrderId: w.id }); },
  },
};
