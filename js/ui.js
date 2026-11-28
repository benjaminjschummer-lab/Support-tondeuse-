/* GaragePro — composants d'interface */
'use strict';

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8a2.8 2.8 0 0 1-4-4l8-8-1.3-1.3a4 4 0 0 0-5-5l2.6 2.6-1.4 2.8-2.8 1.4L6.5 7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9 2h6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  car: '<path d="M5 17H3v-5l2-5a2 2 0 0 1 1.9-1.3h10.2A2 2 0 0 1 19 7l2 5v5h-2"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M9.5 17h5M3 12h18"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  person: '<circle cx="12" cy="7" r="3.5"/><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>',
  chevR: '<path d="m9 18 6-6-6-6"/>',
  print: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
  euro: '<path d="M17 6.5A7 7 0 1 0 17 17.5M4 10h9M4 14h9"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  pause: '<path d="M8 4v16M16 4v16"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  in: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  truck: '<path d="M1 4h14v12H1zM15 9h4l4 4v3h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  upload: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  tool: '<path d="M2 21l7-7M14 4l6 6-8 8-6-6z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
};
const ic = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

const UI = {
  pill: (ref, key, extra = '') => { const r = ref[key] || [key, 'gray']; return `<span class="pill ${r[1]} ${extra}">${U.esc(r[0])}</span>`; },
  avatar: (emp, cls = '') => emp ? `<span class="avatar ${cls}" style="background:${U.esc(emp.color)}" title="${U.esc(emp.firstName + ' ' + emp.lastName)}">${U.initials(emp.firstName + ' ' + emp.lastName)}</span>` : '',
  plate: p => p ? `<span class="plate">${U.esc(p)}</span>` : '',
  empty: (msg, icon = 'box') => `<div class="empty">${ic(icon)}${U.esc(msg)}</div>`,
  head: (title, sub, actions = '', back = '') => `${back ? `<a class="back" href="${back[0]}">${ic('chevL')}${U.esc(back[1])}</a>` : ''}<div class="page-head"><div><h1>${U.esc(title)}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div><div class="head-actions">${actions}</div></div>`,
  seg: (act, items, on, extra = '') => `<div class="seg ${extra}" role="tablist">${items.map(([k, l, c]) => `<button type="button" data-act="${act}" data-v="${U.esc(k)}" class="${k === on ? 'on' : ''}" role="tab" aria-selected="${k === on}">${U.esc(l)}${c != null ? `<span class="count">${c}</span>` : ''}</button>`).join('')}</div>`,
  search: (id, val, ph = 'Rechercher') => `<label class="search">${ic('search')}<input id="${id}" data-input="search" type="search" placeholder="${U.esc(ph)}" value="${U.esc(val || '')}" autocomplete="off"></label>`,
  btn: (label, act, cls = '', icon = '', attrs = '') => `<button type="button" class="btn ${cls}" data-act="${act}" ${attrs}>${icon ? ic(icon) : ''}${U.esc(label)}</button>`,
  kpi: (label, val, sub = '', icon = '', href = '') => { const inner = `<div class="card kpi"><div class="k-label">${icon ? ic(icon) : ''}${U.esc(label)}</div><div class="k-val">${val}</div>${sub ? `<div class="k-sub">${sub}</div>` : ''}</div>`; return href ? `<a class="kpi-link" href="${href}">${inner}</a>` : inner; },
  table(cols, rows, opts = {}) {
    if (!rows.length) return UI.empty(opts.empty || 'Aucun élément', opts.emptyIcon);
    return `<div class="table-wrap"><table class="t ${opts.stack ? 'stack' : ''}"><thead><tr>${cols.map(c => `<th class="${c.cls || ''}">${U.esc(c.h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr ${opts.row ? opts.row(r) : ''}>${cols.map(c => `<td class="${c.cls || ''}" data-l="${U.esc(c.h)}">${c.f(r)}</td>`).join('')}</tr>`).join('')}</tbody>${opts.foot ? `<tfoot>${opts.foot}</tfoot>` : ''}</table></div>`;
  },
  opts: (list, sel, empty) => (empty != null ? `<option value="">${U.esc(empty)}</option>` : '') + list.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${U.esc(v)}" ${String(v) === String(sel ?? '') ? 'selected' : ''}>${U.esc(l)}</option>`; }).join(''),
  clientOpts: sel => UI.opts(Store.all('clients').slice().sort(U.by('name')).map(c => [c.id, c.name]), sel, '— Choisir un client —'),
  vehOpts: (clientId, sel) => UI.opts(Store.all('vehicles').filter(v => !clientId || v.clientId === clientId).map(v => [v.id, `${v.plate} — ${v.brand} ${v.model}`]), sel, '— Véhicule —'),
  empOpts: (sel, empty = '— Mécanicien —') => UI.opts(D.activeEmps().map(e => [e.id, `${e.firstName} ${e.lastName}`]), sel, empty),

  /* Formulaires déclaratifs */
  form(fields) {
    return `<div class="form-grid">${fields.map(f => {
      if (f.t === 'html') return `<div class="field">${f.html}</div>`;
      const v = f.v ?? '';
      const attrs = `name="${f.n}" id="f-${f.n}" ${f.req ? 'required' : ''} ${f.ph ? `placeholder="${U.esc(f.ph)}"` : ''} ${f.step ? `step="${f.step}"` : ''} ${f.min != null ? `min="${f.min}"` : ''} ${f.ch ? `data-mchange="${f.ch}"` : ''} ${f.dis ? 'disabled' : ''}`;
      let ctl;
      if (f.t === 'select') ctl = `<select ${attrs}>${f.raw || UI.opts(f.opts || [], v, f.empty)}</select>`;
      else if (f.t === 'textarea') ctl = `<textarea ${attrs}>${U.esc(v)}</textarea>`;
      else if (f.t === 'check') return `<label class="field check ${f.half ? 'half' : ''}"><input type="checkbox" ${attrs} ${v ? 'checked' : ''}><span>${U.esc(f.l)}</span></label>`;
      else ctl = `<input type="${f.t || 'text'}" ${attrs} value="${U.esc(v)}">`;
      return `<label class="field ${f.half ? 'half' : ''}"><span>${U.esc(f.l)}${f.req ? ' *' : ''}</span>${ctl}</label>`;
    }).join('')}</div>`;
  },
  read(root) {
    const o = {}; let ok = true;
    root.querySelectorAll('[name]').forEach(el => {
      const f = el.closest('.field'); f && f.classList.remove('err');
      let v = el.type === 'checkbox' ? el.checked : el.value.trim();
      if (el.type === 'number' && v !== '') v = parseFloat(String(v).replace(',', '.'));
      if (el.required && (v === '' || v == null)) { ok = false; f && f.classList.add('err'); }
      o[el.name] = v;
    });
    if (!ok) { UI.toast('Complétez les champs obligatoires', 'alert'); const e = root.querySelector('.field.err [name]'); e && e.focus(); return null; }
    return o;
  },

  /* Fenêtres modales */
  modal({ title, body, actions = [], wide = false, on = {}, onMount, cls = '' }) {
    const el = document.createElement('div');
    el.className = 'modal-backdrop';
    el.innerHTML = `<div class="modal ${wide ? 'wide' : ''} ${cls}" role="dialog" aria-modal="true" aria-label="${U.esc(title || '')}">
      ${title != null ? `<header><h2>${U.esc(title)}</h2><button class="icon-btn" data-close aria-label="Fermer">${ic('x')}</button></header>` : ''}
      <div class="modal-body">${body}</div>
      ${actions.length ? `<footer>${actions.map((a, i) => a === '|' ? '<span class="spacer"></span>' : `<button type="button" class="btn ${a.cls || ''}" data-i="${i}">${a.icon ? ic(a.icon) : ''}${U.esc(a.label)}</button>`).join('')}</footer>` : ''}
    </div>`;
    const close = () => { el.remove(); document.removeEventListener('keydown', esc); };
    const esc = e => { if (e.key === 'Escape' && document.querySelector('.modal-backdrop:last-of-type') === el) close(); };
    el.close = close;
    el.addEventListener('mousedown', e => { if (e.target === el) el._down = true; });
    el.addEventListener('click', e => {
      if (e.target === el && el._down) return close();
      el._down = false;
      if (e.target.closest('[data-close]')) return close();
      const b = e.target.closest('footer [data-i]');
      if (b) { const a = actions[+b.dataset.i]; if (a.onClick && a.onClick(el) === false) return; if (!a.keep) close(); return; }
      const m = e.target.closest('[data-mact]');
      if (m && on[m.dataset.mact]) { e.preventDefault(); on[m.dataset.mact](m, e, el); }
    });
    el.addEventListener('change', e => { const m = e.target.closest('[data-mchange]'); if (m && on[m.dataset.mchange]) on[m.dataset.mchange](m, e, el); });
    el.addEventListener('input', e => { const m = e.target.closest('[data-minput]'); if (m && on[m.dataset.minput]) on[m.dataset.minput](m, e, el); });
    document.addEventListener('keydown', esc);
    document.body.appendChild(el);
    onMount && onMount(el);
    const first = el.querySelector('input:not([type=hidden]):not([type=checkbox]), select, textarea');
    if (first && !('ontouchstart' in window)) setTimeout(() => first.focus(), 30);
    return el;
  },
  confirm(msg, onYes, { title = 'Confirmer', yes = 'Supprimer', cls = 'danger' } = {}) {
    UI.modal({ title, body: `<p>${U.esc(msg)}</p>`, actions: [{ label: 'Annuler' }, { label: yes, cls, onClick: () => { onYes(); } }] });
  },
  /* Édition générique d'un enregistrement */
  edit(col, obj, fields, { title, after, del, wide } = {}) {
    const isNew = !obj.id;
    const actions = [];
    if (!isNew && del !== false) actions.push({ label: 'Supprimer', cls: 'danger', icon: 'trash', onClick: () => { UI.confirm('Supprimer définitivement cet élément ?', () => { Store.del(col, obj.id); UI.toast('Supprimé'); typeof del === 'function' ? del() : App.render(); }); } }, '|');
    actions.push({ label: 'Annuler' }, {
      label: isNew ? 'Créer' : 'Enregistrer', cls: 'primary', onClick: m => {
        const v = UI.read(m); if (!v) return false;
        Object.assign(obj, v); Store.put(col, obj); UI.toast(isNew ? 'Créé' : 'Enregistré');
        after ? after(obj, isNew) : App.render();
      },
    });
    return UI.modal({ title: title || (isNew ? 'Nouveau' : 'Modifier'), body: UI.form(fields), actions, wide });
  },
  toast(msg, icon = 'check') {
    let w = document.querySelector('.toast-wrap');
    if (!w) { w = document.createElement('div'); w.className = 'toast-wrap'; document.body.appendChild(w); }
    const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = ic(icon) + U.esc(msg); w.appendChild(t);
    setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 300); }, 2200);
  },
  tip(e, html) {
    let t = document.querySelector('.tip'); if (!t) { t = document.createElement('div'); t.className = 'tip'; document.body.appendChild(t); }
    if (!html) { t.hidden = true; return; }
    t.hidden = false; t.innerHTML = html;
    const x = Math.min(e.clientX + 14, window.innerWidth - t.offsetWidth - 8), y = Math.max(8, e.clientY - t.offsetHeight - 10);
    t.style.left = x + 'px'; t.style.top = y + 'px';
  },
  /* Sélecteurs client → véhicule liés dans un formulaire modal */
  linkClientVeh: (m) => { const c = m.querySelector('[name=clientId]'); const v = m.querySelector('[name=vehicleId]'); if (c && v) v.innerHTML = UI.vehOpts(c.value, ''); },
};

