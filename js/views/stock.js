'use strict';
App.views.stock = {
  title: 'Stock & achats',
  render() {
    const st = App.st('stock'); st.tab = st.tab || 'articles'; st.cat = st.cat || '';
    const parts = Store.all('parts'); const low = D.lowStock();
    const tabs = UI.seg('tab', [['articles', 'Articles'], ['mouvements', 'Mouvements'], ['commandes', 'Commandes', Store.all('purchaseOrders').filter(p => p.status !== 'recue' && p.status !== 'annulee').length || null], ['fournisseurs', 'Fournisseurs'], ['materiel', 'Matériel atelier']], st.tab);
    let body = '', act = '';
    if (st.tab === 'articles') {
      act = `${UI.btn('Commander les alertes', 'reorder', '', 'truck')}${UI.btn('Nouvel article', 'newPart', 'primary', 'plus')}`;
      const rows = parts.filter(p => !st.cat || p.category === st.cat).filter(p => !st.low || p.qty <= p.minQty).filter(p => U.match(st.q, p.ref, p.name, p.brand, p.location)).sort(U.by('ref'));
      body = `<div class="grid g4">${UI.kpi('Références', parts.length, `${new Set(parts.map(p => p.category)).size} catégories`, 'box')}${UI.kpi('Valeur du stock', U.money0(D.stockValue()), 'Au prix d’achat HT', 'euro')}${UI.kpi('Sous le seuil', `<span class="${low.length ? 'orange' : ''}">${low.length}</span>`, low.filter(p => p.qty <= 0).length + ' en rupture', 'alert')}${UI.kpi('Marge moyenne', U.pct(U.sum(parts.filter(p => p.sellPrice), p => (p.sellPrice - p.buyPrice) / p.sellPrice) / Math.max(1, parts.filter(p => p.sellPrice).length)), 'Sur prix de vente', 'chart')}</div>
        <div class="toolbar mt">${UI.search('st-q', st.q, 'Référence, désignation, marque…')}<select class="input" style="width:auto" data-change="cat" aria-label="Catégorie">${UI.opts(REF.partCats, st.cat, 'Toutes catégories')}</select><label class="row small" style="gap:6px"><input type="checkbox" data-change="low" ${st.low ? 'checked' : ''}>Alertes seulement</label></div>
        <div class="card flush">${UI.table([
          { h: 'Réf.', f: p => `<b>${U.esc(p.ref)}</b>` }, { h: 'Désignation', f: p => `${U.esc(p.name)}<div class="small muted">${U.esc(p.brand)} · ${U.esc(p.category)}</div>` },
          { h: 'Empl.', f: p => `<span class="tag">${U.esc(p.location)}</span>` },
          { h: 'Stock', cls: 'right', f: p => `<span class="num bold ${p.qty <= 0 ? 'red' : p.qty <= p.minQty ? 'orange' : ''}">${U.num(p.qty)}</span><div class="small faint">min ${p.minQty}</div>` },
          { h: 'Achat HT', cls: 'right', f: p => `<span class="num">${U.money(p.buyPrice)}</span>` }, { h: 'Vente HT', cls: 'right', f: p => `<span class="num">${p.sellPrice ? U.money(p.sellPrice) : '—'}</span>` },
          { h: 'Marge', cls: 'right', f: p => `<span class="num small">${p.sellPrice ? U.pct((p.sellPrice - p.buyPrice) / p.sellPrice) : '—'}</span>` },
          { h: 'Fournisseur', f: p => `<span class="small">${U.esc(Store.get('suppliers', p.supplierId)?.name || '—')}</span>` },
          { h: '', cls: 'actions', f: p => `<button class="btn sm" data-act="adjust" data-id="${p.id}">± Stock</button> <button class="icon-btn" data-act="editPart" data-id="${p.id}" aria-label="Modifier">${ic('edit')}</button>` },
        ], rows, { stack: true, empty: 'Aucun article' })}</div>`;
    } else if (st.tab === 'mouvements') {
      const mv = Store.all('stockMoves').slice().sort((a, b) => b.date - a.date).slice(0, 300);
      body = `<div class="card flush">${UI.table([{ h: 'Date', f: m => `<span class="num">${U.date(U.tsIso(m.date))} ${U.time(m.date)}</span>` }, { h: 'Article', f: m => { const p = D.part(m.partId); return p ? `<b>${U.esc(p.ref)}</b> ${U.esc(p.name)}` : '—'; } }, { h: 'Mouvement', cls: 'right', f: m => `<span class="num bold ${m.qty < 0 ? 'red' : 'green'}">${m.qty > 0 ? '+' : ''}${U.num(m.qty)}</span>` }, { h: 'Motif', f: m => U.esc(m.reason) }], mv, { stack: true, empty: 'Aucun mouvement' })}</div>`;
    } else if (st.tab === 'commandes') {
      act = UI.btn('Nouvelle commande', 'newPo', 'primary', 'plus');
      const pos = Store.all('purchaseOrders').slice().sort((a, b) => b.date.localeCompare(a.date));
      body = `<div class="card flush">${UI.table([{ h: 'N°', f: p => `<b>${U.esc(p.number)}</b>` }, { h: 'Fournisseur', f: p => U.esc(Store.get('suppliers', p.supplierId)?.name || '—') }, { h: 'Date', f: p => U.date(p.date) }, { h: 'Livraison prévue', f: p => `<span class="${p.status === 'commandee' && p.expected < U.today() ? 'red' : ''}">${U.date(p.expected)}</span>` }, { h: 'Articles', f: p => `<span class="small">${p.lines.map(l => `${l.qty} × ${U.esc(D.part(l.partId)?.ref || '?')}`).join(', ')}</span>` }, { h: 'Total HT', cls: 'right', f: p => `<span class="num">${U.money(U.sum(p.lines, l => l.qty * l.price))}</span>` }, { h: 'Statut', f: p => UI.pill(REF.po, p.status) }], pos, { stack: true, row: p => `class="click" data-act="po" data-id="${p.id}"`, empty: 'Aucune commande', emptyIcon: 'truck' })}</div>`;
    } else if (st.tab === 'fournisseurs') {
      act = UI.btn('Nouveau fournisseur', 'newSup', 'primary', 'plus');
      body = `<div class="card flush">${UI.table([{ h: 'Fournisseur', f: s => `<b>${U.esc(s.name)}</b><div class="small muted">${U.esc(s.notes || '')}</div>` }, { h: 'Contact', f: s => U.esc(s.contact) }, { h: 'Téléphone', f: s => U.esc(s.phone) }, { h: 'E-mail', f: s => `<a href="mailto:${U.esc(s.email)}">${U.esc(s.email)}</a>` }, { h: 'Délai', f: s => `${s.delay} j` }, { h: 'Articles', cls: 'right', f: s => Store.all('parts').filter(p => p.supplierId === s.id).length }], Store.all('suppliers'), { stack: true, row: s => `class="click" data-act="editSup" data-id="${s.id}"` })}</div>`;
    } else {
      act = UI.btn('Nouvel équipement', 'newEq', 'primary', 'plus');
      body = `<div class="card flush">${UI.table([{ h: 'Équipement', f: e => `<b>${U.esc(e.name)}</b><div class="small muted">${U.esc(e.brand)} · n° ${U.esc(e.serial)}</div>` }, { h: 'Dernière vérif.', f: e => U.date(e.lastCheck) }, { h: 'Prochaine', f: e => U.date(e.nextCheck) }, { h: 'État', f: e => { const s = D.equipStatus(e); return `<span class="pill ${s[1]}">${s[0]}</span>`; } }, { h: 'Notes', f: e => `<span class="small">${U.esc(e.notes || '')}</span>` }, { h: '', cls: 'actions', f: e => `<button class="btn sm" data-act="checked" data-id="${e.id}">Vérifié aujourd’hui</button>` }], Store.all('equipment'), { stack: true, row: e => `class="click" data-act="editEq" data-id="${e.id}"` })}</div>`;
    }
    return `${UI.head('Stock & achats', 'Pièces, mouvements, commandes fournisseurs et matériel', act)}<div class="toolbar">${tabs}</div>${body}`;
  },
  partForm(p) {
    UI.edit('parts', p, [
      { n: 'ref', l: 'Référence', v: p.ref, req: true, half: true }, { n: 'brand', l: 'Marque', v: p.brand, half: true },
      { n: 'name', l: 'Désignation', v: p.name, req: true },
      { n: 'category', l: 'Catégorie', t: 'select', opts: REF.partCats, v: p.category, half: true }, { n: 'location', l: 'Emplacement', v: p.location, half: true },
      { n: 'supplierId', l: 'Fournisseur', t: 'select', opts: Store.all('suppliers').map(s => [s.id, s.name]), v: p.supplierId, empty: '—', half: true },
      { n: 'minQty', l: 'Seuil d’alerte', t: 'number', v: p.minQty ?? 1, half: true },
      { n: 'buyPrice', l: 'Prix d’achat HT', t: 'number', step: '0.01', v: p.buyPrice, half: true }, { n: 'sellPrice', l: 'Prix de vente HT', t: 'number', step: '0.01', v: p.sellPrice, half: true },
      ...(p.id ? [] : [{ n: 'qty', l: 'Stock initial', t: 'number', v: 0, half: true }]),
    ], { title: p.id ? p.ref : 'Nouvel article' });
  },
  poForm(po) {
    const isNew = !po.id; po.lines = po.lines || [];
    const lineRows = () => po.lines.map((l, i) => `<tr><td><select class="input" data-mchange="lp" data-i="${i}">${UI.opts(Store.all('parts').map(p => [p.id, `${p.ref} — ${p.name}`]), l.partId)}</select></td><td><input class="input" style="width:80px" type="number" value="${l.qty}" data-mchange="lq" data-i="${i}"></td><td><input class="input" style="width:100px" type="number" step="0.01" value="${l.price}" data-mchange="lpr" data-i="${i}"></td><td><button class="icon-btn" data-mact="ld" data-i="${i}">${ic('trash')}</button></td></tr>`).join('');
    const body = () => `${UI.form([{ n: 'supplierId', l: 'Fournisseur', t: 'select', opts: Store.all('suppliers').map(s => [s.id, s.name]), v: po.supplierId, half: true, req: true }, { n: 'expected', l: 'Livraison prévue', t: 'date', v: po.expected || U.addDays(U.today(), 2), half: true }, { n: 'notes', l: 'Notes', v: po.notes }])}
      <div class="table-wrap mt-s"><table class="t"><thead><tr><th>Article</th><th>Qté</th><th>PU HT</th><th></th></tr></thead><tbody id="po-lines">${lineRows()}</tbody></table></div><button class="btn sm mt-s" data-mact="la">${ic('plus')}Ajouter une ligne</button>`;
    const refresh = m => { m.querySelector('#po-lines').innerHTML = lineRows(); };
    const actions = [];
    if (!isNew && po.status === 'brouillon') actions.push({ label: 'Marquer commandée', onClick: m => { const v = UI.read(m); if (!v) return false; Object.assign(po, v, { status: 'commandee' }); Store.put('purchaseOrders', po); UI.toast('Commande passée'); App.render(); } });
    if (!isNew && po.status === 'commandee') actions.push({ label: 'Réceptionner', cls: 'success', icon: 'check', onClick: () => { po.lines.forEach(l => { D.moveStock(l.partId, +l.qty, 'Réception ' + po.number, po.number); const p = D.part(l.partId); if (p) p.buyPrice = +l.price; }); po.status = 'recue'; po.receivedAt = U.today(); Store.put('purchaseOrders', po); UI.toast('Marchandise réceptionnée — stock mis à jour'); App.render(); } });
    if (!isNew && po.status !== 'recue') actions.push({ label: 'Supprimer', cls: 'danger', onClick: () => { Store.del('purchaseOrders', po.id); App.render(); } });
    actions.push('|', { label: 'Fermer' });
    if (po.status !== 'recue') actions.push({ label: 'Enregistrer', cls: 'primary', onClick: m => { const v = UI.read(m); if (!v) return false; Object.assign(po, v); if (!po.number) po.number = Store.next('po'); po.date = po.date || U.today(); po.status = po.status || 'brouillon'; Store.put('purchaseOrders', po); UI.toast('Commande enregistrée'); App.render(); } });
    UI.modal({ title: isNew ? 'Nouvelle commande fournisseur' : `Commande ${po.number}`, wide: true, body: body(), actions,
      on: {
        la: (b, e, m) => { const p = Store.all('parts')[0]; po.lines.push({ partId: p.id, qty: 1, price: p.buyPrice }); refresh(m); },
        ld: (b, e, m) => { po.lines.splice(+b.dataset.i, 1); refresh(m); },
        lp: (el, e, m) => { const l = po.lines[+el.dataset.i]; l.partId = el.value; l.price = D.part(el.value).buyPrice; refresh(m); },
        lq: el => { po.lines[+el.dataset.i].qty = +el.value; },
        lpr: el => { po.lines[+el.dataset.i].price = +el.value; },
      } });
  },
  actions: {
    tab(el) { App.st().tab = el.dataset.v; App.render(); },
    cat(el) { App.st().cat = el.value; App.render(); },
    low(el) { App.st().low = el.checked; App.render(); },
    newPart() { App.views.stock.partForm({}); },
    editPart(el) { App.views.stock.partForm(D.part(el.dataset.id)); },
    adjust(el) {
      const p = D.part(el.dataset.id);
      UI.modal({ title: `${p.ref} — stock actuel : ${p.qty}`, body: UI.form([{ n: 'mode', l: 'Opération', t: 'select', opts: [['in', 'Entrée en stock'], ['out', 'Sortie (casse, usage atelier…)'], ['inv', 'Inventaire : fixer la quantité']] }, { n: 'qty', l: 'Quantité', t: 'number', step: '0.1', v: 1, req: true }, { n: 'reason', l: 'Motif', v: '' }]),
        actions: [{ label: 'Annuler' }, { label: 'Valider', cls: 'primary', onClick: m => { const v = UI.read(m); if (!v) return false; const q = +v.qty; const delta = v.mode === 'in' ? q : v.mode === 'out' ? -q : q - p.qty; if (delta) D.moveStock(p.id, delta, v.reason || ({ in: 'Entrée manuelle', out: 'Sortie manuelle', inv: 'Inventaire' })[v.mode]); UI.toast('Stock mis à jour'); App.render(); } }] });
    },
    reorder() {
      const low = D.lowStock(); if (!low.length) return UI.toast('Aucun article sous le seuil');
      const bySup = {}; low.forEach(p => { (bySup[p.supplierId] = bySup[p.supplierId] || []).push(p); });
      let n = 0;
      Object.entries(bySup).forEach(([sid, ps]) => { const sup = Store.get('suppliers', sid); Store.put('purchaseOrders', { number: Store.next('po'), supplierId: sid, date: U.today(), expected: U.addDays(U.today(), sup?.delay || 2), status: 'brouillon', notes: 'Réassort automatique', lines: ps.map(p => ({ partId: p.id, qty: Math.max(1, p.minQty * 2 - p.qty), price: p.buyPrice })) }); n++; });
      App.st().tab = 'commandes'; UI.toast(`${U.plural(n, 'commande')} brouillon créée${n > 1 ? 's' : ''}`); App.render();
    },
    newPo() { App.views.stock.poForm({ supplierId: Store.all('suppliers')[0]?.id }); },
    po(el) { App.views.stock.poForm(Store.get('purchaseOrders', el.dataset.id)); },
    newSup() { App.views.stock.supForm({}); },
    editSup(el) { App.views.stock.supForm(Store.get('suppliers', el.dataset.id)); },
    newEq() { App.views.stock.eqForm({}); },
    editEq(el, e) { if (e.target.closest('[data-act="checked"]')) return; App.views.stock.eqForm(Store.get('equipment', el.dataset.id)); },
    checked(el, e) { e.stopPropagation(); const q = Store.get('equipment', el.dataset.id); const gap = q.lastCheck && q.nextCheck ? U.days(q.lastCheck, q.nextCheck) : 180; q.lastCheck = U.today(); q.nextCheck = U.addDays(U.today(), gap); Store.put('equipment', q); UI.toast('Vérification enregistrée'); App.render(); },
  },
  supForm(s) { UI.edit('suppliers', s, [{ n: 'name', l: 'Nom', v: s.name, req: true }, { n: 'contact', l: 'Contact', v: s.contact, half: true }, { n: 'phone', l: 'Téléphone', v: s.phone, half: true }, { n: 'email', l: 'E-mail', t: 'email', v: s.email, half: true }, { n: 'delay', l: 'Délai de livraison (j)', t: 'number', v: s.delay ?? 1, half: true }, { n: 'notes', l: 'Notes', v: s.notes }], { title: s.id ? s.name : 'Nouveau fournisseur' }); },
  eqForm(q) { UI.edit('equipment', q, [{ n: 'name', l: 'Équipement', v: q.name, req: true }, { n: 'brand', l: 'Marque / modèle', v: q.brand, half: true }, { n: 'serial', l: 'N° de série', v: q.serial, half: true }, { n: 'lastCheck', l: 'Dernière vérification', t: 'date', v: q.lastCheck, half: true }, { n: 'nextCheck', l: 'Prochaine vérification', t: 'date', v: q.nextCheck, half: true }, { n: 'notes', l: 'Notes', t: 'textarea', v: q.notes }], { title: q.id ? q.name : 'Nouvel équipement' }); },
};
