'use strict';
const CT = {
  states: [['ok', 'OK'], ['mineur', 'Mineure'], ['majeur', 'Majeure'], ['critique', 'Critique'], ['na', 'N/A']],
  create(vehicleId) {
    const v = D.veh(vehicleId); const items = [];
    CT_CHECKLIST.forEach(([cat, its]) => its.forEach(label => items.push({ cat, label, state: '', comment: '' })));
    return Store.put('inspections', { number: Store.next('ct'), vehicleId, clientId: v.clientId, date: U.today(), employeeId: D.activeEmps()[0]?.id, mileage: v.mileage, items, notes: '' });
  },
  result(i) {
    const s = i.items.map(x => x.state);
    if (s.includes('critique')) return ['Défaillance critique', 'red', 'Immobilisation : réparation obligatoire avant tout passage.'];
    if (s.includes('majeur')) return ['Contre-visite probable', 'orange', 'Au moins une défaillance majeure : à réparer avant le contrôle.'];
    if (s.includes('')) return ['En cours', 'blue', `${s.filter(x => !x).length} points restant à vérifier.`];
    if (s.includes('mineur')) return ['Favorable avec remarques', 'teal', 'Défaillances mineures : passage possible, réparations conseillées.'];
    return ['Favorable', 'green', 'Aucune défaillance relevée.'];
  },
  reminderText(v) {
    const c = D.client(v.clientId); const g = Store.data.settings.garage; const s = D.ctStatus(v);
    return `Bonjour ${c?.name || ''},\n\nLe contrôle technique de votre ${v.brand} ${v.model} (${v.plate}) ${s.days < 0 ? 'a expiré le' : 'arrive à échéance le'} ${U.date(v.ctDue)}.\nNous vous proposons un pré-contrôle gratuit et la prise de rendez-vous au centre de contrôle.\n\nRépondez à ce message ou appelez-nous au ${g.phone}.\n\n${g.name}`;
  },
};