/* ---------- Impression ---------- */
const Print = {
  run(html) {
    const r = document.getElementById('print-root'); r.innerHTML = `<div class="pr">${html}</div>`;
    try { window.print(); } catch (e) { /* ignoré */ }
    UI.modal({ title: 'Aperçu avant impression', wide: true, body: `<div class="pr" style="padding:8px">${html}</div>`, actions: [{ label: 'Fermer' }, { label: 'Imprimer / PDF', cls: 'primary', icon: 'print', keep: true, onClick: () => { try { window.print(); } catch (e) { } } }] });
  },
  garageHead() {
    const g = Store.data.settings.garage;
    return `<div><h1>${U.esc(g.name)}</h1><div style="white-space:pre-line">${U.esc(g.address)}</div><div>${U.esc(g.phone)} · ${U.esc(g.email)}</div></div>`;
  },
  legal() { const g = Store.data.settings.garage; return `<div class="legal">${U.esc(g.legal)} · SIRET ${U.esc(g.siret)} · APE ${U.esc(g.ape)} · TVA ${U.esc(g.tvaNum)}<br>IBAN ${U.esc(g.iban)}<br>${U.esc(Store.data.settings.invoiceFooter)}</div>`; },
  doc(doc) {
    const t = D.docTotals(doc); const c = D.client(doc.clientId); const v = D.veh(doc.vehicleId);
    const title = { facture: 'Facture', devis: 'Devis', avoir: 'Avoir' }[doc.kind];
    return `<div class="pr-head">${Print.garageHead()}<div class="pr-box"><b>${U.esc(c?.name || '')}</b><div style="white-space:pre-line">${U.esc(c?.address || '')}</div>${c?.phone ? `<div>${U.esc(c.phone)}</div>` : ''}</div></div>
      <h1>${title} n° ${U.esc(doc.number)}</h1>
      <p>Date : ${U.date(doc.date)}${doc.dueDate ? ` · ${doc.kind === 'devis' ? 'Valable jusqu’au' : 'Échéance'} : ${U.date(doc.dueDate)}` : ''}${v ? `<br>Véhicule : ${U.esc(v.brand + ' ' + v.model)} — ${U.esc(v.plate)}${doc.mileage || v.mileage ? ` — ${U.num(doc.mileage || v.mileage, 0)} km` : ''} — VIN ${U.esc(v.vin || '')}` : ''}</p>
      <table><thead><tr><th>Désignation</th><th class="r">Qté</th><th class="r">PU HT</th><th class="r">Remise</th><th class="r">TVA</th><th class="r">Total HT</th></tr></thead><tbody>
      ${(doc.lines || []).map(l => `<tr><td>${U.esc(l.label)}${l.kind === 'mo' ? ' <small>(MO)</small>' : ''}</td><td class="r">${U.num(l.qty)} ${U.esc(l.unit || '')}</td><td class="r">${U.money(l.price)}</td><td class="r">${l.discount ? l.discount + ' %' : ''}</td><td class="r">${l.tva} %</td><td class="r">${U.money(D.lineTotal(l))}</td></tr>`).join('')}
      </tbody></table>
      <div class="tot"><div><span>Total HT</span><span>${U.money(t.ht)}</span></div>${Object.entries(t.byRate).map(([r, b]) => `<div><span>TVA ${r} % sur ${U.money(b)}</span><span>${U.money(b * r / 100)}</span></div>`).join('')}<div class="big"><span>Total TTC</span><span>${U.money(t.ttc)}</span></div>
      ${doc.kind === 'facture' && D.paid(doc) ? `<div><span>Déjà réglé</span><span>${U.money(D.paid(doc))}</span></div><div class="big"><span>Reste à payer</span><span>${U.money(D.remaining(doc))}</span></div>` : ''}</div>
      ${doc.notes ? `<p style="margin-top:20px">${U.esc(doc.notes)}</p>` : ''}
      ${doc.kind === 'devis' ? '<div class="sign"><div>Bon pour accord — date et signature du client</div><div>Cachet du garage</div></div>' : ''}
      ${Print.legal()}`;
  },
  wo(wo) {
    const c = D.client(wo.clientId); const v = D.veh(wo.vehicleId);
    return `<div class="pr-head">${Print.garageHead()}<div class="pr-box"><b>${U.esc(c?.name || '')}</b><div>${U.esc(c?.phone || '')}</div></div></div>
      <h1>Ordre de réparation ${U.esc(wo.number)}</h1>
      <p>Date : ${U.date(wo.createdAt)} · Véhicule : ${U.esc(D.vehLabel(wo.vehicleId))} · Kilométrage : ${U.num(wo.mileage, 0)} km · VIN ${U.esc(v?.vin || '')}</p>
      <p><b>Demande du client :</b> ${U.esc(wo.complaint || '—')}</p>${wo.diagnosis ? `<p><b>Diagnostic :</b> ${U.esc(wo.diagnosis)}</p>` : ''}
      <table><thead><tr><th>Travaux</th><th>Mécanicien</th><th class="r">Temps barème</th><th class="r">Fait</th></tr></thead><tbody>${wo.tasks.map(t => `<tr><td>${U.esc(t.label)}</td><td>${U.esc(D.empName(t.employeeId))}</td><td class="r">${U.num(t.hours)} h</td><td class="r">${t.done ? '✓' : '☐'}</td></tr>`).join('')}</tbody></table>
      <table><thead><tr><th>Pièces</th><th class="r">Qté</th></tr></thead><tbody>${wo.parts.map(p => `<tr><td>${U.esc(p.ref)} — ${U.esc(p.label)}</td><td class="r">${U.num(p.qty)}</td></tr>`).join('') || '<tr><td colspan="2">—</td></tr>'}</tbody></table>
      <div class="sign"><div>Signature du client (dépôt du véhicule et accord sur travaux)</div><div>Signature du réceptionnaire</div></div>${Print.legal()}`;
  },
};
