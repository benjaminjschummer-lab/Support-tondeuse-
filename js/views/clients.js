'use strict';
const CLI = {
  fields: c => [
    { n: 'name', l: 'Nom / raison sociale', v: c.name, req: true },
    { n: 'type', l: 'Type', t: 'select', opts: [['particulier', 'Particulier'], ['pro', 'Professionnel']], v: c.type || 'particulier', half: true },
    { n: 'phone', l: 'Téléphone', t: 'tel', v: c.phone, half: true },
    { n: 'email', l: 'E-mail', t: 'email', v: c.email, half: true },
    { n: 'siret', l: 'SIRET (pro)', v: c.siret, half: true },
    { n: 'address', l: 'Adresse', t: 'textarea', v: c.address },
    { n: 'notes', l: 'Notes', t: 'textarea', v: c.notes },
    { n: 'consent', l: 'Accepte les rappels par SMS / e-mail', t: 'check', v: c.consent !== false },
  ],
  edit(c, after) { UI.edit('clients', c, CLI.fields(c), { title: c.id ? c.name : 'Nouveau client', after: (o, isNew) => { if (isNew) o.createdAt = U.today(); Store.put('clients', o); after ? after(o) : App.render(); }, del: () => App.go('#/clients') }); },
};
const VEH = {
  fields: v => [
    { n: 'clientId', l: 'Propriétaire', t: 'select', raw: UI.clientOpts(v.clientId), req: true },
    { n: 'plate', l: 'Immatriculation', v: v.plate, req: true, half: true, ph: 'AB-123-CD' },
    { n: 'vin', l: 'N° VIN', v: v.vin, half: true },
    { n: 'brand', l: 'Marque', v: v.brand, req: true, half: true }, { n: 'model', l: 'Modèle / motorisation', v: v.model, req: true, half: true },
    { n: 'year', l: 'Année', t: 'number', v: v.year, half: true }, { n: 'fuel', l: 'Énergie', t: 'select', opts: REF.fuel, v: v.fuel, half: true },
    { n: 'firstReg', l: '1re mise en circulation', t: 'date', v: v.firstReg, half: true }, { n: 'mileage', l: 'Kilométrage', t: 'number', v: v.mileage, half: true },
    { n: 'ctDue', l: 'Prochain contrôle technique', t: 'date', v: v.ctDue, half: true }, { n: 'nextService', l: 'Prochain entretien', t: 'date', v: v.nextService, half: true },
    { n: 'notes', l: 'Notes', t: 'textarea', v: v.notes },
  ],
  edit(v, after) { v.ctHistory = v.ctHistory || []; v.reminders = v.reminders || []; UI.edit('vehicles', v, VEH.fields(v), { title: v.id ? v.plate : 'Nouveau véhicule', after: o => { o.plate = String(o.plate).toUpperCase(); Store.put('vehicles', o); after ? after(o) : App.render(); }, del: () => App.go('#/vehicules') }); },
  ctForm(v) {
    UI.modal({ title: `Enregistrer un contrôle technique · ${v.plate}`, body: UI.form([
      { n: 'date', l: 'Date du contrôle', t: 'date', v: U.today(), req: true, half: true }, { n: 'center', l: 'Centre', v: 'Autosur Lyon 3', half: true },
      { n: 'result', l: 'Résultat', t: 'select', opts: Object.entries(REF.ctResult).map(([k, x]) => [k, x[0]]), half: true }, { n: 'mileage', l: 'Kilométrage', t: 'number', v: v.mileage, half: true },
      { n: 'notes', l: 'Défaillances relevées', t: 'textarea' }]),
      actions: [{ label: 'Annuler' }, { label: 'Enregistrer', cls: 'primary', onClick: m => {
        const f = UI.read(m); if (!f) return false; f.id = U.uid(); v.ctHistory = v.ctHistory || []; v.ctHistory.unshift(f);
        v.ctDue = f.result === 'favorable' ? U.addMonths(f.date, 24) : U.addMonths(f.date, 2);
        if (+f.mileage > +v.mileage) v.mileage = +f.mileage;
        Store.put('vehicles', v); UI.toast(f.result === 'favorable' ? `Prochain CT le ${U.date(v.ctDue)}` : `Contre-visite avant le ${U.date(v.ctDue)}`); App.render();
      } }] });
  },
};

