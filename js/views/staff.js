'use strict';
/* ---------- Feuilles de temps ---------- */
App.views.pointages = {
  title: 'Feuilles de temps',
  render() {
    const st = App.st('pointages'); st.week = st.week || U.weekStart(U.today()); st.emp = st.emp || 'equipe';
    const days = [0, 1, 2, 3, 4, 5, 6].map(i => U.addDays(st.week, i)); const we = days[6];
    const nav = `${UI.btn('', 'prev', '', 'chevL', 'aria-label="Semaine précédente"')}${UI.btn('Cette semaine', 'now')}${UI.btn('', 'next', '', 'chevR', 'aria-label="Semaine suivante"')}${UI.btn('Export CSV', 'csv', '', 'download')}${UI.btn('Pointage manuel', 'add', 'primary', 'plus')}`;
    const head = UI.head('Feuilles de temps', `Semaine du ${U.date(st.week, { day: 'numeric', month: 'long' })} au ${U.date(we, { day: 'numeric', month: 'long', year: 'numeric' })}`, nav);
    const sel = UI.seg('emp', [['equipe', 'Équipe'], ...D.activeEmps().map(e => [e.id, e.firstName])], st.emp);
    const expl = `<p class="small faint mt-s"><b>Présence</b> = temps pointé moins les pauses. <b>Productif</b> = temps pointé sur des tâches d’OR. <b>Vendu</b> = temps barème des tâches terminées (ce qui est facturé au client). <b>Occupation</b> = productif / présence. <b>Efficience</b> = vendu / productif : au-dessus de 100 %, le mécanicien va plus vite que le barème.</p>`;
    if (st.emp === 'equipe') {
      const rows = D.activeEmps().map(e => { const s = D.stats(e.id, st.week, we); const plan = U.sum(days, d => D.plannedMin(e, d)) * 60000; return { e, s, plan }; });
      const tbl = UI.table([
        { h: 'Mécanicien', f: r => `<span class="row" style="gap:8px">${UI.avatar(r.e, 'sm')}${U.esc(r.e.firstName + ' ' + r.e.lastName)}</span>` },
        { h: 'Prévu', cls: 'right', f: r => `<span class="num">${U.dur(r.plan)}</span>` },
        { h: 'Présence', cls: 'right', f: r => `<span class="num">${U.dur(r.s.presence)}</span>` },
        { h: 'Écart', cls: 'right', f: r => { const d = r.s.presence - r.plan; return `<span class="num ${d > 0 ? 'orange' : d < -1800000 ? 'red' : ''}">${d >= 0 ? '+' : '−'}${U.dur(Math.abs(d))}</span>`; } },
        { h: 'Productif', cls: 'right', f: r => `<span class="num">${U.dur(r.s.productive)}</span>` },
        { h: 'Indirect', cls: 'right', f: r => `<span class="num">${U.dur(r.s.indirect)}</span>` },
        { h: 'Vendu', cls: 'right', f: r => `<span class="num">${U.num(r.s.sold / 3600000, 1)} h</span>` },
        { h: 'Occupation', cls: 'right', f: r => `<span class="num">${U.pct(r.s.occupation)}</span>` },
        { h: 'Efficience', cls: 'right', f: r => `<span class="num bold ${r.s.efficiency >= 1 ? 'green' : r.s.efficiency < .8 ? 'red' : ''}">${U.pct(r.s.efficiency)}</span>` },
      ], rows, { stack: true, row: r => `class="click" data-act="pick" data-id="${r.e.id}"` });
      const tot = { p: U.sum(rows, r => r.s.presence), pr: U.sum(rows, r => r.s.productive), so: U.sum(rows, r => r.s.sold) };
      return `${head}<div class="toolbar">${sel}</div>
        <div class="grid g4">${UI.kpi('Présence équipe', U.hrs(tot.p), '', 'clock')}${UI.kpi('Heures productives', U.hrs(tot.pr), U.pct(tot.pr / tot.p) + ' d’occupation', 'wrench')}${UI.kpi('Heures vendues', U.hrs(tot.so), U.money0(tot.so / 3600000 * D.rate()) + ' de MO HT', 'euro')}${UI.kpi('Efficience atelier', U.pct(tot.so / tot.pr), 'Vendu / productif', 'chart')}</div>
        <div class="card flush mt">${tbl}</div>${expl}`;
    }
    const e = D.emp(st.emp);
    const rows = days.map(d => ({ d, s: D.stats(e.id, d, d), plan: D.plannedMin(e, d) * 60000, lv: D.onLeave(e.id, d) }));
    const tbl = UI.table([
      { h: 'Jour', f: r => `<b>${U.cap(U.date(r.d, { weekday: 'long' }))}</b> <span class="muted">${U.date(r.d, { day: 'numeric', month: 'short' })}</span>${r.lv ? ` <span class="pill purple">${REF.leaveType[r.lv.type]}</span>` : ''}` },
      { h: 'Arrivée', f: r => `<span class="num">${r.s.first ? U.time(r.s.first) : '—'}</span>` },
      { h: 'Départ', f: r => `<span class="num">${r.s.last ? U.time(r.s.last) : r.s.first ? 'présent' : '—'}</span>` },
      { h: 'Pauses', cls: 'right', f: r => `<span class="num">${r.s.pause ? U.dur(r.s.pause) : '—'}</span>` },
      { h: 'Prévu', cls: 'right', f: r => `<span class="num">${r.plan ? U.dur(r.plan) : '—'}</span>` },
      { h: 'Présence', cls: 'right', f: r => `<span class="num">${r.s.presence ? U.dur(r.s.presence) : '—'}</span>` },
      { h: 'Productif', cls: 'right', f: r => `<span class="num">${r.s.productive ? U.dur(r.s.productive) : '—'}</span>` },
      { h: 'Vendu', cls: 'right', f: r => `<span class="num">${r.s.sold ? U.num(r.s.sold / 3600000, 1) + ' h' : '—'}</span>` },
      { h: 'Efficience', cls: 'right', f: r => `<span class="num ${r.s.efficiency >= 1 ? 'green' : r.s.efficiency < .8 ? 'red' : ''}">${U.pct(r.s.efficiency)}</span>` },
    ], rows, { stack: true });
    const W = D.stats(e.id, st.week, we); const plan = U.sum(rows, r => r.plan);
    const entries = W.entries.slice().sort((a, b) => a.start - b.start);
    const detail = UI.table([
      { h: 'Date', f: x => U.date(U.tsIso(x.start), { weekday: 'short', day: 'numeric', month: 'short' }) },
      { h: 'Type', f: x => x.type === 'presence' ? '<span class="pill teal">Présence</span>' : x.type === 'pause' ? '<span class="pill orange">Pause</span>' : x.indirect ? '<span class="pill">Indirect</span>' : '<span class="pill blue">Travail</span>' },
      { h: 'Détail', f: x => x.type === 'job' ? U.esc(D.jobLabel(x)) : '' },
      { h: 'Horaires', f: x => `<span class="num">${U.time(x.start)} – ${x.end ? U.time(x.end) : '…'}</span>` },
      { h: 'Durée', cls: 'right', f: x => `<span class="num">${U.dur(D.entryDur(x))}</span>` },
      { h: '', cls: 'actions', f: x => `<button class="icon-btn" data-act="edit" data-id="${x.id}" aria-label="Modifier">${ic('edit')}</button>` },
    ], entries, { stack: true, empty: 'Aucun pointage cette semaine' });
    return `${head}<div class="toolbar">${sel}</div>
      <div class="grid g4">${UI.kpi('Présence', U.hrs(W.presence), `Prévu ${U.hrs(plan)} · ${W.presence - plan >= 0 ? '+' : '−'}${U.dur(Math.abs(W.presence - plan))}`, 'clock')}${UI.kpi('Productif', U.hrs(W.productive), U.pct(W.occupation) + ' d’occupation', 'wrench')}${UI.kpi('Vendu', U.num(W.sold / 3600000, 1) + ' h', U.money0(W.sold / 3600000 * D.rate()) + ' HT', 'euro')}${UI.kpi('Efficience', U.pct(W.efficiency), `Coût MO ${U.money0(W.presence / 3600000 * (e.hourlyCost || 0) * 1.45)} chargé`, 'chart')}</div>
      <div class="card flush mt">${tbl}</div>
      <div class="card flush mt"><div class="card-head"><h3>Détail des pointages</h3></div>${detail}</div>${expl}`;
  },
  entryForm(x) {
    const ors = Store.all('workOrders').filter(w => w.status !== 'annule');
    const taskOpts = ors.flatMap(w => w.tasks.map(t => [`${w.id}|${t.id}`, `${w.number} · ${t.label} (${D.vehName(w.vehicleId)})`]));
    const cur = x.workOrderId ? `${x.workOrderId}|${x.taskId}` : x.indirect ? 'ind|' + (x.note || '') : '';
    return [
      { n: 'employeeId', l: 'Employé', t: 'select', raw: UI.empOpts(x.employeeId), req: true, half: true },
      { n: 'type', l: 'Type', t: 'select', opts: [['presence', 'Présence (arrivée → départ)'], ['pause', 'Pause'], ['job', 'Travail / tâche']], v: x.type || 'presence', half: true },
      { n: 'date', l: 'Date', t: 'date', v: x.start ? U.tsIso(x.start) : U.today(), req: true, half: true },
      { n: 'start', l: 'Début', t: 'time', v: x.start ? U.tsHm(x.start) : '08:00', req: true, half: true },
      { n: 'end', l: 'Fin (vide = en cours)', t: 'time', v: x.end ? U.tsHm(x.end) : '', half: true },
      { n: 'task', l: 'Tâche (si type travail)', t: 'select', raw: UI.opts([...REF.indirect.map(l => ['ind|' + l, 'Indirect · ' + l]), ...taskOpts], cur, '—') },
    ];
  },
  saveEntry(x, v) {
    x.employeeId = v.employeeId; x.type = v.type; x.start = U.at(v.date, v.start); x.end = v.end ? U.at(v.date, v.end) : null;
    if (x.end && x.end <= x.start) { UI.toast('La fin doit suivre le début', 'alert'); return false; }
    delete x.workOrderId; delete x.taskId; delete x.indirect; delete x.note;
    if (v.type === 'job' && v.task) { const [a, b] = v.task.split('|'); if (a === 'ind') { x.indirect = true; x.note = b; } else { x.workOrderId = a; x.taskId = b; } }
    x.manual = true;
    if (!Store.get('timeEntries', x.id)) Store.all('timeEntries').push(x);
    Store.save(); App.render(); UI.toast('Pointage enregistré');
  },
  actions: {
    emp(el) { App.st().emp = el.dataset.v; App.render(); },
    pick(el) { App.st().emp = el.dataset.id; App.render(); },
    prev() { const s = App.st(); s.week = U.addDays(s.week, -7); App.render(); },
    next() { const s = App.st(); s.week = U.addDays(s.week, 7); App.render(); },
    now() { App.st().week = U.weekStart(U.today()); App.render(); },
    add() { const s = App.st(); const v = App.views.pointages; const x = { id: U.uid(), employeeId: s.emp !== 'equipe' ? s.emp : '' }; UI.modal({ title: 'Pointage manuel', body: UI.form(v.entryForm(x)), actions: [{ label: 'Annuler' }, { label: 'Ajouter', cls: 'primary', onClick: m => { const f = UI.read(m); if (!f) return false; return v.saveEntry(x, f); } }] }); },
    edit(el) { const v = App.views.pointages; const x = Store.get('timeEntries', el.dataset.id); UI.modal({ title: 'Modifier le pointage', body: UI.form(v.entryForm(x)), actions: [{ label: 'Supprimer', cls: 'danger', onClick: () => { Store.del('timeEntries', x.id); App.render(); } }, '|', { label: 'Annuler' }, { label: 'Enregistrer', cls: 'primary', onClick: m => { const f = UI.read(m); if (!f) return false; return v.saveEntry(x, f); } }] }); },
    csv() {
      const s = App.st(); const we = U.addDays(s.week, 6);
      const rows = [['Employé', 'Date', 'Type', 'Détail', 'Début', 'Fin', 'Durée (h)']];
      Store.all('timeEntries').filter(x => U.tsIso(x.start) >= s.week && U.tsIso(x.start) <= we && (s.emp === 'equipe' || x.employeeId === s.emp)).sort((a, b) => a.start - b.start)
        .forEach(x => rows.push([D.empName(x.employeeId), U.date(U.tsIso(x.start)), x.type, x.type === 'job' ? D.jobLabel(x) : '', U.time(x.start), x.end ? U.time(x.end) : '', U.num(D.entryDur(x) / 3600000, 2)]));
      U.download(`pointages-${s.week}.csv`, '﻿' + U.csv(rows), 'text/csv'); UI.toast('Export CSV généré');
    },
  },
};

