/* GaragePro — routeur et coquille de l'application */
'use strict';

const NAV = [
  ['Atelier', [['dashboard', 'Tableau de bord', 'home'], ['planning', 'Planning', 'calendar'], ['or', 'Ordres de réparation', 'wrench'], ['pointeuse', 'Pointeuse', 'timer']]],
  ['Clientèle', [['clients', 'Clients', 'users'], ['vehicules', 'Véhicules', 'car'], ['ct', 'Contrôle technique', 'shield'], ['pret', 'Véhicules de prêt', 'key'], ['support', 'Support & SAV', 'chat']]],
  ['Gestion', [['facturation', 'Facturation', 'doc'], ['stock', 'Stock & achats', 'box'], ['personnel', 'Personnel', 'person'], ['pointages', 'Feuilles de temps', 'clock'], ['rapports', 'Rapports', 'chart']]],
  ['', [['parametres', 'Paramètres', 'gear']]],
];
const ALIAS = { doc: 'facturation', 'ct-fiche': 'ct' };

const App = {
  views: {}, state: {}, cur: null, curName: '',
  st(name) { return this.state[name || this.curName] || (this.state[name || this.curName] = {}); },
  init() {
    if (this._ready) return; this._ready = true;
    Store.load();
    this.applyTheme();
    document.addEventListener('click', e => this.onClick(e));
    document.addEventListener('change', e => this.onEvt(e, 'change'));
    document.addEventListener('input', e => this.onEvt(e, 'input'));
    document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); App.spotlight(); } });
    window.addEventListener('hashchange', () => this.render(true));
    setInterval(() => this.tick(), 1000);
    if (!location.hash) location.replace('#/dashboard'); this.render(true);
  },
  applyTheme() { const t = Store.data.settings.theme; if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; },
  route() { const p = (location.hash.replace(/^#\/?/, '') || 'dashboard').split('/'); return { name: p[0], params: p.slice(1).map(decodeURIComponent) }; },
  go(h) { location.hash = h; },
  badges() {
    const s = Store.data;
    return {
      or: s.workOrders.filter(w => ['en_cours', 'attente_pieces'].includes(w.status)).length,
      stock: D.lowStock().length,
      support: s.tickets.filter(t => t.status !== 'resolu').length,
      ct: s.vehicles.filter(v => ['late', 'soon'].includes(D.ctStatus(v).key)).length,
      facturation: s.documents.filter(d => d.kind === 'facture' && D.docStatus(d) === 'retard').length,
      personnel: s.leaves.filter(l => l.status === 'demande').length,
    };
  },
  nav(active) {
    const b = this.badges(); const g = Store.data.settings.garage;
    return `<div class="brand"><div class="brand-logo">${ic('wrench')}</div><div><div class="brand-name">${U.esc(g.name)}</div><div class="brand-sub">Gestion d’atelier</div></div></div>
      <button class="search-btn" data-act="spot">${ic('search')}Rechercher<kbd>⌘K</kbd></button>
      <nav class="nav">${NAV.map(([grp, items]) => `${grp ? `<div class="nav-group">${grp}</div>` : '<div style="height:12px"></div>'}${items.map(([k, l, i]) => `<a href="#/${k}" class="${k === active ? 'active' : ''}">${ic(i)}<span>${l}</span>${b[k] ? `<span class="badge ${k === 'or' ? 'gray' : ''}">${b[k]}</span>` : ''}</a>`).join('')}`).join('')}</nav>
      <div class="side-foot">Données enregistrées sur cet appareil</div>`;
  },
  render(scrollTop) {
    const { name, params } = this.route();
    const v = this.views[name] || this.views.dashboard;
    const vname = this.views[name] ? name : 'dashboard';
    this.cur = v; this.curName = vname;
    const main = document.getElementById('main');
    const ae = document.activeElement; const fid = ae && ae.id && main.contains(ae) ? ae.id : null;
    const selS = fid && ae.selectionStart != null ? [ae.selectionStart, ae.selectionEnd] : null;
    const sy = window.scrollY;
    let html;
    try { html = v.render(...params); } catch (err) { console.error(err); html = UI.head('Oups', 'Cette page n’a pas pu s’afficher.') + `<div class="card"><p>${U.esc(err.message)}</p><a class="btn" href="#/dashboard">Retour au tableau de bord</a></div>`; }
    main.innerHTML = html;
    const navKey = ALIAS[vname] || vname;
    document.getElementById('sidebar').innerHTML = this.nav(navKey);
    document.getElementById('topbar-title').textContent = (NAV.flatMap(g => g[1]).find(x => x[0] === navKey) || [, 'GaragePro'])[1];
    document.title = `${v.title || 'GaragePro'} — ${Store.data.settings.garage.name}`;
    if (v.mount) try { v.mount(main, ...params); } catch (err) { console.error(err); }
    if (fid) { const el = document.getElementById(fid); if (el) { el.focus(); if (selS) try { el.setSelectionRange(...selS); } catch (e) { } } }
    if (scrollTop === true) window.scrollTo(0, 0); else window.scrollTo(0, sy);
    document.body.classList.remove('nav-open');
    this.tick();
  },
  onClick(e) {
    if (e.target.closest('.modal-backdrop')) return;
    const a = e.target.closest('[data-act]'); if (!a) return;
    const fn = (this.cur.actions || {})[a.dataset.act] || this.actions[a.dataset.act];
    if (fn) { e.preventDefault(); fn.call(this.cur, a, e); }
  },
  onEvt(e, type) {
    if (e.target.closest('.modal-backdrop')) return;
    const attr = type === 'change' ? 'change' : 'input';
    const a = e.target.closest(`[data-${attr}]`); if (!a) return;
    const fn = (this.cur.actions || {})[a.dataset[attr]] || this.actions[a.dataset[attr]];
    fn && fn.call(this.cur, a, e);
  },
  tick() {
    const now = Date.now();
    document.querySelectorAll('[data-since]').forEach(el => { el.textContent = U.clock(now - +el.dataset.since + (+el.dataset.base || 0)); });
    document.querySelectorAll('[data-clock]').forEach(el => { el.textContent = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: el.dataset.clock === 's' ? '2-digit' : undefined }); });
  },
  /* Actions communes à toutes les vues */
  actions: {
    tab(el) { App.st().tab = el.dataset.v; App.render(); },
    search(el) { App.st().q = el.value; App.render(); },
    spot() { App.spotlight(); },
    menu() { document.body.classList.toggle('nav-open'); },
    print() { window.print(); },
  },
  /* Recherche globale */
  spotlight() {
    const results = q => {
      if (!q || q.length < 2) return '<div class="empty small">Tapez un nom, une immatriculation, un n° d’OR ou de facture, une référence…</div>';
      const r = [];
      Store.all('clients').filter(c => U.match(q, c.name, c.phone, c.email)).slice(0, 5).forEach(c => r.push(['users', c.name, c.phone, '#/clients/' + c.id]));
      Store.all('vehicles').filter(v => U.match(q, v.plate, v.plate.replace(/-/g, ''), v.brand + ' ' + v.model, v.vin)).slice(0, 5).forEach(v => r.push(['car', `${v.plate} — ${v.brand} ${v.model}`, D.clientName(v.clientId), '#/vehicules/' + v.id]));
      Store.all('workOrders').filter(w => U.match(q, w.number, w.complaint)).slice(0, 5).forEach(w => r.push(['wrench', w.number, D.vehLabel(w.vehicleId), '#/or/' + w.id]));
      Store.all('documents').filter(d => U.match(q, d.number)).slice(0, 5).forEach(d => r.push(['doc', d.number, `${D.clientName(d.clientId)} · ${U.money(D.docTotals(d).ttc)}`, '#/doc/' + d.id]));
      Store.all('parts').filter(p => U.match(q, p.ref, p.name)).slice(0, 5).forEach(p => r.push(['box', `${p.ref} — ${p.name}`, `Stock : ${p.qty}`, '#/stock']));
      Store.all('tickets').filter(t => U.match(q, t.number, t.subject)).slice(0, 3).forEach(t => r.push(['chat', t.subject, t.number, '#/support/' + t.id]));
      return r.length ? r.map(([i, t, s, h], k) => `<a class="res ${k === 0 ? 'sel' : ''}" href="${h}" data-close>${ic(i)}<span class="grow">${U.esc(t)}</span><span class="muted small">${U.esc(s || '')}</span></a>`).join('') : '<div class="empty small">Aucun résultat</div>';
    };
    const m = UI.modal({
      title: null, cls: 'spot', body: `<input id="spot-q" data-minput="q" placeholder="Rechercher dans le garage…" autocomplete="off"><div class="results">${results('')}</div>`,
      on: { q: (el, e, mm) => { mm.querySelector('.results').innerHTML = results(el.value); } },
    });
    m.querySelector('.modal-body').style.padding = '0';
    m.querySelector('#spot-q').addEventListener('keydown', e => {
      if (e.key === 'Enter') { const a = m.querySelector('.res.sel'); if (a) { location.hash = a.getAttribute('href'); m.close(); } }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); const all = [...m.querySelectorAll('.res')]; const i = all.findIndex(x => x.classList.contains('sel'));
        all.forEach(x => x.classList.remove('sel')); const n = all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]; n && n.classList.add('sel');
      }
    });
  },
};

document.addEventListener('DOMContentLoaded', () => App.init());
