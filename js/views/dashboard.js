'use strict';
App.views.dashboard = {
  title: 'Tableau de bord',
  render() {
    const s = Store.data; const today = U.today(); const month = today.slice(0, 7);
    const h = new Date().getHours();
    const hello = h < 12 ? 'Bonjour' : h < 18 ? 'Bon après-midi' : 'Bonsoir';
    const appts = s.appointments.filter(a => a.date === today).sort(U.by('start'));
    const open = s.workOrders.filter(w => ['planifie', 'en_cours', 'attente_pieces', 'termine'].includes(w.status));
    const inProg = s.workOrders.filter(w => w.status === 'en_cours');
    const ca = D.revenue(month + '-01', month + '-31');
    const prevM = U.addMonths(month + '-15', -1).slice(0, 7);
    const dayN = +today.slice(8, 10);
    const caPrev = D.revenue(prevM + '-01', prevM + '-' + String(dayN).padStart(2, '0'));
    const delta = caPrev ? (ca - caPrev) / caPrev : null;
    const unpaid = s.documents.filter(d => d.kind === 'facture' && D.docStatus(d) !== 'payee');
    const unpaidAmt = U.sum(unpaid, D.remaining);
    const late = unpaid.filter(d => D.docStatus(d) === 'retard');
    const toInvoice = s.workOrders.filter(w => w.status === 'termine');

    const alerts = [];
    const low = D.lowStock(); if (low.length) alerts.push(['box', 'orange', `${U.plural(low.length, 'article')} sous le seuil de stock`, low.slice(0, 3).map(p => p.name).join(', '), '#/stock']);
    const ct = s.vehicles.filter(v => ['late', 'soon'].includes(D.ctStatus(v).key)); if (ct.length) alerts.push(['shield', 'red', `${U.plural(ct.length, 'contrôle technique')} à relancer`, ct.slice(0, 3).map(v => v.plate).join(', '), '#/ct']);
    if (late.length) alerts.push(['euro', 'red', `${U.plural(late.length, 'facture')} en retard de paiement`, U.money(U.sum(late, D.remaining)) + ' à recouvrer', '#/facturation']);
    if (toInvoice.length) alerts.push(['doc', 'blue', `${U.plural(toInvoice.length, 'OR terminé', 'OR terminés')} à facturer`, toInvoice.map(w => w.number).join(', '), '#/or']);
    const tk = s.tickets.filter(t => t.status !== 'resolu'); if (tk.length) alerts.push(['chat', 'purple', `${U.plural(tk.length, 'demande')} SAV ouverte${tk.length > 1 ? 's' : ''}`, tk[0].subject, '#/support']);
    const lv = s.leaves.filter(l => l.status === 'demande'); if (lv.length) alerts.push(['person', 'orange', `${U.plural(lv.length, 'demande')} de congé à valider`, lv.map(l => D.empFirst(l.employeeId)).join(', '), '#/personnel']);
    const eq = s.equipment.filter(e => D.equipStatus(e)[1] !== 'green'); if (eq.length) alerts.push(['tool', 'orange', `${U.plural(eq.length, 'équipement')} à faire vérifier`, eq.map(e => e.name).slice(0, 2).join(', '), '#/stock']);
    const po = s.purchaseOrders.filter(p => p.status === 'commandee'); if (po.length) alerts.push(['truck', 'teal', `${U.plural(po.length, 'commande')} fournisseur en attente`, po.map(p => p.number).join(', '), '#/stock']);
    const loans = s.loans.filter(l => !l.returned && l.end < today); if (loans.length) alerts.push(['key', 'red', `${U.plural(loans.length, 'véhicule')} de prêt non rendu`, '', '#/pret']);

    const team = D.activeEmps().map(e => {
      const st = D.empState(e.id); const ds = D.stats(e.id, today, today);
      const r = D.stateRef[st.key];
      const since = st.pause ? st.pause.start : st.job ? st.job.start : st.presence ? st.presence.start : null;
      return `<li>${UI.avatar(e)}<div class="l-main"><div class="l-title">${U.esc(e.firstName)} <span class="pill ${r[1]}" style="margin-left:6px">${r[0]}</span></div><div class="l-sub">${st.job ? U.esc(D.jobLabel(st.job)) : st.leave ? U.esc(REF.leaveType[st.leave.type]) : `Productif aujourd’hui : ${U.dur(ds.productive)}`}</div></div>${since ? `<span class="num muted" data-since="${since}"></span>` : ''}</li>`;
    }).join('');

    return `${UI.head(`${hello}`, `${U.cap(U.dateFull(today))} · ${U.esc(s.settings.garage.name)}`, `${UI.btn('Nouveau RDV', 'newAppt', '', 'calendar')}${UI.btn('Nouvel OR', 'newWo', 'primary', 'plus')}`)}
    <div class="grid g4">
      ${UI.kpi('Rendez-vous du jour', appts.length, appts.filter(a => a.status === 'arrive').length + ' véhicule(s) déposé(s)', 'calendar', '#/planning')}
      ${UI.kpi('OR ouverts', open.length, `${inProg.length} en cours · ${s.workOrders.filter(w => w.status === 'attente_pieces').length} en attente de pièces`, 'wrench', '#/or')}
      ${UI.kpi('CA du mois (HT)', U.money0(ca), delta == null ? 'Mois précédent : —' : `<span class="${delta >= 0 ? 'green' : 'red'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(delta * 100))} %</span> vs même période M-1`, 'euro', '#/rapports')}
      ${UI.kpi('Encours clients', U.money0(unpaidAmt), `${U.plural(unpaid.length, 'facture')} non soldée${unpaid.length > 1 ? 's' : ''}`, 'doc', '#/facturation')}
    </div>
    <div class="grid g-2-1 mt">
      <div class="card">
        <div class="card-head"><h3>Planning d’aujourd’hui</h3><a href="#/planning" class="small">Voir le planning</a></div>
        ${appts.length ? `<ul class="list">${appts.map(a => { const e = D.emp(a.employeeId); return `<li class="click" data-act="openAppt" data-id="${a.id}"><span class="timecol">${a.start}</span><span class="dot" style="background:${e ? e.color : '#999'}"></span><div class="l-main"><div class="l-title">${U.esc(a.title)}</div><div class="l-sub">${U.esc(D.clientName(a.clientId))} · ${U.esc(D.vehLabel(a.vehicleId))} · ${U.esc(D.empFirst(a.employeeId))}</div></div>${UI.pill(REF.appt, a.status)}</li>`; }).join('')}</ul>` : UI.empty('Aucun rendez-vous aujourd’hui', 'calendar')}
      </div>
      <div class="card">
        <div class="card-head"><h3>L’équipe en ce moment</h3><a href="#/pointeuse" class="small">Pointeuse</a></div>
        <ul class="list">${team}</ul>
      </div>
    </div>
    <div class="grid g-2-1 mt">
      <div class="card">
        <div class="card-head"><h3>Travaux en atelier</h3><a href="#/or" class="small">Tous les OR</a></div>
        ${open.length ? `<ul class="list">${open.slice().sort((a, b) => ['en_cours', 'attente_pieces', 'termine', 'planifie'].indexOf(a.status) - ['en_cours', 'attente_pieces', 'termine', 'planifie'].indexOf(b.status)).map(w => { const p = D.woProgress(w); const v = D.veh(w.vehicleId); return `<li class="click" data-act="openWo" data-id="${w.id}">${UI.plate(v?.plate)}<div class="l-main"><div class="l-title">${U.esc(D.vehName(w.vehicleId))} <span class="faint small">· ${U.esc(w.number)}</span></div><div class="l-sub">${U.esc(w.complaint || '')}</div><div class="progress ${p === 1 ? 'green' : ''}" style="margin-top:6px;max-width:260px"><i style="width:${Math.round(p * 100)}%"></i></div></div><div class="row" style="gap:4px">${(w.employeeIds || []).map(id => UI.avatar(D.emp(id), 'sm')).join('')}</div>${UI.pill(REF.wo, w.status)}</li>`; }).join('')}</ul>` : UI.empty('Aucun travail en cours', 'wrench')}
      </div>
      <div class="card">
        <div class="card-head"><h3>À traiter</h3><span class="badge ${alerts.length ? '' : 'gray'}">${alerts.length}</span></div>
        ${alerts.length ? `<ul class="list">${alerts.map(([i, c, t, sub, href]) => `<li class="click" data-act="go" data-h="${href}"><span class="alert-ic" style="background:var(--${c === 'blue' ? 'accent' : c}-soft);color:var(--${c === 'blue' ? 'accent-text' : c})">${ic(i)}</span><div class="l-main"><div class="l-title">${U.esc(t)}</div>${sub ? `<div class="l-sub">${U.esc(sub)}</div>` : ''}</div></li>`).join('')}</ul>` : UI.empty('Tout est à jour', 'check')}
      </div>
    </div>`;
  },
  actions: {
    go: el => App.go(el.dataset.h),
    openWo: el => App.go('#/or/' + el.dataset.id),
    openAppt: el => Appt.open(Store.get('appointments', el.dataset.id)),
    newAppt: () => Appt.open({ date: U.today(), start: '09:00', end: '10:00' }),
    newWo: () => WO.create({}),
  },
};
