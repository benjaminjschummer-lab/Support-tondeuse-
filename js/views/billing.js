'use strict';
const Billing = {
  create(kind, o = {}) {
    const s = Store.data.settings;
    return Store.put('documents', Object.assign({ kind, number: Store.next(kind), date: U.today(), dueDate: U.addDays(U.today(), kind === 'devis' ? s.quoteValidity : (D.client(o.clientId)?.type === 'pro' ? s.paymentDays : 0)), status: kind === 'devis' ? 'brouillon' : undefined, clientId: '', vehicleId: '', lines: [], payments: [], notes: kind === 'devis' ? `Devis valable ${s.quoteValidity} jours.` : '' }, o));
  },
  pay(doc) {
    const rest = D.remaining(doc);
    UI.modal({ title: `Encaisser ${doc.number}`, body: UI.form([
      { n: 'amount', l: 'Montant (€)', t: 'number', step: '0.01', v: rest.toFixed(2), req: true, half: true },
      { n: 'date', l: 'Date', t: 'date', v: U.today(), req: true, half: true },
      { n: 'method', l: 'Mode de règlement', t: 'select', opts: Object.entries(REF.payMethod) },
      { n: 'ref', l: 'Référence (n° chèque, transaction…)' }]) + `<p class="small muted">Reste à payer : <b>${U.money(rest)}</b></p>`,
      actions: [{ label: 'Annuler' }, { label: 'Enregistrer le paiement', cls: 'primary', onClick: m => { const v = UI.read(m); if (!v) return false; if (!(v.amount > 0)) { UI.toast('Montant invalide', 'alert'); return false; } doc.payments = doc.payments || []; doc.payments.push({ id: U.uid(), ...v }); Store.put('documents', doc); UI.toast(D.docStatus(doc) === 'payee' ? 'Facture soldée' : 'Paiement enregistré'); App.render(); } }] });
  },
};