App.views.ct = {
  title: 'Contrôle technique',
  render(id) { return id ? this.sheet(id) : this.list(); },
  list() {
    const st = App.st('ct'); st.tab = st.tab || 'echeances'; st.f = st.f || 'relance';
    const vs = Store.all('vehicles').map(v => ({ v, s: D.ctStatus(v) })).sort((a, b) => (a.s.days ?? 9999) - (b.s.days ?? 9999));
    const fil = { relance: x => ['late', 'soon'].includes(x.s.key), d90: x => ['late', 'soon', 'near'].includes(x.s.key), tous: () => true };
    const counts = { late: vs.filter(x => x.s.key === 'late').length, soon: vs.filter(x => x.s.key === 'soon').length, near: vs.filter(x => x.s.key === 'near').length };
    const tabs = UI.seg('tab', [['echeances', 'Échéances'], ['precontroles', 'Pré-contrôles', Store.all('inspections').length]], st.tab);
    let body;
    if (st.tab === 'echeances') {
      body = `<div class="grid g3">${UI.kpi('CT dépassés', `<span class="red">${counts.late}</span>`, 'Véhicules non conformes', 'alert')}${UI.kpi('Sous 30 jours', `<span class="orange">${counts.soon}</span>`, 'À relancer maintenant', 'calendar')}${UI.kpi('Sous 90 jours', counts.near, 'À anticiper', 'shield')}</div>
        <div class="toolbar mt">${UI.seg('f', [['relance', 'À relancer'], ['d90', '90 prochains jours'], ['tous', 'Tous']], st.f)}</div>
        <div class="card flush">${UI.table([
          { h: 'Véhicule', f: x => `<div class="row" style="gap:8px">${UI.plate(x.v.plate)}<span>${U.esc(x.v.brand + ' ' + x.v.model)}</span></div>` },
          { h: 'Client', f: x => `${U.esc(D.clientName(x.v.clientId))}<div class="small muted">${U.esc(D.client(x.v.clientId)?.phone || '')}</div>` },
          { h: 'Dernier CT', f: x => { const h = (x.v.ctHistory || [])[0]; return h ? `${U.date(h.date)} ${UI.pill(REF.ctResult, h.result)}` : '—'; } },
          { h: 'Échéance', f: x => `<b>${U.date(x.v.ctDue)}</b><div><span class="pill ${x.s.color}">${x.s.label}</span></div>` },
          { h: 'Dernière relance', f: x => { const r = (x.v.reminders || [])[0]; return r ? `<span class="small">${U.date(r.date)} · ${U.esc(r.channel)}</span>` : '<span class="faint small">Jamais</span>'; } },
          { h: '', cls: 'actions', f: x => `<button class="btn sm" data-act="remind" data-id="${x.v.id}">${ic('mail')}Relancer</button> <button class="btn sm" data-act="book" data-id="${x.v.id}">${ic('calendar')}RDV</button> <button class="btn sm primary" data-act="pc" data-id="${x.v.id}">Pré-contrôle</button>` },
        ], vs.filter(fil[st.f]), { stack: true, empty: 'Aucune échéance', emptyIcon: 'shield' })}</div>
        <p class="small faint mt-s">Rappel réglementaire : premier CT dans les 6 mois précédant les 4 ans du véhicule, puis tous les 2 ans. Contre-visite à réaliser sous 2 mois.</p>`;
    } else {
      const ins = Store.all('inspections').slice().sort((a, b) => b.date.localeCompare(a.date));
      body = `<div class="card flush">${UI.table([
        { h: 'N°', f: i => `<b>${U.esc(i.number)}</b>` }, { h: 'Date', f: i => U.date(i.date) },
        { h: 'Véhicule', f: i => `<div class="row" style="gap:8px">${UI.plate(D.veh(i.vehicleId)?.plate)}<span>${U.esc(D.vehName(i.vehicleId))}</span></div>` },
        { h: 'Contrôleur', f: i => U.esc(D.empFirst(i.employeeId)) },
        { h: 'Défaillances', f: i => ['critique', 'majeur', 'mineur'].map(k => { const n = i.items.filter(x => x.state === k).length; return n ? `<span class="pill ${k === 'critique' ? 'red' : k === 'majeur' ? 'orange' : 'teal'}">${n} ${k === 'mineur' ? 'mineure' : k === 'majeur' ? 'majeure' : k}${n > 1 ? 's' : ''}</span>` : ''; }).join(' ') || '<span class="faint">Aucune</span>' },
        { h: 'Résultat', f: i => { const r = CT.result(i); return `<span class="pill ${r[1]}">${r[0]}</span>`; } },
      ], ins, { stack: true, row: i => `class="click" data-act="open" data-id="${i.id}"`, empty: 'Aucun pré-contrôle', emptyIcon: 'shield' })}</div>`;
    }
    return `${UI.head('Contrôle technique', 'Suivi des échéances, relances clients et pré-contrôles en atelier', UI.btn('Nouveau pré-contrôle', 'newPc', 'primary', 'plus'))}<div class="toolbar">${tabs}</div>${body}`;
  },
  sheet(id) {
    const i = Store.get('inspections', id); if (!i) return UI.head('Pré-contrôle introuvable', '', '', ['#/ct', 'Contrôle technique']);
    const r = CT.result(i); const v = D.veh(i.vehicleId);
    const done = i.items.filter(x => x.state).length;
    const cats = CT_CHECKLIST.map(([cat], ci) => {
      const its = i.items.map((x, k) => ({ x, k })).filter(o => o.x.cat === cat);
      const bad = its.filter(o => ['mineur', 'majeur', 'critique'].includes(o.x.state)).length;
      return `<div class="card mt"><div class="card-head"><h3>${ci + 1}. ${U.esc(cat)}</h3><span class="row">${bad ? `<span class="pill orange">${bad} défaut${bad > 1 ? 's' : ''}</span>` : ''}<button class="btn sm ghost" data-act="allOk" data-c="${U.esc(cat)}">Tout OK</button></span></div>
        ${its.map(({ x, k }) => `<div class="ck-item"><div class="grow"><div>${U.esc(x.label)}</div>${['mineur', 'majeur', 'critique'].includes(x.state) ? `<input class="inline-input small" style="margin-top:4px;max-width:420px" placeholder="Précisez le défaut…" value="${U.esc(x.comment)}" data-change="cmt" data-k="${k}" id="cmt-${k}">` : ''}</div><div class="seg ck-seg">${CT.states.map(([s, l]) => `<button type="button" class="${x.state === s ? 'on ' + s : ''}" data-act="set" data-k="${k}" data-s="${s}">${l}</button>`).join('')}</div></div>`).join('')}</div>`;
    }).join('');
    return `${UI.head(`Pré-contrôle ${i.number}`, `${UI.plate(v?.plate)} &nbsp;${U.esc(D.vehName(i.vehicleId))} · ${U.esc(D.clientName(i.clientId))} · ${U.date(i.date)}`, `${UI.btn('Imprimer le rapport', 'print', '', 'print')}${UI.btn('Créer l’OR des réparations', 'mkwo', 'primary', 'wrench')}`, ['#/ct', 'Contrôle technique'])}
      <div class="grid g-2-1"><div class="card"><div class="row between"><div><div class="small muted">Résultat estimé</div><div style="font-size:26px;font-weight:700;letter-spacing:-.02em" class="${r[1] === 'red' ? 'red' : r[1] === 'orange' ? 'orange' : r[1] === 'green' ? 'green' : ''}">${r[0]}</div><div class="small muted">${r[2]}</div></div><div class="right"><div class="small muted">Points vérifiés</div><div class="num" style="font-size:22px;font-weight:600">${done} / ${i.items.length}</div></div></div><div class="progress ${done === i.items.length ? 'green' : ''} mt-s"><i style="width:${done / i.items.length * 100}%"></i></div></div>
      <div class="card"><div class="form-grid"><label class="field half"><span>Contrôleur</span><select data-change="emp">${UI.empOpts(i.employeeId)}</select></label><label class="field half"><span>Kilométrage</span><input type="number" value="${U.esc(i.mileage)}" data-change="km"></label></div></div></div>
      ${cats}
      <div class="card mt"><label class="field"><span>Observations générales</span><textarea data-change="notes" id="ins-notes">${U.esc(i.notes)}</textarea></label></div>
      <button class="btn danger sm mt" data-act="del">${ic('trash')}Supprimer ce pré-contrôle</button>`;
  },
  ins() { return Store.get('inspections', App.route().params[0]); },
  actions: {
    f(el) { App.st().f = el.dataset.v; App.render(); },
    open(el) { App.go('#/ct/' + el.dataset.id); },
    pc(el) { const i = CT.create(el.dataset.id); App.go('#/ct/' + i.id); },
    newPc() { UI.modal({ title: 'Nouveau pré-contrôle', body: UI.form([{ n: 'vehicleId', l: 'Véhicule', t: 'select', raw: UI.vehOpts('', ''), req: true }]), actions: [{ label: 'Annuler' }, { label: 'Commencer', cls: 'primary', onClick: m => { const v = UI.read(m); if (!v) return false; const i = CT.create(v.vehicleId); App.go('#/ct/' + i.id); } }] }); },
    book(el) { const v = D.veh(el.dataset.id); Appt.open({ clientId: v.clientId, vehicleId: v.id, title: 'Pré-contrôle technique', date: U.addDays(U.today(), 1), start: '09:00', end: '09:30' }); },
    remind(el) {
      const v = D.veh(el.dataset.id); const c = D.client(v.clientId); const txt = CT.reminderText(v); const subj = `Contrôle technique ${v.plate}`;
      UI.modal({ title: `Relancer ${c?.name || ''}`, wide: true, body: `${c?.consent === false ? '<p class="red small">Ce client a refusé les relances.</p>' : ''}<div class="form-grid"><label class="field half"><span>Canal</span><select name="channel">${UI.opts(['E-mail', 'SMS', 'Téléphone', 'Courrier'])}</select></label><label class="field half"><span>Destinataire</span><input value="${U.esc(c?.email || '')} · ${U.esc(c?.phone || '')}" readonly></label><label class="field"><span>Message</span><textarea name="msg" style="min-height:200px">${U.esc(txt)}</textarea></label></div>
        <div class="row mt-s"><button class="btn sm" data-mact="copy">${ic('copy')}Copier le message</button><a class="btn sm" href="mailto:${U.esc(c?.email || '')}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(txt)}">${ic('mail')}Ouvrir dans la messagerie</a><a class="btn sm" href="sms:${U.esc((c?.phone || '').replace(/\s/g, ''))}?body=${encodeURIComponent(txt)}">${ic('phone')}SMS</a></div>`,
        on: { copy: (b, e, m) => { const t = m.querySelector('[name=msg]').value; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => UI.toast('Message copié'), () => { m.querySelector('[name=msg]').select(); UI.toast('Sélectionné : copiez avec Ctrl+C', 'copy'); }); } },
        actions: [{ label: 'Annuler' }, { label: 'Marquer comme relancé', cls: 'primary', onClick: m => { v.reminders = v.reminders || []; v.reminders.unshift({ date: U.today(), channel: m.querySelector('[name=channel]').value, subject: subj }); Store.put('vehicles', v); UI.toast('Relance enregistrée'); App.render(); } }] });
    },
    set(el) { const i = this.ins(); const x = i.items[+el.dataset.k]; x.state = x.state === el.dataset.s ? '' : el.dataset.s; Store.put('inspections', i); App.render(); },
    allOk(el) { const i = this.ins(); i.items.filter(x => x.cat === el.dataset.c && !x.state).forEach(x => x.state = 'ok'); Store.put('inspections', i); App.render(); },
    cmt(el) { const i = this.ins(); i.items[+el.dataset.k].comment = el.value; Store.put('inspections', i); },
    emp(el) { const i = this.ins(); i.employeeId = el.value; Store.put('inspections', i); },
    km(el) { const i = this.ins(); i.mileage = +el.value; Store.put('inspections', i); },
    notes(el) { const i = this.ins(); i.notes = el.value; Store.put('inspections', i); },
    del() { const i = this.ins(); UI.confirm('Supprimer ce pré-contrôle ?', () => { Store.del('inspections', i.id); App.go('#/ct'); }); },
    mkwo() {
      const i = this.ins(); const defects = i.items.filter(x => ['mineur', 'majeur', 'critique'].includes(x.state));
      if (!defects.length) return UI.toast('Aucune défaillance à réparer', 'alert');
      const wo = WO.build({ clientId: i.clientId, vehicleId: i.vehicleId, mileage: i.mileage, complaint: `Suite pré-contrôle ${i.number} : ${defects.length} défaillance(s)`, employeeIds: [i.employeeId].filter(Boolean) });
      defects.forEach(d => wo.tasks.push({ id: U.uid(), label: `${d.label}${d.comment ? ' — ' + d.comment : ''} (${d.state})`, hours: d.state === 'mineur' ? 0.3 : 0.8, employeeId: i.employeeId, done: false }));
      Store.put('workOrders', wo); UI.toast(`${wo.number} créé avec ${defects.length} tâche(s)`); App.go('#/or/' + wo.id);
    },
    print() {
      const i = this.ins(); const r = CT.result(i);
      Print.run(`<div class="pr-head">${Print.garageHead()}<div class="pr-box"><b>${U.esc(D.clientName(i.clientId))}</b><div>${U.esc(D.vehLabel(i.vehicleId))}</div><div>${U.num(i.mileage, 0)} km</div></div></div><h1>Rapport de pré-contrôle ${U.esc(i.number)}</h1><p>Date : ${U.date(i.date)} · Contrôleur : ${U.esc(D.empName(i.employeeId))} · <b>Résultat estimé : ${r[0]}</b></p>
        ${CT_CHECKLIST.map(([cat]) => `<table><thead><tr><th>${U.esc(cat)}</th><th class="r">État</th></tr></thead><tbody>${i.items.filter(x => x.cat === cat).map(x => `<tr><td>${U.esc(x.label)}${x.comment ? ` — <i>${U.esc(x.comment)}</i>` : ''}</td><td class="r">${(CT.states.find(s => s[0] === x.state) || ['', 'Non vérifié'])[1]}</td></tr>`).join('')}</tbody></table>`).join('')}
        ${i.notes ? `<p>${U.esc(i.notes)}</p>` : ''}<p class="legal">Ce pré-contrôle est indicatif et ne remplace pas le contrôle technique réglementaire réalisé par un centre agréé.</p>`);
    },
  },
};
