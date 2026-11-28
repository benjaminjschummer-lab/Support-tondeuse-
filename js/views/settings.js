'use strict';
App.views.parametres = {
  title: 'Paramètres',
  render() {
    const st = App.st('parametres'); st.tab = st.tab || 'garage';
    const s = Store.data.settings; const g = s.garage;
    const tabs = UI.seg('tab', [['garage', 'Garage'], ['facturation', 'Facturation & tarifs'], ['prestations', 'Prestations'], ['donnees', 'Données & affichage']], st.tab);
    let body;
    if (st.tab === 'garage') {
      body = `<div class="card" id="set-garage">${UI.form([
        { n: 'name', l: 'Nom commercial', v: g.name, req: true, half: true }, { n: 'legal', l: 'Raison sociale', v: g.legal, half: true },
        { n: 'address', l: 'Adresse', t: 'textarea', v: g.address },
        { n: 'phone', l: 'Téléphone', v: g.phone, half: true }, { n: 'email', l: 'E-mail', v: g.email, half: true },
        { n: 'siret', l: 'SIRET', v: g.siret, half: true }, { n: 'ape', l: 'Code APE', v: g.ape, half: true },
        { n: 'tvaNum', l: 'N° TVA intracommunautaire', v: g.tvaNum, half: true }, { n: 'iban', l: 'IBAN', v: g.iban, half: true },
      ])}<div class="row end mt">${UI.btn('Enregistrer', 'saveGarage', 'primary')}</div></div>`;
    } else if (st.tab === 'facturation') {
      body = `<div class="card" id="set-bill">${UI.form([
        { n: 'hourlyRate', l: 'Taux horaire main d’œuvre HT (€)', t: 'number', step: '0.5', v: s.hourlyRate, req: true, half: true },
        { n: 'tva', l: 'TVA par défaut (%)', t: 'number', step: '0.1', v: s.tva, half: true },
        { n: 'paymentDays', l: 'Délai de paiement clients pro (jours)', t: 'number', v: s.paymentDays, half: true },
        { n: 'quoteValidity', l: 'Validité des devis (jours)', t: 'number', v: s.quoteValidity, half: true },
        { n: 'ctReminderDays', l: 'Relance CT (jours avant échéance)', t: 'number', v: s.ctReminderDays, half: true },
        { n: 'requirePin', l: 'Exiger le code PIN à la pointeuse', t: 'check', v: s.requirePin, half: true },
        { n: 'invoiceFooter', l: 'Mentions légales en pied de facture', t: 'textarea', v: s.invoiceFooter },
      ])}<div class="form-grid mt" style="grid-template-columns:repeat(auto-fill,minmax(140px,1fr))">${Object.entries(s.prefixes).map(([k, v]) => `<label class="field" style="grid-column:auto"><span>Préfixe ${({ or: 'OR', devis: 'devis', facture: 'factures', avoir: 'avoirs', po: 'commandes', ticket: 'SAV', ct: 'pré-contrôles' })[k] || k}</span><input data-pref="${k}" value="${U.esc(v)}"></label>`).join('')}</div>
      <div class="row end mt">${UI.btn('Enregistrer', 'saveBill', 'primary')}</div></div>`;
    } else if (st.tab === 'prestations') {
      body = `<div class="card flush"><div class="card-head"><h3>Catalogue de prestations (temps barème)</h3>${UI.btn('Nouvelle prestation', 'newSvc', 'primary sm', 'plus')}</div>${UI.table([{ h: 'Prestation', f: x => `<b>${U.esc(x.label)}</b>` }, { h: 'Catégorie', f: x => U.esc(x.category) }, { h: 'Temps', cls: 'right', f: x => `<span class="num">${U.num(x.hours)} h</span>` }, { h: 'Prix MO HT', cls: 'right', f: x => `<span class="num">${U.money(x.hours * D.rate())}</span>` }], Store.all('services'), { stack: true, row: x => `class="click" data-act="editSvc" data-id="${x.id}"` })}</div>`;
    } else {
      const size = (() => { try { return (localStorage.getItem(DB_KEY) || '').length; } catch (e) { return 0; } })();
      body = `<div class="grid g2"><div class="card"><div class="card-head"><h3>Apparence</h3></div>${UI.seg('theme', [['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']], s.theme || 'auto')}</div>
        <div class="card"><div class="card-head"><h3>Stockage</h3></div><p class="small muted" style="margin-top:0">Les données sont enregistrées dans ce navigateur (${U.num(size / 1024, 0)} Ko). Exportez régulièrement une sauvegarde.</p>
          <div class="row">${UI.btn('Exporter la sauvegarde', 'export', 'primary', 'download')}<label class="btn">${ic('upload')}Importer<input type="file" accept="application/json,.json" data-change="import" hidden></label></div></div>
        <div class="card"><div class="card-head"><h3>Démonstration</h3></div><p class="small muted" style="margin-top:0">Recharger le jeu de données d’exemple (3 mécaniciens, clients, véhicules, historique).</p>${UI.btn('Recharger les données de démo', 'demo')}</div>
        <div class="card"><div class="card-head"><h3>Démarrer à zéro</h3></div><p class="small muted" style="margin-top:0">Efface clients, véhicules, OR, factures, stock et pointages. Les informations du garage sont conservées.</p>${UI.btn('Tout effacer', 'wipe', 'danger', 'trash')}</div></div>`;
    }
    return `${UI.head('Paramètres', 'Configuration du garage et de l’application')}<div class="toolbar">${tabs}</div>${body}`;
  },
  actions: {
    saveGarage() { const v = UI.read(document.getElementById('set-garage')); if (!v) return; Object.assign(Store.data.settings.garage, v); Store.save(); UI.toast('Informations enregistrées'); App.render(); },
    saveBill() { const root = document.getElementById('set-bill'); const v = UI.read(root); if (!v) return; Object.assign(Store.data.settings, v); root.querySelectorAll('[data-pref]').forEach(i => Store.data.settings.prefixes[i.dataset.pref] = i.value.trim() || i.dataset.pref.toUpperCase()); Store.save(); UI.toast('Paramètres enregistrés'); App.render(); },
    newSvc() { App.views.parametres.svcForm({}); },
    editSvc(el) { App.views.parametres.svcForm(Store.get('services', el.dataset.id)); },
    theme(el) { Store.data.settings.theme = el.dataset.v; Store.save(); App.applyTheme(); App.render(); },
    export() { U.download(`garage-sauvegarde-${U.today()}.json`, JSON.stringify(Store.data, null, 1), 'application/json'); UI.toast('Sauvegarde exportée'); },
    import(el) {
      const f = el.files[0]; if (!f) return; const r = new FileReader();
      r.onload = () => { try { const d = JSON.parse(r.result); if (!d.settings || !Array.isArray(d.clients)) throw new Error('format'); UI.confirm('Remplacer toutes les données actuelles par cette sauvegarde ?', () => { Store.data = d; Store.ensure(); Store.save(); App.applyTheme(); UI.toast('Sauvegarde importée'); App.render(); }, { yes: 'Importer', cls: 'primary' }); } catch (e) { UI.toast('Fichier invalide', 'alert'); } };
      r.readAsText(f);
    },
    demo() { UI.confirm('Remplacer les données actuelles par les données de démonstration ?', () => { Store.reset(); UI.toast('Données de démo chargées'); App.go('#/dashboard'); }, { yes: 'Recharger', cls: 'primary' }); },
    wipe() { UI.confirm('Effacer définitivement toutes les données ? Exportez une sauvegarde avant.', () => { Store.wipe(); UI.toast('Données effacées'); App.render(); }, { yes: 'Tout effacer' }); },
  },
  svcForm(x) { UI.edit('services', x, [{ n: 'label', l: 'Libellé', v: x.label, req: true }, { n: 'category', l: 'Catégorie', v: x.category, half: true }, { n: 'hours', l: 'Temps barème (h)', t: 'number', step: '0.1', v: x.hours, req: true, half: true }], { title: x.id ? x.label : 'Nouvelle prestation' }); },
};