App.views.facturation = {
  title: 'Facturation',
  render() {
    const st = App.st('facturation'); st.tab = st.tab || 'facture'; st.f = st.f || 'tous';
    const docs = Store.all('documents');
    const today = U.today(); const m = today.slice(0, 7);
    const inv = docs.filter(d => d.kind === 'facture');
    const unpaid = inv.filter(d => D.docStatus(d) !== 'payee');
    const quotesOpen = docs.filter(d => d.kind === 'devis' && ['brouillon', 'envoye'].includes(d.status));
    const kpis = `<div class="grid g4">${UI.kpi('Facturé ce mois (HT)', U.money0(D.revenue(m + '-01', m + '-31')), U.plural(inv.filter(d => d.date.startsWith(m)).length, 'facture'), 'euro')}${UI.kpi('Encaissé ce mois', U.money0(U.sum(inv.flatMap(d => d.payments || []).filter(p => p.date.startsWith(m)), p => p.amount)), 'TTC', 'check')}${UI.kpi('Reste à encaisser', U.money0(U.sum(unpaid, D.remaining)), `<span class="red">${unpaid.filter(d => D.docStatus(d) === 'retard').length} en retard</span>`, 'clock')}${UI.kpi('Devis en attente', U.money0(U.sum(quotesOpen, d => D.docTotals(d).ht)), U.plural(quotesOpen.length, 'devis', 'devis') + ' HT', 'doc')}</div>`;
    const tabs = UI.seg('tab', [['facture', 'Factures'], ['devis', 'Devis'], ['avoir', 'Avoirs'], ['paiements', 'Encaissements']], st.tab);
    let body;
    if (st.tab === 'paiements') {
      const pays = inv.flatMap(d => (d.payments || []).map(p => ({ p, d }))).sort((a, b) => b.p.date.localeCompare(a.p.date));
      const byM = Object.entries(REF.payMethod).map(([k, l]) => [l, U.sum(pays.filter(x => x.p.method === k && x.p.date.startsWith(m)), x => x.p.amount)]);
      body = `<div class="card"><div class="card-head"><h3>Encaissements du mois par mode</h3></div>${byM.map(([l, v]) => `<div class="hbar"><span>${l}</span><div class="track"><i style="width:${v / Math.max(1, ...byM.map(x => x[1])) * 100}%"></i></div><span class="num small">${U.money(v)}</span></div>`).join('')}</div>
        <div class="card flush mt">${UI.table([{ h: 'Date', f: x => U.date(x.p.date) }, { h: 'Facture', f: x => `<b>${U.esc(x.d.number)}</b>` }, { h: 'Client', f: x => U.esc(D.clientName(x.d.clientId)) }, { h: 'Mode', f: x => U.esc(REF.payMethod[x.p.method] || x.p.method) }, { h: 'Référence', f: x => `<span class="small">${U.esc(x.p.ref || '')}</span>` }, { h: 'Montant', cls: 'right', f: x => `<span class="num bold">${U.money(x.p.amount)}</span>` }], pays.slice(0, 200), { stack: true, row: x => `class="click" data-act="open" data-id="${x.d.id}"`, empty: 'Aucun encaissement' })}</div>`;
    } else {
      const ref = st.tab === 'devis' ? REF.quote : REF.invoice;
      let rows = docs.filter(d => d.kind === st.tab).sort((a, b) => (b.date + b.number).localeCompare(a.date + a.number));
      const filters = st.tab === 'facture' ? [['tous', 'Toutes'], ['impayees', 'Non soldées'], ['retard', 'En retard'], ['payee', 'Payées']] : st.tab === 'devis' ? [['tous', 'Tous'], ['ouverts', 'En attente'], ['accepte', 'Acceptés'], ['refuse', 'Refusés']] : [['tous', 'Tous']];
      const fx = { tous: () => true, impayees: d => D.docStatus(d) !== 'payee', retard: d => D.docStatus(d) === 'retard', payee: d => D.docStatus(d) === 'payee', ouverts: d => ['brouillon', 'envoye'].includes(d.status), accepte: d => d.status === 'accepte' || d.status === 'converti', refuse: d => d.status === 'refuse' };
      rows = rows.filter(fx[st.f] || fx.tous).filter(d => U.match(st.q, d.number, D.clientName(d.clientId), D.veh(d.vehicleId)?.plate));
      const sumTtc = U.sum(rows, d => D.docTotals(d).ttc);
      body = `<div class="toolbar">${UI.search('doc-q', st.q, 'N°, client, immatriculation…')}${UI.seg('f', filters, filters.some(f => f[0] === st.f) ? st.f : 'tous')}<span class="grow"></span>${UI.btn('Export CSV', 'csv', '', 'download')}</div>
        <div class="card flush">${UI.table([
          { h: 'N°', f: d => `<b>${U.esc(d.number)}</b>` }, { h: 'Date', f: d => U.date(d.date) },
          { h: 'Client', f: d => U.esc(D.clientName(d.clientId)) }, { h: 'Véhicule', f: d => d.vehicleId ? UI.plate(D.veh(d.vehicleId)?.plate) : '—' },
          { h: 'HT', cls: 'right', f: d => `<span class="num">${U.money(D.docTotals(d).ht)}</span>` }, { h: 'TTC', cls: 'right', f: d => `<span class="num bold">${U.money(D.docTotals(d).ttc)}</span>` },
          ...(st.tab === 'facture' ? [{ h: 'Reste dû', cls: 'right', f: d => { const r = D.remaining(d); return `<span class="num ${r > 0 ? '' : 'faint'}">${r > 0 ? U.money(r) : '—'}</span>`; } }] : []),
          { h: 'Statut', f: d => UI.pill(ref, D.docStatus(d)) },
        ], rows.slice(0, 300), { stack: true, row: d => `class="click" data-act="open" data-id="${d.id}"`, empty: 'Aucun document', emptyIcon: 'doc', foot: rows.length ? `<tr><td colspan="5">${U.plural(rows.length, 'document')}</td><td class="right num">${U.money(sumTtc)}</td><td colspan="2"></td></tr>` : '' })}</div>`;
    }
    return `${UI.head('Facturation', 'Devis, factures, avoirs et encaissements', `${UI.btn('Nouveau devis', 'newQ', '', 'plus')}${UI.btn('Nouvelle facture', 'newI', 'primary', 'plus')}`)}${kpis}<div class="toolbar mt">${tabs}</div>${body}`;
  },
  actions: {
    tab(el) { const s = App.st(); s.tab = el.dataset.v; s.f = 'tous'; App.render(); },
    f(el) { App.st().f = el.dataset.v; App.render(); },
    open(el) { App.go('#/doc/' + el.dataset.id); },
    newQ() { const d = Billing.create('devis'); App.go('#/doc/' + d.id); },
    newI() { const d = Billing.create('facture'); App.go('#/doc/' + d.id); },
    csv() {
      const s = App.st(); const rows = [['N°', 'Type', 'Date', 'Échéance', 'Client', 'Immatriculation', 'HT', 'TVA', 'TTC', 'Payé', 'Statut']];
      Store.all('documents').filter(d => d.kind === s.tab).sort(U.by('date')).forEach(d => { const t = D.docTotals(d); rows.push([d.number, d.kind, d.date, d.dueDate, D.clientName(d.clientId), D.veh(d.vehicleId)?.plate || '', t.ht.toFixed(2), t.tva.toFixed(2), t.ttc.toFixed(2), D.paid(d).toFixed(2), D.docStatusRef(d)[D.docStatus(d)]?.[0]]); });
      U.download(`${s.tab}s-${U.today()}.csv`, '﻿' + U.csv(rows), 'text/csv'); UI.toast('Export généré');
    },
  },
};

