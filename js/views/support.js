'use strict';
const Support = {
  create(pre = {}) {
    UI.modal({ title: 'Nouvelle demande SAV', wide: true, body: UI.form([
      { n: 'subject', l: 'Objet', req: true },
      { n: 'clientId', l: 'Client', t: 'select', raw: UI.clientOpts(pre.clientId), req: true, half: true, ch: 'client' },
      { n: 'vehicleId', l: 'Véhicule', t: 'select', raw: UI.vehOpts(pre.clientId, ''), half: true },
      { n: 'category', l: 'Catégorie', t: 'select', opts: Object.entries(REF.ticketCat), half: true },
      { n: 'priority', l: 'Priorité', t: 'select', opts: Object.entries(REF.prio).map(([k, v]) => [k, v[0]]), v: 'normale', half: true },
      { n: 'assigneeId', l: 'Responsable', t: 'select', raw: UI.empOpts('', '— Non assigné —'), half: true },
      { n: 'text', l: 'Message du client', t: 'textarea', req: true },
    ]), on: { client: (el, e, m) => UI.linkClientVeh(m) },
    actions: [{ label: 'Annuler' }, { label: 'Créer', cls: 'primary', onClick: m => { const v = UI.read(m); if (!v) return false; const now = Date.now(); const t = Store.put('tickets', { number: Store.next('ticket'), subject: v.subject, clientId: v.clientId, vehicleId: v.vehicleId || null, category: v.category, priority: v.priority, assigneeId: v.assigneeId, status: 'ouvert', createdAt: now, updatedAt: now, messages: [{ id: U.uid(), from: 'client', text: v.text, date: now }] }); App.go('#/support/' + t.id); } }] });
  },
  templates: [
    ['Accusé de réception', 'Bonjour,\n\nNous avons bien reçu votre demande et revenons vers vous dans les plus brefs délais.\n\nCordialement,\nL’équipe du garage'],
    ['Proposition de RDV', 'Bonjour,\n\nNous vous proposons de passer à l’atelier pour un contrôle. Quel créneau vous conviendrait cette semaine ?\n\nCordialement'],
    ['Prise en garantie', 'Bonjour,\n\nAprès vérification, l’intervention est prise en charge au titre de la garantie, sans frais pour vous.\n\nCordialement'],
    ['Véhicule prêt', 'Bonjour,\n\nVotre véhicule est prêt. Vous pouvez venir le récupérer aux heures d’ouverture.\n\nÀ bientôt'],
  ],
};