App.views.clients = {
  title: 'Clients',
  render(id) { return id ? this.detail(id) : this.list(); },
  list() {
    const st = App.st('clients'); st.f = st.f || 'tous';
    const docs = Store.all('documents');
    const rows = Store.all('clients').filter(c => st.f === 'tous' || c.type === st.f).filter(c => U.match(st.q, c.name, c.phone, c.email, ...Store.all('vehicles').filter(v => v.clientId === c.id).map(v => v.plate))).sort(U.by('name'))
      .map(c => { const inv = docs.filter(d => d.clientId === c.id && (d.kind === 'facture' || d.kind === 'avoir')); return { c, vs: Store.all('vehicles').filter(v => v.clientId === c.id), ca: U.sum(inv, d => D.docTotals(d).ht * (d.kind === 'avoir' ? -1 : 1)), due: U.sum(inv.filter(d => d.kind === 'facture'), D.remaining), last: inv.map(d => d.date).sort().pop() }; });
    return `${UI.head('Clients', `${Store.all('clients').length} clients · ${Store.all('vehicles').length} véhicules`, UI.btn('Nouveau client', 'new', 'primary', 'plus'))}
      <div class="toolbar">${UI.search('cl-q', st.q, 'Nom, téléphone, immatriculation…')}${UI.seg('f', [['tous', 'Tous'], ['particulier', 'Particuliers'], ['pro', 'Professionnels']], st.f)}</div>
      <div class="card flush">${UI.table([
        { h: 'Client', f: r => `<span class="row" style="gap:10px"><span class="avatar sm" style="background:var(--surface-3);color:var(--text-2)">${U.initials(r.c.name)}</span><span><b>${U.esc(r.c.name)}</b>${r.c.type === 'pro' ? ' <span class="pill nodot purple">Pro</span>' : ''}</span></span>` },
        { h: 'Contact', f: r => `<div class="small">${U.esc(r.c.phone)}</div><div class="small muted">${U.esc(r.c.email)}</div>` },
        { h: 'Véhicules', f: r => r.vs.map(v => UI.plate(v.plate)).join(' ') || '—' },
        { h: 'Dernière visite', f: r => r.last ? U.date(r.last) : '—' },
        { h: 'CA HT', cls: 'right', f: r => `<span class="num">${U.money0(r.ca)}</span>` },
        { h: 'Solde dû', cls: 'right', f: r => `<span class="num ${r.due > 0 ? 'red' : 'faint'}">${r.due > 0 ? U.money(r.due) : '—'}</span>` },
      ], rows, { stack: true, row: r => `class="click" data-act="open" data-id="${r.c.id}"`, empty: 'Aucun client', emptyIcon: 'users' })}</div>`;
  },
  detail(id) {
    const c = D.client(id); if (!c) return UI.head('Client introuvable', '', '', ['#/clients', 'Clients']);
    const vs = Store.all('vehicles').filter(v => v.clientId === id);
    const wos = Store.all('workOrders').filter(w => w.clientId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const docs = Store.all('documents').filter(d => d.clientId === id).sort((a, b) => b.date.localeCompare(a.date));
    const tks = Store.all('tickets').filter(t => t.clientId === id);
    const inv = docs.filter(d => d.kind === 'facture');
    return `${UI.head(c.name, `${c.type === 'pro' ? 'Client professionnel' : 'Particulier'} · client depuis ${U.date(c.createdAt, { month: 'long', year: 'numeric' })}`, `${UI.btn('Modifier', 'edit', '', 'edit')}${UI.btn('Rendez-vous', 'appt', '', 'calendar')}${UI.btn('Devis', 'quote', '', 'doc')}${UI.btn('Nouvel OR', 'wo', 'primary', 'plus')}`, ['#/clients', 'Clients'])}
      <div class="grid g4">${UI.kpi('Chiffre d’affaires HT', U.money0(U.sum(inv, d => D.docTotals(d).ht)), U.plural(inv.length, 'facture'))}${UI.kpi('Solde dû', U.money(U.sum(inv, D.remaining)), '', '')}${UI.kpi('Véhicules', vs.length, '')}${UI.kpi('Interventions', wos.length, wos[0] ? 'Dernière : ' + U.date(wos[0].createdAt) : '')}</div>
      <div class="grid g-2-1 mt"><div>
        <div class="card flush"><div class="card-head"><h3>Véhicules</h3>${UI.btn('Ajouter', 'addVeh', 'sm', 'plus')}</div>${UI.table([
          { h: 'Immat.', f: v => UI.plate(v.plate) }, { h: 'Véhicule', f: v => `${U.esc(v.brand)} ${U.esc(v.model)} <span class="faint">${v.year}</span>` }, { h: 'Km', cls: 'right', f: v => `<span class="num">${U.num(v.mileage, 0)}</span>` }, { h: 'Contrôle technique', f: v => { const s = D.ctStatus(v); return `<span class="pill ${s.color}">${s.label}</span>`; } }], vs, { row: v => `class="click" data-act="veh" data-id="${v.id}"`, empty: 'Aucun véhicule', emptyIcon: 'car' })}</div>
        <div class="card flush mt"><div class="card-head"><h3>Historique des interventions</h3></div>${UI.table([{ h: 'N°', f: w => `<b>${U.esc(w.number)}</b>` }, { h: 'Date', f: w => U.date(w.createdAt) }, { h: 'Véhicule', f: w => UI.plate(D.veh(w.vehicleId)?.plate) }, { h: 'Travaux', f: w => `<span class="small">${U.esc(w.tasks.map(t => t.label).join(', ') || w.complaint)}</span>` }, { h: 'Statut', f: w => UI.pill(REF.wo, w.status) }], wos, { stack: true, row: w => `class="click" data-act="wo2" data-id="${w.id}"`, empty: 'Aucune intervention' })}</div>
        <div class="card flush mt"><div class="card-head"><h3>Devis et factures</h3></div>${UI.table([{ h: 'N°', f: d => `<b>${U.esc(d.number)}</b>` }, { h: 'Type', f: d => U.cap(d.kind) }, { h: 'Date', f: d => U.date(d.date) }, { h: 'TTC', cls: 'right', f: d => `<span class="num">${U.money(D.docTotals(d).ttc)}</span>` }, { h: 'Statut', f: d => UI.pill(D.docStatusRef(d), D.docStatus(d)) }], docs.slice(0, 15), { stack: true, row: d => `class="click" data-act="doc" data-id="${d.id}"`, empty: 'Aucun document' })}</div>
      </div><div>
        <div class="card"><div class="card-head"><h3>Coordonnées</h3></div><dl class="info-grid"><dt>Téléphone</dt><dd><a href="tel:${U.esc(c.phone)}">${U.esc(c.phone)}</a></dd><dt>E-mail</dt><dd><a href="mailto:${U.esc(c.email)}">${U.esc(c.email)}</a></dd><dt>Adresse</dt><dd style="white-space:pre-line">${U.esc(c.address)}</dd>${c.siret ? `<dt>SIRET</dt><dd>${U.esc(c.siret)}</dd>` : ''}<dt>Rappels</dt><dd>${c.consent !== false ? 'Accepte SMS / e-mail' : 'Refuse les relances'}</dd></dl>${c.notes ? `<p class="small muted">${U.esc(c.notes)}</p>` : ''}</div>
        <div class="card mt"><div class="card-head"><h3>Support & SAV</h3>${UI.btn('Nouvelle demande', 'ticket', 'sm', 'plus')}</div>${tks.length ? `<ul class="list">${tks.map(t => `<li class="click" data-act="tk" data-id="${t.id}"><div class="l-main"><div class="l-title">${U.esc(t.subject)}</div><div class="l-sub">${U.esc(t.number)}</div></div>${UI.pill(REF.ticket, t.status)}</li>`).join('')}</ul>` : UI.empty('Aucune demande', 'chat')}</div>
      </div></div>`;
  },
  cid() { return App.route().params[0]; },
  actions: {
    new() { CLI.edit({}, o => App.go('#/clients/' + o.id)); },
    open(el) { App.go('#/clients/' + el.dataset.id); },
    f(el) { App.st().f = el.dataset.v; App.render(); },
    edit() { CLI.edit(D.client(this.cid())); },
    addVeh() { VEH.edit({ clientId: this.cid() }); },
    veh(el) { App.go('#/vehicules/' + el.dataset.id); },
    wo() { const v = Store.all('vehicles').find(x => x.clientId === this.cid()); WO.create({ clientId: this.cid(), vehicleId: v?.id }); },
    wo2(el) { App.go('#/or/' + el.dataset.id); },
    doc(el) { App.go('#/doc/' + el.dataset.id); },
    appt() { const v = Store.all('vehicles').find(x => x.clientId === this.cid()); Appt.open({ clientId: this.cid(), vehicleId: v?.id, date: U.today(), start: '09:00', end: '10:00' }); },
    quote() { const v = Store.all('vehicles').find(x => x.clientId === this.cid()); const d = Billing.create('devis', { clientId: this.cid(), vehicleId: v?.id }); App.go('#/doc/' + d.id); },
    ticket() { Support.create({ clientId: this.cid() }); },
    tk(el) { App.go('#/support/' + el.dataset.id); },
  },
};

App.views.vehicules = {
  title: 'Véhicules',
  render(id) { return id ? this.detail(id) : this.list(); },
  list() {
    const st = App.st('vehicules'); st.f = st.f || 'tous';
    const rows = Store.all('vehicles').filter(v => st.f === 'tous' || (st.f === 'ct' ? ['late', 'soon'].includes(D.ctStatus(v).key) : v.fuel === st.f)).filter(v => U.match(st.q, v.plate, v.plate.replace(/-/g, ''), v.brand, v.model, v.vin, D.clientName(v.clientId))).sort(U.by('plate'));
    return `${UI.head('Véhicules', `${Store.all('vehicles').length} véhicules suivis`, UI.btn('Nouveau véhicule', 'new', 'primary', 'plus'))}
      <div class="toolbar">${UI.search('veh-q', st.q, 'Immatriculation, VIN, modèle…')}${UI.seg('f', [['tous', 'Tous'], ['ct', 'CT à prévoir'], ['Diesel', 'Diesel'], ['Essence', 'Essence'], ['Hybride', 'Hybride'], ['Électrique', 'Électrique']], st.f)}</div>
      <div class="card flush">${UI.table([
        { h: 'Immat.', f: v => UI.plate(v.plate) }, { h: 'Véhicule', f: v => `<b>${U.esc(v.brand)}</b> ${U.esc(v.model)}` }, { h: 'Année', f: v => v.year }, { h: 'Énergie', f: v => U.esc(v.fuel) },
        { h: 'Propriétaire', f: v => U.esc(D.clientName(v.clientId)) }, { h: 'Km', cls: 'right', f: v => `<span class="num">${U.num(v.mileage, 0)}</span>` },
        { h: 'Contrôle technique', f: v => { const s = D.ctStatus(v); return `<span class="pill ${s.color}">${s.label}</span>`; } },
        { h: 'Entretien', f: v => v.nextService ? `<span class="${v.nextService < U.today() ? 'red' : ''}">${U.date(v.nextService)}</span>` : '—' },
      ], rows, { stack: true, row: v => `class="click" data-act="open" data-id="${v.id}"`, empty: 'Aucun véhicule', emptyIcon: 'car' })}</div>`;
  },
  detail(id) {
    const v = D.veh(id); if (!v) return UI.head('Véhicule introuvable', '', '', ['#/vehicules', 'Véhicules']);
    const wos = Store.all('workOrders').filter(w => w.vehicleId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const docs = Store.all('documents').filter(d => d.vehicleId === id).sort((a, b) => b.date.localeCompare(a.date));
    const ins = Store.all('inspections').filter(i => i.vehicleId === id);
    const ct = D.ctStatus(v);
    const spent = U.sum(docs.filter(d => d.kind === 'facture'), d => D.docTotals(d).ttc);
    return `${UI.head(`${v.brand} ${v.model}`, `${UI.plate(v.plate)} &nbsp;${U.esc(v.fuel)} · ${v.year} · ${U.num(v.mileage, 0)} km · <a href="#/clients/${v.clientId}">${U.esc(D.clientName(v.clientId))}</a>`, `${UI.btn('Modifier', 'edit', '', 'edit')}${UI.btn('Pré-contrôle', 'pc', '', 'shield')}${UI.btn('Enregistrer un CT', 'ct', '', 'check')}${UI.btn('Nouvel OR', 'wo', 'primary', 'plus')}`, ['#/vehicules', 'Véhicules'])}
      <div class="grid g4">${UI.kpi('Contrôle technique', `<span class="${ct.color === 'red' ? 'red' : ct.color === 'orange' ? 'orange' : ''}">${v.ctDue ? U.date(v.ctDue) : '—'}</span>`, ct.label)}${UI.kpi('Prochain entretien', v.nextService ? U.date(v.nextService) : '—', '')}${UI.kpi('Interventions', wos.length, '')}${UI.kpi('Dépensé au garage', U.money0(spent), 'TTC')}</div>
      <div class="grid g-2-1 mt"><div>
        <div class="card flush"><div class="card-head"><h3>Carnet d’entretien</h3></div>${UI.table([{ h: 'Date', f: w => U.date(w.createdAt) }, { h: 'N°', f: w => `<b>${U.esc(w.number)}</b>` }, { h: 'Km', cls: 'right', f: w => `<span class="num">${U.num(w.mileage, 0)}</span>` }, { h: 'Travaux réalisés', f: w => `<span class="small">${U.esc(w.tasks.map(t => t.label).join(' · ') || w.complaint)}</span>` }, { h: 'Statut', f: w => UI.pill(REF.wo, w.status) }], wos, { stack: true, row: w => `class="click" data-act="wo2" data-id="${w.id}"`, empty: 'Aucune intervention' })}</div>
        <div class="card flush mt"><div class="card-head"><h3>Historique des contrôles techniques</h3></div>${UI.table([{ h: 'Date', f: x => U.date(x.date) }, { h: 'Centre', f: x => U.esc(x.center) }, { h: 'Km', cls: 'right', f: x => `<span class="num">${U.num(x.mileage, 0)}</span>` }, { h: 'Résultat', f: x => UI.pill(REF.ctResult, x.result) }, { h: 'Remarques', f: x => `<span class="small">${U.esc(x.notes || '')}</span>` }], v.ctHistory || [], { stack: true, empty: 'Aucun CT enregistré' })}</div>
        ${ins.length ? `<div class="card flush mt"><div class="card-head"><h3>Pré-contrôles réalisés</h3></div>${UI.table([{ h: 'N°', f: i => U.esc(i.number) }, { h: 'Date', f: i => U.date(i.date) }, { h: 'Résultat', f: i => { const r = CT.result(i); return `<span class="pill ${r[1]}">${r[0]}</span>`; } }], ins, { row: i => `class="click" data-act="ins" data-id="${i.id}"` })}</div>` : ''}
      </div><div>
        <div class="card"><div class="card-head"><h3>Identification</h3></div><dl class="info-grid"><dt>Immatriculation</dt><dd>${UI.plate(v.plate)}</dd><dt>VIN</dt><dd class="small">${U.esc(v.vin)}</dd><dt>1re mise en circ.</dt><dd>${U.date(v.firstReg)}</dd><dt>Énergie</dt><dd>${U.esc(v.fuel)}</dd><dt>Kilométrage</dt><dd>${U.num(v.mileage, 0)} km</dd></dl>${v.notes ? `<p class="small muted">${U.esc(v.notes)}</p>` : ''}</div>
        <div class="card mt"><div class="card-head"><h3>Relances envoyées</h3></div>${(v.reminders || []).length ? `<ul class="list">${v.reminders.map(r => `<li><div class="l-main"><div class="l-title">${U.esc(r.channel)}</div><div class="l-sub">${U.date(r.date)} · ${U.esc(r.subject || '')}</div></div></li>`).join('')}</ul>` : UI.empty('Aucune relance', 'mail')}</div>
        <div class="card flush mt"><div class="card-head"><h3>Documents</h3></div>${UI.table([{ h: 'N°', f: d => U.esc(d.number) }, { h: 'Date', f: d => U.date(d.date) }, { h: 'TTC', cls: 'right', f: d => `<span class="num">${U.money(D.docTotals(d).ttc)}</span>` }], docs.slice(0, 10), { row: d => `class="click" data-act="doc" data-id="${d.id}"`, empty: 'Aucun document' })}</div>
      </div></div>`;
  },
  vid() { return App.route().params[0]; },
  actions: {
    new() { VEH.edit({}, o => App.go('#/vehicules/' + o.id)); },
    open(el) { App.go('#/vehicules/' + el.dataset.id); },
    f(el) { App.st().f = el.dataset.v; App.render(); },
    edit() { VEH.edit(D.veh(this.vid())); },
    ct() { VEH.ctForm(D.veh(this.vid())); },
    pc() { const i = CT.create(this.vid()); App.go('#/ct/' + i.id); },
    wo() { const v = D.veh(this.vid()); WO.create({ clientId: v.clientId, vehicleId: v.id }); },
    wo2(el) { App.go('#/or/' + el.dataset.id); },
    doc(el) { App.go('#/doc/' + el.dataset.id); },
    ins(el) { App.go('#/ct/' + el.dataset.id); },
  },
};