/* ---------- Éditeur de document ---------- */
App.views.doc = {
  title: 'Document',
  render(id) {
    const d = Store.get('documents', id); if (!d) return UI.head('Document introuvable', '', '', ['#/facturation', 'Facturation']);
    const name = { facture: 'Facture', devis: 'Devis', avoir: 'Avoir' }[d.kind];
    const locked = d.kind === 'facture' && (d.payments || []).length > 0 || d.status === 'converti';
    const st = D.docStatus(d); const ref = D.docStatusRef(d);
    const lines = d.lines.map((l, i) => `<tr>
      <td><select class="inline-input" data-change="line" data-i="${i}" data-f="kind" ${locked ? 'disabled' : ''} aria-label="Type">${UI.opts(Object.entries(REF.lineKind), l.kind)}</select></td>
      <td class="lbl-in"><input class="inline-input" id="l${i}-label" value="${U.esc(l.label)}" data-change="line" data-i="${i}" data-f="label" ${locked ? 'disabled' : ''} aria-label="Désignation"></td>
      <td><input class="inline-input n" id="l${i}-qty" style="width:70px" type="number" step="0.1" value="${l.qty}" data-change="line" data-i="${i}" data-f="qty" ${locked ? 'disabled' : ''} aria-label="Quantité"></td>
      <td><input class="inline-input n" id="l${i}-price" style="width:96px" type="number" step="0.01" value="${l.price}" data-change="line" data-i="${i}" data-f="price" ${locked ? 'disabled' : ''} aria-label="Prix unitaire"></td>
      <td><input class="inline-input n" id="l${i}-disc" style="width:60px" type="number" step="1" min="0" max="100" value="${l.discount || 0}" data-change="line" data-i="${i}" data-f="discount" ${locked ? 'disabled' : ''} aria-label="Remise %"></td>
      <td><select class="inline-input" data-change="line" data-i="${i}" data-f="tva" ${locked ? 'disabled' : ''} aria-label="TVA">${UI.opts([[20, '20 %'], [10, '10 %'], [5.5, '5,5 %'], [0, '0 %']], l.tva)}</select></td>
      <td class="right num" id="lt${i}">${U.money(D.lineTotal(l))}</td>
      <td class="actions">${locked ? '' : `<button class="icon-btn" data-act="delLine" data-i="${i}" aria-label="Supprimer la ligne">${ic('trash')}</button>`}</td></tr>`).join('');
    const actions = [];
    if (d.kind === 'devis') {
      actions.push(`<select class="input" style="width:auto" data-change="qstatus" aria-label="Statut">${UI.opts(Object.entries(REF.quote).map(([k, v]) => [k, v[0]]), d.status)}</select>`);
      if (d.status !== 'converti') actions.push(UI.btn('Convertir en facture', 'convert', '', 'doc'));
      if (!d.workOrderId) actions.push(UI.btn('Créer l’OR', 'mkwo', '', 'wrench'));
    }
    if (d.kind === 'facture') { actions.push(UI.btn('Avoir', 'credit', '', 'doc')); if (st !== 'payee') actions.push(UI.btn('Encaisser', 'pay', 'success', 'euro')); }
    actions.push(UI.btn('Dupliquer', 'dup', '', 'copy'), UI.btn('Imprimer / PDF', 'print', 'primary', 'print'));
    const back = d.kind === 'devis' ? 'Devis' : d.kind === 'avoir' ? 'Avoirs' : 'Factures';
    return `${UI.head(`${name} ${d.number}`, `${UI.pill(ref, st)}${d.workOrderId ? ` &nbsp;<a href="#/or/${d.workOrderId}">${U.esc(Store.get('workOrders', d.workOrderId)?.number || 'OR')}</a>` : ''}${locked ? ' &nbsp;<span class="small faint">Document verrouillé (paiement enregistré)</span>' : ''}`, actions.join(''), ['#/facturation', back])}
      <div class="card"><div class="form-grid" style="grid-template-columns:repeat(4,minmax(0,1fr))">
        <label class="field half"><span>Client</span><select data-change="head" data-f="clientId" ${locked ? 'disabled' : ''}>${UI.clientOpts(d.clientId)}</select></label>
        <label class="field half"><span>Véhicule</span><select data-change="head" data-f="vehicleId" ${locked ? 'disabled' : ''}>${UI.vehOpts(d.clientId, d.vehicleId)}</select></label>
        <label class="field half"><span>Date</span><input type="date" value="${d.date}" data-change="head" data-f="date" ${locked ? 'disabled' : ''}></label>
        <label class="field half"><span>${d.kind === 'devis' ? 'Valable jusqu’au' : 'Échéance'}</span><input type="date" value="${d.dueDate || ''}" data-change="head" data-f="dueDate"></label>
      </div></div>
      <div class="card mt flush"><div class="card-head"><h3>Lignes</h3>${locked ? '' : `<div class="row">${UI.btn('Main d’œuvre', 'addMo', 'sm', 'plus')}${UI.btn('Prestation', 'addSvc', 'sm', 'plus')}${UI.btn('Pièce du stock', 'addPart', 'sm', 'plus')}${UI.btn('Ligne libre', 'addFree', 'sm', 'plus')}</div>`}</div>
        <div class="table-wrap"><table class="t doc-lines"><thead><tr><th>Type</th><th>Désignation</th><th class="right">Qté</th><th class="right">PU HT</th><th class="right">Rem. %</th><th>TVA</th><th class="right">Total HT</th><th></th></tr></thead><tbody>${lines || `<tr><td colspan="8">${UI.empty('Ajoutez des lignes avec les boutons ci-dessus', 'doc')}</td></tr>`}</tbody></table></div>
        <div style="padding:16px 20px" class="row between"><label class="field" style="flex:1 1 280px;max-width:480px"><span>Notes / conditions</span><textarea data-change="head" data-f="notes" id="doc-notes">${U.esc(d.notes || '')}</textarea></label><div class="totals" id="doc-totals">${this.totals(d)}</div></div></div>
      ${d.kind === 'facture' ? `<div class="card flush mt"><div class="card-head"><h3>Règlements</h3>${st !== 'payee' ? UI.btn('Encaisser', 'pay', 'sm success', 'euro') : ''}</div>${UI.table([{ h: 'Date', f: p => U.date(p.date) }, { h: 'Mode', f: p => U.esc(REF.payMethod[p.method] || p.method) }, { h: 'Référence', f: p => U.esc(p.ref || '') }, { h: 'Montant', cls: 'right', f: p => `<span class="num">${U.money(p.amount)}</span>` }, { h: '', cls: 'actions', f: p => `<button class="icon-btn" data-act="delPay" data-id="${p.id}" aria-label="Supprimer">${ic('trash')}</button>` }], d.payments || [], { empty: 'Aucun règlement' })}</div>` : ''}
      ${locked ? '' : `<button class="btn danger sm mt" data-act="del">${ic('trash')}Supprimer ce document</button>`}`;
  },
  totals(d) {
    const t = D.docTotals(d);
    return `<div class="r"><span class="muted">Main d’œuvre</span><span>${U.money(t.byKind.mo)}</span></div><div class="r"><span class="muted">Pièces</span><span>${U.money(t.byKind.piece)}</span></div>${t.byKind.divers ? `<div class="r"><span class="muted">Divers</span><span>${U.money(t.byKind.divers)}</span></div>` : ''}
      <div class="r"><span>Total HT</span><span>${U.money(t.ht)}</span></div>${Object.entries(t.byRate).map(([r, b]) => `<div class="r"><span class="muted">TVA ${U.num(r)} %</span><span>${U.money(b * r / 100)}</span></div>`).join('')}
      <div class="r big"><span>Total TTC</span><span>${U.money(t.ttc)}</span></div>${d.kind === 'facture' && D.paid(d) ? `<div class="r"><span class="muted">Réglé</span><span>${U.money(D.paid(d))}</span></div><div class="r bold"><span>Reste dû</span><span>${U.money(D.remaining(d))}</span></div>` : ''}`;
  },
  doc() { return Store.get('documents', App.route().params[0]); },
  push(d, l) { d.lines.push(Object.assign({ id: U.uid(), qty: 1, discount: 0, tva: D.tva(), unit: 'u' }, l)); Store.put('documents', d); App.render(); },
  actions: {
    line(el) {
      const d = this.doc(); const l = d.lines[+el.dataset.i]; const f = el.dataset.f;
      l[f] = ['qty', 'price', 'discount', 'tva'].includes(f) ? (parseFloat(el.value) || 0) : el.value;
      if (f === 'kind') l.unit = l.kind === 'mo' ? 'h' : 'u';
      Store.put('documents', d);
      const lt = document.getElementById('lt' + el.dataset.i); if (lt) lt.textContent = U.money(D.lineTotal(l));
      document.getElementById('doc-totals').innerHTML = App.views.doc.totals(d);
    },
    head(el) { const d = this.doc(); d[el.dataset.f] = el.value; if (el.dataset.f === 'clientId') d.vehicleId = ''; Store.put('documents', d); if (el.dataset.f === 'clientId') App.render(); },
    qstatus(el) { const d = this.doc(); d.status = el.value; Store.put('documents', d); App.render(); },
    delLine(el) { const d = this.doc(); d.lines.splice(+el.dataset.i, 1); Store.put('documents', d); App.render(); },
    addMo() { App.views.doc.push(this.doc(), { kind: 'mo', label: 'Main d’œuvre', qty: 1, unit: 'h', price: D.rate() }); },
    addFree() { App.views.doc.push(this.doc(), { kind: 'divers', label: '', price: 0 }); setTimeout(() => { const d = this.doc(); const el = document.getElementById(`l${d.lines.length - 1}-label`); el && el.focus(); }, 0); },
    addSvc() {
      const d = this.doc();
      UI.modal({ title: 'Ajouter une prestation', body: Store.all('services').map(s => `<label class="pick"><input type="checkbox" value="${s.id}"><div class="grow"><b>${U.esc(s.label)}</b><div class="small muted">${U.esc(s.category)}</div></div><span class="num">${U.num(s.hours)} h · ${U.money(s.hours * D.rate())}</span></label>`).join(''),
        actions: [{ label: 'Annuler' }, { label: 'Ajouter', cls: 'primary', onClick: m => { m.querySelectorAll('input:checked').forEach(cb => { const s = Store.get('services', cb.value); d.lines.push({ id: U.uid(), kind: 'mo', label: s.label, qty: s.hours, unit: 'h', price: D.rate(), tva: D.tva(), discount: 0 }); }); Store.put('documents', d); App.render(); } }] });
    },
    addPart() {
      const d = this.doc();
      const list = q => Store.all('parts').filter(p => U.match(q, p.ref, p.name, p.brand)).slice(0, 40).map(p => `<label class="pick"><input type="radio" name="pp" value="${p.id}"><div class="grow"><b>${U.esc(p.name)}</b><div class="small muted">${U.esc(p.ref)} · stock ${p.qty}</div></div><span class="num">${U.money(p.sellPrice)}</span></label>`).join('');
      UI.modal({ title: 'Ajouter une pièce', wide: true, body: `<label class="search">${ic('search')}<input data-minput="q" placeholder="Rechercher…"></label><div class="plist mt-s">${list('')}</div><p class="small faint">Sur un devis ou une facture directe, le stock n’est décrémenté qu’en utilisant les pièces depuis un OR.</p>`,
        on: { q: (el, e, m) => { m.querySelector('.plist').innerHTML = list(el.value); } },
        actions: [{ label: 'Annuler' }, { label: 'Ajouter', cls: 'primary', onClick: m => { const r = m.querySelector('input[name=pp]:checked'); if (!r) return false; const p = D.part(r.value); App.views.doc.push(d, { kind: 'piece', label: `${p.ref} — ${p.name}`, price: p.sellPrice, partId: p.id }); } }] });
    },
    pay() { Billing.pay(this.doc()); },
    delPay(el) { const d = this.doc(); UI.confirm('Supprimer ce règlement ?', () => { d.payments = d.payments.filter(p => p.id !== el.dataset.id); Store.put('documents', d); App.render(); }); },
    print() { Print.run(Print.doc(this.doc())); },
    dup() { const d = this.doc(); const n = Billing.create(d.kind, { clientId: d.clientId, vehicleId: d.vehicleId, lines: d.lines.map(l => ({ ...l, id: U.uid() })), notes: d.notes }); UI.toast(`${n.number} créé`); App.go('#/doc/' + n.id); },
    convert() {
      const d = this.doc(); if (!d.clientId) return UI.toast('Choisissez un client', 'alert');
      const inv = Billing.create('facture', { clientId: d.clientId, vehicleId: d.vehicleId, workOrderId: d.workOrderId, lines: d.lines.map(l => ({ ...l, id: U.uid() })), notes: `Selon devis ${d.number}.`, quoteId: d.id });
      d.status = 'converti'; Store.put('documents', d);
      if (d.workOrderId) { const w = Store.get('workOrders', d.workOrderId); if (w) { w.status = 'facture'; w.invoiceId = inv.id; Store.put('workOrders', w); } }
      UI.toast(`Facture ${inv.number} créée`); App.go('#/doc/' + inv.id);
    },
    mkwo() {
      const d = this.doc(); if (!d.clientId || !d.vehicleId) return UI.toast('Renseignez le client et le véhicule', 'alert');
      const wo = WO.build({ clientId: d.clientId, vehicleId: d.vehicleId, complaint: `Selon devis ${d.number}` });
      d.lines.filter(l => l.kind === 'mo').forEach(l => wo.tasks.push({ id: U.uid(), label: l.label, hours: +l.qty, employeeId: '', done: false }));
      Store.put('workOrders', wo); d.workOrderId = wo.id; if (d.status !== 'converti') d.status = 'accepte'; Store.put('documents', d);
      UI.toast(`${wo.number} créé — ajoutez les pièces depuis le stock dans l’OR`); App.go('#/or/' + wo.id);
    },
    credit() {
      const d = this.doc();
      UI.confirm(`Créer un avoir annulant la facture ${d.number} ?`, () => { const a = Billing.create('avoir', { clientId: d.clientId, vehicleId: d.vehicleId, lines: d.lines.map(l => ({ ...l, id: U.uid() })), notes: `Avoir sur facture ${d.number}.`, invoiceId: d.id }); App.go('#/doc/' + a.id); }, { title: 'Avoir', yes: 'Créer l’avoir', cls: 'primary' });
    },
    del() { const d = this.doc(); UI.confirm(`Supprimer ${d.number} ?`, () => { Store.del('documents', d.id); const w = d.workOrderId && Store.get('workOrders', d.workOrderId); if (w && w.invoiceId === d.id) { w.status = 'termine'; delete w.invoiceId; Store.put('workOrders', w); } App.go('#/facturation'); }); },
  },
};