App.views.support = {
  title: 'Support & SAV',
  render(id) { return id ? this.thread(id) : this.list(); },
  list() {
    const st = App.st('support'); st.f = st.f || 'actifs';
    const all = Store.all('tickets').slice().sort((a, b) => b.updatedAt - a.updatedAt);
    const fl = { actifs: t => t.status !== 'resolu', resolu: t => t.status === 'resolu', tous: () => true };
    const rows = all.filter(fl[st.f]).filter(t => U.match(st.q, t.subject, t.number, D.clientName(t.clientId)));
    const open = all.filter(fl.actifs);
    const avgRes = (() => { const r = all.filter(t => t.status === 'resolu'); return r.length ? U.sum(r, t => t.updatedAt - t.createdAt) / r.length : 0; })();
    return `${UI.head('Support & SAV', 'Réclamations, garanties, retours atelier et questions clients', UI.btn('Nouvelle demande', 'new', 'primary', 'plus'))}
      <div class="grid g4">${UI.kpi('Demandes ouvertes', open.length, '', 'chat')}${UI.kpi('Priorité haute', open.filter(t => ['haute', 'urgente'].includes(t.priority)).length, '', 'alert')}${UI.kpi('En attente client', open.filter(t => t.status === 'attente_client').length, '', 'clock')}${UI.kpi('Délai moyen de résolution', avgRes ? U.num(avgRes / 86400000, 1) + ' j' : '—', '', 'check')}</div>
      <div class="toolbar mt">${UI.search('sup-q', st.q, 'Objet, client, n°…')}${UI.seg('f', [['actifs', 'En cours', open.length], ['resolu', 'Résolus'], ['tous', 'Tous']], st.f)}</div>
      <div class="card flush">${UI.table([
        { h: 'Demande', f: t => `<b>${U.esc(t.subject)}</b><div class="small muted">${U.esc(t.number)} · ${U.esc(REF.ticketCat[t.category] || '')}</div>` },
        { h: 'Client', f: t => `${U.esc(D.clientName(t.clientId))}${t.vehicleId ? `<div>${UI.plate(D.veh(t.vehicleId)?.plate)}</div>` : ''}` },
        { h: 'Priorité', f: t => UI.pill(REF.prio, t.priority) },
        { h: 'Responsable', f: t => t.assigneeId ? `<span class="row" style="gap:6px">${UI.avatar(D.emp(t.assigneeId), 'sm')}${U.esc(D.empFirst(t.assigneeId))}</span>` : '<span class="faint">—</span>' },
        { h: 'Mis à jour', f: t => `<span class="small">${U.date(U.tsIso(t.updatedAt))}</span>` },
        { h: 'Statut', f: t => UI.pill(REF.ticket, t.status) },
      ], rows, { stack: true, row: t => `class="click" data-act="open" data-id="${t.id}"`, empty: 'Aucune demande', emptyIcon: 'chat' })}</div>`;
  },
  thread(id) {
    const t = Store.get('tickets', id); if (!t) return UI.head('Demande introuvable', '', '', ['#/support', 'Support & SAV']);
    const st = App.st('support');
    return `${UI.head(t.subject, `${U.esc(t.number)} · ouvert le ${U.date(U.tsIso(t.createdAt))} · <a href="#/clients/${t.clientId}">${U.esc(D.clientName(t.clientId))}</a>`, `${t.status !== 'resolu' ? UI.btn('Marquer résolu', 'resolve', 'success', 'check') : UI.btn('Rouvrir', 'reopen')}`, ['#/support', 'Support & SAV'])}
      <div class="grid g-2-1"><div class="card"><div class="thread">${t.messages.map(m => `<div class="msg ${m.from}">${U.esc(m.text)}<div class="meta">${m.from === 'client' ? U.esc(D.clientName(t.clientId)) : m.author ? U.esc(D.empFirst(m.author)) : 'Garage'} · ${U.date(U.tsIso(m.date), { day: 'numeric', month: 'short' })} ${U.time(m.date)}</div></div>`).join('')}</div>
        <div class="mt" style="border-top:1px solid var(--sep);padding-top:16px">
          <div class="row" style="margin-bottom:8px">${UI.seg('rtype', [['garage', 'Réponse au client'], ['client', 'Message du client'], ['note', 'Note interne']], st.rtype || 'garage')}<span class="grow"></span><select class="input" style="width:auto" data-change="tpl" aria-label="Modèle"><option value="">Modèles de réponse…</option>${Support.templates.map((x, i) => `<option value="${i}">${U.esc(x[0])}</option>`).join('')}</select></div>
          <textarea class="input" id="reply" style="min-height:110px" placeholder="Écrire…">${U.esc(st.draft || '')}</textarea>
          <div class="row end mt-s">${UI.btn('Envoyer', 'send', 'primary')}</div></div></div>
        <div class="card"><div class="form-grid">
          <label class="field"><span>Statut</span><select data-change="set" data-f="status">${UI.opts(Object.entries(REF.ticket).map(([k, v]) => [k, v[0]]), t.status)}</select></label>
          <label class="field"><span>Priorité</span><select data-change="set" data-f="priority">${UI.opts(Object.entries(REF.prio).map(([k, v]) => [k, v[0]]), t.priority)}</select></label>
          <label class="field"><span>Catégorie</span><select data-change="set" data-f="category">${UI.opts(Object.entries(REF.ticketCat), t.category)}</select></label>
          <label class="field"><span>Responsable</span><select data-change="set" data-f="assigneeId">${UI.empOpts(t.assigneeId, '— Non assigné —')}</select></label>
          <label class="field"><span>Véhicule</span><select data-change="set" data-f="vehicleId">${UI.vehOpts(t.clientId, t.vehicleId)}</select></label></div>
          <div class="row mt">${UI.btn('Créer un OR de reprise', 'mkwo', 'sm', 'wrench')}<a class="btn sm" href="tel:${U.esc(D.client(t.clientId)?.phone || '')}">${ic('phone')}${U.esc(D.client(t.clientId)?.phone || '')}</a></div>
          <button class="btn danger sm mt" data-act="del">${ic('trash')}Supprimer</button></div></div>`;
  },
  tk() { return Store.get('tickets', App.route().params[0]); },
  actions: {
    new() { Support.create(); },
    open(el) { App.go('#/support/' + el.dataset.id); },
    f(el) { App.st().f = el.dataset.v; App.render(); },
    rtype(el) { const s = App.st(); s.draft = document.getElementById('reply').value; s.rtype = el.dataset.v; App.render(); },
    tpl(el) { if (el.value === '') return; document.getElementById('reply').value = Support.templates[+el.value][1]; el.value = ''; },
    send() {
      const t = this.tk(); const s = App.st(); const txt = document.getElementById('reply').value.trim(); if (!txt) return;
      t.messages.push({ id: U.uid(), from: s.rtype || 'garage', text: txt, date: Date.now(), author: t.assigneeId });
      t.updatedAt = Date.now(); if ((s.rtype || 'garage') === 'garage' && t.status === 'ouvert') t.status = 'en_cours';
      s.draft = ''; Store.put('tickets', t); App.render();
    },
    set(el) { const t = this.tk(); t[el.dataset.f] = el.value; t.updatedAt = Date.now(); Store.put('tickets', t); App.render(); },
    resolve() { const t = this.tk(); t.status = 'resolu'; t.updatedAt = Date.now(); Store.put('tickets', t); UI.toast('Demande résolue'); App.render(); },
    reopen() { const t = this.tk(); t.status = 'en_cours'; t.updatedAt = Date.now(); Store.put('tickets', t); App.render(); },
    mkwo() { const t = this.tk(); WO.create({ clientId: t.clientId, vehicleId: t.vehicleId, complaint: `Reprise SAV ${t.number} : ${t.subject}` }); },
    del() { const t = this.tk(); UI.confirm('Supprimer cette demande ?', () => { Store.del('tickets', t.id); App.go('#/support'); }); },
  },
};
