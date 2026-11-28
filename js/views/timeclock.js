'use strict';
const TC = {
  end(e, at) { if (e && !e.end) e.end = at || Date.now(); },
  arrive(empId) { Store.all('timeEntries').push({ id: U.uid(), employeeId: empId, type: 'presence', start: Date.now(), end: null }); Store.save(); },
  leave(empId) { const st = D.empState(empId); const now = Date.now(); TC.end(st.job, now); TC.end(st.pause, now); TC.end(st.presence, now); Store.save(); },
  pause(empId) { const st = D.empState(empId); TC.end(st.job); Store.all('timeEntries').push({ id: U.uid(), employeeId: empId, type: 'pause', start: Date.now(), end: null }); Store.save(); },
  resume(empId) { TC.end(D.empState(empId).pause); Store.save(); },
  startJob(empId, o) {
    const st = D.empState(empId); TC.end(st.job);
    if (!st.presence) TC.arrive(empId);
    Store.all('timeEntries').push(Object.assign({ id: U.uid(), employeeId: empId, type: 'job', start: Date.now(), end: null }, o));
    if (o.workOrderId) { const w = Store.get('workOrders', o.workOrderId); if (w && w.status === 'planifie') w.status = 'en_cours'; if (w && !w.employeeIds.includes(empId)) w.employeeIds.push(empId); }
    Store.save();
  },
  stopJob(empId, finish) {
    const st = D.empState(empId); const j = st.job; if (!j) return; TC.end(j);
    if (finish && j.workOrderId) {
      const w = Store.get('workOrders', j.workOrderId); const t = w && w.tasks.find(x => x.id === j.taskId);
      if (t) { t.done = true; t.doneAt = Date.now(); t.doneBy = empId; }
      if (w && w.tasks.every(x => x.done)) { w.status = 'termine'; UI.toast(`${w.number} : tous les travaux sont terminés`); }
    }
    Store.save();
  },
  /* Code PIN si exigé */
  guard(empId, fn) {
    const e = D.emp(empId);
    if (!Store.data.settings.requirePin || !e.pin) return fn();
    let code = '';
    const dots = () => `<div class="pin-dots">${[0, 1, 2, 3].map(i => `<i class="${i < code.length ? 'on' : ''}"></i>`).join('')}</div>`;
    const m = UI.modal({
      title: `Code de ${e.firstName}`, body: `<div id="pd">${dots()}</div><div class="pin-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button type="button" data-mact="k" data-k="${k}">${k}</button>`).join('')}</div>`,
      on: { k: (el, ev, mm) => { const k = el.dataset.k; code = k === '⌫' ? code.slice(0, -1) : (code + k).slice(0, 4); mm.querySelector('#pd').innerHTML = dots(); if (code.length === 4) { if (code === String(e.pin)) { mm.close(); fn(); } else { code = ''; mm.querySelector('#pd').innerHTML = dots(); UI.toast('Code incorrect', 'alert'); } } } },
    });
    return m;
  },
  pickJob(empId) {
    const open = Store.all('workOrders').filter(w => ['planifie', 'en_cours', 'attente_pieces', 'termine'].includes(w.status));
    const items = [];
    open.forEach(w => w.tasks.filter(t => !t.done).forEach(t => items.push({ w, t, mine: t.employeeId === empId })));
    items.sort((a, b) => (b.mine - a.mine));
    const body = `<p class="small muted" style="margin-top:0">Choisissez la tâche sur laquelle ${U.esc(D.empFirst(empId))} commence à travailler.</p>
      ${items.length ? items.map(({ w, t, mine }) => `<label class="pick"><input type="radio" name="job" value="${w.id}|${t.id}"><div class="grow"><div class="bold">${U.esc(t.label)}</div><div class="small muted">${U.esc(w.number)} · ${U.esc(D.vehLabel(w.vehicleId))}${mine ? ' · <span class="green">assignée</span>' : t.employeeId ? ' · ' + U.esc(D.empFirst(t.employeeId)) : ''}</div></div><span class="num small muted">${U.num(t.hours)} h barème</span></label>`).join('') : UI.empty('Aucune tâche ouverte', 'wrench')}
      <div class="nav-group" style="padding-left:0">Temps indirect (non productif)</div>
      <div class="row" style="gap:6px">${REF.indirect.map((l, i) => `<label class="pick" style="margin:0;padding:8px 12px"><input type="radio" name="job" value="ind|${i}">${U.esc(l)}</label>`).join('')}</div>`;
    UI.modal({ title: 'Démarrer une tâche', wide: true, body, actions: [{ label: 'Annuler' }, { label: 'Démarrer', cls: 'primary', icon: 'play', onClick: m => {
      const r = m.querySelector('input[name=job]:checked'); if (!r) { UI.toast('Choisissez une tâche', 'alert'); return false; }
      const [a, b] = r.value.split('|');
      if (a === 'ind') TC.startJob(empId, { indirect: true, note: REF.indirect[+b] }); else TC.startJob(empId, { workOrderId: a, taskId: b });
      UI.toast('Chrono démarré'); App.render();
    } }] });
  },
};

App.views.pointeuse = {
  title: 'Pointeuse',
  render() {
    const today = U.today();
    const cards = D.activeEmps().map(e => {
      const st = D.empState(e.id); const ds = D.stats(e.id, today, today); const r = D.stateRef[st.key];
      const since = st.pause ? st.pause.start : st.job ? st.job.start : st.presence ? st.presence.start : null;
      const label = st.key === 'travail' ? 'Sur la tâche depuis' : st.key === 'pause' ? 'En pause depuis' : st.key === 'present' ? 'Présent depuis' : st.key === 'conge' ? REF.leaveType[st.leave.type] : 'Pas encore arrivé';
      let btns;
      if (st.key === 'absent' || st.key === 'conge') btns = `<button class="btn primary lg full" data-act="do" data-a="arrive" data-e="${e.id}">${ic('in')}Arrivée</button>`;
      else if (st.key === 'pause') btns = `<button class="btn primary lg full" data-act="do" data-a="resume" data-e="${e.id}">${ic('play')}Reprendre</button>`;
      else if (st.key === 'present') btns = `<button class="btn primary full" data-act="do" data-a="job" data-e="${e.id}">${ic('play')}Démarrer une tâche</button><button class="btn warn" data-act="do" data-a="pause" data-e="${e.id}">${ic('pause')}Pause</button><button class="btn" data-act="do" data-a="leave" data-e="${e.id}">${ic('out')}Départ</button>`;
      else btns = `${st.job.workOrderId ? `<button class="btn success full" data-act="do" data-a="finish" data-e="${e.id}">${ic('check')}Tâche terminée</button>` : ''}<button class="btn" data-act="do" data-a="stop" data-e="${e.id}">${ic('stop')}Arrêter</button><button class="btn" data-act="do" data-a="job" data-e="${e.id}">${ic('chevR')}Changer</button><button class="btn warn" data-act="do" data-a="pause" data-e="${e.id}">${ic('pause')}Pause</button><button class="btn" data-act="do" data-a="leave" data-e="${e.id}">${ic('out')}Départ</button>`;
      return `<div class="card tc-card">
        <div class="tc-top">${UI.avatar(e, 'lg')}<div class="grow"><div class="tc-name">${U.esc(e.firstName)} ${U.esc(e.lastName)}</div><div class="small muted">${U.esc(e.role)}</div></div><span class="pill ${r[1]}">${r[0]}</span></div>
        <div class="tc-state"><div><div class="small muted">${U.esc(label)}</div>${st.job ? `<div class="tc-task">${U.esc(D.jobLabel(st.job))}</div>` : ''}</div>${since ? `<span class="tc-timer" data-since="${since}">00:00:00</span>` : '<span class="tc-timer faint">--:--</span>'}</div>
        <div class="tc-btns">${btns}</div>
        <div class="tc-stats"><div><b>${U.dur(ds.presence)}</b><span>Présence</span></div><div><b>${U.dur(ds.productive)}</b><span>Productif</span></div><div><b>${U.num(ds.sold / 3600000, 1)} h</b><span>Vendu</span></div></div>
      </div>`;
    }).join('');
    // Chronologie de la journée
    const T0 = U.at(today, '07:00'), T1 = U.at(today, '19:00'); const span = T1 - T0;
    const pos = (s, e) => { const a = Math.max(T0, s), b = Math.min(T1, e || Date.now()); return b <= a ? null : `left:${(a - T0) / span * 100}%;width:${(b - a) / span * 100}%`; };
    const rows = D.activeEmps().map(e => {
      const es = Store.all('timeEntries').filter(x => x.employeeId === e.id && U.tsIso(x.start) === today);
      const seg = es.map(x => { const p = pos(x.start, x.end); if (!p) return ''; const cls = x.type === 'presence' ? 'p' : x.type === 'pause' ? 'z' : x.indirect ? 'x' : 'j'; const tipTxt = `${x.type === 'presence' ? 'Présence' : x.type === 'pause' ? 'Pause' : D.jobLabel(x)} · ${U.time(x.start)}–${x.end ? U.time(x.end) : 'en cours'}`; return `<i class="${cls}" style="${p}${cls === 'j' ? ';background:' + e.color : ''}" data-tip="${U.esc(tipTxt)}"></i>`; }).join('');
      return `<div class="tl-row"><span class="row" style="gap:8px">${UI.avatar(e, 'sm')}<span>${U.esc(e.firstName)}</span></span><div class="timeline">${seg}</div></div>`;
    }).join('');
    const scale = [7, 9, 11, 13, 15, 17, 19].map(h => `<span>${h} h</span>`).join('');
    const log = Store.all('timeEntries').filter(x => U.tsIso(x.start) === today).sort((a, b) => b.start - a.start).slice(0, 14);
    return `<h1 class="visually-hidden">Pointeuse</h1><div class="clock-hero"><div class="time" data-clock="s">--:--:--</div><div class="date">${U.dateFull(today)}</div></div>
      <div class="grid g3">${cards}</div>
      <div class="card mt"><div class="card-head"><h3>Journée de l’atelier</h3><div class="legend"><span><i style="background:color-mix(in srgb,var(--s1) 22%,transparent)"></i>Présence</span><span><i style="background:var(--s1)"></i>Travail sur OR</span><span><i style="background:var(--text-3)"></i>Indirect</span><span><i style="background:var(--s4)"></i>Pause</span></div></div>
        <div class="tl-scale"><span></span><div>${scale}</div></div>${rows}</div>
      <div class="card mt"><div class="card-head"><h3>Derniers pointages</h3><a class="small" href="#/pointages">Feuilles de temps</a></div>
        ${log.length ? `<ul class="list">${log.map(x => `<li><span class="timecol">${U.time(x.start)}</span>${UI.avatar(D.emp(x.employeeId), 'sm')}<div class="l-main"><div class="l-title">${x.type === 'presence' ? 'Arrivée' + (x.end ? ` → départ ${U.time(x.end)}` : '') : x.type === 'pause' ? 'Pause' + (x.end ? ` jusqu’à ${U.time(x.end)}` : ' en cours') : U.esc(D.jobLabel(x))}</div><div class="l-sub">${U.esc(D.empFirst(x.employeeId))}${x.end ? ' · ' + U.dur(x.end - x.start) : ' · en cours'}</div></div></li>`).join('')}</ul>` : UI.empty('Aucun pointage aujourd’hui', 'timer')}</div>`;
  },
  mount(root) {
    root.querySelectorAll('[data-tip]').forEach(el => { el.addEventListener('mousemove', e => UI.tip(e, U.esc(el.dataset.tip))); el.addEventListener('mouseleave', e => UI.tip(e, null)); });
  },
  actions: {
    do(el) {
      const id = el.dataset.e, a = el.dataset.a; const n = D.empFirst(id);
      TC.guard(id, () => {
        if (a === 'arrive') { TC.arrive(id); UI.toast(`Bonjour ${n} — arrivée ${U.time(Date.now())}`); }
        if (a === 'leave') { TC.leave(id); UI.toast(`Départ de ${n} enregistré`); }
        if (a === 'pause') { TC.pause(id); UI.toast(`Bonne pause ${n}`); }
        if (a === 'resume') { TC.resume(id); UI.toast('Reprise'); }
        if (a === 'job') return TC.pickJob(id);
        if (a === 'stop') { TC.stopJob(id, false); UI.toast('Chrono arrêté'); }
        if (a === 'finish') { TC.stopJob(id, true); UI.toast('Tâche terminée'); }
        App.render();
      });
    },
  },
};
