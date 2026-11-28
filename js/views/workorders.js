'use strict';
const WO = {
  build(o) { return Object.assign({ number: Store.next('or'), status: 'planifie', createdAt: U.today(), plannedDate: U.today(), mileage: D.veh(o.vehicleId)?.mileage || '', complaint: '', diagnosis: '', notes: '', employeeIds: [], tasks: [], parts: [] }, o); },
  create(pre) {
    UI.modal({
      title: 'Nouvel ordre de réparation', wide: true,
      body: UI.form([
        { n: 'clientId', l: 'Client', t: 'select', raw: UI.clientOpts(pre.clientId), half: true, req: true, ch: 'client' },
        { n: 'vehicleId', l: 'Véhicule', t: 'select', raw: UI.vehOpts(pre.clientId, pre.vehicleId), half: true, req: true, ch: 'veh' },
        { n: 'mileage', l: 'Kilométrage', t: 'number', v: D.veh(pre.vehicleId)?.mileage || '', half: true },
        { n: 'plannedDate', l: 'Date prévue', t: 'date', v: U.today(), half: true },
        { n: 'employeeId', l: 'Mécanicien principal', t: 'select', raw: UI.empOpts(''), half: true },
        { n: 'loan', l: 'Véhicule de prêt demandé', t: 'check', half: true },
        { n: 'complaint', l: 'Demande du client / symptômes', t: 'textarea', req: true, v: pre.complaint || '' },
      ]),
      on: { client: (el, e, m) => UI.linkClientVeh(m), veh: (el, e, m) => { const v = D.veh(el.value); if (v) m.querySelector('[name=mileage]').value = v.mileage; } },
      actions: [{ label: 'Annuler' }, {
        label: 'Créer l’OR', cls: 'primary', onClick: m => {
          const v = UI.read(m); if (!v) return false;
          const wo = WO.build({ clientId: v.clientId, vehicleId: v.vehicleId, mileage: v.mileage, plannedDate: v.plannedDate, complaint: v.complaint, employeeIds: v.employeeId ? [v.employeeId] : [], notes: v.loan ? 'Véhicule de prêt demandé.' : '' });
          const veh = D.veh(v.vehicleId); if (veh && +v.mileage > (+veh.mileage || 0)) { veh.mileage = +v.mileage; }
          Store.put('workOrders', wo); UI.toast(`${wo.number} créé`); App.go('#/or/' + wo.id);
        },
      }],
    });
  },
  addPart(wo, partId, qty, price) {
    const p = D.part(partId); if (!p) return;
    const ex = wo.parts.find(x => x.partId === partId);
    if (ex) ex.qty = +ex.qty + qty; else wo.parts.push({ id: U.uid(), partId, ref: p.ref, label: p.name, qty, price: price ?? p.sellPrice });
    D.moveStock(partId, -qty, 'Sortie ' + wo.number, wo.number);
    if (p.qty < 0) UI.toast(`Attention : stock négatif pour ${p.ref}`, 'alert');
    Store.put('workOrders', wo);
  },
  invoice(wo) {
    const lines = wo.tasks.map(t => ({ id: U.uid(), kind: 'mo', label: t.label, qty: +t.hours || 0, unit: 'h', price: D.rate(), tva: D.tva(), discount: 0 }))
      .concat(wo.parts.map(p => ({ id: U.uid(), kind: 'piece', label: `${p.ref} — ${p.label}`, qty: +p.qty, unit: 'u', price: +p.price, tva: D.tva(), discount: 0, partId: p.partId })));
    const doc = { kind: 'facture', number: Store.next('facture'), date: U.today(), dueDate: U.addDays(U.today(), D.client(wo.clientId)?.type === 'pro' ? Store.data.settings.paymentDays : 0), clientId: wo.clientId, vehicleId: wo.vehicleId, workOrderId: wo.id, lines, payments: [], notes: '', mileage: wo.mileage };
    Store.put('documents', doc); wo.status = 'facture'; wo.invoiceId = doc.id; Store.put('workOrders', wo);
    Store.all('appointments').filter(a => a.workOrderId === wo.id).forEach(a => a.status = 'termine'); Store.save();
    return doc;
  },
  quote(wo) {
    const doc = { kind: 'devis', number: Store.next('devis'), status: 'brouillon', date: U.today(), dueDate: U.addDays(U.today(), Store.data.settings.quoteValidity), clientId: wo.clientId, vehicleId: wo.vehicleId, workOrderId: wo.id, payments: [], notes: '',
      lines: wo.tasks.map(t => ({ id: U.uid(), kind: 'mo', label: t.label, qty: +t.hours || 0, unit: 'h', price: D.rate(), tva: D.tva(), discount: 0 })).concat(wo.parts.map(p => ({ id: U.uid(), kind: 'piece', label: `${p.ref} — ${p.label}`, qty: +p.qty, unit: 'u', price: +p.price, tva: D.tva(), discount: 0, partId: p.partId }))) };
    Store.put('documents', doc); return doc;
  },
};

