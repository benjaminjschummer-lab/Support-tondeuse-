/* GaragePro — cœur : utilitaires, stockage, règles métier */
'use strict';

const U = {
  uid: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
  esc: s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  money: n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(+n || 0),
  money0: n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(+n || 0),
  num: (n, d = 2) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: d }).format(+n || 0),
  pct: n => isFinite(n) ? Math.round(n * 100) + ' %' : '—',
  iso: d => { d = new Date(d); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
  today: () => U.iso(new Date()),
  d: iso => new Date(iso + 'T12:00:00'),
  addDays: (iso, n) => { const d = U.d(iso); d.setDate(d.getDate() + n); return U.iso(d); },
  addMonths: (iso, n) => { const d = U.d(iso); d.setMonth(d.getMonth() + n); return U.iso(d); },
  weekStart: iso => { const d = U.d(iso); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return U.iso(d); },
  dow: iso => (U.d(iso).getDay() + 6) % 7, // 0 = lundi
  date: (iso, o) => iso ? U.d(String(iso).slice(0, 10)).toLocaleDateString('fr-FR', o || { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—',
  dateShort: iso => U.date(iso, { day: 'numeric', month: 'short' }),
  dateLong: iso => U.date(iso, { weekday: 'long', day: 'numeric', month: 'long' }),
  dateFull: iso => U.date(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  time: ts => new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
  tsIso: ts => U.iso(new Date(ts)),
  tsHm: ts => { const d = new Date(ts); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); },
  at: (iso, hm) => { const [h, m] = hm.split(':').map(Number); const d = U.d(iso); d.setHours(h, m, 0, 0); return d.getTime(); },
  dur: ms => { const m = Math.max(0, Math.round(ms / 60000)); const h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, '0')}` : `${m} min`; },
  hrs: ms => U.num(ms / 3600000, 1) + ' h',
  clock: ms => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(x => String(x).padStart(2, '0')).join(':'); },
  hm2min: s => { if (!s) return 0; const [h, m] = s.split(':').map(Number); return h * 60 + (m || 0); },
  min2hm: m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.round(m % 60)).padStart(2, '0'),
  days: (a, b) => Math.round((U.d(b) - U.d(a)) / 86400000),
  workdays: (a, b) => { let n = 0; for (let d = a; d <= b; d = U.addDays(d, 1)) if (U.dow(d) < 5) n++; return n; },
  sum: (arr, fn) => arr.reduce((s, x) => s + (+(fn ? fn(x) : x) || 0), 0),
  by: k => (a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0),
  initials: s => String(s || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join(''),
  norm: s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''),
  match: (q, ...vals) => { if (!q) return true; const n = U.norm(q); return vals.some(v => U.norm(v).includes(n)); },
  monthLabel: ym => new Date(ym + '-15T12:00').toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''),
  cap: s => s ? s[0].toUpperCase() + s.slice(1) : '',
  plural: (n, w, p) => `${n} ${n > 1 ? (p || w + 's') : w}`,
  download(name, content, type = 'text/plain') {
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { console.warn(e); }
  },
  csv: rows => rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n'),
};

const COLS = ['employees', 'clients', 'vehicles', 'appointments', 'workOrders', 'timeEntries', 'parts', 'stockMoves',
  'suppliers', 'purchaseOrders', 'documents', 'inspections', 'tickets', 'leaves', 'services', 'loanCars', 'loans', 'equipment'];

const DB_KEY = 'garagepro.v1';

const Store = {
  data: null,
  load() {
    let d = null;
    try { const raw = localStorage.getItem(DB_KEY); if (raw) d = JSON.parse(raw); } catch (e) { d = null; }
    this.data = d || Seed.build();
    this.ensure();
    if (!d) this.save();
  },
  ensure() {
    COLS.forEach(c => { if (!Array.isArray(this.data[c])) this.data[c] = []; });
    const def = Seed.settings();
    this.data.settings = Object.assign(def, this.data.settings || {});
    this.data.settings.counters = this.data.settings.counters || {};
    this.data.settings.prefixes = Object.assign(def.prefixes, this.data.settings.prefixes || {});
  },
  save() { try { localStorage.setItem(DB_KEY, JSON.stringify(this.data)); } catch (e) { console.warn('Sauvegarde impossible', e); } },
  all(c) { return this.data[c]; },
  get(c, id) { return id ? this.data[c].find(x => x.id === id) : undefined; },
  put(c, o) {
    if (!o.id) o.id = U.uid();
    const a = this.data[c]; const i = a.findIndex(x => x.id === o.id);
    if (i >= 0) a[i] = o; else a.push(o);
    this.save(); return o;
  },
  del(c, id) { this.data[c] = this.data[c].filter(x => x.id !== id); this.save(); },
  next(kind) {
    const s = this.data.settings; const y = new Date().getFullYear(); const k = kind + y;
    s.counters[k] = (s.counters[k] || 0) + 1; this.save();
    return `${s.prefixes[kind] || kind.toUpperCase()}-${y}-${String(s.counters[k]).padStart(4, '0')}`;
  },
  reset() { this.data = Seed.build(); this.ensure(); this.save(); },
  wipe() { const s = this.data.settings; this.data = {}; this.ensure(); this.data.settings = Object.assign(this.data.settings, { garage: s.garage, hourlyRate: s.hourlyRate, counters: {} }); this.save(); },
};

/* ---------- Référentiels ---------- */
const REF = {
  wo: {
    planifie: ['Planifié', 'gray'], en_cours: ['En cours', 'blue'], attente_pieces: ['Attente pièces', 'orange'],
    termine: ['Terminé', 'green'], facture: ['Facturé', 'purple'], annule: ['Annulé', 'red'],
  },
  appt: { prevu: ['Prévu', 'blue'], arrive: ['Véhicule déposé', 'teal'], termine: ['Terminé', 'green'], absent: ['Non venu', 'red'] },
  invoice: { a_payer: ['À payer', 'blue'], partielle: ['Partiellement payée', 'orange'], payee: ['Payée', 'green'], retard: ['En retard', 'red'], emis: ['Émis', 'purple'] },
  quote: { brouillon: ['Brouillon', 'gray'], envoye: ['Envoyé', 'blue'], accepte: ['Accepté', 'green'], refuse: ['Refusé', 'red'], converti: ['Facturé', 'purple'] },
  po: { brouillon: ['Brouillon', 'gray'], commandee: ['Commandée', 'blue'], recue: ['Reçue', 'green'], annulee: ['Annulée', 'red'] },
  ticket: { ouvert: ['Ouvert', 'blue'], en_cours: ['En cours', 'orange'], attente_client: ['Attente client', 'purple'], resolu: ['Résolu', 'green'] },
  prio: { basse: ['Basse', 'gray'], normale: ['Normale', 'blue'], haute: ['Haute', 'orange'], urgente: ['Urgente', 'red'] },
  leave: { demande: ['Demandé', 'orange'], valide: ['Validé', 'green'], refuse: ['Refusé', 'red'] },
  leaveType: { cp: 'Congés payés', rtt: 'RTT', maladie: 'Arrêt maladie', formation: 'Formation', sans_solde: 'Sans solde', recup: 'Récupération' },
  ticketCat: { reclamation: 'Réclamation', garantie: 'Garantie pièce / main d’œuvre', question: 'Question', retour: 'Retour atelier', rappel: 'Rappel constructeur' },
  payMethod: { cb: 'Carte bancaire', especes: 'Espèces', cheque: 'Chèque', virement: 'Virement' },
  lineKind: { mo: 'Main d’œuvre', piece: 'Pièce', divers: 'Divers' },
  fuel: ['Essence', 'Diesel', 'Hybride', 'Électrique', 'GPL'],
  indirect: ['Nettoyage atelier', 'Rangement / réception pièces', 'Essai routier', 'Formation', 'Entretien outillage', 'Attente / pas de travail'],
  partCats: ['Filtration', 'Freinage', 'Huiles & fluides', 'Distribution', 'Suspension', 'Électricité', 'Pneumatiques', 'Éclairage', 'Embrayage', 'Échappement', 'Consommables'],
  roles: ['Chef d’atelier', 'Mécanicien', 'Mécanicien électricien', 'Apprenti', 'Réceptionnaire', 'Gérant'],
  colors: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#6a4ce2', '#008a17'],
  ctResult: { favorable: ['Favorable', 'green'], contre_visite: ['Contre-visite', 'orange'], defavorable: ['Défavorable critique', 'red'] },
};

/* Points de contrôle du contrôle technique (catégories officielles) */
const CT_CHECKLIST = [
  ['Identification du véhicule', ['Plaques d’immatriculation', 'Numéro VIN / frappe à froid', 'Concordance carte grise']],
  ['Équipements de freinage', ['Disques et plaquettes AV', 'Disques / tambours AR', 'Frein de stationnement', 'Flexibles et canalisations', 'Liquide de frein', 'Efficacité au banc / déséquilibre']],
  ['Direction', ['Jeu dans la direction', 'Rotules et biellettes', 'Soufflets de crémaillère', 'Assistance de direction']],
  ['Visibilité', ['Pare-brise (impacts, fissures)', 'Essuie-glaces et lave-glace', 'Rétroviseurs']],
  ['Feux, dispositifs réfléchissants, électricité', ['Feux de croisement / route', 'Réglage des projecteurs', 'Feux stop et 3e feu', 'Clignotants / feux de détresse', 'Feux de brouillard AR', 'Batterie et câblage', 'Avertisseur sonore']],
  ['Essieux, roues, pneus, suspension', ['Pneumatiques (usure, dimensions)', 'Jantes et fixations', 'Amortisseurs', 'Ressorts et coupelles', 'Silentblocs et triangles', 'Roulements']],
  ['Châssis et accessoires', ['Longerons et bas de caisse (corrosion)', 'Échappement (fixation, fuites)', 'Réservoir et canalisations carburant', 'Portes, capot, sièges, ceintures']],
  ['Autres matériels', ['Témoins tableau de bord / airbag', 'Compteur de vitesse', 'Ceintures de sécurité']],
  ['Nuisances', ['Pollution (opacité / CO-HC)', 'Fuites de fluides', 'Bruit d’échappement']],
];

/* ---------- Règles métier ---------- */
const D = {
  emp: id => Store.get('employees', id),
  empName: id => { const e = D.emp(id); return e ? `${e.firstName} ${e.lastName}` : '—'; },
  empFirst: id => D.emp(id)?.firstName || '—',
  activeEmps: () => Store.all('employees').filter(e => e.active !== false),
  client: id => Store.get('clients', id),
  clientName: id => D.client(id)?.name || '—',
  veh: id => Store.get('vehicles', id),
  vehName: id => { const v = D.veh(id); return v ? `${v.brand} ${v.model}` : '—'; },
  vehLabel: id => { const v = D.veh(id); return v ? `${v.brand} ${v.model} · ${v.plate}` : '—'; },
  rate: () => +Store.data.settings.hourlyRate || 0,
  tva: () => +Store.data.settings.tva || 20,
  part: id => Store.get('parts', id),

  lineTotal: l => (+l.qty || 0) * (+l.price || 0) * (1 - (+l.discount || 0) / 100),
  docTotals(doc) {
    let ht = 0; const byRate = {}; const byKind = { mo: 0, piece: 0, divers: 0 };
    (doc.lines || []).forEach(l => { const t = D.lineTotal(l); ht += t; byRate[l.tva] = (byRate[l.tva] || 0) + t; byKind[l.kind || 'divers'] = (byKind[l.kind || 'divers'] || 0) + t; });
    let tva = 0; Object.entries(byRate).forEach(([r, b]) => tva += b * (+r) / 100);
    return { ht, tva, ttc: ht + tva, byRate, byKind };
  },
  paid: doc => U.sum(doc.payments || [], p => p.amount),
  remaining: doc => Math.max(0, D.docTotals(doc).ttc - D.paid(doc)),
  docStatus(doc) {
    if (doc.kind === 'devis') return doc.status || 'brouillon';
    if (doc.kind === 'avoir') return 'emis';
    const t = D.docTotals(doc).ttc, p = D.paid(doc);
    if (t > 0 && p >= t - 0.005) return 'payee';
    if (doc.dueDate && doc.dueDate < U.today()) return 'retard';
    if (p > 0) return 'partielle';
    return 'a_payer';
  },
  docStatusRef: doc => doc.kind === 'devis' ? REF.quote : REF.invoice,
  /* CA net HT (factures – avoirs) sur une période [from, to] */
  revenue(from, to) {
    return U.sum(Store.all('documents').filter(d => (d.kind === 'facture' || d.kind === 'avoir') && d.date >= from && d.date <= to),
      d => D.docTotals(d).ht * (d.kind === 'avoir' ? -1 : 1));
  },

  entryDur: e => Math.max(0, (e.end || Date.now()) - e.start),
  openEntry: (empId, type) => Store.all('timeEntries').find(e => e.employeeId === empId && e.type === type && !e.end),
  empState(empId) {
    const presence = D.openEntry(empId, 'presence');
    const pause = D.openEntry(empId, 'pause');
    const job = D.openEntry(empId, 'job');
    let key = 'absent';
    if (presence) key = pause ? 'pause' : job ? 'travail' : 'present';
    const leave = D.onLeave(empId, U.today());
    if (key === 'absent' && leave) key = 'conge';
    return { key, presence, pause, job, leave };
  },
  stateRef: { absent: ['Absent', 'gray'], present: ['Présent · disponible', 'teal'], travail: ['Au travail', 'blue'], pause: ['En pause', 'orange'], conge: ['En congé', 'purple'] },
  jobLabel(e) {
    if (!e) return '';
    if (e.indirect) return e.note || 'Temps indirect';
    const wo = Store.get('workOrders', e.workOrderId); const t = wo?.tasks.find(x => x.id === e.taskId);
    return wo ? `${wo.number} · ${t ? t.label : 'Tâche'} · ${D.vehName(wo.vehicleId)}` : 'Tâche';
  },
  taskSpent: (woId, taskId) => U.sum(Store.all('timeEntries').filter(e => e.type === 'job' && e.workOrderId === woId && (!taskId || e.taskId === taskId)), D.entryDur),
  /* Statistiques d'un employé sur une journée ou une période */
  stats(empId, from, to) {
    const es = Store.all('timeEntries').filter(e => e.employeeId === empId && U.tsIso(e.start) >= from && U.tsIso(e.start) <= to);
    const presence = U.sum(es.filter(e => e.type === 'presence'), D.entryDur);
    const pause = U.sum(es.filter(e => e.type === 'pause'), D.entryDur);
    const productive = U.sum(es.filter(e => e.type === 'job' && !e.indirect), D.entryDur);
    const indirect = U.sum(es.filter(e => e.type === 'job' && e.indirect), D.entryDur);
    let sold = 0;
    Store.all('workOrders').forEach(w => (w.tasks || []).forEach(t => {
      if (t.done && t.doneBy === empId && t.doneAt && U.tsIso(t.doneAt) >= from && U.tsIso(t.doneAt) <= to) sold += (+t.hours || 0) * 3600000;
    }));
    const worked = Math.max(0, presence - pause);
    const ps = es.filter(e => e.type === 'presence');
    return {
      presence: worked, pause, productive, indirect, sold,
      first: ps.length ? Math.min(...ps.map(e => e.start)) : null,
      last: ps.length && ps.every(e => e.end) ? Math.max(...ps.map(e => e.end)) : null,
      occupation: worked ? productive / worked : NaN,
      efficiency: productive ? sold / productive : NaN,
      entries: es,
    };
  },
  /* Horaires contractuels du jour (minutes) */
  plannedMin(emp, iso) {
    if (D.onLeave(emp.id, iso)) return 0;
    const s = (emp.schedule || [])[U.dow(iso)];
    if (!s || !s.on) return 0;
    return Math.max(0, U.hm2min(s.end) - U.hm2min(s.start) - (+s.pause || 0));
  },
  onLeave: (empId, iso) => Store.all('leaves').find(l => l.employeeId === empId && l.status === 'valide' && l.start <= iso && l.end >= iso),
  leaveDays: l => U.workdays(l.start, l.end),
  cpTaken(empId, year) { return U.sum(Store.all('leaves').filter(l => l.employeeId === empId && l.type === 'cp' && l.status === 'valide' && l.start.startsWith(year)), D.leaveDays); },

  ctStatus(v) {
    if (!v || !v.ctDue) return { key: 'unknown', days: null, label: 'Non renseigné', color: 'gray' };
    const days = U.days(U.today(), v.ctDue);
    if (days < 0) return { key: 'late', days, label: `Dépassé de ${-days} j`, color: 'red' };
    if (days <= 30) return { key: 'soon', days, label: `Dans ${days} j`, color: 'orange' };
    if (days <= 90) return { key: 'near', days, label: `Dans ${days} j`, color: 'blue' };
    return { key: 'ok', days, label: U.date(v.ctDue), color: 'green' };
  },
  woTotals(wo) {
    const mo = U.sum(wo.tasks || [], t => (+t.hours || 0) * D.rate());
    const parts = U.sum(wo.parts || [], p => (+p.qty || 0) * (+p.price || 0));
    const ht = mo + parts;
    return { mo, parts, ht, ttc: ht * (1 + D.tva() / 100), hours: U.sum(wo.tasks || [], t => t.hours) };
  },
  woProgress: wo => { const t = wo.tasks || []; return t.length ? t.filter(x => x.done).length / t.length : 0; },
  stockValue: () => U.sum(Store.all('parts'), p => (+p.qty || 0) * (+p.buyPrice || 0)),
  lowStock: () => Store.all('parts').filter(p => (+p.qty || 0) <= (+p.minQty || 0)),
  moveStock(partId, qty, reason, ref) {
    const p = D.part(partId); if (!p) return;
    p.qty = (+p.qty || 0) + qty;
    Store.all('stockMoves').push({ id: U.uid(), partId, qty, reason, ref: ref || '', date: Date.now() });
    Store.save();
  },
  equipStatus(e) {
    if (!e.nextCheck) return ['—', 'gray'];
    const d = U.days(U.today(), e.nextCheck);
    return d < 0 ? ['Vérification dépassée', 'red'] : d <= 30 ? [`Vérif. dans ${d} j`, 'orange'] : ['À jour', 'green'];
  },
};

/* ---------- Données de démonstration ---------- */
const Seed = {
  settings: () => ({
    garage: { name: 'Garage des Tilleuls', legal: 'SARL Garage des Tilleuls', address: '12 avenue des Tilleuls\n69003 Lyon', phone: '04 78 55 01 23', email: 'contact@garage-tilleuls.fr', siret: '812 345 678 00019', tvaNum: 'FR32 812345678', iban: 'FR76 3000 4000 0500 0012 3456 789', ape: '4520A' },
    hourlyRate: 68, tva: 20, paymentDays: 30, quoteValidity: 30, ctReminderDays: 45, requirePin: false, theme: 'auto',
    prefixes: { or: 'OR', devis: 'DE', facture: 'FA', avoir: 'AV', po: 'BC', ticket: 'SAV', ct: 'PC' },
    counters: {},
    invoiceFooter: 'Pénalités de retard : 3 fois le taux d’intérêt légal. Indemnité forfaitaire pour frais de recouvrement : 40 €. Pas d’escompte pour paiement anticipé.',
  }),
  build() {
    const today = U.today(); const ws = U.weekStart(today);
    const id = () => U.uid();
    const sched = (start, end, pause, sat) => [0, 1, 2, 3, 4, 5, 6].map(i => ({ on: i < 5 || (i === 5 && sat), start: i === 5 ? '08:00' : start, end: i === 5 ? '12:00' : end, pause: i === 5 ? 0 : pause }));
    const E = [
      { id: id(), firstName: 'Thomas', lastName: 'Martin', role: 'Chef d’atelier', color: REF.colors[0], phone: '06 12 34 56 78', email: 'thomas@garage-tilleuls.fr', hourlyCost: 24, weeklyHours: 39, hireDate: '2015-03-02', skills: ['Diagnostic', 'Distribution', 'Boîte de vitesses'], cpBalance: 25, pin: '', active: true, schedule: sched('08:00', '17:30', 90, true) },
      { id: id(), firstName: 'Lucas', lastName: 'Bernard', role: 'Mécanicien', color: REF.colors[1], phone: '06 23 45 67 89', email: 'lucas@garage-tilleuls.fr', hourlyCost: 19, weeklyHours: 35, hireDate: '2019-09-16', skills: ['Freinage', 'Pneumatiques', 'Climatisation'], cpBalance: 25, pin: '', active: true, schedule: sched('08:30', '17:00', 90, false) },
      { id: id(), firstName: 'Hugo', lastName: 'Petit', role: 'Mécanicien électricien', color: REF.colors[2], phone: '06 34 56 78 90', email: 'hugo@garage-tilleuls.fr', hourlyCost: 20, weeklyHours: 35, hireDate: '2021-01-11', skills: ['Électricité', 'Hybride / électrique', 'Valise diagnostic'], cpBalance: 25, pin: '', active: true, schedule: sched('08:00', '16:30', 90, false) },
    ];
    const C = [
      ['Sophie Laurent', 'particulier', '06 45 12 78 90', 'sophie.laurent@mail.fr', '4 rue Garibaldi, 69003 Lyon'],
      ['Marc Dubois', 'particulier', '06 78 41 22 10', 'marc.dubois@mail.fr', '18 cours Gambetta, 69007 Lyon'],
      ['Transports Rapid’Lyon', 'pro', '04 72 10 20 30', 'flotte@rapidlyon.fr', 'ZI Mi-Plaine, 69800 Saint-Priest'],
      ['Claire Moreau', 'particulier', '07 61 33 45 12', 'claire.moreau@mail.fr', '9 place Guichard, 69003 Lyon'],
      ['Julien Roux', 'particulier', '06 99 87 65 43', 'j.roux@mail.fr', '27 rue Paul Bert, 69003 Lyon'],
      ['Boulangerie Fournier', 'pro', '04 78 62 11 09', 'contact@fournier-pain.fr', '3 rue Servient, 69003 Lyon'],
      ['Nadia Benali', 'particulier', '06 12 98 76 54', 'nadia.benali@mail.fr', '55 avenue Lacassagne, 69003 Lyon'],
      ['Pierre Lefèvre', 'particulier', '06 55 44 33 22', 'pierre.lefevre@mail.fr', '2 rue Duguesclin, 69006 Lyon'],
    ].map(([name, type, phone, email, address]) => ({ id: id(), name, type, phone, email, address, notes: '', createdAt: U.addDays(today, -400) }));
    const V = [
      [0, 'GH-482-TK', 'Peugeot', '308 1.5 BlueHDi', 2019, 'Diesel', 84500, 25],
      [1, 'FD-117-LM', 'Renault', 'Clio V TCe 100', 2020, 'Essence', 41200, -6],
      [2, 'EX-903-PB', 'Renault', 'Master dCi 150', 2018, 'Diesel', 168300, 12],
      [2, 'FT-224-QS', 'Citroën', 'Jumpy 2.0 BlueHDi', 2019, 'Diesel', 132700, 160],
      [3, 'GK-650-RV', 'Toyota', 'Yaris Hybride', 2021, 'Hybride', 38900, 300],
      [4, 'DM-381-HX', 'Volkswagen', 'Golf VII 1.6 TDI', 2015, 'Diesel', 176400, 52],
      [5, 'FN-559-CZ', 'Fiat', 'Doblò 1.6 Multijet', 2017, 'Diesel', 121000, -20],
      [6, 'GA-772-NB', 'Dacia', 'Sandero Stepway', 2020, 'GPL', 56300, 70],
      [7, 'EQ-145-WD', 'BMW', 'Série 1 118d', 2016, 'Diesel', 142900, 8],
      [0, 'HB-031-XA', 'Tesla', 'Model 3', 2023, 'Électrique', 22100, 600],
    ].map(([ci, plate, brand, model, year, fuel, mileage, ctIn]) => ({
      id: id(), clientId: C[ci].id, plate, brand, model, year, fuel, mileage, vin: 'VF' + Math.random().toString(36).slice(2, 17).toUpperCase(),
      ctDue: U.addDays(today, ctIn), ctHistory: [{ id: id(), date: U.addDays(today, ctIn - 730), center: 'Autosur Lyon 3', result: 'favorable', mileage: Math.max(0, mileage - 24000) }],
      nextService: U.addDays(today, ctIn + 40), reminders: [], notes: '', firstReg: `${year}-03-15`,
    }));
    const SUP = [
      { id: id(), name: 'Autodistribution Lyon', contact: 'Karim', phone: '04 72 33 44 55', email: 'commandes@ad-lyon.fr', delay: 1, notes: 'Livraison 2 fois par jour' },
      { id: id(), name: 'Oscaro Pro', contact: 'Service pro', phone: '01 70 00 00 00', email: 'pro@oscaro.com', delay: 2, notes: '' },
      { id: id(), name: 'Total Lubrifiants', contact: 'Isabelle', phone: '04 78 00 11 22', email: 'isabelle@lubri.fr', delay: 3, notes: 'Huiles en fût' },
    ];
    const P = [
      ['FH-208', 'Filtre à huile PSA 1.5 HDi', 'Filtration', 'Purflux', 0, 6.4, 14.9, 12, 5, 'A1'],
      ['FA-511', 'Filtre à air Clio V', 'Filtration', 'Mann', 0, 9.8, 21.5, 4, 3, 'A1'],
      ['FG-120', 'Filtre à gazole Master', 'Filtration', 'Bosch', 0, 18.2, 39.9, 2, 2, 'A2'],
      ['FHB-77', 'Filtre habitacle charbon actif', 'Filtration', 'Valeo', 0, 11.5, 26.9, 7, 4, 'A2'],
      ['HM-5W30', 'Huile moteur 5W30 C3 (L)', 'Huiles & fluides', 'Total Quartz', 2, 6.1, 14.5, 64, 40, 'Fût'],
      ['HM-0W20', 'Huile moteur 0W20 hybride (L)', 'Huiles & fluides', 'Total Quartz', 2, 7.4, 16.9, 18, 20, 'Fût'],
      ['LDR-4', 'Liquide de frein DOT4 (1 L)', 'Huiles & fluides', 'Bosch', 0, 7.9, 18.0, 9, 4, 'B1'],
      ['LR-G12', 'Liquide de refroidissement G12 (5 L)', 'Huiles & fluides', 'Motul', 0, 16.0, 34.9, 3, 4, 'B1'],
      ['PL-308AV', 'Plaquettes AV Peugeot 308', 'Freinage', 'Bosch', 0, 28.5, 64.0, 3, 2, 'C1'],
      ['DQ-308AV', 'Disques AV Peugeot 308 (paire)', 'Freinage', 'Brembo', 0, 62.0, 139.0, 1, 1, 'C1'],
      ['PL-CLIO', 'Plaquettes AV Clio V', 'Freinage', 'TRW', 0, 24.0, 55.0, 4, 2, 'C2'],
      ['PL-MAST', 'Plaquettes AV Master', 'Freinage', 'Ferodo', 0, 41.0, 92.0, 1, 2, 'C2'],
      ['KD-15H', 'Kit distribution + pompe à eau 1.6 TDI', 'Distribution', 'Gates', 1, 168.0, 329.0, 1, 1, 'D1'],
      ['CA-118', 'Courroie accessoires 6PK1145', 'Distribution', 'Dayco', 1, 19.0, 42.0, 3, 2, 'D1'],
      ['AM-SAND', 'Amortisseurs AV Sandero (paire)', 'Suspension', 'Monroe', 1, 96.0, 199.0, 1, 1, 'E1'],
      ['BR-GOLF', 'Biellette de barre stabilisatrice', 'Suspension', 'Lemförder', 1, 14.0, 34.0, 4, 2, 'E1'],
      ['BAT-70', 'Batterie 70 Ah 640 A', 'Électricité', 'Varta', 0, 89.0, 169.0, 3, 2, 'F1'],
      ['BAT-AGM', 'Batterie AGM 80 Ah Start&Stop', 'Électricité', 'Varta', 0, 139.0, 249.0, 1, 1, 'F1'],
      ['BG-H7', 'Ampoule H7 55W', 'Éclairage', 'Philips', 0, 3.9, 11.9, 14, 6, 'F2'],
      ['BG-W5W', 'Ampoule W5W (x2)', 'Éclairage', 'Osram', 0, 1.6, 5.9, 20, 10, 'F2'],
      ['PN-2055516', 'Pneu 205/55 R16 91V Été', 'Pneumatiques', 'Michelin', 0, 72.0, 119.0, 6, 4, 'Rack'],
      ['PN-1956515', 'Pneu 195/65 R15 91H 4 saisons', 'Pneumatiques', 'Continental', 0, 64.0, 105.0, 2, 4, 'Rack'],
      ['KE-CLIO', 'Kit embrayage Clio IV / V', 'Embrayage', 'Valeo', 1, 152.0, 289.0, 0, 1, 'D2'],
      ['SIL-ECH', 'Silencieux arrière universel', 'Échappement', 'Walker', 1, 45.0, 98.0, 2, 1, 'G1'],
      ['ESS-NET', 'Nettoyant freins (aérosol)', 'Consommables', 'Wurth', 0, 3.2, 0, 22, 12, 'Atelier'],
      ['GAZ-CLIM', 'Gaz clim R1234yf (100 g)', 'Consommables', 'Honeywell', 2, 9.5, 24.0, 30, 20, 'Clim'],
    ].map(([ref, name, category, brand, si, buyPrice, sellPrice, qty, minQty, location]) => ({ id: id(), ref, name, category, brand, supplierId: SUP[si].id, buyPrice, sellPrice, qty, minQty, location }));
    const pr = r => P.find(p => p.ref === r);
    const SV = [
      ['Vidange + filtre à huile', 'Entretien', 0.8], ['Révision constructeur complète', 'Entretien', 2.0], ['Remplacement plaquettes AV', 'Freinage', 1.0],
      ['Remplacement disques + plaquettes AV', 'Freinage', 1.6], ['Purge liquide de frein', 'Freinage', 0.6], ['Kit distribution + pompe à eau', 'Moteur', 4.2],
      ['Recharge climatisation', 'Climatisation', 0.8], ['Diagnostic électronique', 'Diagnostic', 0.5], ['Remplacement batterie + initialisation', 'Électricité', 0.4],
      ['Montage / équilibrage 2 pneus', 'Pneumatiques', 0.6], ['Géométrie / parallélisme', 'Pneumatiques', 0.8], ['Remplacement amortisseurs AV', 'Suspension', 1.8],
      ['Remplacement embrayage', 'Transmission', 5.5], ['Pré-contrôle technique', 'Contrôle', 0.5], ['Remplacement ampoule', 'Électricité', 0.2],
    ].map(([label, category, hours]) => ({ id: id(), label, category, hours }));

    const WO = []; const TE = []; const DOCS = []; const MOVES = [];
    const s = { counters: {} };
    const num = k => { const y = new Date().getFullYear(); s.counters[k + y] = (s.counters[k + y] || 0) + 1; return `${({ or: 'OR', facture: 'FA', devis: 'DE', ticket: 'SAV', po: 'BC', ct: 'PC' })[k]}-${y}-${String(s.counters[k + y]).padStart(4, '0')}`; };
    const rate = 68;
    const mkWO = (vi, status, day, tasks, parts, complaint, emps) => {
      const v = V[vi];
      const wo = { id: id(), number: num('or'), clientId: v.clientId, vehicleId: v.id, status, createdAt: day, plannedDate: day, mileage: v.mileage, complaint, diagnosis: '', notes: '', employeeIds: emps.map(i => E[i].id), tasks: [], parts: [] };
      tasks.forEach(([label, hours, ei, done]) => {
        const t = { id: id(), label, hours, employeeId: E[ei].id, done: !!done };
        wo.tasks.push(t);
      });
      parts.forEach(([ref, qty]) => { const p = pr(ref); wo.parts.push({ id: id(), partId: p.id, ref: p.ref, label: p.name, qty, price: p.sellPrice }); MOVES.push({ id: id(), partId: p.id, qty: -qty, reason: 'Sortie ' + wo.number, ref: wo.number, date: U.at(day, '10:00') }); });
      WO.push(wo); return wo;
    };
    /* Historique : OR terminés et facturés sur 3 semaines + pointages associés */
    const past = [];
    for (let k = 1; k <= 15; k++) { const dd = U.addDays(today, -k); if (U.dow(dd) < 5) past.push(dd); }
    const tpl = [
      [0, [['Vidange + filtre à huile', 0.8, 1], ['Remplacement plaquettes AV', 1.0, 1]], [['FH-208', 1], ['HM-5W30', 5], ['PL-308AV', 1]], 'Entretien + bruit au freinage'],
      [5, [['Kit distribution + pompe à eau', 4.2, 0], ['Remplacement courroie accessoires', 0.5, 0]], [['KD-15H', 1], ['CA-118', 1], ['LR-G12', 1]], 'Distribution à faire (175 000 km)'],
      [4, [['Révision constructeur complète', 2.0, 2], ['Diagnostic électronique', 0.5, 2]], [['HM-0W20', 4], ['FHB-77', 1]], 'Révision 40 000 km'],
      [2, [['Remplacement plaquettes AV', 1.2, 1], ['Purge liquide de frein', 0.6, 1]], [['PL-MAST', 1], ['LDR-4', 2]], 'Freins avant usés'],
      [7, [['Remplacement amortisseurs AV', 1.8, 0], ['Géométrie / parallélisme', 0.8, 1]], [['AM-SAND', 1]], 'Tenue de route dégradée'],
      [8, [['Remplacement batterie + initialisation', 0.4, 2], ['Diagnostic électronique', 0.5, 2]], [['BAT-AGM', 1]], 'Ne démarre plus le matin'],
      [3, [['Vidange + filtre à huile', 0.8, 1], ['Recharge climatisation', 0.8, 1]], [['FH-208', 1], ['HM-5W30', 6], ['GAZ-CLIM', 5]], 'Entretien + clim faible'],
      [1, [['Montage / équilibrage 2 pneus', 0.6, 2], ['Remplacement ampoule', 0.2, 2]], [['PN-1956515', 2], ['BG-H7', 1]], 'Pneus AV usés + feu grillé'],
      [6, [['Remplacement embrayage', 5.5, 0]], [['SIL-ECH', 1]], 'Embrayage qui patine'],
      [9, [['Diagnostic électronique', 0.5, 2], ['Remplacement filtre habitacle', 0.3, 2]], [['FHB-77', 1]], 'Message d’alerte au tableau de bord'],
    ];
    const jobsByDay = {}; const PAST_SLOTS = [];
    const PAST_A = [];
    let ti = 0, inv = 0;
    past.slice(0, 10).forEach((day) => E.forEach((e, ei) => {
      let h = 0, guard = 0;
      while (h < 5.4 && guard++ < 6) {
        const [vi, tasks, parts, complaint] = tpl[(ti++ * 7 + ei) % tpl.length];
        if (h > 0 && h + U.sum(tasks, t => t[1]) > 6.4) continue;
        const wo = mkWO(vi, 'facture', day, tasks.map(t => [t[0], t[1], ei, true]), parts, complaint, [ei]);
        h += U.sum(tasks, t => t[1]);
        wo.tasks.forEach(t => { t.doneBy = t.employeeId; (jobsByDay[day + t.employeeId] = jobsByDay[day + t.employeeId] || []).push([wo, t]); });
        const lines = wo.tasks.map(t => ({ id: id(), kind: 'mo', label: t.label, qty: t.hours, unit: 'h', price: rate, tva: 20, discount: 0 }))
          .concat(wo.parts.map(p => ({ id: id(), kind: 'piece', label: `${p.ref} — ${p.label}`, qty: p.qty, unit: 'u', price: p.price, tva: 20, discount: 0, partId: p.partId })));
        const pro = C.find(c => c.id === wo.clientId)?.type === 'pro';
        const doc = { id: id(), kind: 'facture', number: '', date: day, dueDate: U.addDays(day, pro ? 30 : 0), clientId: wo.clientId, vehicleId: wo.vehicleId, workOrderId: wo.id, lines, payments: [], notes: '', mileage: wo.mileage };
        const ttc = D.docTotals(doc).ttc; inv++;
        if (inv === 4) { doc.dueDate = U.addDays(day, -1); }
        else if (inv === 9) doc.payments.push({ id: id(), date: day, amount: 300, method: 'cb' });
        else if (!(pro && U.days(day, today) < 30)) doc.payments.push({ id: id(), date: day, amount: Math.round(ttc * 100) / 100, method: ['cb', 'cb', 'virement', 'cheque', 'especes', 'cb'][inv % 6] });
        wo.invoiceId = doc.id; DOCS.push(doc);
        PAST_A.push({ wo, day, ei });
      }
    }));
    /* Factures plus anciennes pour l'historique mensuel (12 mois) */
    for (let m = 1; m <= 11; m++) {
      const base = U.addMonths(today, -m);
      const n = 62 + ((m * 7) % 19);
      for (let j = 0; j < n; j++) {
        const day = base.slice(0, 8) + String(1 + ((j * 7) % 27)).padStart(2, '0');
        const v = V[(j + m) % V.length]; const sv = SV[(j * 5 + m) % SV.length];
        const h = sv.hours * 1.6 + ((j % 3) * 0.4); const pp = P[(j * 7 + m) % P.length];
        DOCS.push({ id: id(), kind: 'facture', number: num('facture'), date: day, dueDate: day, clientId: v.clientId, vehicleId: v.id, lines: [
          { id: id(), kind: 'mo', label: sv.label, qty: +h.toFixed(1), unit: 'h', price: rate, tva: 20, discount: 0 },
          { id: id(), kind: 'piece', label: `${pp.ref} — ${pp.name}`, qty: 1 + (j % 2), unit: 'u', price: pp.sellPrice || 20, tva: 20, discount: 0 }], payments: [], notes: '' });
        const d = DOCS[DOCS.length - 1]; d.payments.push({ id: id(), date: day, amount: Math.round(D.docTotals(d).ttc * 100) / 100, method: 'cb' });
      }
    }
    DOCS.sort((a, b) => a.date < b.date ? -1 : 1);
    // renuméroter dans l'ordre chronologique
    const yNow = new Date().getFullYear(); const cnt = {};
    DOCS.forEach(d => { const y = d.date.slice(0, 4); cnt[y] = (cnt[y] || 0) + 1; d.number = `FA-${y}-${String(cnt[y]).padStart(4, '0')}`; });
    s.counters['facture' + yNow] = cnt[yNow] || 0;

    /* Pointages des jours passés */
    past.slice(0, 10).forEach(day => E.forEach((e, ei) => {
      const sc = e.schedule[U.dow(day)]; if (!sc.on) return;
      const jitter = ((day.charCodeAt(9) + ei * 7) % 11) - 4;
      const st = U.hm2min(sc.start) + jitter, en = U.hm2min(sc.end) + ((ei * 5 + day.charCodeAt(8)) % 15) - 3;
      const lunchS = 12 * 60 + (ei * 10), lunchE = lunchS + sc.pause;
      TE.push({ id: id(), employeeId: e.id, type: 'presence', start: U.at(day, U.min2hm(st)), end: U.at(day, U.min2hm(en)) });
      TE.push({ id: id(), employeeId: e.id, type: 'pause', start: U.at(day, U.min2hm(lunchS)), end: U.at(day, U.min2hm(lunchE)) });
      let cur = st + 10;
      const jobs = jobsByDay[day + e.id] || [];
      const slots = [];
      jobs.forEach(([wo, t]) => {
        let need = Math.round(t.hours * 60 * (0.85 + ((ei + t.label.length) % 5) * 0.07));
        while (need > 0) {
          if (cur >= lunchS && cur < lunchE) cur = lunchE + 5;
          const lim = cur < lunchS ? lunchS : en - 10; const len = Math.min(need, lim - cur); if (len <= 5) break;
          slots.push({ wo, t, s: cur, e: cur + len }); cur += len + 5; need -= len;
          if (cur >= en - 10) break;
        }
        t.doneAt = U.at(day, U.min2hm(Math.min(cur, en - 5)));
      });
      slots.forEach(x => TE.push({ id: id(), employeeId: e.id, type: 'job', workOrderId: x.wo.id, taskId: x.t.id, start: U.at(day, U.min2hm(x.s)), end: U.at(day, U.min2hm(x.e)) }));
      [...new Set(slots.map(x => x.wo))].forEach(wo => { const ss = slots.filter(x => x.wo === wo); PAST_SLOTS.push({ wo, day, emp: e.id, s: Math.floor(Math.min(...ss.map(x => x.s)) / 15) * 15, e: Math.ceil(Math.max(...ss.map(x => x.e)) / 15) * 15 }); });
      // temps restant : un peu d'indirect, le reste sur d'autres OR anciens
      if (cur < en - 40) {
        const mid = Math.min(cur + 30, en - 10);
        if (cur < lunchS && mid > lunchS) { /* skip */ } else TE.push({ id: id(), employeeId: e.id, type: 'job', indirect: true, note: REF.indirect[(ei + day.charCodeAt(9)) % 4], start: U.at(day, U.min2hm(cur)), end: U.at(day, U.min2hm(mid)) });
      }
    }));

    /* OR en cours aujourd'hui / à venir */
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const w1 = mkWO(2, 'en_cours', today, [['Diagnostic électronique', 0.5, 0, true], ['Remplacement filtre à gazole', 0.6, 0], ['Vidange + filtre à huile', 0.9, 1]], [['FG-120', 1], ['HM-5W30', 8]], 'Voyant moteur allumé + entretien', [0, 1]);
    w1.tasks[0].doneBy = E[0].id; w1.tasks[0].doneAt = U.at(today, '09:10');
    const w2 = mkWO(1, 'attente_pieces', U.addDays(today, -1), [['Remplacement embrayage', 5.5, 0], ['Purge liquide de frein', 0.6, 1]], [], 'Embrayage dur, patine en côte', [0]);
    w2.notes = 'Kit embrayage commandé chez Autodistribution — livraison prévue demain matin.';
    const w3 = mkWO(6, 'planifie', U.addDays(today, 1), [['Pré-contrôle technique', 0.5, 1], ['Remplacement ampoule', 0.2, 1]], [], 'CT dépassé : préparer passage au contrôle', [1]);
    const w4 = mkWO(8, 'en_cours', today, [['Remplacement disques + plaquettes AV', 1.6, 1], ['Géométrie / parallélisme', 0.8, 1]], [['PL-308AV', 1]], 'Vibrations au freinage', [1]);
    w4.tasks[0].label = 'Remplacement disques + plaquettes AV';
    const w5 = mkWO(3, 'termine', U.addDays(today, -1), [['Révision constructeur complète', 2.0, 2, true], ['Remplacement batterie + initialisation', 0.4, 2, true]], [['BAT-70', 1], ['HM-5W30', 6], ['FH-208', 1]], 'Révision annuelle flotte', [2]);
    w5.tasks.forEach(t => { t.doneBy = t.employeeId; t.doneAt = U.at(U.addDays(today, -1), '16:00'); });
    const w6 = mkWO(0, 'planifie', U.addDays(today, 2), [['Recharge climatisation', 0.8, 2], ['Diagnostic électronique', 0.5, 2]], [], 'Clim ne refroidit plus', [2]);

    /* Pointages d'aujourd'hui (si l'heure le permet) */
    const isWorkday = U.dow(today) < 5;
    if (U.dow(today) === 5 && nowMin > 8 * 60 + 20 && nowMin < 12 * 60) { TE.push({ id: id(), employeeId: E[0].id, type: 'presence', start: U.at(today, '07:58'), end: null }); TE.push({ id: id(), employeeId: E[0].id, type: 'job', workOrderId: w1.id, taskId: w1.tasks[1].id, start: Date.now() - 25 * 60000, end: null }); }
    if (isWorkday && nowMin > 8 * 60 + 40 && nowMin < 19 * 60) {
      const st = (h) => U.at(today, h);
      TE.push({ id: id(), employeeId: E[0].id, type: 'presence', start: st('07:58'), end: null });
      TE.push({ id: id(), employeeId: E[0].id, type: 'job', workOrderId: w1.id, taskId: w1.tasks[0].id, start: st('08:05'), end: st('08:41') });
      TE.push({ id: id(), employeeId: E[0].id, type: 'job', workOrderId: w1.id, taskId: w1.tasks[1].id, start: Math.min(Date.now() - 20 * 60000, st('08:45')), end: null });
      TE.push({ id: id(), employeeId: E[1].id, type: 'presence', start: st('08:27'), end: null });
      TE.push({ id: id(), employeeId: E[1].id, type: 'job', workOrderId: w4.id, taskId: w4.tasks[0].id, start: st('08:35'), end: null });
      TE.push({ id: id(), employeeId: E[2].id, type: 'presence', start: st('08:02'), end: null });
      TE.push({ id: id(), employeeId: E[2].id, type: 'job', indirect: true, note: 'Rangement / réception pièces', start: st('08:05'), end: st('08:30') });
      if (nowMin > 12 * 60 + 30 && nowMin < 13 * 60 + 30) TE.push({ id: id(), employeeId: E[2].id, type: 'pause', start: st('12:20'), end: null });
    }

    /* Rendez-vous de la semaine */
    const A = PAST_SLOTS.map(x => ({ id: id(), date: x.day, start: U.min2hm(x.s), end: U.min2hm(x.e), employeeId: x.emp, clientId: x.wo.clientId, vehicleId: x.wo.vehicleId, title: x.wo.tasks.map(t => t.label).join(' + '), notes: '', workOrderId: x.wo.id, status: 'termine' }));
    const wd = n => { let d = today, k = 0; while (k < n) { d = U.addDays(d, 1); if (U.dow(d) < 5) k++; } return d; };
    const ap = (dayOff, start, end, ei, vi, title, wo, status) => { const date = dayOff < 0 ? U.addDays(today, dayOff) : dayOff === 0 ? today : wd(dayOff); const v = V[vi]; A.push({ id: id(), date, start, end, employeeId: E[ei].id, clientId: v.clientId, vehicleId: v.id, title, notes: '', workOrderId: wo ? wo.id : null, status: status || (date < today ? 'termine' : 'prevu') }); };
    ap(0, '08:00', '11:00', 0, 2, 'Diagnostic + entretien Master', w1, 'arrive');
    ap(0, '08:30', '11:00', 1, 8, 'Disques + plaquettes AV', w4, 'arrive');
    ap(0, '14:00', '15:30', 2, 4, 'Contrôle hybride + mise à jour', null);
    ap(0, '15:00', '16:30', 1, 5, 'Vidange + plaquettes', null);
    ap(0, '11:00', '12:00', 0, 9, 'Permutation pneus Tesla', null);
    ap(1, '08:30', '10:00', 1, 6, 'Pré-contrôle technique', w3);
    ap(1, '13:30', '17:00', 0, 1, 'Embrayage Clio (si pièces)', w2);
    ap(2, '09:00', '10:30', 2, 0, 'Recharge clim + diagnostic', w6);
    ap(2, '14:00', '16:00', 0, 7, 'Révision complète', null);
    ap(3, '10:00', '11:30', 1, 3, 'Géométrie Jumpy', null);
    ap(3, '08:00', '12:00', 2, 5, 'Distribution Golf (devis accepté)', null);
    ap(-1, '09:00', '12:00', 2, 3, 'Révision flotte Jumpy', w5, 'termine'); ap(-1, '14:00', '16:00', 1, 0, 'Vidange 308', null, 'termine');
    /* Devis */
    const q1 = { id: id(), kind: 'devis', number: num('devis'), date: U.addDays(today, -3), dueDate: U.addDays(today, 27), clientId: V[5].clientId, vehicleId: V[5].id, status: 'envoye', payments: [], notes: 'Devis valable 30 jours.', lines: [
      { id: id(), kind: 'mo', label: 'Remplacement amortisseurs AR', qty: 1.5, unit: 'h', price: rate, tva: 20, discount: 0 },
      { id: id(), kind: 'piece', label: 'Amortisseurs AR (paire) — Monroe', qty: 1, unit: 'u', price: 178, tva: 20, discount: 0 },
      { id: id(), kind: 'mo', label: 'Géométrie / parallélisme', qty: 0.8, unit: 'h', price: rate, tva: 20, discount: 0 }] };
    const q2 = { id: id(), kind: 'devis', number: num('devis'), date: U.addDays(today, -1), dueDate: U.addDays(today, 29), clientId: V[1].clientId, vehicleId: V[1].id, status: 'accepte', payments: [], notes: '', workOrderId: w2.id, lines: [
      { id: id(), kind: 'mo', label: 'Remplacement embrayage', qty: 5.5, unit: 'h', price: rate, tva: 20, discount: 0 },
      { id: id(), kind: 'piece', label: 'KE-CLIO — Kit embrayage Clio IV / V', qty: 1, unit: 'u', price: 289, tva: 20, discount: 0 }] };
    const q3 = { id: id(), kind: 'devis', number: num('devis'), date: U.addDays(today, -12), dueDate: U.addDays(today, 18), clientId: V[7].clientId, vehicleId: V[7].id, status: 'brouillon', payments: [], notes: '', lines: [
      { id: id(), kind: 'mo', label: 'Kit distribution + pompe à eau', qty: 3.8, unit: 'h', price: rate, tva: 20, discount: 0 },
      { id: id(), kind: 'piece', label: 'Kit distribution Sandero 0.9 TCe', qty: 1, unit: 'u', price: 245, tva: 20, discount: 10 }] };
    DOCS.push(q1, q2, q3);

    /* Commandes fournisseurs */
    const PO = [
      { id: id(), number: num('po'), supplierId: SUP[0].id, date: U.addDays(today, -1), expected: U.addDays(today, 1), status: 'commandee', notes: 'Pour OR ' + w2.number, lines: [{ partId: pr('KE-CLIO').id, qty: 1, price: 152 }, { partId: pr('PL-MAST').id, qty: 2, price: 41 }] },
      { id: id(), number: num('po'), supplierId: SUP[2].id, date: U.addDays(today, -9), expected: U.addDays(today, -6), status: 'recue', notes: '', lines: [{ partId: pr('HM-5W30').id, qty: 60, price: 6.1 }] },
    ];

    /* Support / SAV */
    const T = [
      { id: id(), number: num('ticket'), subject: 'Bruit persistant après changement de plaquettes', clientId: V[0].clientId, vehicleId: V[0].id, category: 'retour', priority: 'haute', status: 'en_cours', assigneeId: E[1].id, createdAt: Date.now() - 2 * 86400000, updatedAt: Date.now() - 3600000, messages: [
        { id: id(), from: 'client', text: 'Bonjour, depuis l’intervention de la semaine dernière j’ai un léger sifflement au freinage à basse vitesse.', date: Date.now() - 2 * 86400000 },
        { id: id(), from: 'garage', text: 'Bonjour Madame Laurent, merci pour votre retour. Nous vous proposons de passer jeudi matin, contrôle gratuit sous garantie.', date: Date.now() - 2 * 86400000 + 5400000 },
        { id: id(), from: 'note', text: 'Vérifier graisse anti-bruit et chanfreins des plaquettes.', date: Date.now() - 3600000 }] },
      { id: id(), number: num('ticket'), subject: 'Demande de facture duplicata pour la flotte', clientId: V[2].clientId, vehicleId: null, category: 'question', priority: 'normale', status: 'ouvert', assigneeId: E[0].id, createdAt: Date.now() - 5 * 3600000, updatedAt: Date.now() - 5 * 3600000, messages: [
        { id: id(), from: 'client', text: 'Pouvez-vous nous renvoyer les factures du mois dernier pour notre comptabilité ? Merci.', date: Date.now() - 5 * 3600000 }] },
      { id: id(), number: num('ticket'), subject: 'Batterie défectueuse — prise en garantie', clientId: V[8].clientId, vehicleId: V[8].id, category: 'garantie', priority: 'normale', status: 'resolu', assigneeId: E[2].id, createdAt: Date.now() - 9 * 86400000, updatedAt: Date.now() - 6 * 86400000, messages: [
        { id: id(), from: 'client', text: 'La batterie posée en septembre est de nouveau à plat.', date: Date.now() - 9 * 86400000 },
        { id: id(), from: 'garage', text: 'Test réalisé : élément en court-circuit. Remplacement sous garantie Varta effectué, aucun frais.', date: Date.now() - 6 * 86400000 }] },
    ];

    /* Congés */
    const L = [
      { id: id(), employeeId: E[1].id, type: 'cp', start: U.addDays(ws, 14), end: U.addDays(ws, 18), status: 'demande', note: 'Vacances de fin d’année', createdAt: U.addDays(today, -4) },
      { id: id(), employeeId: E[2].id, type: 'formation', start: U.addDays(ws, 7 + 2), end: U.addDays(ws, 7 + 2), status: 'valide', note: 'Habilitation électrique B2VL', createdAt: U.addDays(today, -20) },
      { id: id(), employeeId: E[0].id, type: 'cp', start: U.addDays(today, -60), end: U.addDays(today, -56), status: 'valide', note: '', createdAt: U.addDays(today, -90) },
    ];

    /* Pré-contrôles */
    const mkIns = (vi, day, defects) => {
      const items = []; CT_CHECKLIST.forEach(([cat, its]) => its.forEach(label => items.push({ cat, label, state: defects[label] || 'ok', comment: '' })));
      return { id: id(), number: num('ct'), vehicleId: V[vi].id, clientId: V[vi].clientId, date: day, employeeId: E[1].id, mileage: V[vi].mileage, items, notes: '' };
    };
    const INS = [mkIns(6, U.addDays(today, -2), { 'Disques et plaquettes AV': 'majeur', 'Feux stop et 3e feu': 'mineur', 'Pneumatiques (usure, dimensions)': 'majeur' }), mkIns(8, U.addDays(today, -8), { 'Essuie-glaces et lave-glace': 'mineur' })];

    /* Véhicules de prêt */
    const LC = [
      { id: id(), plate: 'GZ-101-PR', model: 'Renault Clio V', fuel: 'Essence', mileage: 18450, notes: 'Boîte manuelle' },
      { id: id(), plate: 'HA-202-PR', model: 'Peugeot 208', fuel: 'Essence', mileage: 9700, notes: 'Boîte automatique' },
    ];
    const LO = [
      { id: id(), carId: LC[0].id, clientId: V[1].clientId, start: U.addDays(today, -1), end: U.addDays(today, 2), kmOut: 18320, fuelOut: '3/4', kmIn: null, fuelIn: '', returned: false, notes: 'Pendant réparation embrayage' },
      { id: id(), carId: LC[1].id, clientId: V[3].clientId, start: U.addDays(today, -10), end: U.addDays(today, -8), kmOut: 9540, fuelOut: 'Plein', kmIn: 9700, fuelIn: '3/4', returned: true, notes: '' },
    ];

    /* Matériel */
    const EQ = [
      { id: id(), name: 'Pont élévateur 2 colonnes n°1', brand: 'Ravaglioli', serial: 'RAV-44721', lastCheck: U.addDays(today, -170), nextCheck: U.addDays(today, 12), notes: 'Vérification semestrielle obligatoire' },
      { id: id(), name: 'Pont élévateur 2 colonnes n°2', brand: 'Ravaglioli', serial: 'RAV-44722', lastCheck: U.addDays(today, -40), nextCheck: U.addDays(today, 142), notes: '' },
      { id: id(), name: 'Station de climatisation', brand: 'Bosch ACS 752', serial: 'ACS-0091', lastCheck: U.addDays(today, -380), nextCheck: U.addDays(today, -15), notes: 'Contrôle étanchéité annuel' },
      { id: id(), name: 'Valise de diagnostic', brand: 'Texa Navigator', serial: 'TX-7712', lastCheck: U.addDays(today, -30), nextCheck: U.addDays(today, 335), notes: 'Abonnement mises à jour' },
      { id: id(), name: 'Compresseur', brand: 'Abac', serial: 'AB-3390', lastCheck: U.addDays(today, -200), nextCheck: U.addDays(today, 165), notes: '' },
    ];

    const settings = Seed.settings(); settings.counters = Object.assign(s.counters, { ['facture' + yNow]: s.counters['facture' + yNow] });
    return { settings, employees: E, clients: C, vehicles: V, appointments: A, workOrders: WO, timeEntries: TE, parts: P, stockMoves: MOVES, suppliers: SUP, purchaseOrders: PO, documents: DOCS, inspections: INS, tickets: T, leaves: L, services: SV, loanCars: LC, loans: LO, equipment: EQ };
  },
};
