'use strict';
App.views.pret = {
  title: 'Véhicules de prêt',
  render() {
    const today = U.today();
    const cars = Store.all('loanCars');
    const loans = Store.all('loans').slice().sort((a, b) => b.start.localeCompare(a.start));
    const cur = id => loans.find(l => l.carId === id && !l.returned);
    return `${UI.head('Véhicules de prêt', `${cars.length} véhicules de courtoisie · ${cars.filter(c => !cur(c.id)).length} disponibles`, UI.btn('Ajouter un véhicule', 'newCar', 'primary', 'plus'))}
      <div class="grid g3">${cars.map(c => { const l = cur(c.id); const late = l && l.end < today; return `<div class="card">
        <div class="row between"><div>${UI.plate(c.plate)}</div>${l ? `<span class="pill ${late ? 'red' : 'orange'}">${late ? 'Retour en retard' : 'Prêté'}</span>` : '<span class="pill green">Disponible</span>'}</div>
        <div class="tc-name mt-s">${U.esc(c.model)}</div><div class="small muted">${U.esc(c.fuel)} · ${U.num(c.mileage, 0)} km · ${U.esc(c.notes || '')}</div>
        ${l ? `<div class="tc-state mt-s"><div><div class="bold">${U.esc(D.clientName(l.clientId))}</div><div class="small muted">Du ${U.date(l.start)} au ${U.date(l.end)} · départ ${U.num(l.kmOut, 0)} km, carburant ${U.esc(l.fuelOut)}</div></div></div>` : ''}
        <div class="row mt-s">${l ? UI.btn('Enregistrer le retour', 'back', 'primary sm', 'check', `data-id="${l.id}"`) : UI.btn('Prêter', 'lend', 'primary sm', 'key', `data-id="${c.id}"`)}${UI.btn('Modifier', 'editCar', 'sm', '', `data-id="${c.id}"`)}</div></div>`; }).join('')}</div>
      <div class="card flush mt"><div class="card-head"><h3>Historique des prêts</h3></div>${UI.table([
        { h: 'Véhicule', f: l => UI.plate(Store.get('loanCars', l.carId)?.plate) }, { h: 'Client', f: l => U.esc(D.clientName(l.clientId)) },
        { h: 'Période', f: l => `${U.date(l.start)} → ${U.date(l.end)}` }, { h: 'Km parcourus', cls: 'right', f: l => `<span class="num">${l.kmIn ? U.num(l.kmIn - l.kmOut, 0) : '—'}</span>` },
        { h: 'Carburant', f: l => `${U.esc(l.fuelOut)} → ${U.esc(l.fuelIn || '…')}` }, { h: 'Remarques', f: l => `<span class="small">${U.esc(l.notes || '')}${l.damage ? ' <span class="red">· ' + U.esc(l.damage) + '</span>' : ''}</span>` },
        { h: 'Statut', f: l => l.returned ? '<span class="pill green">Rendu</span>' : `<span class="pill ${l.end < today ? 'red' : 'orange'}">En cours</span>` },
      ], loans, { stack: true, empty: 'Aucun prêt' })}</div>`;
  },
  actions: {
    newCar() { App.views.pret.carForm({}); },
    editCar(el) { App.views.pret.carForm(Store.get('loanCars', el.dataset.id)); },
    lend(el) {
      const c = Store.get('loanCars', el.dataset.id);
      UI.modal({ title: `Prêter ${c.model}`, body: UI.form([
        { n: 'clientId', l: 'Client', t: 'select', raw: UI.clientOpts(''), req: true },
        { n: 'start', l: 'Départ', t: 'date', v: U.today(), req: true, half: true }, { n: 'end', l: 'Retour prévu', t: 'date', v: U.addDays(U.today(), 1), req: true, half: true },
        { n: 'kmOut', l: 'Km au départ', t: 'number', v: c.mileage, half: true }, { n: 'fuelOut', l: 'Carburant au départ', t: 'select', opts: ['Plein', '3/4', '1/2', '1/4', 'Réserve'], half: true },
        { n: 'license', l: 'Permis de conduire vérifié', t: 'check', half: true }, { n: 'inspection', l: 'État des lieux signé', t: 'check', half: true },
        { n: 'notes', l: 'Remarques', t: 'textarea' }]),
        actions: [{ label: 'Annuler' }, { label: 'Valider le prêt', cls: 'primary', onClick: m => { const v = UI.read(m); if (!v) return false; if (!v.license) { UI.toast('Vérifiez le permis de conduire', 'alert'); return false; } Store.put('loans', Object.assign(v, { carId: c.id, returned: false, kmIn: null, fuelIn: '' })); UI.toast('Prêt enregistré'); App.render(); } }] });
    },
    back(el) {
      const l = Store.get('loans', el.dataset.id); const c = Store.get('loanCars', l.carId);
      UI.modal({ title: `Retour de ${c.model}`, body: UI.form([
        { n: 'kmIn', l: 'Km au retour', t: 'number', v: l.kmOut, req: true, half: true }, { n: 'fuelIn', l: 'Carburant au retour', t: 'select', opts: ['Plein', '3/4', '1/2', '1/4', 'Réserve'], half: true },
        { n: 'damage', l: 'Dommages constatés (vide si aucun)', t: 'textarea' }]),
        actions: [{ label: 'Annuler' }, { label: 'Clôturer le prêt', cls: 'primary', onClick: m => { const v = UI.read(m); if (!v) return false; if (+v.kmIn < +l.kmOut) { UI.toast('Kilométrage incohérent', 'alert'); return false; } Object.assign(l, v, { returned: true, returnedAt: U.today() }); c.mileage = +v.kmIn; Store.put('loans', l); Store.put('loanCars', c); UI.toast(`Retour enregistré · ${U.num(v.kmIn - l.kmOut, 0)} km parcourus`); App.render(); } }] });
    },
  },
  carForm(c) { UI.edit('loanCars', c, [{ n: 'model', l: 'Modèle', v: c.model, req: true }, { n: 'plate', l: 'Immatriculation', v: c.plate, req: true, half: true }, { n: 'fuel', l: 'Énergie', t: 'select', opts: REF.fuel, v: c.fuel, half: true }, { n: 'mileage', l: 'Kilométrage', t: 'number', v: c.mileage, half: true }, { n: 'notes', l: 'Notes', v: c.notes, half: true }], { title: c.id ? c.model : 'Nouveau véhicule de prêt' }); },
};