App.views.or = {
  title: 'Ordres de réparation',
  render(id) { return id ? this.detail(id) : this.list(); },
  list() {
    const st = App.st('or'); st.f = st.f || 'actifs'; st.view = st.view || 'liste';
    const all = Store.all('workOrders').slice().sort((a, b) => (b.createdAt + b.number).localeCompare(a.createdAt + a.number));
    const groups = { actifs: w => !['facture', 'annule'].includes(w.status), en_cours: w => w.status === 'en_cours', attente_pieces: w => w.status === 'attente_pieces', termine: w => w.status === 'termine', facture: w => w.status === 'facture', tous: () => true };
    const rows = all.filter(groups[st.f]).filter(w => U.match(st.q, w.number, w.complaint, D.clientName(w.clientId), D.vehLabel(w.vehicleId)));
    const segItems = [['actifs', 'Ouverts'], ['en_cours', 'En cours'], ['attente_pieces', 'Attente pièces'], ['termine', 'À facturer'], ['facture', 'Facturés'], ['tous', 'Tous']].map(([k, l]) => [k, l, all.filter(groups[k]).length]);
    let body;
    if (st.view === 'tableau') {
      const cols = ['planifie', 'en_cours', 'attente_pieces', 'termine', 'facture'];
      body = `<div class="kanban">${cols.map(c => { const ws = all.filter(w => w.status === c).filter(w => U.match(st.q, w.number, w.complaint, D.clientName(w.clientId), D.vehLabel(w.vehicleId))).slice(0, c === 'facture' ? 8 : 99); return `<div class="kcol"><h4><span>${REF.wo[c][0]}</span><span class="faint">${all.filter(w => w.status === c).length}</span></h4>${ws.map(w => { const t = D.woTotals(w); return `<a class="kcard" href="#/or/${w.id}"><div class="kc-top"><span>${U.esc(w.number)}</span>${UI.plate(D.veh(w.vehicleId)?.plate)}</div><div class="bold">${U.esc(D.vehName(w.vehicleId))}</div><div class="small muted">${U.esc(D.clientName(w.clientId))}</div><div class="small" style="margin:6px 0">${U.esc((w.complaint || '').slice(0, 70))}</div><div class="progress ${D.woProgress(w) === 1 ? 'green' : ''}"><i style="width:${D.woProgress(w) * 100}%"></i></div><div class="kc-top" style="margin:8px 0 0"><span class="row" style="gap:3px">${(w.employeeIds || []).map(i => UI.avatar(D.emp(i), 'sm')).join('')}</span><span class="num">${U.money0(t.ht)} HT</span></div></a>`; }).join('') || '<div class="small faint" style="padding:6px">—</div>'}</div>`; }).join('')}</div>`;
    } else {
      body = `<div class="card flush">${UI.table([
        { h: 'N°', f: w => `<b>${U.esc(w.number)}</b><div class="small faint">${U.date(w.createdAt)}</div>` },
        { h: 'Véhicule', f: w => `<div class="row" style="gap:8px">${UI.plate(D.veh(w.vehicleId)?.plate)}<span>${U.esc(D.vehName(w.vehicleId))}</span></div>` },
        { h: 'Client', f: w => U.esc(D.clientName(w.clientId)) },
        { h: 'Travaux', f: w => `<div class="small" style="max-width:280px">${U.esc(w.complaint || '')}</div><div class="progress ${D.woProgress(w) === 1 ? 'green' : ''}" style="margin-top:5px;max-width:160px"><i style="width:${D.woProgress(w) * 100}%"></i></div>` },
        { h: 'Équipe', f: w => `<span class="row" style="gap:3px">${(w.employeeIds || []).map(i => UI.avatar(D.emp(i), 'sm')).join('')}</span>` },
        { h: 'Montant HT', cls: 'right', f: w => `<span class="num">${U.money(D.woTotals(w).ht)}</span>` },
        { h: 'Statut', f: w => UI.pill(REF.wo, w.status) },
      ], rows, { stack: true, row: w => `class="click" data-act="open" data-id="${w.id}"`, empty: 'Aucun ordre de réparation', emptyIcon: 'wrench' })}</div>`;
    }
    return `${UI.head('Ordres de réparation', `${all.filter(groups.actifs).length} OR ouverts · ${U.money0(U.sum(all.filter(groups.actifs), w => D.woTotals(w).ht))} HT en cours`, UI.btn('Nouvel OR', 'new', 'primary', 'plus'))}
      <div class="toolbar">${UI.search('or-q', st.q, 'N°, client, véhicule…')}${st.view === 'liste' ? UI.seg('f', segItems, st.f) : ''}<span class="grow"></span>${UI.seg('view', [['liste', 'Liste'], ['tableau', 'Tableau']], st.view)}</div>${body}`;
  },
  detail(id) {
    const w = Store.get('workOrders', id); if (!w) return UI.head('OR introuvable', '', '', ['#/or', 'Ordres de réparation']);
    const c = D.client(w.clientId); const v = D.veh(w.vehicleId); const t = D.woTotals(w);
    const locked = w.status === 'facture';
    const spentAll = D.taskSpent(w.id);
    const entries = Store.all('timeEntries').filter(e => e.type === 'job' && e.workOrderId === w.id).sort((a, b) => b.start - a.start);
    const inv = w.invoiceId && Store.get('documents', w.invoiceId);
    const quotes = Store.all('documents').filter(d => d.kind === 'devis' && d.workOrderId === w.id);
    const appts = Store.all('appointments').filter(a => a.workOrderId === w.id);
    const tasks = UI.table([
      { h: '', f: x => `<input type="checkbox" ${x.done ? 'checked' : ''} ${locked ? 'disabled' : ''} data-change="taskDone" data-t="${x.id}" aria-label="Terminée">` },
      { h: 'Travaux', f: x => `<span class="${x.done ? 'muted' : ''}">${U.esc(x.label)}</span>${x.done && x.doneAt ? `<div class="small faint">Terminé le ${U.date(U.tsIso(x.doneAt))} par ${U.esc(D.empFirst(x.doneBy))}</div>` : ''}` },
      { h: 'Mécanicien', f: x => locked ? U.esc(D.empFirst(x.employeeId)) : `<select class="inline-input" data-change="taskEmp" data-t="${x.id}">${UI.empOpts(x.employeeId, '—')}</select>` },
      { h: 'Barème', cls: 'right', f: x => locked ? `<span class="num">${U.num(x.hours)} h</span>` : `<input class="inline-input n" style="width:70px" type="number" step="0.1" min="0" value="${x.hours}" data-change="taskH" data-t="${x.id}" aria-label="Heures barème">` },
      { h: 'Temps passé', cls: 'right', f: x => { const sp = D.taskSpent(w.id, x.id); const over = sp > x.hours * 3600000 * 1.1; return `<span class="num ${sp && over ? 'red' : ''}">${sp ? U.dur(sp) : '—'}</span>`; } },
      { h: 'MO HT', cls: 'right', f: x => `<span class="num">${U.money(x.hours * D.rate())}</span>` },
      { h: '', cls: 'actions', f: x => locked ? '' : `<button class="icon-btn" data-act="delTask" data-t="${x.id}" aria-label="Supprimer">${ic('trash')}</button>` },
    ], w.tasks, { empty: 'Aucune tâche — ajoutez les travaux à réaliser', emptyIcon: 'wrench' });
    const parts = UI.table([
      { h: 'Réf.', f: p => `<span class="small">${U.esc(p.ref)}</span>` },
      { h: 'Pièce', f: p => U.esc(p.label) },
      { h: 'Qté', cls: 'right', f: p => `<span class="num">${U.num(p.qty)}</span>` },
      { h: 'PU HT', cls: 'right', f: p => `<span class="num">${U.money(p.price)}</span>` },
      { h: 'Total HT', cls: 'right', f: p => `<span class="num">${U.money(p.qty * p.price)}</span>` },
      { h: '', cls: 'actions', f: p => locked ? '' : `<button class="icon-btn" data-act="delPart" data-p="${p.id}" aria-label="Retirer">${ic('trash')}</button>` },
    ], w.parts, { empty: 'Aucune pièce', emptyIcon: 'box' });
    const statusSel = `<select class="input" style="width:auto" data-change="status">${UI.opts(Object.entries(REF.wo).map(([k, x]) => [k, x[0]]), w.status)}</select>`;
    return `${UI.head(`${w.number}`, `${U.esc(D.vehLabel(w.vehicleId))} · ${U.esc(c?.name || '')}`, `${statusSel}${UI.btn('Imprimer', 'print', '', 'print')}${quotes.length ? '' : UI.btn('Créer un devis', 'quote', '', 'doc')}${inv ? `<a class="btn primary" href="#/doc/${inv.id}">${ic('doc')}Voir la facture ${U.esc(inv.number)}</a>` : UI.btn('Facturer', 'invoice', 'primary', 'euro')}`, ['#/or', 'Ordres de réparation'])}
      <div class="grid g-2-1">
        <div>
          <div class="card"><div class="card-head"><h3>Travaux</h3>${locked ? '' : `<div class="row">${UI.btn('Prestation', 'addSvc', 'sm', 'plus')}${UI.btn('Tâche libre', 'addTask', 'sm', 'plus')}</div>`}</div>${tasks}</div>
          <div class="card mt"><div class="card-head"><h3>Pièces et fournitures</h3>${locked ? '' : UI.btn('Ajouter du stock', 'addPart', 'sm', 'plus')}</div>${parts}</div>
          <div class="card mt"><div class="card-head"><h3>Diagnostic et notes</h3></div>
            <div class="form-grid"><label class="field half"><span>Demande du client</span><textarea id="wo-complaint" data-change="txt" data-f="complaint">${U.esc(w.complaint)}</textarea></label>
            <label class="field half"><span>Diagnostic du mécanicien</span><textarea id="wo-diag" data-change="txt" data-f="diagnosis" placeholder="Constat, mesures, codes défaut…">${U.esc(w.diagnosis)}</textarea></label>
            <label class="field"><span>Notes internes</span><textarea id="wo-notes" data-change="txt" data-f="notes">${U.esc(w.notes)}</textarea></label></div></div>
          <div class="card mt"><div class="card-head"><h3>Pointages sur cet OR</h3><span class="muted small">Total ${U.dur(spentAll)} pour ${U.num(t.hours)} h vendues</span></div>
            ${entries.length ? UI.table([{ h: 'Date', f: e => U.date(U.tsIso(e.start)) }, { h: 'Mécanicien', f: e => U.esc(D.empFirst(e.employeeId)) }, { h: 'Tâche', f: e => U.esc(w.tasks.find(x => x.id === e.taskId)?.label || '—') }, { h: 'Horaires', f: e => `<span class="num">${U.time(e.start)} – ${e.end ? U.time(e.end) : 'en cours'}</span>` }, { h: 'Durée', cls: 'right', f: e => `<span class="num">${U.dur(D.entryDur(e))}</span>` }], entries) : UI.empty('Aucun pointage — les mécaniciens pointent depuis la Pointeuse', 'timer')}</div>
        </div>
        <div>
          <div class="card"><div class="card-head"><h3>Récapitulatif</h3>${UI.pill(REF.wo, w.status)}</div>
            <div class="totals" style="width:100%"><div class="r"><span class="muted">Main d’œuvre (${U.num(t.hours)} h × ${U.money(D.rate())})</span><span>${U.money(t.mo)}</span></div><div class="r"><span class="muted">Pièces</span><span>${U.money(t.parts)}</span></div><div class="r"><span class="muted">Total HT</span><span>${U.money(t.ht)}</span></div><div class="r big"><span>Total TTC</span><span>${U.money(t.ttc)}</span></div></div>
            <div class="mt-s"><div class="row between small"><span class="muted">Avancement</span><span>${Math.round(D.woProgress(w) * 100)} %</span></div><div class="progress ${D.woProgress(w) === 1 ? 'green' : ''}" style="margin-top:6px"><i style="width:${D.woProgress(w) * 100}%"></i></div></div>
            ${spentAll ? `<div class="row between small mt-s"><span class="muted">Efficience (vendu / passé)</span><b>${U.pct(U.sum(w.tasks.filter(x => x.done), x => x.hours) * 3600000 / Math.max(1, U.sum(Store.all('timeEntries').filter(e => e.type === 'job' && e.workOrderId === w.id && w.tasks.find(x => x.id === e.taskId && x.done)), D.entryDur)))}</b></div>` : ''}
          </div>
          <div class="card mt"><div class="card-head"><h3>Véhicule</h3>${v ? `<a href="#/vehicules/${v.id}" class="small">Fiche</a>` : ''}</div>
            ${v ? `<dl class="info-grid"><dt>Immat.</dt><dd>${UI.plate(v.plate)}</dd><dt>Modèle</dt><dd>${U.esc(v.brand + ' ' + v.model)} (${v.year})</dd><dt>Énergie</dt><dd>${U.esc(v.fuel)}</dd><dt>Km à l’entrée</dt><dd><input class="inline-input n" style="width:110px" type="number" value="${U.esc(w.mileage)}" data-change="txt" data-f="mileage" aria-label="Kilométrage"></dd><dt>VIN</dt><dd class="small">${U.esc(v.vin)}</dd><dt>CT</dt><dd>${UI.pill({ x: [D.ctStatus(v).label, D.ctStatus(v).color] }, 'x')}</dd></dl>` : '—'}</div>
          <div class="card mt"><div class="card-head"><h3>Client</h3>${c ? `<a href="#/clients/${c.id}" class="small">Fiche</a>` : ''}</div>
            ${c ? `<div class="bold">${U.esc(c.name)}</div><div class="small muted">${U.esc(c.phone)}<br>${U.esc(c.email)}</div>` : '—'}</div>
          <div class="card mt"><div class="card-head"><h3>Documents liés</h3></div><ul class="list">
            ${quotes.map(q => `<li class="click" data-act="goDoc" data-id="${q.id}">${ic('doc')}<div class="l-main">Devis ${U.esc(q.number)}</div>${UI.pill(REF.quote, q.status)}</li>`).join('')}
            ${inv ? `<li class="click" data-act="goDoc" data-id="${inv.id}">${ic('doc')}<div class="l-main">Facture ${U.esc(inv.number)}</div>${UI.pill(REF.invoice, D.docStatus(inv))}</li>` : ''}
            ${appts.map(a => `<li>${ic('calendar')}<div class="l-main">RDV ${U.date(a.date)} ${a.start}<div class="l-sub">${U.esc(D.empFirst(a.employeeId))}</div></div></li>`).join('')}
            ${!quotes.length && !inv && !appts.length ? '<li class="muted small">Aucun document</li>' : ''}</ul>
            ${!appts.length && !locked ? `<button class="btn sm mt-s" data-act="plan">${ic('calendar')}Planifier un rendez-vous</button>` : ''}</div>
          ${locked ? '' : `<button class="btn danger sm mt" data-act="delete">${ic('trash')}Supprimer l’OR</button>`}
        </div>
      </div>`;
  },
  cur() { return Store.get('workOrders', App.route().params[0]); },
  actions: {
    new() { WO.create({}); },
    open(el) { App.go('#/or/' + el.dataset.id); },
    f(el) { App.st().f = el.dataset.v; App.render(); },
    view(el) { App.st().view = el.dataset.v; App.render(); },
    status(el) { const w = this.cur(); w.status = el.value; Store.put('workOrders', w); UI.toast('Statut : ' + REF.wo[w.status][0]); App.render(); },
    txt(el) { const w = this.cur(); w[el.dataset.f] = el.type === 'number' ? +el.value : el.value; Store.put('workOrders', w); },
    taskDone(el) {
      const w = this.cur(); const t = w.tasks.find(x => x.id === el.dataset.t); t.done = el.checked;
      if (t.done) { t.doneAt = Date.now(); t.doneBy = t.employeeId || D.activeEmps()[0]?.id; } else { delete t.doneAt; }
      if (w.tasks.length && w.tasks.every(x => x.done) && w.status !== 'facture') { w.status = 'termine'; UI.toast('Tous les travaux sont terminés — prêt à facturer'); }
      else if (w.status === 'planifie' && t.done) w.status = 'en_cours';
      Store.put('workOrders', w); App.render();
    },
    taskEmp(el) { const w = this.cur(); const t = w.tasks.find(x => x.id === el.dataset.t); t.employeeId = el.value; if (el.value && !w.employeeIds.includes(el.value)) w.employeeIds.push(el.value); Store.put('workOrders', w); App.render(); },
    taskH(el) { const w = this.cur(); w.tasks.find(x => x.id === el.dataset.t).hours = +el.value || 0; Store.put('workOrders', w); App.render(); },
    delTask(el) { const w = this.cur(); w.tasks = w.tasks.filter(x => x.id !== el.dataset.t); Store.put('workOrders', w); App.render(); },
    delPart(el) { const w = this.cur(); const p = w.parts.find(x => x.id === el.dataset.p); if (p.partId) D.moveStock(p.partId, +p.qty, 'Retour ' + w.number, w.number); w.parts = w.parts.filter(x => x.id !== p.id); Store.put('workOrders', w); UI.toast('Pièce retirée et remise en stock'); App.render(); },
    addTask() {
      const w = this.cur();
      UI.modal({ title: 'Ajouter une tâche', body: UI.form([{ n: 'label', l: 'Libellé', req: true }, { n: 'hours', l: 'Temps barème (h)', t: 'number', step: '0.1', v: 1, half: true, req: true }, { n: 'employeeId', l: 'Mécanicien', t: 'select', raw: UI.empOpts(w.employeeIds[0]), half: true }]),
        actions: [{ label: 'Annuler' }, { label: 'Ajouter', cls: 'primary', onClick: m => { const v = UI.read(m); if (!v) return false; w.tasks.push({ id: U.uid(), label: v.label, hours: +v.hours, employeeId: v.employeeId, done: false }); if (v.employeeId && !w.employeeIds.includes(v.employeeId)) w.employeeIds.push(v.employeeId); Store.put('workOrders', w); App.render(); } }] });
    },
    addSvc() {
      const w = this.cur(); const svc = Store.all('services');
      UI.modal({ title: 'Ajouter des prestations', body: `<div class="form-grid"><label class="field"><span>Mécanicien</span><select name="emp">${UI.empOpts(w.employeeIds[0])}</select></label></div><div class="mt-s">${svc.map(s => `<label class="pick"><input type="checkbox" value="${s.id}"><div class="grow"><div class="bold">${U.esc(s.label)}</div><div class="small muted">${U.esc(s.category)}</div></div><span class="num">${U.num(s.hours)} h · ${U.money(s.hours * D.rate())}</span></label>`).join('')}</div>`,
        actions: [{ label: 'Annuler' }, { label: 'Ajouter', cls: 'primary', onClick: m => { const emp = m.querySelector('[name=emp]').value; m.querySelectorAll('input[type=checkbox]:checked').forEach(cb => { const s = Store.get('services', cb.value); w.tasks.push({ id: U.uid(), label: s.label, hours: s.hours, employeeId: emp, done: false }); }); if (emp && !w.employeeIds.includes(emp)) w.employeeIds.push(emp); Store.put('workOrders', w); App.render(); } }] });
    },
    addPart() {
      const w = this.cur();
      const list = q => Store.all('parts').filter(p => U.match(q, p.ref, p.name, p.category, p.brand)).slice(0, 40).map(p => `<label class="pick"><input type="radio" name="pp" value="${p.id}"><div class="grow"><div class="bold">${U.esc(p.name)}</div><div class="small muted">${U.esc(p.ref)} · ${U.esc(p.brand)} · emplacement ${U.esc(p.location)}</div></div><span class="num small ${p.qty <= p.minQty ? 'orange' : 'muted'}">stock ${p.qty}</span><span class="num">${U.money(p.sellPrice)}</span></label>`).join('') || UI.empty('Aucune pièce trouvée');
      UI.modal({ title: 'Sortir une pièce du stock', wide: true, body: `<div class="row"><label class="search grow">${ic('search')}<input data-minput="q" placeholder="Référence, désignation…"></label><label class="field" style="width:110px"><input type="number" name="qty" value="1" min="0.1" step="0.1" aria-label="Quantité"></label></div><div class="mt-s plist">${list('')}</div>`,
        on: { q: (el, e, m) => { m.querySelector('.plist').innerHTML = list(el.value); } },
        actions: [{ label: 'Annuler' }, { label: 'Ajouter à l’OR', cls: 'primary', onClick: m => { const r = m.querySelector('input[name=pp]:checked'); if (!r) { UI.toast('Sélectionnez une pièce', 'alert'); return false; } WO.addPart(w, r.value, +m.querySelector('[name=qty]').value || 1); UI.toast('Pièce ajoutée — stock mis à jour'); App.render(); } }] });
    },
    print() { Print.run(Print.wo(this.cur())); },
    quote() { const d = WO.quote(this.cur()); UI.toast(`Devis ${d.number} créé`); App.go('#/doc/' + d.id); },
    invoice() {
      const w = this.cur();
      if (!w.tasks.length && !w.parts.length) return UI.toast('Rien à facturer sur cet OR', 'alert');
      const notDone = w.tasks.filter(t => !t.done).length;
      UI.confirm(notDone ? `${U.plural(notDone, 'tâche')} non terminée(s). Facturer quand même ?` : `Générer la facture de ${U.money(D.woTotals(w).ttc)} TTC ?`, () => { const d = WO.invoice(w); UI.toast(`Facture ${d.number} créée`); App.go('#/doc/' + d.id); }, { title: 'Facturer l’OR', yes: 'Créer la facture', cls: 'primary' });
    },
    goDoc(el) { App.go('#/doc/' + el.dataset.id); },
    plan() { App.views.planning.actions.planWo({ dataset: { id: this.cur().id } }); },
    delete() { const w = this.cur(); UI.confirm(`Supprimer ${w.number} ? Les pièces seront remises en stock.`, () => { w.parts.forEach(p => p.partId && D.moveStock(p.partId, +p.qty, 'Annulation ' + w.number, w.number)); Store.del('workOrders', w.id); App.go('#/or'); }); },
  },
};
