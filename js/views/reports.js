'use strict';
App.views.rapports = {
  title: 'Rapports',
  range(p) {
    const t = U.today(); const y = t.slice(0, 4); const m = t.slice(0, 7);
    if (p === 'mois') return [m + '-01', t, 'Ce mois-ci'];
    if (p === 'm1') { const pm = U.addMonths(m + '-15', -1).slice(0, 7); return [pm + '-01', U.addDays(m + '-01', -1), U.cap(U.date(pm + '-15', { month: 'long', year: 'numeric' }))]; }
    if (p === '90') return [U.addDays(t, -89), t, '90 derniers jours'];
    return [y + '-01-01', t, 'Année ' + y];
  },
  render() {
    const st = App.st('rapports'); st.p = st.p || 'mois';
    const [from, to, label] = this.range(st.p);
    const docs = Store.all('documents').filter(d => (d.kind === 'facture' || d.kind === 'avoir') && d.date >= from && d.date <= to);
    const sign = d => d.kind === 'avoir' ? -1 : 1;
    const tot = { ht: U.sum(docs, d => D.docTotals(d).ht * sign(d)), mo: U.sum(docs, d => D.docTotals(d).byKind.mo * sign(d)), pc: U.sum(docs, d => D.docTotals(d).byKind.piece * sign(d)) };
    const inv = docs.filter(d => d.kind === 'facture');
    // marge pièces : prix d'achat du stock pour les lignes liées
    const pieceCost = U.sum(inv.flatMap(d => d.lines.filter(l => l.kind === 'piece')), l => { const p = l.partId ? D.part(l.partId) : null; return (p ? p.buyPrice : (+l.price || 0) * 0.55) * (+l.qty || 0); });
    const moHours = U.sum(inv.flatMap(d => d.lines.filter(l => l.kind === 'mo')), l => +l.qty || 0);
    const emps = D.activeEmps().map(e => ({ e, s: D.stats(e.id, from, to) }));
    const pres = U.sum(emps, x => x.s.presence), prod = U.sum(emps, x => x.s.productive), sold = U.sum(emps, x => x.s.sold);
    const payroll = U.sum(emps, x => x.s.presence / 3600000 * (x.e.hourlyCost || 0) * 1.45);

    // 12 derniers mois, MO et pièces empilées
    const months = []; for (let i = 11; i >= 0; i--) months.push(U.addMonths(U.today().slice(0, 7) + '-15', -i).slice(0, 7));
    const mData = months.map(ym => { const ds = Store.all('documents').filter(d => (d.kind === 'facture' || d.kind === 'avoir') && d.date.startsWith(ym)); return { ym, mo: U.sum(ds, d => D.docTotals(d).byKind.mo * sign(d)), pc: U.sum(ds, d => (D.docTotals(d).byKind.piece + D.docTotals(d).byKind.divers) * sign(d)) }; });
    const max = Math.max(1, ...mData.map(x => x.mo + x.pc));
    const best = mData.reduce((a, b) => (b.mo + b.pc > a.mo + a.pc ? b : a), mData[0]);
    const bars = mData.map(x => `<div class="b" data-tip="${U.esc(`<b>${U.cap(U.date(x.ym + '-15', { month: 'long', year: 'numeric' }))}</b><br>Main d’œuvre ${U.money0(x.mo)}<br>Pièces ${U.money0(x.pc)}<br><b>Total ${U.money0(x.mo + x.pc)} HT</b>`)}"><span class="val">${x.ym === best.ym || x.ym === months[11] ? U.money0(x.mo + x.pc) : ''}</span><div class="stackbar" style="height:${(x.mo + x.pc) / max * 150}px"><i style="height:${x.mo / max * 150}px;background:var(--s1);${x.pc ? '' : 'border-radius:4px 4px 0 0'}"></i><i style="height:${x.pc / max * 150}px;background:var(--s2)"></i></div><span class="lbl">${U.monthLabel(x.ym)}</span></div>`).join('');

    // Top prestations
    const svc = {}; inv.flatMap(d => d.lines.filter(l => l.kind === 'mo')).forEach(l => { svc[l.label] = (svc[l.label] || 0) + D.lineTotal(l); });
    const topSvc = Object.entries(svc).sort((a, b) => b[1] - a[1]).slice(0, 8); const svcMax = topSvc[0]?.[1] || 1;
    const cli = {}; inv.forEach(d => { cli[d.clientId] = (cli[d.clientId] || 0) + D.docTotals(d).ht; });
    const topCli = Object.entries(cli).sort((a, b) => b[1] - a[1]).slice(0, 6); const cliMax = topCli[0]?.[1] || 1;

    const prodRows = UI.table([
      { h: 'Mécanicien', f: x => `<span class="row" style="gap:8px">${UI.avatar(x.e, 'sm')}${U.esc(x.e.firstName)}</span>` },
      { h: 'Présence', cls: 'right', f: x => `<span class="num">${U.hrs(x.s.presence)}</span>` },
      { h: 'Productif', cls: 'right', f: x => `<span class="num">${U.hrs(x.s.productive)}</span>` },
      { h: 'Vendu', cls: 'right', f: x => `<span class="num">${U.hrs(x.s.sold)}</span>` },
      { h: 'Occupation', cls: 'right', f: x => `<span class="num">${U.pct(x.s.occupation)}</span>` },
      { h: 'Efficience', cls: 'right', f: x => `<span class="num bold ${x.s.efficiency >= 1 ? 'green' : x.s.efficiency < .8 ? 'red' : ''}">${U.pct(x.s.efficiency)}</span>` },
      { h: 'MO générée', cls: 'right', f: x => `<span class="num">${U.money0(x.s.sold / 3600000 * D.rate())}</span>` },
    ], emps, { stack: true });
    const effBars = emps.map(x => { const v = isFinite(x.s.efficiency) ? x.s.efficiency : 0; return `<div class="hbar"><span class="row" style="gap:8px">${UI.avatar(x.e, 'sm')}${U.esc(x.e.firstName)}</span><div class="track" style="position:relative"><i style="width:${Math.min(100, v / 1.5 * 100)}%;background:${x.e.color}"></i><span style="position:absolute;left:${100 / 1.5}%;top:-3px;bottom:-3px;border-left:1.5px dashed var(--text-3)"></span></div><span class="num small">${U.pct(v)}</span></div>`; }).join('');

    return `${UI.head('Rapports', `${label} · du ${U.date(from)} au ${U.date(to)}`, UI.seg('p', [['mois', 'Ce mois'], ['m1', 'Mois dernier'], ['90', '90 jours'], ['annee', 'Année']], st.p))}
      <div class="grid g4">${UI.kpi('Chiffre d’affaires HT', U.money0(tot.ht), `${U.plural(inv.length, 'facture')} · panier moyen ${U.money0(inv.length ? tot.ht / inv.length : 0)}`, 'euro')}${UI.kpi('Main d’œuvre', U.money0(tot.mo), `${U.num(moHours, 1)} h facturées · ${U.pct(tot.ht ? tot.mo / tot.ht : NaN)} du CA`, 'wrench')}${UI.kpi('Marge sur pièces', U.money0(tot.pc - pieceCost), `${U.pct(tot.pc ? (tot.pc - pieceCost) / tot.pc : NaN)} sur ${U.money0(tot.pc)} vendus`, 'box')}${UI.kpi('Efficience atelier', U.pct(prod ? sold / prod : NaN), `Occupation ${U.pct(pres ? prod / pres : NaN)} · coût MO ${U.money0(payroll)}`, 'chart')}</div>
      <div class="card mt"><div class="card-head"><h3>Chiffre d’affaires HT sur 12 mois</h3><div class="legend"><span><i style="background:var(--s1)"></i>Main d’œuvre</span><span><i style="background:var(--s2)"></i>Pièces et divers</span></div></div><div class="bars" id="ca-bars">${bars}</div></div>
      <div class="grid g2 mt">
        <div class="card"><div class="card-head"><h3>Efficience par mécanicien</h3><span class="small muted">trait = 100 % du barème</span></div>${effBars}<p class="small faint">Temps vendu (barème des tâches terminées) divisé par le temps réellement pointé sur les OR.</p></div>
        <div class="card"><div class="card-head"><h3>Prestations les plus facturées</h3></div>${topSvc.length ? topSvc.map(([l, v]) => `<div class="hbar"><span title="${U.esc(l)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${U.esc(l)}</span><div class="track"><i style="width:${v / svcMax * 100}%"></i></div><span class="num small">${U.money0(v)}</span></div>`).join('') : UI.empty('Aucune donnée sur la période', 'chart')}</div>
      </div>
      <div class="card flush mt"><div class="card-head"><h3>Productivité de l’équipe</h3></div>${prodRows}</div>
      <div class="grid g2 mt">
        <div class="card"><div class="card-head"><h3>Meilleurs clients</h3></div>${topCli.length ? topCli.map(([id, v]) => `<div class="hbar"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${U.esc(D.clientName(id))}</span><div class="track"><i style="width:${v / cliMax * 100}%"></i></div><span class="num small">${U.money0(v)}</span></div>`).join('') : UI.empty('Aucune donnée', 'users')}</div>
        <div class="card"><div class="card-head"><h3>Stock par catégorie</h3><span class="small muted">valeur d’achat</span></div>${(() => { const c = {}; Store.all('parts').forEach(p => { c[p.category] = (c[p.category] || 0) + p.qty * p.buyPrice; }); const e = Object.entries(c).sort((a, b) => b[1] - a[1]); const m = e[0]?.[1] || 1; return e.map(([k, v]) => `<div class="hbar"><span>${U.esc(k)}</span><div class="track"><i style="width:${v / m * 100}%;background:var(--s3)"></i></div><span class="num small">${U.money0(v)}</span></div>`).join(''); })()}</div>
      </div>`;
  },
  mount(root) { root.querySelectorAll('[data-tip]').forEach(el => { el.addEventListener('mousemove', e => UI.tip(e, el.dataset.tip)); el.addEventListener('mouseleave', e => UI.tip(e, null)); }); },
  actions: { p(el) { App.st().p = el.dataset.v; App.render(); } },
};