/* ---------- Personnel ---------- */
const DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
App.views.personnel = {
  title: 'Personnel',
  render() {
    const st = App.st('personnel'); st.tab = st.tab || 'equipe';
    const pending = Store.all('leaves').filter(l => l.status === 'demande').length;
    const tabs = UI.seg('tab', [['equipe', 'Équipe'], ['edt', 'Emploi du temps'], ['conges', 'Congés & absences', pending || null]], st.tab);
    let body = '';
    if (st.tab === 'equipe') {
      const year = U.today().slice(0, 4);
      body = `<div class="grid g3">${Store.all('employees').map(e => { const w = D.stats(e.id, U.addDays(U.today(), -30), U.today()); const taken = D.cpTaken(e.id, year); return `<div class="card">
        <div class="tc-top">${UI.avatar(e, 'lg')}<div class="grow"><div class="tc-name">${U.esc(e.firstName)} ${U.esc(e.lastName)}</div><div class="small muted">${U.esc(e.role)}${e.active === false ? ' · inactif' : ''}</div></div><button class="icon-btn" data-act="editEmp" data-id="${e.id}" aria-label="Modifier">${ic('edit')}</button></div>
        <dl class="info-grid mt-s small"><dt>Téléphone</dt><dd>${U.esc(e.phone)}</dd><dt>E-mail</dt><dd>${U.esc(e.email)}</dd><dt>Contrat</dt><dd>${e.weeklyHours} h / semaine</dd><dt>Entrée</dt><dd>${U.date(e.hireDate)} · ${Math.floor(U.days(e.hireDate, U.today()) / 365)} ans</dd><dt>Coût horaire</dt><dd>${U.money(e.hourlyCost)} brut</dd><dt>Congés payés</dt><dd>${U.num(e.cpBalance - taken, 1)} j restants <span class="faint">/ ${e.cpBalance}</span></dd><dt>Efficience 30 j</dt><dd><b>${U.pct(w.efficiency)}</b> · occupation ${U.pct(w.occupation)}</dd></dl>
        <div class="mt-s">${(e.skills || []).map(s => `<span class="tag">${U.esc(s)}</span>`).join('')}</div></div>`; }).join('')}</div>`;
    } else if (st.tab === 'edt') {
      st.week = st.week || U.weekStart(U.today());
      const days = [0, 1, 2, 3, 4, 5, 6].map(i => U.addDays(st.week, i));
      body = `<div class="toolbar">${UI.btn('', 'wprev', '', 'chevL', 'aria-label="Précédente"')}<b>Semaine du ${U.date(st.week, { day: 'numeric', month: 'long' })}</b>${UI.btn('', 'wnext', '', 'chevR', 'aria-label="Suivante"')}</div>
        <div class="card flush"><div class="table-wrap"><table class="t"><thead><tr><th>Employé</th>${days.map(d => `<th class="center">${DAYS[U.dow(d)].slice(0, 3)} ${+d.slice(8)}</th>`).join('')}<th class="right">Total</th><th></th></tr></thead><tbody>
        ${D.activeEmps().map(e => `<tr><td><span class="row" style="gap:8px">${UI.avatar(e, 'sm')}${U.esc(e.firstName)}</span></td>${days.map(d => { const lv = D.onLeave(e.id, d); const s = e.schedule[U.dow(d)]; if (lv) return `<td class="center"><span class="pill purple nodot">${U.esc(REF.leaveType[lv.type])}</span></td>`; return `<td class="center small">${s.on ? `<span class="num">${s.start}–${s.end}</span>${s.pause ? `<div class="faint">pause ${s.pause} min</div>` : ''}` : '<span class="faint">Repos</span>'}</td>`; }).join('')}<td class="right num bold">${U.dur(U.sum(days, d => D.plannedMin(e, d)) * 60000)}</td><td class="actions"><button class="btn sm" data-act="sched" data-id="${e.id}">Horaires</button></td></tr>`).join('')}
        </tbody></table></div></div>
        <div class="card mt"><div class="card-head"><h3>Couverture de l’atelier</h3></div>${days.slice(0, 6).map(d => { const n = D.activeEmps().filter(e => D.plannedMin(e, d) > 0).length; return `<div class="hbar"><span>${DAYS[U.dow(d)]}</span><div class="track"><i style="width:${n / D.activeEmps().length * 100}%;background:${n < 2 ? 'var(--orange)' : 'var(--s1)'}"></i></div><span class="num small ${n < 2 ? 'orange' : 'muted'}">${n} / ${D.activeEmps().length} mécaniciens</span></div>`; }).join('')}</div>`;
    } else {
      const ls = Store.all('leaves').slice().sort((a, b) => b.start.localeCompare(a.start));
      const year = U.today().slice(0, 4);
      body = `<div class="grid g3">${D.activeEmps().map(e => { const t = D.cpTaken(e.id, year); return `<div class="card kpi"><div class="k-label">${UI.avatar(e, 'sm')} ${U.esc(e.firstName)} · congés payés ${year}</div><div class="k-val">${U.num(e.cpBalance - t, 1)} j</div><div class="k-sub">${t} pris sur ${e.cpBalance} acquis</div><div class="progress" style="margin-top:6px"><i style="width:${Math.min(100, t / e.cpBalance * 100)}%;background:${e.color}"></i></div></div>`; }).join('')}</div>
        <div class="card flush mt"><div class="card-head"><h3>Demandes</h3>${UI.btn('Nouvelle absence', 'newLeave', 'primary sm', 'plus')}</div>${UI.table([
          { h: 'Employé', f: l => `<span class="row" style="gap:8px">${UI.avatar(D.emp(l.employeeId), 'sm')}${U.esc(D.empName(l.employeeId))}</span>` },
          { h: 'Type', f: l => U.esc(REF.leaveType[l.type]) },
          { h: 'Période', f: l => `${U.date(l.start)} → ${U.date(l.end)}` },
          { h: 'Jours ouvrés', cls: 'right', f: l => `<span class="num">${D.leaveDays(l)}</span>` },
          { h: 'Motif', f: l => `<span class="small muted">${U.esc(l.note)}</span>` },
          { h: 'Statut', f: l => UI.pill(REF.leave, l.status) },
          { h: '', cls: 'actions', f: l => `${l.status === 'demande' ? `<button class="btn sm success" data-act="lv" data-s="valide" data-id="${l.id}">Valider</button> <button class="btn sm danger" data-act="lv" data-s="refuse" data-id="${l.id}">Refuser</button>` : ''} <button class="icon-btn" data-act="editLeave" data-id="${l.id}" aria-label="Modifier">${ic('edit')}</button>` },
        ], ls, { stack: true, empty: 'Aucune absence' })}</div>`;
    }
    return `${UI.head('Personnel', `${D.activeEmps().length} membres actifs · ${U.esc(Store.data.settings.garage.name)}`, UI.btn('Ajouter un employé', 'newEmp', 'primary', 'plus'))}<div class="toolbar">${tabs}</div>${body}`;
  },
  empFields: e => [
    { n: 'firstName', l: 'Prénom', v: e.firstName, req: true, half: true }, { n: 'lastName', l: 'Nom', v: e.lastName, req: true, half: true },
    { n: 'role', l: 'Poste', t: 'select', opts: REF.roles, v: e.role, half: true }, { n: 'color', l: 'Couleur planning', t: 'color', v: e.color || REF.colors[Store.all('employees').length % REF.colors.length], half: true },
    { n: 'phone', l: 'Téléphone', v: e.phone, half: true }, { n: 'email', l: 'E-mail', t: 'email', v: e.email, half: true },
    { n: 'hireDate', l: 'Date d’entrée', t: 'date', v: e.hireDate, half: true }, { n: 'weeklyHours', l: 'Heures contrat / semaine', t: 'number', v: e.weeklyHours ?? 35, half: true },
    { n: 'hourlyCost', l: 'Taux horaire brut (€)', t: 'number', step: '0.01', v: e.hourlyCost, half: true }, { n: 'cpBalance', l: 'Congés payés acquis (j)', t: 'number', step: '0.5', v: e.cpBalance ?? 25, half: true },
    { n: 'skillsTxt', l: 'Compétences (séparées par des virgules)', v: (e.skills || []).join(', ') },
    { n: 'pin', l: 'Code pointeuse (4 chiffres, optionnel)', v: e.pin, half: true, ph: '••••' }, { n: 'active', l: 'Employé actif', t: 'check', v: e.active !== false, half: true },
  ],
  actions: {
    newEmp() { const e = { schedule: DAYS.map((d, i) => ({ on: i < 5, start: '08:00', end: '17:00', pause: 60 })) }; App.views.personnel.saveEmp(e); },
    editEmp(el) { App.views.personnel.saveEmp(D.emp(el.dataset.id)); },
    sched(el) {
      const e = D.emp(el.dataset.id);
      UI.modal({ title: `Horaires de ${e.firstName}`, wide: true, body: `<div class="table-wrap"><table class="t"><thead><tr><th>Jour</th><th>Travaillé</th><th>Début</th><th>Fin</th><th>Pause (min)</th></tr></thead><tbody>${e.schedule.map((s, i) => `<tr><td>${DAYS[i]}</td><td><input type="checkbox" data-i="${i}" data-k="on" ${s.on ? 'checked' : ''} aria-label="Travaillé"></td><td><input class="input" type="time" data-i="${i}" data-k="start" value="${s.start}"></td><td><input class="input" type="time" data-i="${i}" data-k="end" value="${s.end}"></td><td><input class="input" type="number" style="width:90px" data-i="${i}" data-k="pause" value="${s.pause}"></td></tr>`).join('')}</tbody></table></div>`,
        actions: [{ label: 'Annuler' }, { label: 'Enregistrer', cls: 'primary', onClick: m => { m.querySelectorAll('[data-k]').forEach(i => { const s = e.schedule[+i.dataset.i]; s[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.type === 'number' ? +i.value : i.value; }); Store.put('employees', e); App.render(); UI.toast('Horaires enregistrés'); } }] });
    },
    wprev() { const s = App.st(); s.week = U.addDays(s.week, -7); App.render(); },
    wnext() { const s = App.st(); s.week = U.addDays(s.week, 7); App.render(); },
    lv(el) { const l = Store.get('leaves', el.dataset.id); l.status = el.dataset.s; Store.put('leaves', l); UI.toast(l.status === 'valide' ? 'Absence validée' : 'Absence refusée'); App.render(); },
    newLeave() { App.views.personnel.leaveForm({ status: 'demande', type: 'cp', start: U.today(), end: U.today() }); },
    editLeave(el) { App.views.personnel.leaveForm(Store.get('leaves', el.dataset.id)); },
  },
  saveEmp(e) {
    UI.edit('employees', e, this.empFields(e), { title: e.id ? `${e.firstName} ${e.lastName}` : 'Nouvel employé', after: o => { o.skills = String(o.skillsTxt || '').split(',').map(s => s.trim()).filter(Boolean); delete o.skillsTxt; Store.put('employees', o); App.render(); } });
  },
  leaveForm(l) {
    UI.edit('leaves', l, [
      { n: 'employeeId', l: 'Employé', t: 'select', raw: UI.empOpts(l.employeeId), req: true, half: true },
      { n: 'type', l: 'Type', t: 'select', opts: Object.entries(REF.leaveType), v: l.type, half: true },
      { n: 'start', l: 'Du', t: 'date', v: l.start, req: true, half: true }, { n: 'end', l: 'Au', t: 'date', v: l.end, req: true, half: true },
      { n: 'status', l: 'Statut', t: 'select', opts: Object.entries(REF.leave).map(([k, v]) => [k, v[0]]), v: l.status, half: true },
      { n: 'note', l: 'Motif / commentaire', v: l.note },
    ], { title: l.id ? 'Absence' : 'Nouvelle absence', after: o => { if (o.end < o.start) o.end = o.start; o.createdAt = o.createdAt || U.today(); Store.put('leaves', o); const conflicts = Store.all('appointments').filter(a => a.employeeId === o.employeeId && a.date >= o.start && a.date <= o.end && a.status === 'prevu'); if (conflicts.length && o.status === 'valide') UI.toast(`${conflicts.length} rendez-vous à réaffecter pendant cette absence`, 'alert'); App.render(); } });
  },
};
