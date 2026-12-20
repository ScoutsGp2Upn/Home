// Lógica principal de la interfaz
const $ = (s, r = document) => r.querySelector(s);
const S = { rec: null, ro: false, owner: null, ownerName: '', saveT: null, syncT: null, pdfUrl: null };
const app = () => $('#app');

function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), ms);
}
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const me = () => API.session && API.session.user;
const fdate = ts => new Date(ts).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });

// Imágenes decorativas por sección (assets/<sección>/)
const SEC_ART = (() => {
  const seq = (d, p, n, ext = 'png') => Array.from({ length: n }, (_, i) => `assets/${d}/${p}${String(i + 1).padStart(2, '0')}.${ext}`);
  return {
    Manada: { imgs: seq('manada', 'm', 16), hero: 'assets/manada/hero.png', color: '#f6c418', nombre: 'Manada Roca de la Paz' },
    Tropa: { imgs: seq('tropa', 't', 18), bg: 'assets/tropa/mapa.jpg', color: '#17833c', nombre: 'Tropa Leones' },
    Comunidad: { imgs: ['c1-brujula', 'c2-sendero', 'c3-mochila', 'c4-fogata', 'c5-montana', 'c6-tienda'].map(n => `assets/comunidad/${n}.svg`), color: '#1f5a95', nombre: 'Comunidad Tanapeni Jurendan' },
    Clan: { imgs: seq('clan', 'c', 4), color: '#de211f', nombre: 'Clan Barón de Humbolt' }
  };
})();
const artImg = (sec, i, cls) => { const a = SEC_ART[sec]; return a ? `<img class="${cls}" src="${a.imgs[i % a.imgs.length]}" alt="">` : ''; };

function setHeader() {
  const u = me();
  const sec = u && u.rol !== 'scouter' && SEC_ART[u.seccion] ? u.seccion : '';
  if (sec) document.body.dataset.sec = sec; else delete document.body.dataset.sec;
  const tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.content = sec ? SEC_ART[sec].color : '#3b1d8a';
  $('#hdr-user').innerHTML = u ? `${esc(u.nombre.split(' ')[0])}<br><button id="logout">Salir</button>` : '';
  const b = $('#logout'); if (b) b.onclick = () => { if (confirm('¿Cerrar sesión?')) { API.logout(); boot(); } };
}

// ---------------- LOGIN ----------------
function viewLogin() {
  API.logout(); // Asegurar que no quede sesión previa visible en el encabezado
  setHeader(); app().className = '';
  app().innerHTML = `
    <form class="panel login" id="lf" autocomplete="on">
      <h2>Entrar</h2>
      <div class="fld"><label class="lbl">Correo electrónico</label><input type="email" id="em" autocomplete="username" inputmode="email" required></div>
      <div class="fld"><label class="lbl">Contraseña</label><input type="password" id="pw" autocomplete="current-password" required>
        <small style="color:var(--mut)">La primera vez escribe tu CUM; después te pediremos crear tu propia contraseña.</small></div>
      <div class="err" id="er"></div>
      <button class="btn block" id="go">Entrar</button>
      ${API.isDemo() ? '<div class="demo">MODO DEMO: los datos solo se guardan en este dispositivo.</div>' : ''}
    </form>`;
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    $('#go').disabled = true; $('#er').textContent = '';
    try {
      const r = await API.login($('#em').value, $('#pw').value);
      if (r.needsPassword) {
        viewSetPassword();
      } else {
        boot();
      }
    }
    catch (err) { $('#er').textContent = err.message === 'Failed to fetch' ? 'Sin conexión. Intenta de nuevo.' : err.message; $('#go').disabled = false; }
  };
}

// ---------------- CREAR CONTRASEÑA (primer ingreso) ----------------
function viewSetPassword() {
  const u = API.pendingUser(); if (!u) return viewLogin();
  setHeader();
  app().innerHTML = `
    <form class="panel login" id="pf">
      <h2>Crea tu contraseña</h2>
      <p style="margin-top:0">Hola, <b>${esc(u.nombre.split(' ')[0])}</b>. Es tu primer ingreso: elige una contraseña propia (mínimo 6 caracteres, distinta a tu CUM). La usarás en adelante junto con tu correo.</p>
      <div class="fld"><label class="lbl">Nueva contraseña</label><input type="password" id="p1" autocomplete="new-password" minlength="6" required></div>
      <div class="fld"><label class="lbl">Repítela</label><input type="password" id="p2" autocomplete="new-password" minlength="6" required></div>
      <div class="err" id="er"></div>
      <button class="btn block" id="go">Guardar y entrar</button>
      <button type="button" class="btn sec block" id="cn" style="margin-top:8px">Cancelar</button>
    </form>`;
  $('#cn').onclick = () => { API.cancelSetup(); viewLogin(); };
  $('#pf').onsubmit = async e => {
    e.preventDefault(); $('#er').textContent = '';
    if ($('#p1').value !== $('#p2').value) { $('#er').textContent = 'Las contraseñas no coinciden'; return; }
    $('#go').disabled = true;
    try { await API.setPassword($('#p1').value); toast('Contraseña creada ✓'); boot(); }
    catch (err) { $('#er').textContent = err.message === 'Failed to fetch' ? 'Sin conexión. Intenta de nuevo.' : err.message; $('#go').disabled = false; }
  };
}

// Columnas por tipo de formato (los de la sección del scout)
function colsHtml(recs, emptyTxt, seccion) {
  return `<div class="cols">${formsFor(seccion, recs).map(k => [k, FORMS[k]]).map(([k, F], ci) => {
    const list = recs.filter(r => r.type === k);
    return `<div class="col" style="--c:${F.color}"><h4>${artImg(seccion, ci, 'ico')}<em>${esc(F.label)}</em><span>${list.length}</span></h4>
      ${list.length ? list.map(r => `<button class="rec" data-open="${r.id}" style="--c:${F.color}">
        <div class="t"><b>${esc(r.title || F.label)}</b><small>${fdate(r.updated)}</small>
          ${r.copiedFrom ? `<small>Compartida por ${esc(r.copiedFrom.por)}</small>` : ''}</div>
        ${esHistorico(r, { seccion }) ? `<span class="badge" style="background:#64748b;color:#fff">Histórico · ${esc(r.sec)}</span>` : ''}
        ${r.status === 'approved' ? '<span class="badge" style="background:#15803d;color:#fff">Validado</span>' : (r.status === 'submitted' ? '<span class="badge" style="background:#b45309;color:#fff">En revisión</span>' : '')}
        ${r.copiedFrom ? '<span class="badge copy">Compartida</span>' : ''}
        ${r.dirty && !API.isDemo() ? '<span class="badge">sin respaldar</span>' : ''}</button>`).join('')
        : `<p class="empty">${emptyTxt}</p>`}</div>`;
  }).join('')}</div>`;
}

function secBanner(u) {
  const a = SEC_ART[u.seccion], hi = `<h2 style="margin:0">Hola, ${esc(u.nombre.split(' ')[0])}</h2>`;
  if (!a || u.rol === 'scouter') return `<h2>Hola, ${esc(u.nombre.split(' ')[0])}</h2>`;
  const strip = a.imgs.slice(0, 6).map((s, i) => `<img src="${s}" alt="">`).join('');
  return `<div class="sec-banner"${a.bg ? ` style="--bgimg:url(${a.bg})"` : ''}>
    <div class="sb-txt">${hi}<small>${esc(a.nombre)} · Grupo 2 Paricutín</small></div>
    ${a.hero ? `<img class="sb-hero" src="${a.hero}" alt="">` : ''}
    <div class="sb-strip">${strip}</div></div>`;
}

// ---------------- HOME (scout) ----------------
// La progresión personal se llena después del ciclo: sin plan de ciclo no se puede crear.
const PROG_TIPOS = ['progM', 'progT', 'caminata', 'diag'];
// El ciclo más reciente del joven en su sección actual que ya tiene actividades elegidas
async function cicloVigente(u) {
  if (!u || !u.seccion) return null;
  return (await API.localRecords(u.email)).filter(r => r.type === 'ciclo' && !r.deleted && r.data && r.data.seccion === u.seccion && !esHistorico(r, u)
    && r.data.plan && (r.data.plan.sel || []).length).sort((a, b) => b.updated - a.updated)[0] || null;
}
// La progresión guarda una copia del plan (cicloRef): de ahí sale lo que se muestra. Se actualiza al abrirla, mientras no esté validada.
async function refreshCicloRef(rec, u) {
  if (!PROG_TIPOS.includes(rec.type) || !u || esHistorico(rec, u) || rec.status === 'approved') return;
  const c = await cicloVigente(u); if (!c) return;
  const ref = { sec: u.seccion, title: c.title, plan: JSON.parse(JSON.stringify(c.data.plan)) };
  let cambio = JSON.stringify(rec.data.cicloRef) !== JSON.stringify(ref);
  if (cambio) rec.data.cicloRef = ref;
  if (rec.type === 'caminata') {   // el sendero propuesto es el eje en el que el ciclo hace énfasis
    const def = senderoPorDefecto(rec.data);
    (rec.data.senderos || []).forEach(s => { if (def && s.sendero !== def) { s.sendero = def; cambio = true; } });
  }
  if (cambio) await API.saveRecord(rec);
}
async function viewHome() {
  setHeader(); app().className = 'wide';
  const u = me();
  const recs = (await API.localRecords(u.email)).filter(r => !r.deleted).sort((a, b) => b.updated - a.updated);
  const hayCiclo = !!(await cicloVigente(u));
  app().innerHTML = `
    ${secBanner(u)}
    <div id="ciclo-oficial-home"></div>
    <div id="sesiones-home"></div>
    <div class="panel">
      <b>Crear nuevo</b>
      <div class="new-grid" style="margin-top:10px">
        ${formsFor(u.seccion).map(k => [k, FORMS[k]]).map(([k, F], i) => { const lock = PROG_TIPOS.includes(k) && !hayCiclo;
          return `<button class="new-card" data-new="${k}"${lock ? ' data-lock="1"' : ''} style="--c:${F.color}${lock ? ';opacity:.55' : ''}">${artImg(u.seccion, i, 'deco')}<b>${esc(F.label)}</b><small>${lock ? '🔒 Primero llena tu ciclo' : esc(F.sub)}</small></button>`; }).join('')}
      </div>
    </div>
    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center"><b>Mis registros</b>
        ${API.isDemo() ? '' : '<button class="btn sec" id="sync" style="min-height:36px;padding:6px 12px">Sincronizar</button>'}</div>
      <div style="margin-top:8px" id="home-records">${colsHtml(recs, 'Aún sin registros.', u.seccion)}</div>
    </div>
    <div id="playera-home"></div>`;
  app().onclick = homeClick(recs);
  if (u.rol === 'scout' && u.seccion && CATALOGO[u.seccion]) API.secGet(u.seccion).then(rs => {   // última versión aprobada del ciclo de su sección
    const el = $('#ciclo-oficial-home'); if (el) el.innerHTML = cicloOficialesJoven(u.seccion, rs.filter(x => x.type === 'cicloOficial'));
    const es = $('#sesiones-home'); if (es) es.innerHTML = calendarioHomeHtml(rs) + (esClanJoven(u) ? clanProgramaHomeHtml() : '');
    const pl = $('#playera-home'); if (pl && typeof playeraHtml === 'function') { const g = plyGanadas(rs, u.email); pl.innerHTML = playeraHtml(u.seccion, g); playeraBind(pl.firstElementChild, u.seccion, g); }
  }).catch(() => {});
  const sb = $('#sync'); if (sb) sb.onclick = async () => { toast('Sincronizando…'); try { await API.sync(); toast('Respaldado en Drive ✓'); viewHome(); } catch (e) { toast('No se pudo sincronizar: ' + e.message, 3500); } };
  if (!API.isDemo()) API.sync().then(() => { if ($('#home-records')) refreshList(); }).catch(() => {});
}
async function refreshList() {
  const u = me();
  if (!u) return;
  const recs = (await API.localRecords(u.email)).filter(r => !r.deleted).sort((a, b) => b.updated - a.updated);
  const container = $('#home-records');
  if (container) container.innerHTML = colsHtml(recs, 'Aún sin registros.', u.seccion);
}

function homeClick(recs) {
  return async e => {
    if (e.target.closest('[data-cal-joven]')) return viewCalendarioJoven();
    if (e.target.closest('[data-ses-clan]')) { S.sesSec = 'Clan'; S.sesAbierta = null; S.sesModo = 'programa'; return viewProgramaSemanal(); }
    const n = e.target.closest('[data-new]'), o = e.target.closest('[data-open]');
    if (n) {
      if (n.dataset.lock) return toast('Primero llena tu ciclo: elige tus actividades en “Ciclo de programa”.', 3500);
      const type = n.dataset.new, u = me();
      const rec = { key: u.email + '|' + uid('r'), owner: u.email, sec: u.seccion || '', type, title: type === 'ciclo' ? tituloCiclo({}) : FORMS[type].label + ' ' + new Date().toLocaleDateString('es-MX', { month: 'short', year: 'numeric' }), data: newData(type, u), photos: [] };
      rec.id = rec.key.split('|')[1];
      await refreshCicloRef(rec, u);
      await API.saveRecord(rec);
      openEditor(rec, false, u.email, u.nombre, null, true);
    } else if (o) {
      const r = recs.find(x => x.id === o.dataset.open);
      await refreshCicloRef(r, me());
      openEditor(r, false, me().email, me().nombre);
    }
  };
}

function rolName(u) {
  if (!u) return '';
  if (u.rol === 'scouter') return 'Scouter';
  const map = { Manada: 'Lobato/Lobezna', Tropa: 'Scout', Comunidad: 'Caminante', Clan: 'Rover' };
  return map[u.seccion] || 'Scout';
}

// ---------------- SCOUTER / ADMINISTRACIÓN ----------------
// Módulos del scouter: la misma lista alimenta las tarjetas del Inicio y la barra de pestañas de cada módulo
const SC_INFO = {
  membresia: ['👥 Membresía', 'Integrantes de tus secciones: altas, bajas y enlaces', '#3b1d8a'],
  ciclos: ['🔄 Ciclos de Programa', 'Planes de ciclo de los jóvenes consolidados', '#0f766e'],
  consolidacion: ['🧮 Consolidación ciclos', 'Arma y aprueba el ciclo oficial de la sección', '#6d28d9'],
  programa: ['📋 Programa Semanal', 'Programa de cada reunión, asistencia y cuotas', '#1d4ed8'],
  aviso: ['✈ Aviso de salida', 'Excursiones, campamentos y otras salidas: participantes, transporte y croquis', '#0e7490'],
  evaluacion: ['⭐ Evaluación', 'Evalúa cómo salió cada programa', '#b45309'],
  informes: ['📊 Informes Mensuales', 'Informe del mes, finanzas y consolidado', '#be185d'],
  inventario: ['📦 Inventario', 'Insignias y distintivos (existencias, compras y conteos) e Inventario físico (casas de campaña, estufetas… con su estado y a cargo de quién están). Los administradores lo capturan; los demás scouters lo consultan', '#a16207'],
  finanzas: ['💰 Finanzas', 'Cuotas de membresía, ingresos, gastos y saldo del Grupo (cobro, becas, adeudos). Los administradores lo capturan; los demás scouters lo consultan', '#047857'],
  catalogo: ['📚 Guía de progresión', 'Actividades, especialidades e insignias por sección', '#15803d'],
  calendario: ['📅 Calendario', 'Reuniones, salidas y campamentos por mes', '#0369a1']
};
function scouterTabs() {
  const isGlobal = me() && (me().asignados.indexOf('*') > -1 || me().email === 'mic2.uruapan@scouts.org.mx' || me().email === 'admin.me.gp2.uruapan@gmail.com');
  const ids = isGlobal ? ['membresia', 'ciclos', 'consolidacion', 'programa', 'aviso', 'evaluacion', 'informes', 'inventario', 'finanzas', 'catalogo', 'calendario']
    : ['membresia', 'programa', 'aviso', 'evaluacion', 'informes', 'consolidacion', 'inventario', 'finanzas', 'catalogo', 'calendario'];   // Inventario y Finanzas: los scouters que no son administradores solo consultan
  return ids.map(id => ({ id, label: SC_INFO[id][0], sub: SC_INFO[id][1], color: SC_INFO[id][2] }));
}

function scouterTabBar(activeTab) {
  const tabs = [{ id: 'inicio', label: '🏠 Inicio' }, ...scouterTabs()];
  return `
    <div class="tabbar" style="padding-bottom:10px;margin-bottom:14px;border-bottom:1px solid var(--bd)">
      ${tabs.map(t => `
        <button class="btn ${activeTab === t.id ? '' : 'sec'}" data-nav-tab="${t.id}" style="padding:7px 13px;font-size:13px;white-space:nowrap;font-weight:600;border-radius:10px">
          ${t.label}
        </button>
      `).join('')}
    </div>
  `;
}

function bindTabBarEvents() {
  document.querySelectorAll('[data-nav-tab]').forEach(btn => {
    btn.onclick = () => {
      const tab = btn.dataset.navTab;
      if (tab === 'inicio') viewScouterInicio();
      else if (tab === 'membresia') viewScouter();
      else if (tab === 'ciclos') viewCiclosConsolidados();
      else if (tab === 'programa') { S.sesModo = 'programa'; viewProgramaSemanal(); }
      else if (tab === 'aviso') { S.sesModo = 'aviso'; S.sesAbierta = null; viewProgramaSemanal(); }
      else if (tab === 'evaluacion') viewEvaluacion();
      else if (tab === 'catalogo') viewCatalogo();
      else if (tab === 'consolidacion') viewConsolidacion();
      else if (tab === 'informes') viewInformesMensuales();
      else if (tab === 'inventario') viewInventario();
      else if (tab === 'finanzas') viewFinanzas();
      else if (tab === 'calendario') viewCalendario();
    };
  });
}

// Inicio del scouter: una tarjeta por módulo, con avisos de lo que espera su atención
async function viewScouterInicio() {
  setHeader(); app().className = 'wide';
  const u = me();
  app().innerHTML = `<h2>Hola, ${esc(u.nombre.split(' ')[0])}</h2>
    <div class="new-grid">${scouterTabs().map(t => `<button class="new-card" data-nav-tab="${t.id}" style="--c:${t.color};padding-right:14px"><b>${t.label}</b><small>${esc(t.sub)}</small><span id="av-${t.id}" style="display:none;margin-top:8px;background:#fff;color:#92400e;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700"></span></button>`).join('')}</div>`;
  bindTabBarEvents();
  scAvisos(u);
}
async function scAvisos(u) {
  const poner = (id, txt) => { const el = document.getElementById('av-' + id); if (el && txt) { el.textContent = txt; el.style.display = 'inline-block'; } };
  const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b), yo = u.email, { secs } = sesSecciones(u), hoy = isoLocal(new Date());
  const cargas = (await Promise.all(secs.map(x => API.secGet(x).then(rs => ({ sec: x, rs })).catch(() => null)))).filter(Boolean);
  let porValidar = 0, avisos = 0, porEvaluar = 0, informes = 0, prox = '';
  cargas.forEach(c => {
    const ses = c.rs.filter(r => r.type === 'sesion' && r.data && !r.deleted);
    ses.forEach(r => {
      const A = sesAsisDe(r);
      if (A.estado === 'enviada' && (A.req || []).some(q => q.email === yo) && !(A.votos || {})[yo]) porValidar++;
      avisos += sesAvisos(r, yo).length;
      if (A.estado === 'validada' && (r.data.fecha || '9999') <= hoy && !evCerrada(r)) porEvaluar++;
      if (r.data.fecha && r.data.fecha >= hoy && (!prox || r.data.fecha < prox)) prox = r.data.fecha;
    });
    informes += c.rs.filter(r => r.type === 'informe' && !r.deleted && r.status === 'sent' && r.review && (r.review.req || []).some(q => q.email === yo) && !(r.review.votos || {})[yo]).length;
  });
  poner('programa', porValidar ? pl(porValidar, 'programa por validar', 'programas por validar') : avisos ? '🔔 ' + pl(avisos, 'aviso', 'avisos') : '');
  poner('evaluacion', porEvaluar ? pl(porEvaluar, 'programa por evaluar', 'programas por evaluar') : '');
  poner('informes', informes ? pl(informes, 'informe por aprobar', 'informes por aprobar') : '');
  poner('calendario', prox ? 'Próximo: ' + sesFechaTxt(prox) : '');
  try {
    const { isGlobal } = sesSecciones(u), m = (await API.scouts()).filter(x => x.rol !== 'scouter' && x.rol !== 'inactivo' && (isGlobal || secs.includes(x.seccion || '')));
    poner('membresia', pl(m.length, 'integrante activo', 'integrantes activos'));
  } catch (e) { /* sin avisos de membresía */ }
  if (calEsAdmin() && document.getElementById('av-finanzas')) {
    try { const g = await API.grupoGet('finanzas'), n = g.movs.filter(m => m.status === 'pending' && m.byEmail !== g.me).length; poner('finanzas', n ? pl(n, 'movimiento por validar', 'movimientos por validar') : ''); } catch (e) { /* sin avisos de finanzas */ }
  }
  if (calEsAdmin() && document.getElementById('av-inventario')) {
    try { const g = await API.grupoGet('inventario'), n = g.movs.filter(m => m.status === 'pending' && m.byEmail !== g.me).length; poner('inventario', n ? pl(n, 'movimiento por validar', 'movimientos por validar') : ''); } catch (e) { /* sin avisos de inventario */ }
  }
}

function filterScouts(list) {
  const q = (S.searchQuery || '').trim().toLowerCase();
  const sec = S.secFilter || 'all';
  return list.filter(s => {
    const isInactive = s.rol === 'inactivo';
    if (sec === 'adultos') {
      if (isInactive || s.rol !== 'scouter') return false;
    } else if (sec === 'inactivo') {
      if (!isInactive) return false;
    } else if (sec !== 'all') {
      if (isInactive) return false;
      if ((s.seccion || '').toLowerCase() !== sec.toLowerCase()) return false;
    } else {
      if (isInactive) return false; // Por defecto 'all' oculta inactivos
    }
    if (q) {
      const nameMatch = (s.nombre || '').toLowerCase().includes(q);
      const emailMatch = (s.email || '').toLowerCase().includes(q);
      const secMatch = (s.seccion || '').toLowerCase().includes(q);
      return nameMatch || emailMatch || secMatch;
    }
    return true;
  });
}

function renderScoutList(list) {
  const filtered = filterScouts(list);
  if (!filtered.length) {
    return `<div style="padding:16px;text-align:center;color:var(--mut)">No se encontraron integrantes con los filtros seleccionados.</div>`;
  }
  return filtered.map(s => {
    const hasEm = !!s.email;
    const isInactive = s.rol === 'inactivo';
    const sub = isInactive
      ? `<span style="background:#4b5563;color:#fff;font-size:11px;padding:2px 6px;border-radius:6px;font-weight:600">Inactivo</span> · ${esc(s.seccion || 'Sin sección')}`
      : (hasEm
        ? `${rolName(s)}${s.seccion ? ' · ' + esc(s.seccion) : ''} · ${esc(s.email)}`
        : `<span style="color:#b45309;font-weight:600">⚠️ Sin correo asignado</span> · ${s.seccion || 'Sin sección calculada'}`);
    return `
      <div class="sc-row" style="align-items:center;gap:6px;flex-wrap:wrap;${isInactive ? 'opacity:0.75' : ''}">
        <button class="rec" data-sc="${esc(s.email)}" data-nm="${esc(s.nombre)}" data-sec="${esc(s.seccion || '')}" data-rol="${esc(s.rol || 'scout')}" style="--c:${isInactive ? '#64748b' : '#3b1d8a'};flex:1;min-width:220px">
          <div class="t"><b>${esc(s.nombre)}</b><small>${sub}</small></div>
        </button>
        <div style="display:flex;gap:6px;align-items:center">
          <button class="btn sec" data-edit="${esc(s.email || s.nombre)}" style="padding:6px 10px;font-size:13px">✏️ Editar</button>
          ${hasEm && !isInactive ? `<button class="btn sec" data-rp="${esc(s.email)}" data-nm="${esc(s.nombre)}" style="padding:6px 10px;font-size:13px">Restablecer</button>` : ''}
        </div>
      </div>`;
  }).join('');
}

async function viewScouter() {
  setHeader(); app().className = '';
  const cached = S.scouts || [];
  const isGlobal = me() && (me().asignados.indexOf('*') > -1 || me().email === 'mic2.uruapan@scouts.org.mx' || me().email === 'admin.me.gp2.uruapan@gmail.com');
  
  // Contadores por sección
  const activeScouts = cached.filter(s => s.rol !== 'inactivo');
  const countAll = activeScouts.length;
  const countManada = activeScouts.filter(s => (s.seccion || '').toLowerCase() === 'manada').length;
  const countTropa = activeScouts.filter(s => (s.seccion || '').toLowerCase() === 'tropa').length;
  const countComunidad = activeScouts.filter(s => (s.seccion || '').toLowerCase() === 'comunidad').length;
  const countClan = activeScouts.filter(s => (s.seccion || '').toLowerCase() === 'clan').length;
  const countInac = cached.filter(s => s.rol === 'inactivo').length;
  const countAdultos = activeScouts.filter(s => s.rol === 'scouter').length;

  app().innerHTML = `
    ${scouterTabBar('membresia')}
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
      <h2 style="margin:0">Membresía e Integrantes</h2>
      <div style="display:flex;gap:6px">
        <button class="btn sec" id="btnRefreshScouts" style="padding:8px 12px;font-size:14px" title="Recargar lista">🔄</button>
        ${isGlobal ? '<button class="btn sec" id="btnMembresia" style="padding:8px 12px;font-size:14px" title="Carga el archivo membresia.json (CUM, vencimientos, fechas de nacimiento y teléfonos) para los avisos de salida">📥 Cargar listado de membresía</button><input type="file" id="fileMembresia" accept=".json,application/json" style="display:none">' : ''}
        <button class="btn" id="btnAddUser" style="padding:8px 14px;font-size:14px">➕ Registrar integrante</button>
      </div>
    </div>

    <!-- Barra de búsqueda y filtros -->
    <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;align-items:center">
      <input type="text" id="scoutSearch" placeholder="🔍 Buscar por nombre o correo..." value="${esc(S.searchQuery || '')}" style="flex:1;min-width:200px;padding:8px 12px;font-size:14px;border:1px solid var(--bd);border-radius:8px">
    </div>

    ${isGlobal ? `
      <!-- Píldoras de filtro por sección para Administrador -->
      <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;margin-bottom:12px;-webkit-overflow-scrolling:touch">
        <button class="btn ${(!S.secFilter || S.secFilter === 'all') ? '' : 'sec'}" data-sec-filter="all" style="padding:4px 10px;font-size:12px;border-radius:14px">Todas (${countAll})</button>
        <button class="btn ${S.secFilter === 'Manada' ? '' : 'sec'}" data-sec-filter="Manada" style="padding:4px 10px;font-size:12px;border-radius:14px">🐺 Manada (${countManada})</button>
        <button class="btn ${S.secFilter === 'Tropa' ? '' : 'sec'}" data-sec-filter="Tropa" style="padding:4px 10px;font-size:12px;border-radius:14px">⚜️ Tropa (${countTropa})</button>
        <button class="btn ${S.secFilter === 'Comunidad' ? '' : 'sec'}" data-sec-filter="Comunidad" style="padding:4px 10px;font-size:12px;border-radius:14px">🧭 Comunidad (${countComunidad})</button>
        <button class="btn ${S.secFilter === 'Clan' ? '' : 'sec'}" data-sec-filter="Clan" style="padding:4px 10px;font-size:12px;border-radius:14px">🏕️ Clan (${countClan})</button>
        <button class="btn ${S.secFilter === 'adultos' ? '' : 'sec'}" data-sec-filter="adultos" style="padding:4px 10px;font-size:12px;border-radius:14px">👤 Adultos (${countAdultos})</button>
        <button class="btn ${S.secFilter === 'inactivo' ? '' : 'sec'}" data-sec-filter="inactivo" style="padding:4px 10px;font-size:12px;border-radius:14px;color:#64748b">⏸️ Inactivos (${countInac})</button>
      </div>
    ` : ''}

    <div class="panel" id="sl">${cached.length ? renderScoutList(cached) : 'Cargando…'}</div>`;
  
  bindTabBarEvents();

  const searchInput = $('#scoutSearch');
  if (searchInput) {
    searchInput.oninput = e => {
      S.searchQuery = e.target.value;
      if ($('#sl') && S.scouts) $('#sl').innerHTML = renderScoutList(S.scouts);
    };
  }

  document.querySelectorAll('[data-sec-filter]').forEach(btn => {
    btn.onclick = () => {
      S.secFilter = btn.dataset.secFilter;
      viewScouter();
    };
  });

  const btnAdd = $('#btnAddUser');
  if (btnAdd) btnAdd.onclick = () => userModal();
  const btnMem = $('#btnMembresia'), fileMem = $('#fileMembresia');
  if (btnMem && fileMem) { btnMem.onclick = () => fileMem.click(); fileMem.onchange = async () => { const f = fileMem.files && fileMem.files[0]; fileMem.value = ''; if (f) { await membresiaImportar(f); loadScouts(true); } }; }
  const btnRef = $('#btnRefreshScouts');
  if (btnRef) btnRef.onclick = () => loadScouts(true);

  bindScoutListEvents();
  if (!cached.length) {
    loadScouts(false);
  }
}

async function loadScouts(force) {
  const panel = $('#sl');
  if (!panel) return;
  if (force) panel.innerHTML = 'Cargando lista actualizada…';
  try {
    const list = await API.scouts();
    S.scouts = list;
    if ($('#sl')) {
      $('#sl').innerHTML = renderScoutList(list);
    }
  } catch (e) {
    if ($('#sl')) $('#sl').textContent = 'Error: ' + e.message;
  }
}

function bindScoutListEvents() {
  const panel = $('#sl');
  if (!panel) return;
  panel.onclick = async e => {
    const ed = e.target.closest('[data-edit]'), r = e.target.closest('[data-rp]'), b = e.target.closest('[data-sc]');
    if (ed) {
      const u = (S.scouts || []).find(x => (x.email && x.email === ed.dataset.edit) || x.nombre === ed.dataset.edit);
      if (u) userModal(u);
      return;
    }
    if (r) {
      if (!confirm(`¿Restablecer la contraseña de ${r.dataset.nm}? Volverá a entrar con su CUM y creará una nueva.`)) return;
      try { await API.resetPass(r.dataset.rp); toast('Contraseña restablecida'); } catch (err) { toast('No se pudo: ' + err.message, 3500); }
      return;
    }
    if (b) {
      if (!b.dataset.sc) {
        const u = (S.scouts || []).find(x => x.nombre === b.dataset.nm);
        if (u) userModal(u);
        return;
      }
      if (b.dataset.rol === 'scouter') {
        toast('Los scouters no tienen bitácora de formatos.');
        return;
      }
      viewScoutRecords(b.dataset.sc, b.dataset.nm);
    }
  };
}

function userModal(user = null) {
  const isEditing = !!user;
  const isGlobal = me() && (me().asignados.indexOf('*') > -1 || me().email === 'mic2.uruapan@scouts.org.mx' || me().email === 'admin.me.gp2.uruapan@gmail.com');
  const mySec = (me() && me().asignados && me().asignados[0]) || '';
  const currentRol = (user && user.rol) || 'scout';
  const currentSec = (user && user.seccion) || (isGlobal ? '' : mySec);

  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `
    <div class="box">
      <h3 style="margin-top:0">${isEditing ? 'Editar integrante' : 'Registrar integrante'}</h3>
      <p style="margin:0 0 10px;font-size:13px;color:var(--mut)">${isEditing ? 'Actualiza su correo, sección o datos de perfil.' : 'El nuevo usuario entrará por primera vez con su correo y CUM.'}</p>
      
      <div style="display:flex;flex-direction:column;gap:10px">
        <div>
          <label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px">Nombre completo</label>
          <input type="text" id="nu_nombre" placeholder="Ej. Juan Pérez García" value="${esc(user ? user.nombre : '')}">
        </div>
        <div>
          <label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px">Correo electrónico</label>
          <input type="email" id="nu_email" placeholder="ejemplo@gmail.com" value="${esc(user ? user.email : '')}">
        </div>
        <div>
          <label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px">CUM (Clave Única de Membresía)</label>
          <input type="text" id="nu_cum" placeholder="${isEditing && user.hasCum ? 'Dejar en blanco para mantener CUM actual' : 'Ej. MIC0000000'}">
        </div>
        <div>
          <label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px">Fecha de nacimiento</label>
          <input type="date" id="nu_nac" value="${esc(user ? user.fecha_nac : '')}">
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <div style="flex:1;min-width:140px">
            <label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px">Fecha de ingreso al grupo</label>
            <input type="date" id="nu_ing" value="${esc(user ? (user.ingreso || '') : '')}">
          </div>
          <div style="flex:1;min-width:140px">
            <label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px">Vencimiento de membresía</label>
            <input type="date" id="nu_ven" value="${esc(user ? (user.vence || '') : '')}">
          </div>
        </div>
        <div>
          <label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px">Sección</label>
          <select id="nu_sec">
            <option value=""${!currentSec ? ' selected' : ''}>Automática por fecha de nacimiento</option>
            <option value="Manada"${currentSec === 'Manada' ? ' selected' : ''}>Manada</option>
            <option value="Tropa"${currentSec === 'Tropa' ? ' selected' : ''}>Tropa</option>
            <option value="Comunidad"${currentSec === 'Comunidad' ? ' selected' : ''}>Comunidad</option>
            <option value="Clan"${currentSec === 'Clan' ? ' selected' : ''}>Clan</option>
          </select>
        </div>
        ${isGlobal ? `
          <div>
            <label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px">Rol</label>
            <select id="nu_rol">
              <option value="scout"${currentRol === 'scout' ? ' selected' : ''}>Scout / Joven</option>
              <option value="scouter"${currentRol === 'scouter' ? ' selected' : ''}>Scouter / Adulto</option>
            </select>
          </div>
          <div id="div_asig" style="display:${currentRol === 'scouter' ? 'block' : 'none'}">
            <label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px">Secciones asignadas (para Scouter)</label>
            <input type="text" id="nu_asignados" placeholder="Ej. Tropa o Manada,Tropa o *" value="${esc(user && user.asignados ? user.asignados.join(',') : '')}">
          </div>
        ` : ''}
      </div>

      <div class="acts">
        <button class="btn sec" id="btnUserCancel">Cancelar</button>
        <button class="btn" id="btnUserSave">${isEditing ? 'Guardar cambios' : 'Guardar integrante'}</button>
      </div>
      ${isEditing && isGlobal ? `
        <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--bd);display:flex;flex-direction:column;gap:8px">
          <button class="btn sec" id="btnToggleStatus" style="font-size:13px;color:${user.rol === 'inactivo' ? '#15803d;border-color:#15803d' : '#d97706;border-color:#d97706'}">
            ${user.rol === 'inactivo' ? '▶️ Reactivar integrante' : '⏸️ Desactivar integrante'}
          </button>
          <button class="btn sec" id="btnDeleteUser" style="font-size:13px;color:#b91c1c;border-color:#b91c1c">
            🗑️ Eliminar usuario definitivamente
          </button>
        </div>
      ` : ''}
    </div>
  `;
  document.body.appendChild(m);

  if (isEditing && isGlobal) {
    const btnToggle = $('#btnToggleStatus', m);
    if (btnToggle) {
      btnToggle.onclick = async () => {
        const next = user.rol === 'inactivo' ? 'scout' : 'inactivo';
        btnToggle.disabled = true;
        try {
          await API.setUserStatus({ email: user.email, nombre: user.nombre }, next);
          m.remove();
          toast(next === 'inactivo' ? 'Integrante desactivado' : 'Integrante reactivado ✓');
          loadScouts(true);
        } catch (err) {
          toast('Error: ' + err.message, 4000);
          btnToggle.disabled = false;
        }
      };
    }
    const btnDel = $('#btnDeleteUser', m);
    if (btnDel) {
      btnDel.onclick = async () => {
        if (!confirm(`¿Eliminar definitivamente a "${user.nombre}" del sistema? Esta acción no se puede deshacer.`)) return;
        btnDel.disabled = true;
        try {
          await API.deleteUser({ email: user.email, nombre: user.nombre });
          m.remove();
          toast('Usuario eliminado correctamente ✓');
          loadScouts(true);
        } catch (err) {
          toast('Error: ' + err.message, 4000);
          btnDel.disabled = false;
        }
      };
    }
  }

  if (isGlobal) {
    const rolSelect = $('#nu_rol', m);
    if (rolSelect) {
      rolSelect.onchange = () => {
        const isScouter = rolSelect.value === 'scouter';
        $('#div_asig', m).style.display = isScouter ? 'block' : 'none';
      };
    }
  }

  $('#btnUserCancel', m).onclick = () => m.remove();
  $('#btnUserSave', m).onclick = async () => {
    const nombre = $('#nu_nombre', m).value.trim();
    const email = $('#nu_email', m).value.trim().toLowerCase();
    const cum = $('#nu_cum', m).value.trim().toUpperCase();
    const fecha_nac = $('#nu_nac', m).value;
    const ingreso = $('#nu_ing', m).value;
    const vence = $('#nu_ven', m).value;
    const rol = isGlobal ? ($('#nu_rol', m) ? $('#nu_rol', m).value : 'scout') : (user ? user.rol : 'scout');
    const seccion = $('#nu_sec', m) ? $('#nu_sec', m).value : '';
    const asignados = isGlobal && rol === 'scouter' && $('#nu_asignados', m) ? $('#nu_asignados', m).value.trim() : '';

    if (!nombre) { toast('Escribe el nombre completo'); return; }
    if (rol === 'scout' && !cum && (!user || !user.hasCum)) { toast('El CUM es obligatorio para los scouts'); return; }

    const btnSave = $('#btnUserSave', m);
    btnSave.disabled = true;
    btnSave.textContent = 'Guardando…';

    try {
      await API.addUser({
        email,
        old_email: user ? user.email : '',
        nombre,
        cum,
        fecha_nac,
        ingreso,
        vence,
        rol,
        seccion,
        asignados
      });
      m.remove();
      toast(isEditing ? 'Integrante actualizado correctamente ✓' : 'Integrante registrado correctamente ✓', 3000);
      S.scouts = [];   // la lista guardada ya no vale: se vuelve a leer del servidor para que el formulario muestre lo recién guardado
      viewScouter();
    } catch (err) {
      toast('Error al guardar: ' + err.message, 4000);
      btnSave.disabled = false;
      btnSave.textContent = isEditing ? 'Guardar cambios' : 'Guardar integrante';
    }
  };
}
async function viewScoutRecords(email, nombre, seccion = null) {
  const scout = (S.scouts || []).find(s => (s.email && s.email === email) || s.nombre === nombre);
  const sec = seccion || (scout && scout.seccion) || '';
  app().className = 'wide';
  app().innerHTML = `<button class="back" id="bk">← Mis integrantes</button><h2>${esc(nombre)}</h2><div class="panel" id="rl">Cargando…</div><div id="playera-sc"></div>`;
  $('#bk').onclick = viewScouter;
  try {
    const recs = (await API.scoutRecords(email, sec)).sort((a, b) => b.updated - a.updated);
    $('#rl').innerHTML = colsHtml(recs, 'Sin registros.', sec);
    if (typeof playeraHtml === 'function' && sec) API.secGet(sec).then(rs => { const el = $('#playera-sc'), g = plyGanadas(rs, email); if (el) { el.innerHTML = playeraHtml(sec, g, 'Playera de insignias de ' + nombre); playeraBind(el.firstElementChild, sec, g); } }).catch(() => {});
    $('#rl').onclick = e => {
      const b = e.target.closest('[data-open]');
      if (b) {
        S.back = () => viewScoutRecords(email, nombre, sec);
        openEditor(recs.find(r => r.id === b.dataset.open), true, email, nombre, sec);
      }
    };
  } catch (e) { $('#rl').textContent = 'Error: ' + e.message; }
}

// Scouter: copiar un acta o ciclo a otros scouts
async function copyDialog() {
  const rec = S.rec;
  const list = (S.scouts || await API.scouts()).filter(s => s.email !== S.owner);
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="box"><h3 style="margin-top:0">Copiar a otros scouts</h3>
    <p style="margin:0 0 6px;color:var(--mut)">“${esc(rec.title)}” se añadirá a su lista como “Compartida por ${esc(me().nombre)}”.</p>
    ${list.length ? list.map(s => `<label class="chk"><input type="checkbox" value="${esc(s.email)}"><span>${esc(s.nombre)}<br><small style="color:var(--mut)">${esc(s.seccion)}</small></span></label>`).join('') : '<p>No hay otros scouts asignados.</p>'}
    <div class="acts"><button class="btn sec" id="mc">Cancelar</button><button class="btn" id="mo"${list.length ? '' : ' disabled'}>Copiar</button></div></div>`;
  document.body.appendChild(m);
  $('#mc', m).onclick = () => m.remove();
  $('#mo', m).onclick = async () => {
    const targets = [...m.querySelectorAll('input:checked')].map(i => i.value);
    if (!targets.length) { toast('Elige al menos un scout'); return; }
    $('#mo', m).disabled = true;
    try { const n = await API.copyRecord(S.owner, rec, targets, me().nombre, S.ownerName); m.remove(); toast(`Copiada a ${n} scout(s) ✓`, 3000); }
    catch (err) { toast('No se pudo copiar: ' + err.message, 3500); $('#mo', m).disabled = false; }
  };
}

// ---------------- EDITOR ----------------
function openEditor(rec, ro, owner, ownerName, seccion = null, isNew = false) {
  const isApproved = rec.status === 'approved';
  const isScout = me() && me().rol === 'scout';
  const historico = isScout && owner === me().email && esHistorico(rec, me());
  const effectiveRo = ro || (isScout && isApproved) || historico;
  S.rec = rec; S.ro = effectiveRo; S.owner = owner; S.ownerName = ownerName; S.seccion = seccion; S.pdfUrl = null;
  if (!ro) S.back = viewHome;
  // el joven edita su propio registro: grupo, provincia, sección y órgano único quedan fijos según su cuenta
  if (!effectiveRo && isScout && owner === me().email && applyFixed(rec, me())) scheduleSave();
  if (!effectiveRo && rec.type === 'ciclo' && !periodoErr(rec.data.pIni, rec.data.pFin) && rec.title !== tituloCiclo(rec.data)) { rec.title = tituloCiclo(rec.data); scheduleSave(); }   // el nombre del ciclo sale de su periodo
  S.isNew = isNew; S.snap = snapOf(rec); S.title0 = rec.title;
  drawEditor();
}

// ---- botón "Atrás": no deja registros vacíos y pregunta si hay información sin confirmar ----
const snapOf = r => JSON.stringify({ title: r.title, data: r.data, photos: r.photos || [] });
// quita vacíos para comparar el contenido real que escribió el joven
function canon(v) {
  if (Array.isArray(v)) { const a = v.map(canon).filter(x => x !== undefined); return a.length ? a : undefined; }
  if (v && typeof v === 'object') {
    const o = {}; Object.keys(v).sort().forEach(k => { const c = canon(v[k]); if (c !== undefined) o[k] = c; });
    return Object.keys(o).length ? o : undefined;
  }
  if (typeof v === 'string') return v.trim() === '' ? undefined : v.trim();
  return v === false || v == null ? undefined : v;
}
function isPristine(rec) {
  if ((rec.photos || []).length || rec.title !== S.title0) return false;
  const base = { type: rec.type, data: newData(rec.type, me()) };
  applyFixed(base, me());
  return JSON.stringify(canon({ ...rec.data, cicloRef: undefined })) === JSON.stringify(canon(base.data));
}
function askSave(isNew) {
  return new Promise(res => {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<div class="box"><h3 style="margin-top:0">${isNew ? '¿Guardar este registro?' : '¿Guardar los cambios?'}</h3>
      <p style="margin:0 0 6px;color:var(--mut)">${isNew ? 'Escribiste información y aún no lo has guardado.' : 'Hiciste cambios en este registro.'}</p>
      <div class="acts" style="flex-wrap:wrap"><button class="btn sec" id="ms">Seguir editando</button>
        <button class="btn sec" id="md" style="color:#b91c1c;border-color:#b91c1c">${isNew ? 'Descartar' : 'Descartar cambios'}</button>
        <button class="btn" id="mg">Guardar</button></div></div>`;
    document.body.appendChild(m);
    const done = v => { m.remove(); res(v); };
    $('#ms', m).onclick = () => done('stay'); $('#md', m).onclick = () => done('discard'); $('#mg', m).onclick = () => done('save');
  });
}
async function goBack() {
  const rec = S.rec;
  if (!rec || S.ro || !me() || me().rol !== 'scout' || S.owner !== me().email) return S.back();
  clearTimeout(S.saveT);
  const finish = () => { S.rec = null; S.back(); };
  if (isPristine(rec) && (!rec.status || rec.status === 'draft')) {
    rec.deleted = true; rec.data = {}; rec.photos = [];
    await API.saveRecord(rec); scheduleSync(); return finish();
  }
  if (!S.isNew && snapOf(rec) === S.snap) { await API.saveRecord(rec); return finish(); }
  const r = await askSave(S.isNew);
  if (r === 'stay') return;
  if (r === 'save') { await API.saveRecord(rec); scheduleSync(); return finish(); }
  if (S.isNew) { rec.deleted = true; rec.data = {}; rec.photos = []; }
  else { const o = JSON.parse(S.snap); Object.assign(rec, { title: o.title, data: o.data, photos: o.photos }); }
  await API.saveRecord(rec); scheduleSync(); finish();
}

function drawEditor() {
  const { rec, ro } = S, F = FORMS[rec.type];
  const isScouter = me() && me().rol === 'scouter';
  app().className = '';
  const y = window.scrollY;
  app().onclick = null;
  app().innerHTML = `
    <button class="back" id="bk">← ${isScouter ? 'Volver' : 'Mis registros'}</button>
    ${!isScouter && esHistorico(rec, me()) ? `<div class="hint" style="background:#f1f5f9;border-color:#cbd5e1;color:#334155"><b>📚 Histórico de ${esc(rec.sec)}</b>. Lo hiciste cuando estabas en esa sección; se conserva tal cual y es de solo lectura.</div>` : ''}
    ${rec.status === 'approved' ? `<div class="hint" style="background:#dcfce7;border-color:#86efac;color:#166534"><b>✅ Formato validado por el Scouter</b>. Queda protegido contra modificaciones del joven.</div>` : (rec.status === 'submitted' ? `<div class="hint" style="background:#fef3c7;border-color:#fde68a;color:#92400e"><b>⏳ Enviado a revisión</b>. Tu scouter lo validará próximamente.</div>` : '')}
    ${isScouter ? `<div class="hint">Vista del scouter. Integrante: <b>${esc(S.ownerName)}</b></div>` : ''}
    <div class="panel">
      <label class="lbl">${esc(F.label)} — nombre del registro</label>
      <input type="text" class="title-input" id="rt" value="${esc(rec.title)}"${ro || rec.type === 'ciclo' ? ' disabled' : ''}>${rec.type === 'ciclo' && !ro ? '<small style="display:block;color:var(--mut);margin-top:4px">El nombre del ciclo se toma del periodo que eliges abajo.</small>' : ''}
      <div class="status" id="st">${ro ? '' : 'Guardado'}</div>
    </div>
    <div class="panel" id="form">${renderForm(rec.type, rec.data, ro)}</div>
    <div class="panel"><h3 class="sec-title" style="margin-top:0">Fotos</h3><div id="photos"></div>
      ${ro ? '' : `<label class="btn ghost" style="cursor:pointer">+ Añadir foto<input type="file" id="pf" accept="image/*" multiple hidden></label>`}</div>
    <a class="pdflink" id="pdflink" style="display:none" target="_blank"></a>
    <div class="bar">
      <button class="btn sec" id="bk2">Atrás</button>
      ${!ro ? '<button class="btn sec" id="del" style="color:#b91c1c;border-color:#b91c1c">Borrar</button>' : ''}
      ${!isScouter && !ro ? `<button class="btn sec" id="subm">${rec.status === 'submitted' ? '✓ En revisión' : '📤 Solicitar validación'}</button>` : ''}
      ${isScouter && rec.status !== 'approved' ? '<button class="btn sec" id="val" style="color:#15803d;border-color:#15803d">✅ Validar formato</button>' : ''}
      ${isScouter && rec.status === 'approved' ? '<button class="btn sec" id="unval" style="color:#d97706;border-color:#d97706">🔓 Desbloquear</button>' : ''}
      ${isScouter ? '<button class="btn sec" id="scdel" style="color:#b91c1c;border-color:#b91c1c">Borrar</button>' : ''}
      ${isScouter && (rec.type === 'acta' || rec.type === 'ciclo') ? '<button class="btn sec" id="cp">Copiar a…</button>' : ''}
      <button class="btn" id="pdf">📄 Imprimir / PDF</button>
    </div>`;
  $('#bk').onclick = $('#bk2').onclick = goBack;
  $('#pdf').onclick = doPdf;
  if ($('#cp')) $('#cp').onclick = copyDialog;
  if ($('#subm')) $('#subm').onclick = () => {
    if (S.rec.status !== 'submitted') {   // un ciclo incompleto no se envía: el scouter no puede completarlo por el joven
      const falta = faltantesEnvio(S.rec);
      if (falta.length) return toast('Para solicitar la validación de tu ciclo falta: ' + falta.join('; ') + '.', 6000);
    }
    S.rec.status = S.rec.status === 'submitted' ? 'draft' : 'submitted';
    scheduleSave(); drawEditor();
    toast(S.rec.status === 'submitted' ? 'Solicitud de validación enviada al Scouter' : 'Guardado como borrador');
  };
  if ($('#val')) $('#val').onclick = async () => {
    if (!confirm('¿Validar este formato? Quedará protegido contra modificaciones del joven.')) return;
    const btn = $('#val');
    btn.disabled = true; btn.textContent = 'Validando…';
    try {
      S.rec.status = 'approved';
      S.rec.updated = Date.now();
      if (S.owner && S.owner !== me().email) {
        await API.updateScoutRecord(S.owner, S.rec, S.seccion);
      } else {
        await API.saveRecord(S.rec);
        await API.sync();
      }
      toast('Formato validado y protegido ✓');
      drawEditor();
    } catch (err) {
      toast('Error al validar: ' + err.message, 4000);
      btn.disabled = false; btn.textContent = '✅ Validar formato';
    }
  };
  if ($('#unval')) $('#unval').onclick = async () => {
    if (!confirm('¿Desbloquear este formato para permitir que el joven lo edite?')) return;
    const btn = $('#unval');
    btn.disabled = true; btn.textContent = 'Desbloqueando…';
    try {
      S.rec.status = 'draft';
      S.rec.updated = Date.now();
      if (S.owner && S.owner !== me().email) {
        await API.updateScoutRecord(S.owner, S.rec, S.seccion);
      } else {
        await API.saveRecord(S.rec);
        await API.sync();
      }
      toast('Formato desbloqueado para edición');
      drawEditor();
    } catch (err) {
      toast('Error al desbloquear: ' + err.message, 4000);
      btn.disabled = false; btn.textContent = '🔓 Desbloquear';
    }
  };
  if ($('#scdel')) $('#scdel').onclick = async () => {
    if (!confirm('¿Borrar este registro? Esta acción no se puede deshacer.')) return;
    const btn = $('#scdel');
    btn.disabled = true;
    try {
      if (S.owner && S.owner !== me().email) {
        await API.deleteScoutRecord(S.owner, S.rec.id, S.seccion);
      } else {
        S.rec.deleted = true;
        await API.saveRecord(S.rec);
        await API.sync();
      }
      toast('Registro eliminado');
      S.back();
    } catch (err) {
      toast('Error al borrar: ' + err.message, 4000);
      btn.disabled = false;
    }
  };
  if (!ro) {
    if (S.rec.type !== 'ciclo') $('#rt').oninput = e => { S.rec.title = e.target.value; scheduleSave(); };
    $('#del').onclick = deleteRec;
    $('#pf').onchange = addPhotos;
  }
  $('#form').oninput = $('#form').onchange = onField;
  $('#form').onclick = onFormClick;
  $('#photos').onclick = onPhotoClick;
  $('#photos').oninput = $('#photos').onchange = onPhotoField;
  updateTotals(); drawPhotos();
  window.scrollTo(0, y);
}

function updateTotals() {
  const t = $('#totals'); if (!t || S.rec.type !== 'ciclo') return;
  const c = cicloTotals(S.rec.data);
  t.innerHTML = `<span>En el local (ordinarias): ${c.local}</span><span>Fuera del local: ${c.fuera}</span><span>Total: ${c.total}</span>`;
}

// Listas de mes y año (mesSelHtml): arman 'AAAA-MM' en su campo oculto y avisan del cambio
document.addEventListener('change', e => {
  const s = e.target.closest && e.target.closest('.mes-sel select'); if (!s) return;
  const box = s.closest('.mes-sel'), h = box.querySelector('input[type=hidden]'), sm = box.querySelector('[data-mes=m]'), sy = box.querySelector('[data-mes=y]');
  if (sm.value && !sy.value) sy.value = String(new Date().getFullYear());   // con solo el mes elegido se toma el año en curso
  h.value = sm.value && sy.value ? sy.value + '-' + String(sm.value).padStart(2, '0') : '';
  h.dispatchEvent(new Event('input', { bubbles: true })); h.dispatchEvent(new Event('change', { bubbles: true }));
});

document.addEventListener('change', e => {
  const s = e.target.closest && e.target.closest('.cuat-sel select'); if (!s) return;
  const box = s.closest('.cuat-sel'), h = box.querySelector('input[type=hidden]'), sc = box.querySelector('[data-cuat=c]'), sy = box.querySelector('[data-cuat=y]');
  if (sc.value && !sy.value) sy.value = String(new Date().getFullYear());   // con solo el ciclo elegido se toma el año en curso
  if (!sc.value || !sy.value) return;   // hasta que no estén los dos no hay periodo
  h.value = sy.value + '-' + String(sc.value).padStart(2, '0');
  h.dispatchEvent(new Event('input', { bubbles: true })); h.dispatchEvent(new Event('change', { bubbles: true }));
});
// Cuadros de texto que crecen conforme se escribe (todos los <textarea>; los de una línea llevan class="ag" y no aceptan Enter).
// Así en el celular se ve el texto completo y no solo las últimas palabras.
function agAjusta(el) {
  if (!el || el.tagName !== 'TEXTAREA' || el.offsetParent === null) return;   // los ocultos (dentro de un <details> cerrado) se ajustan al mostrarse
  el.style.height = 'auto';
  el.style.height = (el.scrollHeight + el.offsetHeight - el.clientHeight) + 'px';
}
let agPend = false;
function agTodos() {   // en dos pasos (primero escribir, luego leer) para no forzar el cálculo de la página una vez por cada cuadro
  agPend = false;
  const v = [...document.querySelectorAll('textarea')].filter(el => el.offsetParent !== null);
  v.forEach(el => { el.style.height = 'auto'; });
  const h = v.map(el => el.scrollHeight + el.offsetHeight - el.clientHeight);
  v.forEach((el, i) => { el.style.height = h[i] + 'px'; });
}
function agProgramar() { if (!agPend) { agPend = true; requestAnimationFrame(agTodos); } }
document.addEventListener('input', e => agAjusta(e.target));
document.addEventListener('focusin', e => agAjusta(e.target));
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.una) e.preventDefault(); });
document.addEventListener('toggle', agProgramar, true);
window.addEventListener('resize', agProgramar);
new MutationObserver(agProgramar).observe(document.documentElement, { childList: true, subtree: true });



function onField(e) {
  const el = e.target, p = el.dataset.path; if (!p || S.ro) return;
  if (p === 'cuat') {   // ciclo de programa: el periodo y el nombre salen del cuatrimestre elegido
    const d = S.rec.data; d.pIni = el.value; d.pFin = mesMas(el.value, 3); derivarPeriodo(d); S.rec.title = tituloCiclo(d); delete d.cuat;
    scheduleSave(); return drawEditor();
  }
  setPath(S.rec.data, p, el.type === 'checkbox' ? el.checked : el.value);
  if (p === 'nombre' && el.value.trim()) {
    const inputTitle = $('#rt');
    if (inputTitle && (!S.rec.title || S.rec.title.startsWith(FORMS[S.rec.type].label))) {
      S.rec.title = el.value.trim();
      inputTitle.value = S.rec.title;
    }
  }
  const n4 = /^(r\d_\d+)_[icap]$/.exec(p);   // Clan: el nivel que se imprime es el más alto que respondió
  if (n4) {
    const d = S.rec.data, has = s => String(d[n4[1] + '_' + s] || '').trim() !== '';
    const niv = has('p') ? 'Comparto' : has('a') ? 'Aplico' : has('c') ? 'Conozco' : has('i') ? 'Identifico' : '';
    d[n4[1]] = niv;
    const box = el.closest('.fld'), nota = box && box.querySelector('.nivel-imp');
    if (nota) nota.innerHTML = niv ? `Nivel que se imprime: <b>${esc(niv)}</b> (el más alto que has respondido)` : '';
  }
  updateTotals(); scheduleSave();
  if (/senderos\.\d+\.sendero$/.test(p)) drawPhotos();
  if (p === 'organo') drawEditor();   // muestra u oculta "nombre de patrulla / equipo"
  if (/^actividades\.\d+\.tipo$/.test(p) && S.rec.type === 'ciclo') drawEditor();   // el campamento pide hasta qué día dura
}

function onFormClick(e) {
  if (S.ro) return;
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.eje) {
    const cur = getPath(S.rec.data, t.dataset.eje), n = +t.dataset.n;
    setPath(S.rec.data, t.dataset.eje, cur === n ? '' : n);
    t.parentElement.querySelectorAll('.eje-btn').forEach(b => b.classList.toggle('on', +b.dataset.n === (cur === n ? 0 : n)));
    scheduleSave();
  } else if (t.dataset.plan) {
    const d = S.rec.data, p = d.plan || {};
    if (t.dataset.plan === 'eje' && p.eje && p.eje !== t.dataset.v && ((p.sel || []).length || (p.esp || []).length)
        && !confirm('Al cambiar de eje se borra lo que ya elegiste en este plan. ¿Continuar?')) return;
    let x;
    if (t.dataset.plan === 'add') {
      const box = t.closest('[data-otro]');
      x = { texto: box.querySelector('.otro-t').value, n: +box.querySelector('.otro-n').value };
    }
    const msg = planClick(d, t.dataset.plan, t.dataset.v, x);
    if (msg) return toast(msg);
    t.closest('.plan').outerHTML = renderPlan(d, 'plan', false);
    scheduleSave();
  } else if (t.dataset.ods) {
    let arr = getPath(S.rec.data, t.dataset.ods); if (!Array.isArray(arr)) arr = [];
    const n = +t.dataset.n; arr = arr.includes(n) ? arr.filter(x => x !== n) : [...arr, n].sort((a, b) => a - b);
    setPath(S.rec.data, t.dataset.ods, arr); t.classList.toggle('on'); scheduleSave();
  } else if (t.dataset.add) {
    let arr = getPath(S.rec.data, t.dataset.add); if (!Array.isArray(arr)) { arr = []; setPath(S.rec.data, t.dataset.add, arr); }
    if (S.rec.type === 'ciclo' && t.dataset.add === 'actividades') while (arr.length < CICLO_FILAS) arr.push({});   // los primeros renglones ya se muestran: la nueva va después
    arr.push(S.rec.type === 'caminata' && t.dataset.add === 'senderos' ? { sendero: senderoPorDefecto(S.rec.data) } : {});
    scheduleSave(); drawEditor();
  } else if (t.dataset.del) {
    if (!confirm('¿Quitar este elemento?')) return;
    getPath(S.rec.data, t.dataset.del).splice(+t.dataset.i, 1); scheduleSave(); drawEditor();
  }
}

// ---- guardado ----
function setStatus(txt, ok) { const s = $('#st'); if (s) { s.textContent = txt; s.className = 'status' + (ok ? ' ok' : ''); } }
function scheduleSave() {
  setStatus('Guardando…');
  clearTimeout(S.saveT);
  S.saveT = setTimeout(async () => {
    await API.saveRecord(S.rec);
    setStatus(API.isDemo() ? 'Guardado en este dispositivo' : 'Guardado · pendiente de respaldo', true);
    scheduleSync();
  }, 600);
}
function scheduleSync() {
  if (API.isDemo()) return;
  clearTimeout(S.syncT);
  S.syncT = setTimeout(async () => {
    try { await API.sync(); setStatus('Respaldado en Drive ✓', true); }
    catch (e) { setStatus('Sin conexión: se respaldará al reconectar'); }
  }, 2500);
}
async function flush() { clearTimeout(S.saveT); if (S.rec && !S.ro) await API.saveRecord(S.rec); }
window.addEventListener('online', () => { if (me() && !API.isDemo()) API.sync().catch(() => {}); });
window.addEventListener('pagehide', () => { if (S.rec && !S.ro) API.saveRecord(S.rec); });

async function deleteRec() {
  if (!confirm('¿Borrar este registro? No se puede deshacer.')) return;
  clearTimeout(S.saveT);
  S.rec.deleted = true; S.rec.data = {}; S.rec.photos = [];
  await API.saveRecord(S.rec); scheduleSync(); S.rec = null; viewHome();
}

// ---- fotos ----
async function resizeImage(file, max = 1280) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const sc = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.72);
  } finally { URL.revokeObjectURL(url); }
}
async function addPhotos(e) {
  const files = [...e.target.files]; e.target.value = '';
  for (const f of files) {
    try {
      const dataUrl = await resizeImage(f), id = uid('p');
      await API.putPhoto(S.owner, id, dataUrl);
      S.rec.photos = S.rec.photos || []; S.rec.photos.push({ id, caption: '', ref: '' });
    } catch (err) { toast('No se pudo leer una de las fotos'); }
  }
  scheduleSave(); drawPhotos();
}
async function drawPhotos() {
  const box = $('#photos'); if (!box) return;
  const refs = (FORMS[S.rec.type].photoRefs || (() => []))(S.rec.data);
  const ph = S.rec.photos || [];
  box.innerHTML = ph.length ? `<div class="photos">${ph.map((p, i) => `
    <div class="ph"><img data-pid="${p.id}" alt="foto">
      ${refs.length ? `<select data-pi="${i}" data-pk="ref"${S.ro ? ' disabled' : ''}><option value="">Foto general</option>${refs.map(r => `<option${r === p.ref ? ' selected' : ''}>${esc(r)}</option>`).join('')}</select>` : ''}
      <input type="text" placeholder="Descripción de la foto" value="${esc(p.caption)}" data-pi="${i}" data-pk="caption"${S.ro ? ' disabled' : ''}>
      ${S.ro ? '' : `<button class="link-del" data-pdel="${i}">Quitar foto</button>`}</div>`).join('')}</div>`
    : '<p style="color:var(--mut);margin:0">Sin fotos. Puedes añadir fotos relacionadas con lo que escribiste; saldrán en una hoja aparte al imprimir.</p>';
  box.querySelectorAll('img[data-pid]').forEach(async im => { const u = await API.getPhoto(S.owner, im.dataset.pid); if (u) im.src = u; });
}
function onPhotoField(e) {
  const el = e.target; if (el.dataset.pi === undefined || S.ro) return;
  S.rec.photos[+el.dataset.pi][el.dataset.pk] = el.value; scheduleSave();
}
function onPhotoClick(e) {
  const b = e.target.closest('[data-pdel]'); if (!b || S.ro) return;
  if (!confirm('¿Quitar esta foto?')) return;
  S.rec.photos.splice(+b.dataset.pdel, 1); scheduleSave(); drawPhotos();
}

// ---- PDF ----
async function doPdf() {
  const btn = $('#pdf'); btn.disabled = true; btn.textContent = 'Generando…';
  try {
    await flush();
    const bytes = await PDFGen.build(S.rec, { nombre: S.ownerName, email: S.owner }, id => API.getPhoto(S.owner, id));
    try {
      await API.uploadPdf(S.owner, S.rec, bytes);
      toast('PDF oficial guardado en Drive y descargado ✓');
    } catch (errPdf) {
      console.warn('No se pudo subir PDF a Drive:', errPdf);
      toast('PDF listo');
    }
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const name = (FORMS[S.rec.type].label + ' ' + S.ownerName + '.pdf').replace(/[^\w\- .áéíóúñÁÉÍÓÚÑ]/g, '_');
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    const l = $('#pdflink'); l.href = url; l.textContent = 'Abrir PDF generado'; l.style.display = 'block';
  } catch (e) { alert('No se pudo generar el PDF:\n' + e.message); }
  finally { btn.disabled = false; btn.textContent = '📄 Imprimir / PDF'; }
}

// ---------------- MÓDULOS DE ADMINISTRADOR Y SCOUTER ----------------

// 1. CALENDARIO: se llena solo con los programas de cada sección (fecha, hora de inicio, tipo, lugar y eje temático). El scouter ve las 4 secciones; el joven, la suya.
const CAL_SECS = ['Manada', 'Tropa', 'Comunidad', 'Clan'];
// Columnas del calendario del scouter: las 4 secciones, "Grupo" = Scouters y Dirigentes (consejo de grupo, juntas de scouters...) y "Provincia" (fechas que marca la provincia/estado).
// Las dos últimas las agrega un administrador y las ven todos los scouters.
const CAL_COLS = [...CAL_SECS, 'Grupo', 'Provincia'];
const calMeta = x => x === 'Grupo' ? { color: '#5b21b6', nombre: 'Scouters y Dirigentes' } : x === 'Provincia' ? { color: '#0f766e', nombre: 'Provincia' } : CATALOGO[x];
const CAL_GRUPO_COL = { bg: '#ede9fe', c: '#5b21b6', bd: '#c4b5fd' };
const CAL_PROV_COL = { bg: '#ccfbf1', c: '#0f766e', bd: '#5eead4' };
const CAL_ORD_COL = { bg: '#f8fafc', c: '#64748b', bd: '#e2e8f0' };
const calEsGP = x => x === 'Grupo' || x === 'Provincia';
// Columnas a las que va una actividad de un administrador: las que marcó (secciones y/o Scouters y Dirigentes); sin marcas (actividades anteriores) = solo Scouters y Dirigentes
const calColsDe = e => { const l = (Array.isArray(e.secs) ? e.secs : []).filter(x => CAL_SECS.includes(x) || x === 'Grupo'); return l.length ? l : ['Grupo']; };
const calPuedeSec = sec => { const u = me(); return !!u && u.rol === 'scouter' && !!API.secEscribe(u, sec); };
// De dónde sale el periodo de un ciclo a partir de su id ('_2027-ENE' o '_2027-ENE-B' -> { ini:'2027-01', fin:'2027-04' })
const calPerDeCid = cid => { const m = /^_?(\d{4})-([A-Z]{3})/.exec(String(cid || '')), i = m ? MESES_ABR.indexOf(m[2]) : -1; if (i < 0) return null; const ini = m[1] + '-' + String(i + 1).padStart(2, '0'); return { ini, fin: mesMas(ini, 3) }; };
// Salida de la sección (sirve para ver qué secciones coinciden un día): campamento o salida del programa, y campamento, excursión o cine del ciclo
const calFuera = e => e.k === 'ord' ? false : e.k === 'ciclo' ? ['Campamento', 'Excursión', 'Salida al cine'].includes(e.tipo) : ['Campamento', 'Salida'].includes(e.tipo);
// Une lo que llega de calPublico (programas, actividades de Scouters/Provincia y calendario del ciclo de cada sección) en filas por día:
// las actividades del ciclo se reparten por los días que cubren; si la sección ya hizo un programa ese día, el programa manda; los sábados del ciclo aprobado sin actividad son «Actividad ordinaria».
// extra = [{sec, cid, per}]: ciclos aprobados de los que se sabe el periodo aunque no tengan actividades.
function calPrep(raw, extra) {
  const progs = raw.filter(e => !e.k && e.fecha && !calEsGP(e.sec)), tieneProg = (sec, f) => progs.some(p => p.sec === sec && p.fecha === f);
  const out = [], ciclos = new Map();
  (extra || []).forEach(x => ciclos.set(x.sec + '|' + x.cid, { sec: x.sec, cid: x.cid, per: x.per, items: [] }));
  raw.forEach(e => {
    if (!e.fecha) return;
    if (e.k === 'ciclo') {
      if (e.estado === 'aprobado') { const k = e.sec + '|' + e.cid; if (!ciclos.has(k)) ciclos.set(k, { sec: e.sec, cid: e.cid, per: calPerDeCid(e.cid), items: [] }); ciclos.get(k).items.push({ f: e.fecha, ff: e.ff }); }
      calDiasDe({ f: e.fecha, ff: e.ff }).forEach(d => { if (!tieneProg(e.sec, d)) out.push({ ...e, fecha: d, f0: e.fecha, cont: d !== e.fecha }); });
    } else if (e.sec === 'Grupo' && e.cat !== 'prov') calColsDe(e).forEach(c => out.push({ ...e, sec: c, gev: true }));   // una actividad del administrador se ve en cada columna marcada
    else out.push(e.sec === 'Grupo' && e.cat === 'prov' ? { ...e, sec: 'Provincia' } : e);
  });
  const gDia = new Set(out.filter(e => e.gev).map(e => e.sec + '|' + e.fecha));   // si la sección tiene una actividad de grupo ese día no se marca «Actividad ordinaria»
  ciclos.forEach(c => { if (c.per) calOrdinarias(c.items, c.per).forEach(f => { if (!tieneProg(c.sec, f) && !gDia.has(c.sec + '|' + f)) out.push({ sec: c.sec, id: 'ord|' + c.cid + '|' + f, k: 'ord', fecha: f, tipo: CAL_ORD, cid: c.cid, estado: 'aprobado', hora: '', lugar: '', eje: '', titulo: '' }); }); });
  return out;
}
const calEsAdmin = () => { const u = me(); return !!u && u.rol === 'scouter' && ((u.asignados || []).indexOf('*') > -1 || u.email === 'mic2.uruapan@scouts.org.mx' || u.email === 'admin.me.gp2.uruapan@gmail.com'); };
const calDeSesion = (sec, r) => { const d = r.data || {}; return { sec, id: r.id, fecha: d.fecha || '', hora: d.hora || '', tipo: d.tipo || 'Reunión', lugar: d.lugar || '', eje: (d.prog && d.prog.eje) || '', estado: (r.asis && r.asis.estado) || 'borrador' }; };
const calTipoCol = t => t === 'Salida' || t === 'Campamento' ? { bg: '#ffedd5', c: '#9a3412', bd: '#fdba74' } : t === 'Servicio' ? { bg: '#f3e8ff', c: '#6b21a8', bd: '#d8b4fe' } : t === 'Otro' ? { bg: '#e0f2fe', c: '#0369a1', bd: '#7dd3fc' } : { bg: '#f0fdf4', c: '#166534', bd: '#86efac' };
const calMesDe = e => Number(e.fecha.slice(5, 7));
const calDiaTxt = f => { const t = new Date(f + 'T12:00:00').toLocaleDateString('es-MX', { weekday: 'long' }); return t.charAt(0).toUpperCase() + t.slice(1); };

// Estado de la vista: año y meses elegidos (por defecto, el año del próximo programa y sus meses con programas)
function calInicia(eventos) {
  const hoy = isoLocal(new Date()), prox = eventos.map(e => e.fecha).filter(f => f >= hoy).sort()[0];
  if (!S.calAnio) S.calAnio = Number((prox || hoy).slice(0, 4));
  if (!Array.isArray(S.calMeses)) {
    const ms = [...new Set(eventos.filter(e => e.fecha.startsWith(S.calAnio + '-')).map(calMesDe))].sort((x, y) => x - y);
    S.calMeses = ms.length ? ms : [Number(hoy.slice(5, 7))];
  }
  if (!S.calSecs) S.calSecs = { Manada: true, Tropa: true, Comunidad: true, Clan: true, Grupo: true, Provincia: true };
  if (S.calSecs.Grupo === undefined) S.calSecs.Grupo = true;
  if (S.calSecs.Provincia === undefined) S.calSecs.Provincia = true;
}
function calFiltrados(eventos, scouter) {
  const q = (S.calQ || '').toLowerCase().trim();
  return eventos.filter(e => e.fecha.startsWith(S.calAnio + '-') && S.calMeses.includes(calMesDe(e)) && (!scouter || S.calSecs[e.sec])
    && (!q || `${e.fecha} ${sesFechaTxt(e.fecha)} ${e.sec} ${e.tipo} ${e.lugar} ${e.eje} ${e.titulo || ''} ${e.notas || ''}`.toLowerCase().includes(q)))
    .sort((x, y) => x.fecha.localeCompare(y.fecha) || (x.hora || '').localeCompare(y.hora || ''));
}
function calControlesHtml(eventos, scouter) {
  const cuenta = m => eventos.filter((e, i, a) => e.k !== 'ord' && e.fecha.startsWith(S.calAnio + '-') && calMesDe(e) === m && (!scouter || S.calSecs[e.sec]) && (!e.gev || a.findIndex(x => x.gev && x.id === e.id && S.calSecs[x.sec]) === i)).length;
  const todos = MESES_LARGO.every((_, i) => S.calMeses.includes(i + 1));
  return `<div class="panel" style="margin-bottom:12px;padding:12px">
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:10px">
      <input type="text" id="calSearchInput" placeholder="🔍 Buscar por fecha, lugar, tipo o eje..." value="${esc(S.calQ || '')}" style="flex:1;min-width:220px;padding:7px 12px;font-size:13px;border:1px solid var(--bd);border-radius:6px">
      <span style="white-space:nowrap"><button class="btn sec" data-cal-anio="-1" style="padding:3px 10px;min-height:0">‹</button> <b id="cal-anio" style="display:inline-block;min-width:48px;text-align:center">${S.calAnio}</b> <button class="btn sec" data-cal-anio="1" style="padding:3px 10px;min-height:0">›</button></span>
      <div style="display:flex;gap:6px"><button class="btn ${todos ? '' : 'sec'}" data-cal-todo="1" style="padding:5px 10px;font-size:12px;border-radius:6px">${todos ? '✓ Todo el año' : 'Todo el año'}</button><button class="btn sec" data-cal-nada="1" style="padding:5px 10px;font-size:12px;border-radius:6px">Limpiar</button></div></div>
    <div style="display:flex;gap:4px;overflow-x:auto;padding-bottom:6px;-webkit-overflow-scrolling:touch;align-items:center">
      <span style="font-size:12px;font-weight:700;margin-right:4px">Meses:</span>
      ${MESES_LARGO.map((m, i) => { const on = S.calMeses.includes(i + 1), n = cuenta(i + 1); return `<button class="btn ${on ? '' : 'sec'}" data-cal-mes="${i + 1}" style="padding:3px 9px;font-size:12px;border-radius:12px;white-space:nowrap;${on ? 'background:var(--p);color:#fff' : 'color:var(--mut)'}">${on ? '✓ ' : ''}${m}${n ? ` <small>(${n})</small>` : ''}</button>`; }).join('')}</div>
    ${scouter ? `<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;border-top:1px solid var(--bd);padding-top:8px;margin-top:6px"><span style="font-size:12px;font-weight:700">Secciones:</span>
      ${CAL_COLS.map(x => `<label style="display:flex;align-items:center;gap:4px;font-size:12px;cursor:pointer"><input type="checkbox" data-cal-sec="${x}"${S.calSecs[x] ? ' checked' : ''}><span style="background:${calMeta(x).color};color:${x === 'Manada' ? '#422006' : '#fff'};padding:2px 8px;border-radius:4px;font-weight:700">${x === 'Grupo' ? 'Scouters y Dirigentes' : x}</span></label>`).join('')}
      <small style="color:var(--mut)">Los programas en borrador y las actividades del ciclo aún sin aprobar (punteado) se ven atenuados.</small></div>` : ''}</div>`;
}
const CAL_TH = 'padding:8px 10px;font-size:12px;font-weight:700;border:1px solid #cbd5e1;';
function calTablaHtml(eventos, scouter) {
  const evs = calFiltrados(eventos, scouter), td = 'padding:7px 9px;border:1px solid #cbd5e1;font-size:12px;vertical-align:middle;';
  if (!evs.length) return '<div class="panel"><p class="empty" style="margin:0">No hay programas en los meses o filtros seleccionados.</p></div>';
  if (!scouter) {
    const hoy = isoLocal(new Date());
    return `<div style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden"><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;text-align:left;min-width:520px">
      <thead><tr style="background:#f8fafc"><th style="${CAL_TH}">Fecha</th><th style="${CAL_TH}">Hora de inicio</th><th style="${CAL_TH}">Tipo</th><th style="${CAL_TH}">Lugar</th><th style="${CAL_TH}">Eje temático</th></tr></thead><tbody>
      ${evs.map((e, i) => { const ci = e.k === 'ciclo', od = e.k === 'ord', k = od ? CAL_ORD_COL : ci ? calTipoCol(CAL_A_SES[e.tipo] || 'Otro') : calTipoCol(e.tipo), pas = e.fecha < hoy;
        return `<tr style="background:${i % 2 ? '#fcfcfd' : '#fff'};${pas ? 'opacity:.6' : ''}"><td style="${td}font-weight:700">${esc(sesFechaTxt(e.fecha))}</td><td style="${td}">${esc(e.hora || '—')}</td><td style="${td}"><span class="badge" style="background:${k.bg};color:${k.c}">${ci ? esc((CAL_ICO[e.tipo] || '') + ' ' + e.tipo) : esc(e.tipo)}${ci && e.cont ? ' (continúa)' : ''}</span></td><td style="${td}">${esc(e.lugar || (ci && e.titulo) || (od ? 'Local scout' : '—'))}</td><td style="${td}">${esc(e.eje || '—')}</td></tr>`; }).join('')}
      </tbody></table></div></div>`;
  }
  const cols = CAL_COLS.filter(x => S.calSecs[x]), fechas = [...new Set(evs.map(e => e.fecha))];
  const dup = []; evs.forEach(e => { if (!e.k && !e.gev && !calEsGP(e.sec) && evs.filter(o => !o.k && !o.gev && o.sec === e.sec && o.fecha === e.fecha).length > 1 && !dup.some(d => d.sec === e.sec && d.fecha === e.fecha)) dup.push(e); });
  const celda = es => !es.length ? `<td style="${td}background:#fff;color:#94a3b8;text-align:center">-</td>` : `<td style="${td}line-height:1.35">${es.map(e => {
    const g = calEsGP(e.sec) || !!e.gev, ci = e.k === 'ciclo', od = e.k === 'ord', k = g ? (e.sec === 'Provincia' ? CAL_PROV_COL : CAL_GRUPO_COL) : od ? CAL_ORD_COL : ci ? calTipoCol(CAL_A_SES[e.tipo] || 'Otro') : calTipoCol(e.tipo);
    const bor = (!g && !ci && !od && e.estado === 'borrador') || (ci && e.estado !== 'aprobado'), ed = g && calEsAdmin(), edc = (od || (ci && e.estado === 'aprobado')) && calPuedeSec(e.sec);
    const attr = ed ? ` data-cal-grupo="${esc(e.id)}" title="Toca para editar"` : edc ? (od ? ` data-cal-ord="${esc(e.fecha)}" data-cid="${esc(e.cid)}" data-sec="${esc(e.sec)}" title="Toca para planear una actividad este día"` : ` data-cal-ciclo="${esc(e.id)}" data-cid="${esc(e.cid)}" data-sec="${esc(e.sec)}" title="Toca para cambiar la fecha, editar o quitar"`) : '';
    const cuerpo = g ? `<b>${esc(e.hora || '')}${e.hora ? ' · ' : ''}${esc(e.titulo)}</b>${e.lugar ? ' · ' + esc(e.lugar) : ''}${e.notas ? `<br><small>${esc(e.notas)}</small>` : ''}`
      : od ? '<small>Actividad ordinaria · local</small>'
      : ci ? `<b>${esc((CAL_ICO[e.tipo] || '') + ' ' + e.tipo)}</b>${e.titulo ? ' – ' + esc(e.titulo) : ''}${e.ff && e.ff > e.f0 ? `<br><small>${e.cont ? '(continúa) ' : ''}${esc(calRangoTxt({ f: e.f0, ff: e.ff }))}</small>` : ''}${e.estado !== 'aprobado' ? ` <small>(${esc(CAL_EST[e.estado] || e.estado)})</small>` : ''}`
      : `<b>${esc(e.hora || '')}${e.hora ? ' · ' : ''}${esc(e.tipo)}</b>${e.lugar ? ' · ' + esc(e.lugar) : ''}${e.eje ? `<br><small>Eje: ${esc(e.eje)}</small>` : ''}${bor ? ' <small>(borrador)</small>' : ''}${es.filter(x => !x.k).length > 1 ? ' <b style="color:#b45309">⚠ repetido</b>' : ''}`;
    return `<div data-cal-ev="${esc(e.sec)}"${attr} style="background:${k.bg};color:${k.c};border:1px ${bor ? 'dashed' : 'solid'} ${k.bd};border-radius:5px;padding:${od ? '1px 6px' : '3px 6px'};margin:2px 0;${bor ? 'opacity:.5;' : ''}${ed || edc ? 'cursor:pointer;' : ''}">${cuerpo}</div>`; }).join('')}</td>`;
  return `${dup.length ? `<div class="hint" style="background:#fef3c7;color:#92400e;margin-bottom:8px">⚠ <b>Programas repetidos el mismo día:</b> ${dup.map(e => `${esc(e.sec)} (${esc(sesFechaTxt(e.fecha))})`).join(' · ')}. Revisa si uno sobra.</div>` : ''}
    <div style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden"><div style="overflow-x:auto;-webkit-overflow-scrolling:touch;max-height:75vh"><table style="width:100%;border-collapse:collapse;text-align:left;min-width:${300 + cols.length * 170}px">
      <thead style="position:sticky;top:0;z-index:2"><tr><th style="${CAL_TH}background:#f8fafc;text-align:center;width:70px">Mes</th><th style="${CAL_TH}background:#f8fafc;text-align:center;width:85px">Día</th><th style="${CAL_TH}background:#f8fafc;text-align:center;width:45px">FEC</th>
        ${cols.map(x => `<th style="${CAL_TH}background:${calMeta(x).color};color:${x === 'Manada' ? '#422006' : '#fff'};min-width:160px">${esc(calMeta(x).nombre || x)}</th>`).join('')}</tr></thead><tbody>
      ${fechas.map((f, i) => { const nF = CAL_SECS.filter(x => evs.some(e => e.sec === x && e.fecha === f && calFuera(e))).length, camp = nF >= 2;
        return `<tr style="background:${camp ? '#fffbeb' : i % 2 ? '#fcfcfd' : '#fff'}"><td style="${td}font-weight:700;text-align:center;background:#f8fafc">${esc(MESES_LARGO[Number(f.slice(5, 7)) - 1].toUpperCase())}</td><td style="${td}text-align:center">${esc(calDiaTxt(f))}</td><td style="${td}font-size:13px;font-weight:800;color:var(--p);text-align:center;background:#f1f5f9" ${nF === 4 ? 'title="Las 4 secciones coinciden este día"' : ''}>${Number(f.slice(8, 10))}${nF === 4 ? ' ⭐' : ''}</td>
        ${cols.map(x => celda(evs.filter(e => e.sec === x && e.fecha === f))).join('')}</tr>`; }).join('')}
      </tbody></table></div></div>`;
}
// Última vista del calendario del scouter (año, meses y secciones): se recuerda en este dispositivo
const calVistaKey = () => 'bs_calvista_' + ((me() || {}).email || '');
function calGuardaVista() { try { localStorage.setItem(calVistaKey(), JSON.stringify({ y: S.calAnio, m: S.calMeses, s: S.calSecs })); } catch (e) {} }
function calCargaVista() {
  try {
    const v = JSON.parse(localStorage.getItem(calVistaKey()) || 'null');
    if (v && Number.isInteger(v.y) && Array.isArray(v.m) && v.m.some(x => Number.isInteger(x) && x >= 1 && x <= 12)) {
      S.calAnio = v.y; S.calMeses = v.m.filter(x => Number.isInteger(x) && x >= 1 && x <= 12);
      if (v.s && typeof v.s === 'object') { S.calSecs = S.calSecs || {}; CAL_COLS.forEach(k => { if (typeof v.s[k] === 'boolean') S.calSecs[k] = v.s[k]; }); }
      return;
    }
  } catch (e) {}
  S.calAnio = null; S.calMeses = null;
}
// Imprimir / PDF: solo la tabla (con un título), en horizontal tamaño carta; el CSS 'body.imp-cal' esconde el resto
function calImprimir() {
  const t = document.querySelector('.cal-imp-tit');
  if (t) { const todos = MESES_LARGO.every((_, i) => S.calMeses.includes(i + 1)); t.textContent = `Calendario de actividades ${S.calAnio}${todos ? '' : ' · ' + S.calMeses.map(m => MESES_LARGO[m - 1]).join(', ')} · Grupo 2 Paricutín, Uruapan`; }
  const st = document.createElement('style'); st.textContent = '@page{size:letter landscape;margin:8mm}'; document.head.appendChild(st);
  document.body.classList.add('imp-cal');
  const fin = () => { document.body.classList.remove('imp-cal'); st.remove(); window.removeEventListener('afterprint', fin); };
  window.addEventListener('afterprint', fin); window.print();
}
// Dibuja controles y tabla dentro de 'el'; los botones redibujan y el buscador solo cambia la tabla
function calPintar(el, eventos, scouter, aviso) {
  calInicia(eventos);
  el.innerHTML = `${aviso || ''}${calControlesHtml(eventos, scouter)}<div class="cal-imp-tit"></div><div id="cal-tabla">${calTablaHtml(eventos, scouter)}</div>`;
  const re = () => { calPintar(el, eventos, scouter, aviso); if (scouter) calGuardaVista(); }, on = (sel, fn) => el.querySelectorAll(sel).forEach(b => { b.onclick = () => fn(b); });
  const q = $('#calSearchInput'); if (q) q.oninput = e => { S.calQ = e.target.value; $('#cal-tabla').innerHTML = calTablaHtml(eventos, scouter); };
  on('[data-cal-mes]', b => { const m = Number(b.dataset.calMes), i = S.calMeses.indexOf(m); if (i > -1) S.calMeses.splice(i, 1); else { S.calMeses.push(m); S.calMeses.sort((x, y) => x - y); } re(); });
  on('[data-cal-anio]', b => { S.calAnio += Number(b.dataset.calAnio); S.calMeses = null; re(); });
  on('[data-cal-todo]', () => { S.calMeses = MESES_LARGO.map((_, i) => i + 1); re(); });
  on('[data-cal-nada]', () => { S.calMeses = []; re(); });
  el.querySelectorAll('[data-cal-sec]').forEach(c => { c.onchange = () => { S.calSecs[c.dataset.calSec] = c.checked; re(); }; });
}
// Calendario de Provincia 2027 (Michoacán), tomado de la lámina oficial: [inicio, fin, actividad, lugar]. Sin fecha definida (no se cargan): Reunión de clanes (mayo), Punta de flecha comunidad (julio), Punta de flecha tropa (agosto), Carrera (septiembre, sujeta a disponibilidad) y Campamento de provincia (octubre, por definir).
const PROV_2027 = [['2027-01-30', '2027-01-31', 'Foros de provincia', 'Uruapan'], ['2027-02-13', '', 'COP'], ['2027-02-21', '', 'Desfile y latas, renovación de la promesa'], ['2027-02-27', '2027-02-28', 'Curso formación posterior Fantasía creativa'],
  ['2027-03-06', '', 'Actividad por el 8 M'], ['2027-04-02', '2027-04-04', 'Punta de Flecha de Clan'], ['2027-04-17', '2027-04-18', 'Curso de inducción en línea'], ['2027-05-16', '', 'COP'], ['2027-05-29', '', 'Reunión de la peña de la paz'],
  ['2027-06-12', '2027-06-13', 'Descubriendo scout del mundo'], ['2027-06-26', '', 'Michoacán Polonia'], ['2027-07-11', '', 'Carrera de botargas (gpo. 11)'], ['2027-08-15', '', 'COP'], ['2027-08-28', '2027-08-29', 'Curso formación posterior'],
  ['2027-09-12', '', 'Lotería viviente (gpo. 4 M)'], ['2027-09-18', '', 'Kermesse y Reunión de Gilwell'], ['2027-10-02', '', 'Piel de Sherekhan'], ['2027-10-10', '', 'Día rover'], ['2027-10-15', '2027-10-17', 'Jota-Joti Michoacán Polonia'],
  ['2027-11-27', '', 'COP'], ['2027-11-28', '', 'Asambleas de provincia'], ['2027-12-04', '', 'Festejo Insignias Finales'], ['2027-12-11', '', 'Cierre de administración']];
// Una fecha de Provincia por cada día (un evento de varios días ocupa cada uno); el id es fijo, así que volver a cargarlo no duplica nada.
const calProvLista = () => PROV_2027.flatMap(([a, b, titulo, lugar]) => calDiasDe({ f: a, ff: b }).map((f, i, d) => ({ id: 'evt_prov27_' + f.replace(/-/g, ''), data: { titulo, fecha: f, hora: '', lugar: lugar || '', notas: d.length > 1 ? 'Día ' + (i + 1) + ' de ' + d.length : '', cat: 'prov' } })));
async function calCargaProv(hecho) {
  const lista = calProvLista();
  if (!confirm(`Se cargarán ${lista.length} fechas del Calendario de Provincia 2027 en las 4 secciones. Si ya las cargaste antes, se actualizan (no se duplican) y las que hayas eliminado vuelven a aparecer. ¿Continuar?`)) return;
  let hechos = 0, fallas = 0;
  const cola = lista.slice(), obrero = async () => { while (cola.length) { const r = cola.shift(); try { const x = await API.grupoEvento('put', { id: r.id, type: 'evento', data: r.data }); if (x.fallas.length) fallas++; } catch (e) { fallas++; } toast(`Cargando calendario de Provincia… ${++hechos}/${lista.length}`, 1500); } };
  await Promise.all([obrero(), obrero(), obrero()]);
  S.calForzar = { y: 2027, m: 1 };
  toast(fallas ? `Se cargó con ${fallas} fecha(s) con fallas. Vuelve a pulsar el botón para completarlas.` : `Calendario de Provincia 2027 cargado ✓ (${lista.length} fechas)`, fallas ? 6000 : 3500);
  hecho();
}

// Alta, edición y baja de una actividad del grupo con las secciones involucradas, o de una fecha de Provincia (solo administradores). Se comparte con los scouters de las 4 secciones.
function calGrupoDialog(ev, hecho, cat) {
  const SUG = ['Consejo de grupo', 'Junta de scouters Manada', 'Junta de scouters Tropa', 'Junta de scouters Comunidad', 'Junta de scouters Clan', 'Junta de Comité de Grupo', 'Capacitación de scouters', 'Actividad de servicio', 'Campamento de grupo', 'Festejo de grupo', 'Campamento provincial', 'Consejo de provincia'];
  const m = document.createElement('div'), esProv = ev ? (ev.cat === 'prov' || ev.sec === 'Provincia') : cat === 'prov', marcadas = ev && !esProv ? calColsDe(ev) : [...CAL_SECS, 'Grupo']; m.className = 'modal';
  m.innerHTML = `<div class="box"><h3 style="margin-top:0">${ev ? 'Editar' : 'Nueva'} ${esProv ? 'fecha de Provincia' : 'actividad del grupo'}</h3>
    <p style="margin:0 0 8px;font-size:13px;color:var(--mut)">Marca las secciones involucradas: la actividad aparece en el calendario de cada una (los scouters de las 4 secciones la ven). La fecha puede ser de cualquier ciclo. Los jóvenes no la ven. Las fechas de Provincia no obligan al grupo: sirven para tenerlas claras al planear el ciclo.</p>
    <label class="lbl">Tipo</label><select id="cg-c"><option value=""${esProv ? '' : ' selected'}>Actividad del grupo (secciones y/o scouters)</option><option value="prov"${esProv ? ' selected' : ''}>Provincia / Estado</option></select>
    <div id="cg-secs"${esProv ? ' style="display:none"' : ''}><label class="lbl">Secciones involucradas</label>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px"><button type="button" class="btn sec" id="cg-todas" style="padding:3px 10px;min-height:0;font-size:12px">Todo el grupo (4 secciones + scouters)</button><button type="button" class="btn sec" id="cg-ninguna" style="padding:3px 10px;min-height:0;font-size:12px">Quitar todas</button></div>
      ${[...CAL_SECS, 'Grupo'].map(x => `<label class="chk"><input type="checkbox" data-cg-sec="${x}"${marcadas.includes(x) ? ' checked' : ''}> ${x === 'Grupo' ? 'Scouters y Dirigentes' : esc(x)}</label>`).join('')}</div>
    <label class="lbl">Actividad</label><input id="cg-t" list="cg-sug" maxlength="80" placeholder="Ej. Consejo de grupo" value="${esc(ev ? ev.titulo : '')}"><datalist id="cg-sug">${SUG.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    <label class="lbl">Fecha</label><input type="date" id="cg-f" value="${esc(ev ? ev.fecha : '')}">
    <label class="lbl">Hora de inicio</label><input type="time" id="cg-h" value="${esc(ev ? ev.hora : '')}">
    <label class="lbl">Lugar</label><input id="cg-l" maxlength="80" value="${esc(ev ? ev.lugar : '')}">
    <label class="lbl">Notas (opcional)</label><input id="cg-n" maxlength="200" value="${esc(ev ? ev.notas : '')}">
    <div class="acts">${ev ? '<button class="btn sec" id="cg-del" style="color:#b91c1c">Eliminar</button>' : ''}<button class="btn sec" id="cg-x">Cancelar</button><button class="btn" id="cg-ok">Guardar</button></div></div>`;
  document.body.appendChild(m);
  const fin = async (op, rec, f) => {
    const b = $('#cg-ok', m); if (b) b.disabled = true;
    try {
      const r = await API.grupoEvento(op, rec);
      m.remove(); if (f) S.calForzar = { y: Number(f.slice(0, 4)), m: Number(f.slice(5, 7)) };
      toast(r.fallas.length ? `Guardada, pero no se pudo en: ${r.fallas.join(', ')}. Vuelve a guardarla.` : (op === 'del' ? 'Actividad eliminada ✓' : 'Actividad guardada ✓'), r.fallas.length ? 5000 : 2500);
      hecho();
    } catch (e) { toast(e.message, 4000); if (b) b.disabled = false; }
  };
  $('#cg-x', m).onclick = () => m.remove();
  const sc = () => [...m.querySelectorAll('[data-cg-sec]')];
  $('#cg-c', m).onchange = e => { $('#cg-secs', m).style.display = e.target.value === 'prov' ? 'none' : ''; };
  $('#cg-todas', m).onclick = () => sc().forEach(x => { x.checked = true; });
  $('#cg-ninguna', m).onclick = () => sc().forEach(x => { x.checked = false; });
  $('#cg-ok', m).onclick = () => {
    const titulo = $('#cg-t', m).value.trim(), fecha = $('#cg-f', m).value;
    if (!titulo) return toast('Escribe el nombre de la actividad');
    if (!fecha) return toast('Elige la fecha');
    const cat = $('#cg-c', m).value, secs = cat === 'prov' ? [] : sc().filter(x => x.checked).map(x => x.dataset.cgSec);
    if (cat !== 'prov' && !secs.length) return toast('Marca al menos una sección o Scouters y Dirigentes');
    fin('put', { id: ev ? ev.id : 'evt_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type: 'evento', data: { titulo, fecha, hora: $('#cg-h', m).value, lugar: $('#cg-l', m).value.trim(), notas: $('#cg-n', m).value.trim(), cat, secs } }, fecha);
  };
  const d = $('#cg-del', m); if (d) d.onclick = () => { if (confirm('¿Eliminar esta actividad de los calendarios de todas las secciones involucradas?')) fin('del', { id: ev.id, data: {} }, null); };
}
async function viewCalendario() {
  setHeader(); app().className = 'wide';
  const f = S.calForzar; S.calForzar = null;   // tras guardar una actividad de Scouters y Dirigentes se abre su mes
  if (f) { S.calAnio = f.y; if (Array.isArray(S.calMeses) && !S.calMeses.includes(f.m)) S.calMeses.push(f.m); } else calCargaVista();
  app().innerHTML = `${scouterTabBar('calendario')}
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
      <div><h2 style="margin:0">Calendario de actividades</h2><small style="color:var(--mut)">Se llena solo con los programas de cada sección: fecha, hora de inicio, tipo, lugar y eje temático.</small></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${calEsAdmin() ? '<button class="btn" id="btnGrupoEv" style="padding:7px 12px;font-size:13px">➕ Actividad del grupo / secciones</button><button class="btn" id="btnProvEv" style="padding:7px 12px;font-size:13px;background:#0f766e;border-color:#0f766e">🔷 Fecha de Provincia</button><button class="btn sec" id="btnProvCarga" style="padding:7px 12px;font-size:13px">📥 Cargar calendario de Provincia 2027</button>' : ''}<button class="btn sec" id="btnExportCal" style="padding:7px 12px;font-size:13px">📥 Imprimir / PDF</button></div></div>
    <div id="cal-main"><p class="empty">Cargando el calendario…</p></div>`;
  bindTabBarEvents();
  $('#btnExportCal').onclick = calImprimir;
  const nb = $('#btnGrupoEv'); if (nb) nb.onclick = () => calGrupoDialog(null, viewCalendario);
  const np = $('#btnProvEv'); if (np) np.onclick = () => calGrupoDialog(null, viewCalendario, 'prov');
  const nc = $('#btnProvCarga'); if (nc) nc.onclick = () => calCargaProv(viewCalendario);
  // los periodos de los ciclos aprobados de las secciones que este scouter edita se piden al mismo tiempo (así se ven sus sábados ordinarios aunque el ciclo aún no tenga actividades)
  const extra = [], pExtra = Promise.all(CAL_SECS.filter(calPuedeSec).map(async sec => { try { calVigentes(await API.secGet(sec)).forEach(v => { if (v.per) extra.push({ sec, cid: v.suf, per: v.per }); }); } catch (e) {} }));
  let r;
  try { r = await API.calPublico(); } catch (e) { const el = $('#cal-main'); if (el) el.innerHTML = `<p class="empty">No se pudo cargar el calendario: ${esc(e.message)}</p>`; return; }
  await pExtra;
  const el = $('#cal-main'); if (!el) return;
  const raw = r.eventos.filter(e => e.fecha).map(e => e.sec === 'Grupo' && e.cat === 'prov' ? { ...e, sec: 'Provincia' } : e), evs = calPrep(raw, extra);
  el.onclick = ev => {
    const g = ev.target.closest('[data-cal-grupo]'); if (g && calEsAdmin()) return calGrupoDialog(evs.find(x => x.id === g.dataset.calGrupo), viewCalendario);
    const c = ev.target.closest('[data-cal-ciclo]'), o = ev.target.closest('[data-cal-ord]');
    if (c) { const e = evs.find(x => x.id === c.dataset.calCiclo); if (e) calCicloEditar({ sec: c.dataset.sec, cid: c.dataset.cid, itemId: String(e.id).split('|')[2], fecha: e.f0 }, raw); }
    else if (o) calCicloEditar({ sec: o.dataset.sec, cid: o.dataset.cid, itemId: '', fecha: o.dataset.calOrd }, raw);
  };
  calPintar(el, evs, true, r.fallas && r.fallas.length ? `<div class="hint" style="background:#fee2e2;color:#991b1b;margin-bottom:8px">⚠ No se pudo leer el calendario de: <b>${esc(r.fallas.join(', '))}</b>. Se muestran las demás secciones.${r.motivos ? `<br><small>${r.fallas.map(s => esc(s + ': ' + (r.motivos[s] || ''))).join(' · ')}</small>` : ''}</div>` : '');
}
// Mover, editar, quitar o agregar una actividad del calendario del ciclo ya aprobado (desde el Calendario general). Los ajustes se guardan en 'calciclo_<ciclo>' y no vuelven a pasar por la Mesa.
// o = { sec, cid, itemId ('' = actividad nueva ese día), fecha }; raw = eventos de calPublico (para mostrar qué hay ese día en otras secciones, Provincia y Grupo)
async function calCicloEditar(o, raw) {
  const { sec, cid } = o;
  let recs; try { recs = await API.secGet(sec); } catch (e) { return toast('No se pudo leer el calendario de ' + sec + ': ' + e.message, 5000); }
  const v = calVigentes(recs).find(x => x.suf === cid);
  if (!v) return toast('No se encontró el ciclo aprobado de ' + sec + '. Recarga el calendario.', 4500);
  const item = o.itemId ? v.items.find(i => String(i.id || i.f) === o.itemId) : null;
  if (o.itemId && !item) { toast('Esa actividad ya cambió: se recargó el calendario.', 4500); return viewCalendario(); }
  const guardar = async (lista, f) => {
    const ex = recs.find(x => x.id === 'calciclo' + cid && !x.deleted);
    try {
      const j = await API.secPut(sec, { id: 'calciclo' + cid, type: 'calciclo', status: 'open', data: { periodo: v.per, items: calOrdenar(lista) }, baseUpdated: ex ? ex.updated : 0 }, CID);
      if (j.locked) return toast(`${j.by} está editando este ciclo en este momento.`, 4500);
      if (j.conflict) { toast('Otro scouter cambió el calendario de este ciclo: se recargó. Vuelve a intentarlo.', 5000); return viewCalendario(); }
      S.calForzar = { y: +f.slice(0, 4), m: +f.slice(5, 7) };
      toast('Calendario actualizado ✓ (las otras secciones lo ven en unos 5 min)', 4000); viewCalendario();
    } catch (e) { toast(e.message, 5000); }
  };
  const cruce = calCruce(raw, sec), f0 = item ? item.f : o.fecha;
  calItemDialog({ item, fecha: o.fecha, per: v.per, info: calDiaInfo(f0, cruce),
    onSave: n => guardar(item ? v.items.map(i => i === item ? n : i) : [...v.items, n], n.f),
    onDel: () => guardar(v.items.filter(i => i !== item), item.f) });
}

// 2. PROGRAMA SEMANAL
// 3. CICLOS DE PROGRAMA CONSOLIDADOS (ADMINISTRADOR)
function viewCiclosConsolidados() {
  setHeader(); app().className = 'wide';
  const u = me();
  
  const sections = [
    { name: 'Manada', label: '🐺 Manada Roca de la Paz', color: '#f6c418', enf: 'Cuidado del Entorno, Integración y Adelanto de Sección', dur: 'Mayo - Agosto 2026', totalAct: 14, outAct: 3 },
    { name: 'Tropa', label: '⚜️ Tropa Leones', color: '#17833c', enf: 'Técnica de Campismo, Sistema de Patrullas y Progresión', dur: 'Mayo - Agosto 2026', totalAct: 16, outAct: 4 },
    { name: 'Comunidad', label: '🧭 Comunidad Tanapeni Jurendan', color: '#1f5a95', enf: 'Proyectos de Servicio Comunitario y Senderos de Vida', dur: 'Mayo - Agosto 2026', totalAct: 15, outAct: 5 },
    { name: 'Clan', label: '🏕️ Clan Barón de Humbolt', color: '#de211f', enf: 'Liderazgo Rover, Horquilla y Proyectos de Servicio', dur: 'Mayo - Agosto 2026', totalAct: 12, outAct: 4 }
  ];

  app().innerHTML = `
    ${scouterTabBar('ciclos')}
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
      <div>
        <h2 style="margin:0">Ciclos de Programa Consolidados</h2>
        <small style="color:var(--mut)">Seguimiento de planeación cuatrimestral por sección</small>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px">
      ${sections.map(s => `
        <div class="panel" style="margin:0;border-top:4px solid ${s.color};display:flex;flex-direction:column;justify-content:space-between">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <h3 style="margin:0;font-size:16px;color:${s.color}">${s.label}</h3>
              <span class="badge" style="background:#dcfce7;color:#166534">Activo</span>
            </div>
            <p style="font-size:13px;margin:0 0 8px;color:var(--mut)"><b>Periodo:</b> ${s.dur}</p>
            <div style="background:var(--bg);padding:8px 10px;border-radius:6px;font-size:13px;margin-bottom:10px">
              <b>Énfasis educativo:</b><br>${s.enf}
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:12px;font-size:12px">
              <div style="background:#fff;border:1px solid var(--bd);padding:6px;border-radius:6px;text-align:center">
                <div style="font-size:18px;font-weight:700;color:var(--p)">${s.totalAct}</div>
                <div style="color:var(--mut)">Actividades totales</div>
              </div>
              <div style="background:#fff;border:1px solid var(--bd);padding:6px;border-radius:6px;text-align:center">
                <div style="font-size:18px;font-weight:700;color:#9a3412">${s.outAct}</div>
                <div style="color:var(--mut)">Salidas / Campamentos</div>
              </div>
            </div>
          </div>
          <div style="display:flex;gap:6px">
            <button class="btn sec" style="flex:1;padding:6px 8px;font-size:12px" onclick="viewCalendario()">📅 Ver en Calendario</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  bindTabBarEvents();
}

// 4. INFORMES MENSUALES: js/informe.js
// ---------------- CONSOLIDACIÓN DE CICLOS (scouter) ----------------
// Reúne los planes de ciclo de los integrantes de la sección en un listado agregado (lo más votado primero, sin copias repetidas)
// para que el scouter arme el ciclo final. El ciclo final propuesto se guarda en el Drive de la sección (API.secGet/secPut, Fase 1) y se puede
// "Enviar a la Mesa de integración" (estado de sección: Borrador -> Enviado). El ciclo oficial con versiones es la Fase 2.
const normTxt = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
// Identifica esta pestaña para el bloqueo de edición (dos pestañas del mismo scouter también se bloquean entre sí)
const CID = Math.random().toString(36).slice(2) + Date.now().toString(36);
const consFinal = () => (S.cons && S.cons.fin ? [...S.cons.fin] : []);
const consCalDe = d => (d && d.data && Array.isArray(d.data.calendario)) ? d.data.calendario : null;   // calendario de la sección guardado en el ciclo (null = aún no se arma)
const consGuardar = (sec, a) => { const c = S.cons; c.fin = a; clearTimeout(c.t); c.t = setTimeout(() => { c.t = null; consPersist(); }, 500); };
const consTop = m => [...m.entries()].map(([k, o]) => ({ k, ...o })).sort((a, b) => b.v - a.v || String(a.nombre).localeCompare(String(b.nombre)));

const consFecha = ms => new Date(ms).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function consEstadoHtml(c) {
  const d = c.doc;
  if (c.saving) return 'Guardando…';
  if (c.err) return `<span style="color:#b91c1c">⚠ ${esc(c.err)}</span>`;
  if (!d) return 'Aún no se ha guardado en el Drive de la sección.';
  if (d.status === 'sent') {
    const rv = d.review || { req: [], votos: {} }, ya = rv.req.filter(q => rv.votos[q.email]).map(q => q.nombre), faltan = rv.req.filter(q => !rv.votos[q.email]).map(q => q.nombre);
    return `<b style="color:#92400e">📨 En revisión de la Mesa de integración</b> · enviado el ${consFecha(d.sentAt)} por ${esc(d.sentBy || d.by)}.${ya.length ? ` <b style="color:#166534">Ya aprobaron: ${esc(ya.join(', '))}.</b>` : ''} Aprobaciones: <b>${1 + ya.length} de ${rv.need || rv.req.length + 1}</b> necesarias${rv.n > 2 ? ` (mayoría de ${rv.n} scouters)` : ''}. Pueden aprobar: <b>${esc(faltan.join(', ') || '—')}</b>.`;
  }
  if (d.status === 'approved') return `<b style="color:#166534">✅ Aprobado: es la versión ${d.version} del ciclo oficial</b> (${consFecha(d.approvedAt)}). Para cambiarlo, crea la versión ${d.version + 1}.`;
  return `Borrador guardado en el Drive de la sección${d.version ? ` (será la versión ${d.version + 1})` : ''} · ${consFecha(d.updated)} por ${esc(d.by)}`;
}
// Lista (solo lectura) de un ciclo final guardado: eje, actividades o caminos, especialidades y aventura
function cicloFinalLista(sec, fin) {
  const C = CATALOGO[sec], PR = PLAN_REGLA[sec], ej = id => C.ejes.find(e => e.id === id) || {};
  const eje = fin.find(x => x.t === 'eje'), its = fin.filter(x => x.t === 'item'), esp = fin.filter(x => x.t === 'esp'), adv = fin.find(x => x.t === 'adv');
  const li = x => `<li>${x.e ? `<b style="color:${ej(x.e).color}">${esc(ej(x.e).simbolo || '')}</b> ` : ''}${esc(x.l)}${x.d && PR.unidad !== 'act' ? ` <small style="color:var(--mut)">— ${esc(x.d)}</small>` : ''}</li>`;
  return `<div style="margin-top:6px;font-size:14px">
    ${eje ? `<div><b>Eje de énfasis:</b> ${esc(ej(eje.k).simbolo || '')} ${esc(eje.l)}</div>` : ''}
    ${its.length ? `<div style="margin-top:4px"><b>${PR.unidad === 'act' ? 'Actividades' : 'Caminos'} (${its.length}):</b><ol style="margin:2px 0 0 18px;padding:0">${its.map(li).join('')}</ol></div>` : ''}
    ${esp.length ? `<div style="margin-top:4px"><b>Especialidades:</b> ${esc(esp.map(x => x.l).join(' · '))}</div>` : ''}
    ${adv ? `<div style="margin-top:4px"><b>Aventura en la naturaleza:</b> ${esc(adv.l)}</div>` : ''}</div>`;
}
// Un ciclo oficial (última versión aprobada) de una sección con su periodo; conHistoria muestra también las anteriores (scouters y administradores)
const ofPer = of => { const vs = (of && of.data && of.data.versiones) || []; return (vs.length && vs[vs.length - 1].periodo) || (of && of.data && of.data.periodo) || null; };
function cicloOficialHtml(sec, of, conHistoria, conId, compacto) {
  const vs = (of && of.data && of.data.versiones) || []; if (!vs.length) return '';
  const C = CATALOGO[sec], L = vs[vs.length - 1], per = ofPer(of);
  const hist = conHistoria && vs.length > 1 ? `<details style="margin-top:10px"><summary style="cursor:pointer;font-size:13px">Versiones anteriores (${vs.length - 1})</summary>${vs.slice(0, -1).reverse().map(v =>
    `<details style="margin:6px 0 0 12px"><summary style="cursor:pointer;font-size:13px">Versión ${v.v} · ${consFecha(v.at)}</summary>${cicloFinalLista(sec, v.final)}<small style="color:var(--mut)">Aprobaron: ${esc((v.aprobo || []).join(', '))}</small></details>`).join('')}</details>` : '';
  if (compacto) return `<details class="panel ciclo-oficial"${conId ? ' id="ciclo-oficial"' : ''} style="border-top:3px solid ${C.color};padding:8px 14px;margin:6px 0"><summary style="cursor:pointer;font-size:14px;list-style-position:inside">📌 <b>Ciclo oficial${per ? ` · ${esc(periodoTxt(per.ini, per.fin))}` : ''}</b> · versión ${L.v} <small style="color:var(--mut)">· aprobado el ${consFecha(L.at)} · toca para ver</small></summary>
    ${cicloFinalLista(sec, L.final || [])}</details>`;
  return `<div class="panel ciclo-oficial"${conId ? ' id="ciclo-oficial"' : ''} style="border-top:5px solid ${C.color}"><h3 style="margin:0">📌 Ciclo oficial de ${esc(sec)}${per ? ` · ${esc(periodoTxt(per.ini, per.fin))}` : ''} · versión ${L.v}</h3>
    <small style="color:var(--mut)">Aprobado el ${consFecha(L.at)}${conHistoria ? ` · enviado por ${esc(L.envio)}${(L.aprobo || []).length > 1 ? ' · aprobaron: ' + esc(L.aprobo.slice(1).join(', ')) : ''}` : ''}</small>
    ${cicloFinalLista(sec, L.final || [])}${hist}</div>`;
}
// El joven ve los ciclos oficiales vigentes y los próximos (los que ya terminaron no se muestran, salvo que sea el único)
function cicloOficialesJoven(sec, ofs) {
  const hoy = isoLocal(new Date()).slice(0, 7), ini = o => (ofPer(o) || {}).ini || '';
  const l = (ofs || []).filter(o => ((o.data || {}).versiones || []).length).sort((a, b) => ini(a).localeCompare(ini(b)));
  const vig = l.filter(o => !ofPer(o) || ofPer(o).fin >= hoy);
  return (vig.length ? vig : l.slice(-1)).map((o, i) => cicloOficialHtml(sec, o, false, i === 0, true)).join('');
}
// Qué ciclo oficial rige en una fecha (AAAA-MM-DD): el que tiene ese mes en su periodo; si no hay, el más reciente
function ofVigente(ofs, fecha) {
  const mes = (fecha || isoLocal(new Date())).slice(0, 7), l = (ofs || []).filter(o => ((o.data || {}).versiones || []).length);
  return l.find(o => { const p = ofPer(o); return p && p.ini <= mes && mes <= p.fin; })
    || [...l].sort((a, b) => ((ofPer(b) || {}).ini || '').localeCompare((ofPer(a) || {}).ini || ''))[0] || null;
}
const consEstado = () => { const el = $('#cons-estado'); if (el && S.cons) el.innerHTML = consEstadoHtml(S.cons); };
// Guarda el ciclo final en el Drive de la sección. status 'sent' = enviar a la Mesa, 'draft' = retirar el envío o crear una versión nueva; sin status conserva el actual.
// Si otro scouter lo cambió antes (conflict) se carga su versión y no se pisa nada.
async function consPersist(status) {
  const c = S.cons; if (!c) return false;
  if (c.t) { clearTimeout(c.t); c.t = null; }
  while (c.saving) await new Promise(r => setTimeout(r, 80));
  const antes = c.doc && c.doc.status; c.saving = true; consEstado();
  let ok = false;
  try {
    const rec = { id: c.id, type: 'cicloSeccion', status: status || antes || 'draft', data: { final: c.fin, periodo: c.periodo || null, ...(c.cal ? { calendario: c.cal } : {}) }, baseUpdated: c.doc ? c.doc.updated : 0 };
    const j = await API.secPut(c.sec, rec, CID);
    if (j.locked) { c.bloq = { by: j.by }; c.hold = false; c.err = ''; toast(`${j.by} está editando el ciclo en este momento: no se guardó tu cambio.`, 5000); }
    else { c.doc = j.record; c.err = ''; ok = !j.conflict; if (c.doc.status === 'approved') await consOficial(c); }
    if (j.conflict) { c.fin = (j.record.data && j.record.data.final) || []; c.cal = consCalDe(j.record); toast('Otro scouter cambió este ciclo: se cargó su versión.', 4500); }
  } catch (e) { c.err = 'No se pudo guardar: ' + e.message; toast(e.message, 5500); }
  c.saving = false;
  if (S.cons === c && $('#cons-body')) { if (!ok || (c.doc && c.doc.status) !== antes) drawConsol(); else consEstado(); }
  return ok;
}
// Bloqueo de edición: el primer scouter que entra toma el ciclo; los demás lo ven en solo lectura hasta que se libere (o venza a los 60 s).
async function consTomar(c) {
  if (!c.id) { c.bloq = null; c.hold = false; return; }
  try { const L = await API.secLock(c.sec, c.id, CID); c.bloq = L.held ? { by: L.by, until: L.until } : null; c.hold = !L.held; }
  catch (e) { c.bloq = null; c.hold = false; c.err = 'No se pudo verificar el bloqueo de edición: ' + e.message; }
}
async function consSoltar(c) {
  clearInterval(c.hb); c.hb = null;
  if (c.puede && c.hold) { c.hold = false; try { await API.secLock(c.sec, c.id, CID, true); } catch (e) {} }
}
const consOfId = id => 'cicloOficial' + String(id || '').slice(12);
const consPer = r => (r && r.data && r.data.periodo) || null;
const consSig = l => (l || []).map(x => x.id + ':' + x.updated).join('|');
async function consOficial(c) { try { const recs = await API.secGet(c.sec); c.ofs = recs.filter(x => x.type === 'cicloOficial'); c.oficial = c.ofs.find(x => x.id === consOfId(c.id)) || null; } catch (e) {} }
// Trae del Drive los ciclos de la sección y sus ciclos oficiales. soloSiCambia: no pisa lo que el scouter está tocando; devuelve true si algo cambió
async function consRecargar(c, soloSiCambia) {
  const recs = await API.secGet(c.sec), lista = recs.filter(x => x.type === 'cicloSeccion'), ofs = recs.filter(x => x.type === 'cicloOficial');
  if (soloSiCambia && (c.t || c.saving)) return false;
  const d = c.id ? lista.find(x => x.id === c.id) || null : null, of = c.id ? ofs.find(x => x.id === consOfId(c.id)) || null : null;
  const cambio = consSig(lista) !== consSig(c.ciclos) || consSig(ofs) !== consSig(c.ofs);
  if (soloSiCambia && !cambio) return false;
  c.ciclos = lista; c.ofs = ofs; c.doc = d; c.oficial = of; c.fin = (d && d.data && d.data.final) || []; c.cal = consCalDe(d); c.periodo = consPer(d);
  return cambio;
}
// Un scouter de la sección que no envió el ciclo lo aprueba o pide cambios (vuelve a Borrador con su comentario)
async function consRevisar(vote, comment) {
  const c = S.cons; if (!c || c.saving || !c.doc) return;
  c.saving = true; consEstado();
  try {
    const j = await API.secReview(c.sec, { id: c.id, vote, comment, baseUpdated: c.doc.updated });
    c.doc = j.record; c.fin = (c.doc.data && c.doc.data.final) || c.fin; c.cal = consCalDe(c.doc); c.err = '';
    if (j.conflict) toast('El ciclo cambió mientras lo revisabas: se cargó la versión actual.', 4500);
    else toast(vote === 'approve' ? (c.doc.status === 'approved' ? `Ciclo aprobado: ya es la versión ${c.doc.version} del ciclo oficial ✓` : 'Tu aprobación quedó registrada ✓') : 'Pediste cambios: el ciclo regresó a Borrador con tu comentario', 4500);
    await consOficial(c);
  } catch (e) { toast(e.message, 5000); }
  c.saving = false; if (S.cons === c) drawConsol();
}
// Cada 20 s: renueva el bloqueo si es tuyo; si estás en espera, intenta tomarlo; y muestra lo que otro scouter haya guardado, enviado o aprobado
async function consLatido(c) {
  const sigue = () => S.cons === c && !!$('#cons-body');
  if (!sigue()) return consSoltar(c);
  if (c.saving || c.t) return;
  const estabaBloq = !!c.bloq, quien = c.bloq && c.bloq.by;
  await consTomar(c);
  if (!sigue()) return consSoltar(c);
  let cambio = false; try { cambio = await consRecargar(c, true); } catch (e) {}
  if (!sigue()) return;
  if (estabaBloq && !c.bloq) toast('Ya puedes editar el ciclo ✓', 3500);
  else if (!estabaBloq && c.bloq) toast(`${c.bloq.by} tomó la edición del ciclo.`, 4500);
  if (cambio || estabaBloq !== !!c.bloq || (c.bloq && c.bloq.by !== quien)) drawConsol();
}
// ¿Qué le falta al ciclo final para poder enviarse?
function consFaltantes(sec, fin) {
  const PR = PLAN_REGLA[sec], eje = fin.find(x => x.t === 'eje'), its = fin.filter(x => x.t === 'item'), falta = [];
  if (!eje) falta.push('el eje de énfasis');
  const delEje = eje ? its.filter(x => x.e === eje.k).length : 0;
  if (eje && delEje !== PR.eje) falta.push(`${PR.eje} del eje (hay ${delEje})`);
  if (its.length - delEje !== PR.otros) falta.push(`${PR.otros} de otros ejes (hay ${its.length - delEje})`);
  if (fin.filter(x => x.t === 'esp').length < 2) falta.push('al menos 2 especialidades');
  if (!fin.some(x => x.t === 'adv')) falta.push('una aventura');
  return falta;
}

// Cuenta lo que eligió cada integrante: un voto por ciclo. Cuentan los ciclos enviados, validados o copiados por el scouter.
// Lectura de los registros de cada integrante: en paralelo (antes uno por uno, cada uno era un viaje completo al servidor) y con una copia de 90 s
// para que cambiar de ciclo, de sección o activar "incluir borradores" no vuelva a pedirlo todo.
async function consLeerRegistros(miembros, sec, progreso) {
  S.consCache = S.consCache || {};
  const hoy = Date.now(), sal = new Array(miembros.length); let sig = 0, hechos = 0;
  const uno = async () => {
    while (sig < miembros.length) {
      const i = sig++, m = miembros[i], k = sec + '|' + m.email.toLowerCase(), c = S.consCache[k];
      if (c && hoy - c.t < 90000) sal[i] = c.rs;
      else { let rs = []; try { rs = await API.scoutRecords(m.email, sec); } catch (e) {} sal[i] = rs; S.consCache[k] = { t: Date.now(), rs }; }
      hechos++; if (progreso) progreso(hechos, miembros.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, miembros.length) }, uno));
  return sal;
}
async function consolidarCiclos(sec, conBorradores, periodo, pScouts, progreso) {
  const miembros = (await (pScouts || API.scouts())).filter(s => s.email && s.rol !== 'scouter' && s.rol !== 'inactivo' && (s.seccion || '') === sec);
  const ciclos = [], otroLista = []; let otroPeriodo = 0;
  const todos = await consLeerRegistros(miembros, sec, progreso);
  for (let i = 0; i < miembros.length; i++) {
    const m = miembros[i], rs = todos[i];
    const cand = rs.filter(r => r.type === 'ciclo' && !r.deleted && r.data && r.data.seccion === sec && r.data.plan && (r.data.plan.sel || []).length
      && (conBorradores || r.status === 'submitted' || r.status === 'approved' || r.copiedFrom));
    // con periodo elegido: cuentan los ciclos del joven que coinciden con ese periodo y los que no indican periodo
    const enPer = cand.filter(r => !periodo || !mesNum(r.data.pIni) || !mesNum(r.data.pFin) || periodosTraslapan({ ini: r.data.pIni, fin: r.data.pFin }, periodo));
    const c = enPer.sort((a, b) => b.updated - a.updated)[0];
    if (c) ciclos.push({ m, r: c }); else if (cand.length) { otroPeriodo++; const o = cand.sort((a, b) => b.updated - a.updated)[0]; otroLista.push(m.nombre + ' (' + periodoCorto(o.data.pIni, o.data.pFin) + ')'); }
  }
  const R = { miembros: miembros.length, ciclos: ciclos.length, otroPeriodo, otroLista, sinPeriodo: ciclos.filter(c => !mesNum(c.r.data.pIni) || !mesNum(c.r.data.pFin)).length, copiados: ciclos.filter(c => c.r.copiedFrom).length,
    ejes: new Map(), items: new Map(), ideas: new Map(), esp: new Map(), adv: new Map(), ev: new Map(),
    gente: [], sin: miembros.filter(m => !ciclos.some(c => c.m === m)).map(m => m.nombre), cal: [] };   // gente = lo que eligió cada integrante; sin = quienes aún no tienen ciclo; cal = fechas propuestas
  const voto = (map, k, base, quien) => { let o = map.get(k); if (!o) map.set(k, o = { ...base, v: 0, quien: [] }); o.v++; o.quien.push(quien); };
  ciclos.forEach(({ m, r }) => {
    const p = r.data.plan, its = planItems(sec, p), q = m.nombre;
    if (p.eje) voto(R.ejes, p.eje, {}, q);
    new Set(p.sel || []).forEach(k => { const it = its.find(i => i.key === k); if (it && !it.custom) voto(R.items, k, { eje: it.eje, n: it.n, nombre: it.nombre, desc: it.desc }, q); });
    (p.custom || []).forEach(c => voto(R.ideas, c.eje + '|' + c.n + '|' + normTxt(c.nombre), { eje: c.eje, n: c.n, nombre: c.nombre }, q));
    new Set(p.esp || []).forEach(e => voto(R.esp, e, { nombre: e }, q));
    if (p.aventura) voto(R.adv, p.aventura, { nombre: p.aventura }, q);
    if ((p.evento || '').trim()) voto(R.ev, normTxt(p.evento), { nombre: p.evento.trim() }, q);
    const props = cicloPropuestas(r.data);
    R.gente.push({ q, copiado: !!r.copiedFrom, eje: p.eje || '', items: [...new Set(p.sel || [])].map(k => its.find(i => i.key === k)).filter(Boolean).map(i => ({ nombre: i.nombre, eje: i.eje })),
      esp: [...new Set(p.esp || [])], adv: p.aventura || '', props });
  });
  R.cal = calAgrupar(R.gente.map(g => ({ q: g.q, props: g.props })));
  return R;
}

// Ciclo de la sección que se abre primero: el que cubre el mes actual; si no, el que está en trabajo (borrador o revisión); si no, el último
function consElegir(lista) {
  if (!lista.length) return null;
  const hoy = isoLocal(new Date()).slice(0, 7), ini = x => (consPer(x) || {}).ini || '';
  const orden = [...lista].sort((a, b) => ini(b).localeCompare(ini(a)));
  return (orden.find(x => { const p = consPer(x); return p && p.ini <= hoy && hoy <= p.fin; }) || orden.find(x => x.status !== 'approved') || orden[0]).id;
}
async function viewConsolidacion() {
  if (S.cons) { if (S.cons.t) await consPersist(); await consSoltar(S.cons); }   // no se pierde lo último que se tocó; se libera el bloqueo de edición
  setHeader(); app().className = 'wide';
  const u = me();
  const isGlobal = u.asignados.indexOf('*') > -1 || u.email === 'mic2.uruapan@scouts.org.mx' || u.email === 'admin.me.gp2.uruapan@gmail.com';
  let secs = Object.keys(CATALOGO);
  if (!isGlobal) { const mias = secs.filter(s => u.asignados.includes(s)); secs = mias.length ? mias : secs.filter(s => s === u.seccion); }
  if (!secs.length) secs = Object.keys(CATALOGO);
  const sec = secs.includes(S.consSec) ? S.consSec : (secs.includes(u.seccion) ? u.seccion : secs[0]);
  S.consSec = sec;
  const pills = secs.length > 1 ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${secs.map(s => `<button class="btn ${s === sec ? '' : 'sec'}" data-cons-sec="${s}" style="padding:5px 11px;min-height:0;font-size:12px;border-radius:999px;${s === sec ? `background:${CATALOGO[s].color};border-color:${CATALOGO[s].color};color:#fff;` : ''}">${esc(s)}</button>`).join('')}</div>` : '';
  app().innerHTML = `${scouterTabBar('consolidacion')}${pills}<div id="cons-body"><p class="empty">Reuniendo los ciclos de ${esc(sec)}…</p></div>`;
  bindTabBarEvents();
  app().onclick = e => {
    const s = e.target.closest('[data-cons-sec]'); if (s) { S.consSec = s.dataset.consSec; viewConsolidacion(); }
  };
  const conBor = !!S.consBor;
  let recs = [], errLeer = '';
  const pScouts = API.scouts();   // la lista de integrantes se pide a la vez que los ciclos de la sección
  pScouts.catch(() => {});
  try { recs = await API.secGet(sec); } catch (e) { errLeer = 'No se pudo leer los ciclos guardados de la sección: ' + e.message; }
  const lista = recs.filter(x => x.type === 'cicloSeccion'), ofs = recs.filter(x => x.type === 'cicloOficial');
  S.consCid = S.consCid || {};
  const id = lista.some(x => x.id === S.consCid[sec]) ? S.consCid[sec] : consElegir(lista);
  S.consCid[sec] = id;
  const doc = id ? lista.find(x => x.id === id) : null;
  const c = { sec, R: null, conBor, id, ciclos: lista, ofs, fin: (doc && doc.data && doc.data.final) || [], cal: consCalDe(doc), cross: null, doc, oficial: ofs.find(x => x.id === consOfId(id)) || null, periodo: consPer(doc),
    err: errLeer, saving: false, t: null, puede: API.secEscribe(u, sec), bloq: null, hold: false, hb: null };
  const prog = (n, t) => { const el = $('#cons-body .empty'); if (el && S.consSec === sec) el.textContent = `Reuniendo los ciclos de ${sec}… ${n} de ${t} integrantes`; };
  // el bloqueo de edición y la lectura de los ciclos de los integrantes se hacen al mismo tiempo
  const [R] = await Promise.all([consolidarCiclos(sec, conBor, consPer(doc), pScouts, prog), c.puede ? consTomar(c) : null]);
  c.R = R;
  if (S.consSec !== sec || !$('#cons-body')) { if (c.hold) { c.hold = false; API.secLock(sec, c.id, CID, true).catch(() => {}); } return; }
  S.cons = c;
  if (c.puede) c.hb = setInterval(() => consLatido(c), 20000);
  drawConsol();
  if (c.id) consCargarCruce(c);
}
// Avisa si el periodo se traslapa con otro ciclo de la sección (los ciclos no deben traslaparse)
const consTraslape = (c, per, exceptoId) => (c.ciclos || []).find(x => x.id !== exceptoId && periodosTraslapan(consPer(x), per)) || null;
const consEstadoIcono = x => x.status === 'approved' ? `✅ v${x.version}` : x.status === 'sent' ? '📨' : '✏️';
// Crea un ciclo nuevo de la sección con su periodo (queda en Borrador) y lo abre
async function consCrearCiclo(ini, fin) {
  const c = S.cons, err = periodoErr(ini, fin);
  if (err) return toast('Para crear el ciclo: ' + err, 4500);
  const t = consTraslape(c, { ini, fin }, null);
  if (t) return toast(`Ese periodo se traslapa con el ciclo ${periodoCorto(consPer(t).ini, consPer(t).fin)}. Los ciclos no deben traslaparse.`, 5500);
  let id = 'cicloSeccion_' + periodoCid(ini);
  for (const suf of ['', '-B', '-C', '-D']) { id = 'cicloSeccion_' + periodoCid(ini) + suf; if (!c.ciclos.some(x => x.id === id)) break; }
  try {
    const j = await API.secPut(c.sec, { id, type: 'cicloSeccion', status: 'draft', data: { final: [], periodo: { ini, fin } }, baseUpdated: 0 }, CID);
    if (j.locked) return toast(`${j.by} está editando la sección en este momento.`, 4500);
    S.consCid[c.sec] = id; toast('Ciclo creado ✓ — arma ahora el ciclo final', 3500); viewConsolidacion();
  } catch (e) { toast(e.message, 5000); }
}
async function consPeriodoCambio() {
  const c = S.cons; if (!c || !c.id) return;
  const ini = $('#cons-pini').value, fin = mesMas(ini, 3);
  const err = periodoErr(ini, fin);
  if (err) { toast('Periodo: ' + err, 4500); return drawConsol(); }
  const t = consTraslape(c, { ini, fin }, c.id);
  if (t) { toast(`Ese periodo se traslapa con el ciclo ${periodoCorto(consPer(t).ini, consPer(t).fin)}. Los ciclos no deben traslaparse.`, 5500); return drawConsol(); }
  c.periodo = { ini, fin };
  if (await consPersist()) viewConsolidacion();
}
async function consEliminarCiclo() {
  const c = S.cons; if (!c || !c.doc) return;
  if (!confirm('¿Eliminar este ciclo en borrador? Se pierde lo que armaste en él.')) return;
  try {
    const j = await API.secPut(c.sec, { id: c.id, type: 'cicloSeccion', status: 'draft', data: c.doc.data, baseUpdated: c.doc.updated, deleted: true }, CID);
    if (j.locked) return toast(`${j.by} está editando el ciclo en este momento.`, 4500);
    if (j.conflict) return toast('Otro scouter cambió este ciclo: revísalo antes de eliminarlo.', 4500);
    S.consCid[c.sec] = null; clearInterval(c.hb); S.cons = null; toast('Ciclo eliminado', 2500); viewConsolidacion();
  } catch (e) { toast(e.message, 5000); }
}
// Botones de los ciclos de la sección (uno por periodo) y formulario para crear otro
function consSelectorHtml(c) {
  const C = CATALOGO[c.sec], ini = x => (consPer(x) || {}).ini || '9999';
  const l = [...c.ciclos].sort((a, b) => ini(a).localeCompare(ini(b)));
  const hoy = isoLocal(new Date()).slice(0, 7), ultimo = l.reduce((m, x) => (consPer(x) && consPer(x).fin > m ? consPer(x).fin : m), '');
  const sIni = ultimo ? cuatIni(mesMas(ultimo, 1)) : cuatIni(hoy);
  const pill = x => { const p = consPer(x), on = x.id === c.id;
    return `<button class="btn ${on ? '' : 'sec'}" data-cons-cid="${esc(x.id)}" style="padding:5px 11px;min-height:0;font-size:12px;border-radius:999px;${on ? `background:${C.color};border-color:${C.color};color:#fff;` : ''}">${p ? esc(periodoCorto(p.ini, p.fin)) : 'Sin periodo'} · ${consEstadoIcono(x)}</button>`; };
  return `<div class="panel" id="cons-ciclos" style="padding:10px 12px"><b style="font-size:13px">Ciclos de la sección</b>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;align-items:center">${l.length ? l.map(pill).join('') : '<small style="color:var(--mut)">Aún no hay ciclos. Crea el primero eligiendo su periodo.</small>'}
      ${c.puede ? '<button class="btn sec" data-cons-nuevo="1" style="padding:5px 11px;min-height:0;font-size:12px;border-radius:999px">＋ Nuevo ciclo</button>' : ''}</div>
    ${c.puede ? `<div id="cons-nuevo" style="display:${l.length ? 'none' : 'flex'};gap:10px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">
      <div><label class="lbl">Ciclo (4 meses)</label>${cuatSelHtml('cn-ini', sIni, '', '')}</div>
      <button class="btn" data-cons-crear="1" style="padding:8px 14px;min-height:0;font-size:13px">Crear ciclo</button></div>` : ''}
    <small style="color:var(--mut);display:block;margin-top:6px">Hay 3 ciclos al año, iguales en todas las secciones: Enero–Abril, Mayo–Agosto y Septiembre–Diciembre. Cada uno tiene su propia aprobación. Los jóvenes ven los ciclos oficiales vigentes y los próximos.</small></div>`;
}

// Clics que comparten todas las vistas de la consolidación; devuelve true si lo atendió
function consNavClick(e, sec) {
  const s = e.target.closest('[data-cons-sec]'), cid = e.target.closest('[data-cons-cid]'), nuevo = e.target.closest('[data-cons-nuevo]'), crear = e.target.closest('[data-cons-crear]');
  if (s) { S.consSec = s.dataset.consSec; viewConsolidacion(); return true; }
  if (cid) { S.consCid[sec] = cid.dataset.consCid; viewConsolidacion(); return true; }
  if (nuevo) { const f = $('#cons-nuevo'); if (f) f.style.display = f.style.display === 'none' ? 'flex' : 'none'; return true; }
  if (crear) { const ini = $('#cn-ini').value; consCrearCiclo(ini, mesMas(ini, 3)); return true; }
  return false;
}
// ---- Calendario del ciclo (consolidación y calendario general) ----
const CAL_ICO = { 'Campamento': '⛺', 'Excursión': '🥾', 'Actividad económica': '💰', 'Salida al cine': '🎬', 'Junta por patrullas/equipos': '👥', 'Servicio': '🤝', 'Otra': '✨' };
const CAL_CORTO = { 'Campamento': 'Camp.', 'Excursión': 'Exc.', 'Actividad económica': 'Econ.', 'Salida al cine': 'Cine', 'Junta por patrullas/equipos': 'Junta', 'Servicio': 'Serv.', 'Otra': 'Otra' };
const CAL_AB = { Manada: 'Ma', Tropa: 'Tr', Comunidad: 'Co', Clan: 'Cl' };
const CAL_EST = { aprobado: 'aprobado', enviado: 'en revisión', borrador: 'propuesto' };
// "María José Pérez" -> "María J." (nombre y la inicial del siguiente)
const nomCorto = n => { const p = String(n || '').trim().split(/\s+/).filter(Boolean), cap = s => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); return p.length < 2 ? cap(p[0] || '') : cap(p[0]) + ' ' + p[1].charAt(0).toUpperCase() + '.'; };
const calRangoTxt = i => i.ff && i.ff > i.f ? `${sesFechaTxt(i.f)} → ${sesFechaTxt(i.ff)}` : sesFechaTxt(i.f);
const calOtraFuera = x => !x.prog || ['Campamento', 'Salida', 'Servicio'].includes(x.tipo);   // de las otras secciones solo importan las salidas, no sus reuniones ordinarias
// Lo que ya hay ese día en otras secciones, la provincia y el grupo, en líneas de texto (para el cuadro de cada día)
function calDiaInfo(iso, cruce) {
  const d = (cruce || {})[iso]; if (!d) return '';
  const l = [...d.otras.filter(calOtraFuera).map(o => `🟢 <b>${esc(o.sec)}</b> · ${esc(o.tipo)}${o.titulo ? ' – ' + esc(o.titulo) : ''} <small>(${o.prog ? 'programa' : CAL_EST[o.estado] || esc(o.estado)})</small>`),
    ...d.prov.map(o => `🔷 <b>Provincia</b> · ${esc(o.titulo)}${o.lugar ? ' – ' + esc(o.lugar) : ''}`), ...d.grupo.map(o => `🟣 <b>Scouters y Dirigentes</b> · ${esc(o.titulo)}`)];
  return l.length ? `<div style="background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:6px 10px;color:#166534">${l.join('<br>')}</div>` : '';
}
// Cuadro para agregar, editar o quitar una actividad del calendario. o = { item, fecha, per, info, ro, onSave(item), onDel() }
function calItemDialog(o) {
  const it = o.item, per = o.per || {}, lim = cicloLimites({ pIni: per.ini, pFin: per.fin }), rango = lim.min ? ` min="${lim.min}" max="${lim.max}"` : '';
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="box"><h3 style="margin-top:0">${it ? 'Actividad del calendario' : 'Nueva actividad'}${o.fecha && !it ? ' · ' + esc(sesFechaTxt(o.fecha)) : ''}</h3>
    ${o.info ? `<div style="font-size:12px;margin:0 0 8px">${o.info}</div>` : ''}
    ${o.ro ? '<p class="hint">Solo lectura.</p>' : ''}
    <label class="lbl">Actividad</label><select id="ci-t"${o.ro ? ' disabled' : ''}>${CICLO_ACT_TIPOS.map(x => `<option${it && it.tipo === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>
    <label class="lbl">Fecha</label><input type="date" id="ci-f" value="${esc(it ? it.f : o.fecha || '')}"${rango}${o.ro ? ' disabled' : ''}>
    <div id="ci-ffw"><label class="lbl">Termina el (un campamento dura mínimo de sábado a domingo)</label><input type="date" id="ci-ff" value="${esc(it ? it.ff : '')}"${rango}${o.ro ? ' disabled' : ''}></div>
    <label class="lbl">Descripción (opcional)</label><input id="ci-d" maxlength="120" value="${esc(it ? it.txt : '')}"${o.ro ? ' disabled' : ''}>
    <div class="acts">${it && o.onDel && !o.ro ? '<button class="btn sec" id="ci-del" style="color:#b91c1c">Quitar</button>' : ''}<button class="btn sec" id="ci-x">${o.ro ? 'Cerrar' : 'Cancelar'}</button>${o.ro ? '' : '<button class="btn" id="ci-ok">Guardar</button>'}</div></div>`;
  document.body.appendChild(m);
  const q = id => $(id, m), mostrar = () => { q('#ci-ffw').style.display = q('#ci-t').value === 'Campamento' ? '' : 'none'; };
  const ajusta = () => { if (q('#ci-t').value === 'Campamento' && calIsoOk(q('#ci-f').value) && !(q('#ci-ff').value > q('#ci-f').value)) q('#ci-ff').value = calSumaDias(q('#ci-f').value, 1); };
  q('#ci-t').onchange = () => { mostrar(); ajusta(); }; q('#ci-f').onchange = ajusta; mostrar();
  q('#ci-x').onclick = () => m.remove();
  const ok = q('#ci-ok'); if (ok) ok.onclick = () => {
    const tipo = q('#ci-t').value, f = q('#ci-f').value, ff = tipo === 'Campamento' ? q('#ci-ff').value : '';
    if (!calIsoOk(f)) return toast('Elige la fecha');
    if (lim.min && (f < lim.min || f > lim.max)) return toast('La fecha debe estar dentro del ciclo');
    if (tipo === 'Campamento' && !(calIsoOk(ff) && ff > f)) return toast('Un campamento dura mínimo de un sábado a un domingo: elige el día en que termina');
    if (ff && lim.max && ff > lim.max) return toast('El campamento debe terminar dentro del ciclo');
    m.remove(); o.onSave({ id: it ? it.id : calNuevoId(), f, ff, tipo, txt: q('#ci-d').value.trim(), v: it ? it.v || 0 : 0 });
  };
  const dl = q('#ci-del'); if (dl) dl.onclick = () => { m.remove(); o.onDel(); };
}
// Meses del ciclo en cuadrícula: lo propio (color de la sección), lo de otras secciones (verde translúcido), provincia 🔷, grupo 🟣, ⭐ si las 4 secciones coinciden
function calMesesHtml(per, items, cruce, sec, color, cruzar) {
  const ord = new Set(calOrdinarias(items, per)), meses = [0, 1, 2, 3].map(n => mesMas(per.ini, n)), W = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:12px;margin:10px 0">${meses.map(mes => {
    const y = +mes.slice(0, 4), mm = +mes.slice(5), n = new Date(y, mm, 0).getDate(), off = (new Date(y, mm - 1, 1).getDay() + 6) % 7;
    let celdas = '<div></div>'.repeat(off);
    for (let dia = 1; dia <= n; dia++) {
      const iso = `${mes}-${String(dia).padStart(2, '0')}`, dow = (off + dia - 1) % 7, mias = items.filter(i => calDiasDe(i).includes(iso)), x = cruzar ? (cruce[iso] || { otras: [], prov: [], grupo: [] }) : { otras: [], prov: [], grupo: [] };
      const otras = x.otras.filter(calOtraFuera), cuatro = new Set([...otras.map(o => o.sec), ...(mias.length ? [sec] : [])]).size === 4;
      celdas += `<div data-ccd="${iso}" style="border:1px solid ${mias.length ? color : cuatro ? '#eab308' : '#e2e8f0'};${cuatro ? 'box-shadow:0 0 0 2px #facc15;' : ''}border-radius:6px;min-height:54px;padding:2px 3px;cursor:pointer;background:${mias.length ? color + '14' : dow === 5 ? '#f8fafc' : '#fff'};overflow:hidden">
        <div style="font-size:11px;font-weight:${dow === 5 ? 800 : 500};color:${dow === 5 ? 'var(--p)' : 'inherit'}">${dia}${cuatro ? ' ⭐' : ''}</div>
        ${mias.map(i => `<div data-cci="${esc(i.id)}" title="${esc(i.tipo + (i.txt ? ' – ' + i.txt : '') + ' · ' + calRangoTxt(i))}" style="font-size:10px;line-height:1.3;background:${color};color:#fff;border-radius:4px;padding:1px 3px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${CAL_ICO[i.tipo] || ''} ${esc(CAL_CORTO[i.tipo] || i.tipo)}</div>`).join('')}
        ${ord.has(iso) ? '<div style="font-size:9px;color:#94a3b8">ordinaria</div>' : ''}
        <div>${otras.map(o => `<span title="${esc(o.sec + ' · ' + o.tipo + (o.titulo ? ' – ' + o.titulo : '') + ' (' + (o.prog ? 'programa' : CAL_EST[o.estado] || o.estado) + ')')}" style="display:inline-block;font-size:9px;font-weight:700;border-radius:8px;padding:0 4px;margin:1px 1px 0 0;background:rgba(22,163,74,.16);color:#166534;border:1px ${o.estado === 'aprobado' || o.prog ? 'solid' : 'dashed'} rgba(22,163,74,.6)">${CAL_AB[o.sec] || o.sec}</span>`).join('')}${x.prov.length ? `<span title="${esc('Provincia: ' + x.prov.map(p => p.titulo).join(', '))}">🔷</span>` : ''}${x.grupo.length ? `<span title="${esc('Scouters y Dirigentes: ' + x.grupo.map(p => p.titulo).join(', '))}">🟣</span>` : ''}</div></div>`;
    }
    return `<div><div style="font-weight:700;margin-bottom:4px">${MESES_LARGO[mm - 1]} ${y}</div><div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px">${W.map(w => `<div style="text-align:center;font-size:10px;color:var(--mut)">${w}</div>`).join('')}${celdas}</div></div>`;
  }).join('')}</div>`;
}
const consBloqueado = c => { const st = c.doc ? c.doc.status : 'draft'; return st !== 'draft' || !c.puede || (st === 'draft' && !!c.bloq); };
// Panel del calendario del ciclo: cuadrícula por mes, lista de actividades de la sección y propuestas de los jóvenes
function consCalHtml() {
  const c = S.cons, sec = c.sec, C = CATALOGO[sec], per = c.periodo || {}, R = c.R || { cal: [], gente: [] }, locked = consBloqueado(c), items = c.cal || [];
  const tit = `<h3 style="margin:0">📅 Calendario del ciclo${per.ini && per.fin ? ' · ' + esc(periodoCorto(per.ini, per.fin)) : ''}</h3>`;
  if (periodoErr(per.ini, per.fin)) return `${tit}<p class="hint">Elige primero el periodo del ciclo (arriba) para armar su calendario.</p>`;
  const cruce = c.cross ? calCruce(c.cross.eventos, sec) : {}, bt = 'padding:6px 12px;min-height:0;font-size:13px', dsb = locked ? ' disabled' : '';
  const estadoCruce = c.cross ? `${c.cross.fallas && c.cross.fallas.length ? `<span style="color:#b91c1c">⚠ No se pudo leer: ${esc(c.cross.fallas.join(', '))}. </span>` : ''}🟢 otra sección tiene salida ese día · 🔷 Provincia · 🟣 Scouters y Dirigentes · ⭐ las 4 secciones coinciden. Se actualiza cada ~5 min.`
    : c.crossErr ? `<span style="color:#b91c1c">⚠ No se pudo leer lo que planean las otras secciones: ${esc(c.crossErr)}</span>` : '⏳ Leyendo lo que planean las otras secciones…';
  const hayProp = (p) => items.some(i => i.f === p.f && i.tipo === p.tipo);
  const fila = i => { const coinc = [...new Set(calDiasDe(i).flatMap(f => ((cruce[f] || {}).otras || []).filter(calOtraFuera).map(o => o.sec)))];
    return `<tr><td style="padding:6px 8px;border-bottom:1px solid var(--bd);white-space:nowrap"><b>${esc(calRangoTxt(i))}</b></td>
      <td style="padding:6px 8px;border-bottom:1px solid var(--bd)">${CAL_ICO[i.tipo] || ''} <b>${esc(i.tipo)}</b>${i.txt ? ' – ' + esc(i.txt) : ''}${coinc.length ? ` <span class="badge" style="background:#dcfce7;color:#166534" title="Otras secciones con salida ese día">🟢 ${esc(coinc.join(', '))}</span>` : ''}</td>
      <td style="padding:6px 8px;border-bottom:1px solid var(--bd);text-align:center">${i.v ? i.v + ' voto' + (i.v === 1 ? '' : 's') : '<small style="color:var(--mut)">tuya</small>'}</td>
      <td style="padding:6px 8px;border-bottom:1px solid var(--bd);white-space:nowrap">${locked ? '' : `<button class="btn sec" data-cci="${esc(i.id)}" style="padding:3px 9px;min-height:0;font-size:12px">✎ Editar</button> <button class="link-del" data-cc-del="${esc(i.id)}">Quitar</button>`}</td></tr>`; };
  const prop = (p, k) => `<div style="display:flex;gap:10px;align-items:center;border:1px solid var(--bd);border-radius:10px;padding:7px 10px;margin:5px 0;background:${hayProp(p) ? '#f0fdf4' : '#fff'};${hayProp(p) ? 'border-left:4px solid #16a34a;' : ''}">
      <div style="flex:1;min-width:0"><b>${CAL_ICO[p.tipo] || ''} ${esc(p.tipo)}</b> · ${esc(calRangoTxt(p))}${p.txt ? `<div style="font-size:12px;color:var(--mut)">${esc(p.txt)}</div>` : ''}
        <div style="font-size:11px;color:var(--mut)" title="${esc(p.quien.join(', '))}">🗳 ${esc(p.quien.map(nomCorto).join(', '))}</div></div>
      <div style="text-align:center;min-width:48px"><b style="font-size:17px">${p.v}</b><div style="font-size:11px;color:var(--mut)">voto${p.v === 1 ? '' : 's'}</div></div>
      <button class="btn ${hayProp(p) ? '' : 'sec'}" data-cc-prop="${k}"${dsb} style="padding:6px 10px;min-height:0;font-size:12px;white-space:nowrap">${hayProp(p) ? '✓ En el calendario' : '＋ Al calendario'}</button></div>`;
  return `${tit}
    <p class="hint" style="margin:8px 0">Aquí se junta lo que los jóvenes propusieron para este ciclo. Toca un día para agregar una actividad, o toca una actividad para cambiarle la fecha, editarla o quitarla. Los sábados sin actividad quedan como <b>Actividad ordinaria</b> en el local. Al enviar el ciclo a la Mesa, el calendario viaja con él y llena el Calendario general.</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px"><button class="btn sec" data-cc-seed="1"${dsb} style="${bt}">✨ Traer lo más votado</button><button class="btn sec" data-cc-add="1"${dsb} style="${bt}">＋ Agregar actividad</button>
      <button class="btn sec" data-cc-clear="1"${locked || !items.length ? ' disabled' : ''} style="${bt};color:#b91c1c;border-color:#b91c1c">Vaciar</button></div>
    <div style="font-size:12px;color:var(--mut)">${estadoCruce}</div>
    ${calMesesHtml(per, items, cruce, sec, C.color, !!c.cross)}
    <b>Actividades del calendario (${items.length})</b>${items.length ? `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px">${items.map(fila).join('')}</table></div>` : '<p class="empty">Aún no hay actividades. Trae lo más votado o agrega una; los demás sábados serán actividad ordinaria.</p>'}
    <div style="margin-top:12px"><b>Propuestas de los jóvenes (${R.cal.length})</b>${R.cal.length ? R.cal.map(prop).join('') : '<p class="empty">Ningún joven ha propuesto fechas todavía.</p>'}</div>`;
}
function consCalRefresh() { const el = $('#cons-cal'); if (el && S.cons) el.innerHTML = consCalHtml(); }
// Guarda el calendario (se envía al Drive de la sección con el ciclo, como el ciclo final)
function consCalSet(lista) { const c = S.cons; c.cal = calOrdenar(lista); clearTimeout(c.t); c.t = setTimeout(() => { c.t = null; consPersist(); }, 500); consCalRefresh(); }
// Lo que hay en el calendario de las otras secciones: se pide aparte para no retrasar la pantalla
function consCargarCruce(c) {
  API.calPublico().then(r => { if (S.cons === c) { c.cross = r; c.crossErr = ''; consCalRefresh(); } }, e => { if (S.cons === c) { c.crossErr = e.message; consCalRefresh(); } });
}
// Clics del calendario de la consolidación; devuelve true si lo atendió
function consCalClick(e) {
  const c = S.cons, sec = c.sec, per = c.periodo || {}, locked = consBloqueado(c), items = c.cal || [];
  const cruce = c.cross ? calCruce(c.cross.eventos, sec) : {}, info = f => calDiaInfo(f, cruce);
  const seed = e.target.closest('[data-cc-seed]'), add = e.target.closest('[data-cc-add]'), clr = e.target.closest('[data-cc-clear]'), pr = e.target.closest('[data-cc-prop]'), del = e.target.closest('[data-cc-del]'), ci = e.target.closest('[data-cci]'), dia = e.target.closest('[data-ccd]');
  if (!(seed || add || clr || pr || del || ci || dia) || !e.target.closest('#cons-cal')) return false;
  const nolock = () => toast(!c.puede ? 'Solo los scouters de la sección editan el calendario.' : (c.doc && c.doc.status !== 'draft') ? 'El ciclo está en revisión o aprobado: retira el envío o crea una versión nueva para cambiarlo. Una vez aprobado, las fechas se mueven desde el Calendario general.' : 'Otro scouter está editando el ciclo: espera a que lo libere.', 5000);
  if (seed || add || clr || pr || del) { if (locked) { nolock(); return true; } }
  if (seed) { const n = items.length; const l = calSembrar(items, c.R.cal); if (l.length === n) toast('No hay propuestas nuevas que sumar sin encimar lo que ya está'); else consCalSet(l); return true; }
  if (add) { calItemDialog({ per, onSave: it => consCalSet([...items, it]) }); return true; }
  if (clr) { if (confirm('¿Vaciar el calendario del ciclo? Las propuestas de los jóvenes se conservan.')) consCalSet([]); return true; }
  if (pr) {
    const p = c.R.cal[+pr.dataset.ccProp], ya = items.find(i => i.f === p.f && i.tipo === p.tipo);
    if (ya) consCalSet(items.filter(i => i !== ya));
    else if (!items.some(i => calChocan(i, p)) || confirm('Ya hay una actividad en esas fechas. ¿Agregar esta también?')) consCalSet([...items, { id: calNuevoId(), f: p.f, ff: p.ff || '', tipo: p.tipo, txt: p.txt || '', v: p.v }]);
    return true;
  }
  if (del) { consCalSet(items.filter(i => i.id !== del.dataset.ccDel)); return true; }
  if (ci) { const it = items.find(i => i.id === ci.dataset.cci); if (it) calItemDialog({ item: it, per, ro: locked, info: info(it.f), onSave: n => consCalSet(items.map(i => i.id === it.id ? n : i)), onDel: () => consCalSet(items.filter(i => i.id !== it.id)) }); return true; }
  if (dia) { const f = dia.dataset.ccd; calItemDialog({ fecha: f, per, ro: locked, info: info(f), onSave: n => consCalSet([...items, n]) }); return true; }
  return false;
}
// Quién votó qué: una línea por integrante con su eje, caminos o actividades, especialidades, aventura y fechas propuestas; y quiénes aún no tienen ciclo
function consGenteHtml(R, sec) {
  const C = CATALOGO[sec], ej = id => C.ejes.find(e => e.id === id) || {}, rec = (t, n) => { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
  const th = 'text-align:left;padding:5px 8px;font-size:11px;color:var(--mut);border-bottom:2px solid var(--bd);white-space:nowrap', td = 'padding:5px 8px;border-bottom:1px solid var(--bd);vertical-align:top;font-size:12px';
  const fila = g => `<tr><td style="${td}white-space:nowrap"><b title="${esc(g.q)}">${esc(nomCorto(g.q))}</b>${g.copiado ? ' <span class="badge" title="El scouter copió su ciclo">copiado</span>' : ''}</td>
    <td style="${td}">${g.eje ? `<b style="color:${ej(g.eje).color}">${esc(ej(g.eje).simbolo || '')}</b> ${esc(ej(g.eje).nombre || '')}` : '—'}</td>
    <td style="${td}">${g.items.map(i => `<span title="${esc(i.nombre)}" style="color:${ej(i.eje).color}">${esc(ej(i.eje).simbolo || '')}</span> ${esc(rec(i.nombre, 26))}`).join('<br>') || '—'}</td>
    <td style="${td}">${esc(g.esp.join(', ') || '—')}</td><td style="${td}">${esc(g.adv || '—')}</td>
    <td style="${td}">${g.props.length ? g.props.map(p => `${CAL_ICO[p.tipo] || ''} ${esc(sesFechaTxt(p.f).replace(/^\S+,\s*/, ''))}`).join('<br>') : '—'}</td></tr>`;
  return `<details class="panel" id="cons-gente"><summary style="cursor:pointer"><b>👥 Quién votó qué</b> <span class="badge">${R.gente.length}</span>${R.sin.length ? ` <small style="color:#b45309">· ${R.sin.length} sin ciclo</small>` : ''}</summary>
    <div style="overflow-x:auto;margin-top:8px"><table style="width:100%;border-collapse:collapse"><thead><tr><th style="${th}">Integrante</th><th style="${th}">Eje de énfasis</th><th style="${th}">${PLAN_REGLA[sec].unidad === 'act' ? 'Actividades' : 'Caminos'}</th><th style="${th}">Especialidades</th><th style="${th}">Aventura</th><th style="${th}">Fechas propuestas</th></tr></thead>
    <tbody>${R.gente.map(fila).join('')}</tbody></table></div>
    ${R.sin.length ? `<p style="margin:8px 0 0;font-size:12px;color:#92400e">⏳ <b>Aún sin ciclo (${R.sin.length}):</b> ${esc(R.sin.map(nomCorto).join(', '))}</p>` : '<p style="margin:8px 0 0;font-size:12px;color:#166534">✓ Todos los integrantes ya tienen ciclo.</p>'}</details>`;
}
function drawConsol() {
  const { sec, R, conBor } = S.cons, C = CATALOGO[sec], V = C.vocab, PR = PLAN_REGLA[sec], body = $('#cons-body');
  if (!body) return;
  if (!S.cons.id) {   // la sección todavía no tiene ningún ciclo
    body.innerHTML = consSelectorHtml(S.cons) + (S.cons.err ? `<div class="panel"><span style="color:#b91c1c">⚠ ${esc(S.cons.err)}</span></div>` : '')
      + (S.cons.puede ? '' : '<div class="panel"><p class="empty">👁 Esta sección todavía no tiene ciclos. Los crean sus scouters.</p></div>');
    app().onclick = e => { consNavClick(e, sec); };
    return;
  }
  const fin = consFinal(), N = R.ciclos || 1, d0 = S.cons.doc, st = d0 ? d0.status : 'draft', puede = S.cons.puede, miEmail = me().email;
  const ro = !puede || (st === 'draft' && !!S.cons.bloq), locked = st !== 'draft' || ro, dsb = locked ? ' disabled' : '';
  const rv = (d0 && d0.review) || { req: [], votos: {} }, soyEmisor = !!d0 && d0.sentByEmail === miEmail, yaVoto = !!rv.votos[miEmail];
  const bt = 'padding:6px 12px;min-height:0;font-size:13px';
  const acciones = !puede ? '' : st === 'draft' ? (ro ? '' : `<button class="btn" data-cons-send="1" style="${bt}"${fin.length ? '' : ' disabled'}>📤 Enviar a la Mesa de integración</button>`)
    : st === 'sent' ? (soyEmisor ? `<button class="btn sec" data-cons-reopen="1" style="${bt}">↩ Retirar el envío</button>`
        : yaVoto ? '' : `<button class="btn" data-cons-vote="approve" style="${bt}">✅ Aprobar</button> <button class="btn sec" data-cons-vote="changes" style="${bt}">✍ Pedir cambios</button>`)
    : `<button class="btn sec" data-cons-reopen="1" style="${bt}">✏️ Crear versión ${(d0.version || 0) + 1}</button>`;
  const eliminar = puede && st === 'draft' && d0 && !d0.version && !ro ? `<button class="btn sec" data-cons-delc="1" style="${bt};color:#b91c1c;border-color:#b91c1c">🗑 Eliminar ciclo</button>` : '';
  const ejeOf = id => C.ejes.find(e => e.id === id);
  const chip = id => { const e = ejeOf(id); return e ? `<span class="badge" style="background:${e.color};color:#fff">${esc(e.simbolo)}</span>` : ''; };
  const enFin = (t, k) => fin.some(x => x.t === t && x.k === k);
  const fila = (t, k, l, sub, o, eje) => { const on = enFin(t, k), col = (ejeOf(eje) || C).color;
    return `<div class="cons-fila" style="display:flex;gap:10px;align-items:center;border:1px solid var(--bd);border-radius:10px;padding:8px 10px;margin:6px 0;${on ? 'background:#f0fdf4;border-left:4px solid #16a34a;' : 'background:#fff;'}">
      <div style="flex:1;min-width:0"><div>${eje ? chip(eje) + ' ' : ''}<b>${esc(l)}</b>${on ? ' <span class="badge" style="background:#dcfce7;color:#166534">se queda</span>' : ''}</div>${sub ? `<div style="font-size:12px;color:var(--mut)">${esc(sub)}</div>` : ''}
        <div style="height:6px;background:#eef0f3;border-radius:3px;margin-top:5px"><div style="height:6px;border-radius:3px;background:${col};width:${Math.round(o.v / N * 100)}%"></div></div>
        <div style="font-size:11px;color:var(--mut);margin-top:4px" title="${esc(o.quien.join(', '))}">🗳 ${esc(o.quien.map(nomCorto).join(', '))}</div></div>
      <div style="text-align:center;min-width:52px"><b style="font-size:18px">${o.v}</b><div style="font-size:11px;color:var(--mut)">voto${o.v === 1 ? '' : 's'}</div></div>
      <button class="btn ${on ? '' : 'sec'}" data-cons-add="${t}" data-k="${esc(k)}" data-l="${esc(l)}" data-d="${esc(sub || '')}" data-e="${eje || ''}"${dsb} style="padding:6px 10px;min-height:0;font-size:12px;white-space:nowrap">${on ? '✓ En el final' : '＋ Al final'}</button></div>`; };
  const vacio = '<p class="empty">Sin elecciones todavía.</p>';
  const bar = (txt, ok) => `<span style="display:inline-block;margin:2px 6px 2px 0;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:${ok ? '#dcfce7' : '#f1f5f9'};color:${ok ? '#166534' : '#475569'}">${ok ? '✓ ' : ''}${esc(txt)}</span>`;

  // ---- periodo del ciclo (lo fija el scouter; los ciclos de la sección no se traslapan) ----
  const per = S.cons.periodo || {}, perErr = periodoErr(per.ini, per.fin), perDis = locked ? ' disabled' : '';
  const periodoHtml = `<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end;margin-top:8px">
    <div><label class="lbl">Ciclo (4 meses)</label>${cuatSelHtml('cons-pini', per.ini || '', '', perDis)}</div>
    <div style="font-size:13px;padding-bottom:8px">${perErr ? '<b style="color:#b91c1c">⚠ Falta el periodo: sin él no se puede enviar</b>' : `<b>${esc(periodoTxt(per.ini, per.fin))}</b> · ${periodoMeses(per.ini, per.fin)} ${periodoMeses(per.ini, per.fin) === 1 ? 'mes' : 'meses'}`}</div></div>`;
  // ---- ciclo final propuesto ----
  const fEje = fin.find(x => x.t === 'eje'), fIts = fin.filter(x => x.t === 'item'), fEsp = fin.filter(x => x.t === 'esp'), fAdv = fin.find(x => x.t === 'adv');
  const delEje = fEje ? fIts.filter(x => x.e === fEje.k).length : 0, uni = PR.unidad === 'act' ? 'actividades' : V.intermedia.toLowerCase() + 's';
  const lineaFin = (x, mov) => `<div style="display:flex;gap:6px;align-items:center;border-bottom:1px solid var(--bd);padding:5px 0">
    <div style="flex:1;min-width:0">${x.e ? chip(x.e) + ' ' : ''}<b>${esc(x.l)}</b>${x.d ? `<br><small style="color:var(--mut)">${esc(x.d)}</small>` : ''}</div>
    ${mov ? `<button class="btn sec" data-cons-mv="-1" data-t="${x.t}" data-k="${esc(x.k)}"${dsb} style="padding:2px 9px;min-height:0">↑</button><button class="btn sec" data-cons-mv="1" data-t="${x.t}" data-k="${esc(x.k)}"${dsb} style="padding:2px 9px;min-height:0">↓</button>` : ''}
    ${locked ? '' : `<button class="link-del" data-cons-del="${x.t}" data-k="${esc(x.k)}">Quitar</button>`}</div>`;
  const final = `<div class="panel" style="border-top:5px solid ${C.color}">
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h3 style="margin:0">Ciclo final propuesto</h3>
      <span><button class="btn sec" data-cons-auto="1"${dsb} style="padding:6px 12px;min-height:0;font-size:13px">✨ Sugerir con lo más votado</button>
      <button class="btn sec" data-cons-copy="1" style="padding:6px 12px;min-height:0;font-size:13px"${fin.length ? '' : ' disabled'}>📋 Copiar texto</button>
      <button class="btn sec" data-cons-clear="1" style="padding:6px 12px;min-height:0;font-size:13px;color:#b91c1c;border-color:#b91c1c"${fin.length && !locked ? '' : ' disabled'}>Vaciar</button>
      ${acciones} ${eliminar}</span></div>

    <div id="cons-estado" style="font-size:12px;color:var(--mut);margin-top:6px">${consEstadoHtml(S.cons)}</div>
    ${periodoHtml}
    <p class="hint" style="margin:8px 0">Elige abajo con “＋ Al final” lo más votado o lo que consideres fundamental, y ordénalo con las flechas. ${esc(PR.txt)} Mínimo 2 especialidades y una aventura.</p>
    <div>${bar('Eje de énfasis', !!fEje)}${bar(`Del eje ${delEje}/${PR.eje}`, delEje === PR.eje)}${bar(`De otros ejes ${fIts.length - delEje}/${PR.otros}`, !!fEje && fIts.length - delEje === PR.otros)}${bar(`Especialidades ${fEsp.length} (mínimo 2)`, fEsp.length >= 2)}${bar('Aventura', !!fAdv)}</div>
    ${fin.length ? `<div style="margin-top:6px">
      ${fEje ? `<div style="font-size:12px;color:var(--mut);margin-top:6px">EJE DE ÉNFASIS</div>${lineaFin(fEje, false)}` : ''}
      ${fIts.length ? `<div style="font-size:12px;color:var(--mut);margin-top:8px">${uni.toUpperCase()} (en este orden)</div>${fIts.map(x => lineaFin(x, true)).join('')}` : ''}
      ${fEsp.length ? `<div style="font-size:12px;color:var(--mut);margin-top:8px">ESPECIALIDADES</div>${fEsp.map(x => lineaFin(x, true)).join('')}` : ''}
      ${fAdv ? `<div style="font-size:12px;color:var(--mut);margin-top:8px">AVENTURA EN LA NATURALEZA</div>${lineaFin(fAdv, false)}` : ''}</div>` : '<p class="empty">Aún no armas el ciclo final.</p>'}
  </div>`;

  // ---- agregados ----
  const ejes = consTop(R.ejes), items = consTop(R.items), ideas = consTop(R.ideas), esp = consTop(R.esp), adv = consTop(R.adv), ev = consTop(R.ev);
  const porEje = C.ejes.map(e => ({ e, l: items.filter(i => i.eje === e.id) })).filter(g => g.l.length);
  const secHtml = (tit, cuerpo, n) => `<div class="panel"><b>${tit}</b>${n != null ? ` <span class="badge">${n}</span>` : ''}${cuerpo}</div>`;
  const caja = (bg, col, txt) => `<div id="cons-aviso" style="margin-top:8px;padding:8px 12px;border-radius:8px;background:${bg};color:${col};font-size:13px">${txt}</div>`;
  const aviso = !puede ? caja('#eff6ff', '#1e40af', '👁 Solo lectura: los administradores ven los ciclos de las secciones, pero no los editan, no los envían ni los aprueban.')
    : (st === 'draft' && S.cons.bloq) ? caja('#fef3c7', '#92400e', `🔒 <b>${esc(S.cons.bloq.by)}</b> está editando el ciclo de la sección. Mientras tanto lo ves en solo lectura; se desbloquea cuando salga (o deje de editar por 1 minuto) y verás sus cambios al instante.`)
    : (st === 'draft' && d0 && d0.cambios) ? caja('#fee2e2', '#991b1b', `↩ <b>${esc(d0.cambios.by)}</b> pidió cambios el ${consFecha(d0.cambios.at)}: “${esc(d0.cambios.comment)}”`)
    : (st === 'sent' && !soyEmisor && !yaVoto) ? caja('#fef3c7', '#92400e', `📨 <b>${esc(d0.sentBy)}</b> envió este ciclo. Revísalo abajo y dale tu visto bueno, o pide cambios (volverá a Borrador con tu comentario).`) : '';
  const oficialPanel = cicloOficialHtml(sec, S.cons.oficial, true, true);
  const noHay = !R.ciclos;
  body.innerHTML = `
    ${consSelectorHtml(S.cons)}
    <div class="panel" style="border-top:5px solid ${C.color}"><h2 style="margin:0">Consolidación de ciclos · ${esc(C.nombre)}${per.ini && per.fin ? ' · ' + esc(periodoCorto(per.ini, per.fin)) : ''}</h2>
      <small style="color:var(--mut)">${R.ciclos} ciclo${R.ciclos === 1 ? '' : 's'} de ${R.miembros} integrante${R.miembros === 1 ? '' : 's'}${R.copiados ? ` · ${R.copiados} copiado${R.copiados === 1 ? '' : 's'} por el scouter (cuentan uno por integrante)` : ''}.
      Se suman los ciclos enviados, validados y copiados${per.ini && per.fin ? ` que coinciden con el periodo ${esc(periodoTxt(per.ini, per.fin))}` : ''}.${R.sinPeriodo ? ` ${R.sinPeriodo} no indica${R.sinPeriodo === 1 ? '' : 'n'} periodo (se cuenta${R.sinPeriodo === 1 ? '' : 'n'}).` : ''}${R.otroPeriodo ? ` ${R.otroPeriodo} integrante${R.otroPeriodo === 1 ? ' tiene' : 's tienen'} ciclo de otro periodo (no se cuenta${R.otroPeriodo === 1 ? '' : 'n'}): ${esc(R.otroLista.join(', '))}. Para que cuente, ${R.otroPeriodo === 1 ? 'esa persona debe' : 'esas personas deben'} elegir en su ciclo el periodo ${esc(periodoCorto(per.ini, per.fin))}.` : ''}</small>
      <label class="chk" style="margin-top:8px"><input type="checkbox" id="cons-bor"${conBor ? ' checked' : ''}> Incluir también los borradores</label>${aviso}</div>
    ${oficialPanel}
    ${noHay ? '<div class="panel"><p class="empty">Todavía no hay ciclos con actividades elegidas. Cuando los integrantes envíen su ciclo (o tú lo copies), aquí se suma lo que eligieron.</p></div>' : `
    ${final}`}
    <div class="panel" id="cons-cal" style="border-top:5px solid ${C.color}">${consCalHtml()}</div>
    ${noHay ? '' : `${consGenteHtml(R, sec)}
    <div class="hint" style="margin:6px 0">Cada opción muestra quién la votó. Las que tienen la franja verde y «se queda» están en el ciclo final; las demás no se incluyen. Tú decides con «＋ Al final»: lo más votado es una guía, no una obligación.</div>
    ${secHtml('Ejes de énfasis más elegidos', ejes.length ? ejes.map(o => fila('eje', o.k, ejeOf(o.k).nombre, '', o, o.k)).join('') : vacio)}
    ${secHtml(`${PR.unidad === 'act' ? 'Actividades' : V.intermedia + 's (caminos)'} más elegid${PR.unidad === 'act' ? 'a' : 'o'}s`,
      porEje.length ? porEje.map(g => `<div style="margin-top:10px;font-weight:700;color:${g.e.color}">${esc(g.e.simbolo)} · ${esc(g.e.nombre)}</div>${g.l.map(i => fila('item', i.k, i.nombre, PR.unidad === 'act' ? i.desc : i.desc, i, i.eje)).join('')}`).join('') : vacio, items.length)}
    ${secHtml('Ideas propias de los jóvenes', ideas.length ? ideas.map(i => fila('item', 'idea|' + i.k, i.nombre, `${V.intermedia} ${i.n} · idea propia`, i, i.eje)).join('') : '<p class="empty">Nadie añadió ideas propias.</p>', ideas.length)}
    ${secHtml('Especialidades más elegidas', esp.length ? esp.map(o => fila('esp', o.k, o.nombre, '', o, '')).join('') : vacio, esp.length)}
    ${secHtml('Aventuras en la naturaleza', adv.length ? adv.map(o => fila('adv', o.k, o.nombre, '', o, '')).join('') : vacio, adv.length)}
    ${secHtml('Eventos deseables que propusieron', ev.length ? ev.map(o => `<div style="display:flex;gap:10px;align-items:center;border-bottom:1px solid var(--bd);padding:6px 0" title="${esc(o.quien.join(', '))}"><span style="flex:1">${esc(o.nombre)}<br><small style="color:var(--mut)">🗳 ${esc(o.quien.map(nomCorto).join(', '))}</small></span><b>${o.v}</b><small style="color:var(--mut)">voto${o.v === 1 ? '' : 's'}</small></div>`).join('') : '<p class="empty">Sin eventos propuestos.</p>', ev.length)}`}`;

  const tomar = b => ({ t: b.dataset.consAdd, k: b.dataset.k, l: b.dataset.l, d: b.dataset.d || '', e: b.dataset.e || '' });
  const guardar = a => { consGuardar(sec, a); drawConsol(); };
  const cb = $('#cons-bor'); if (cb) cb.onchange = () => { S.consBor = cb.checked; viewConsolidacion(); };
  const pI = $('#cons-pini'); if (pI) pI.onchange = consPeriodoCambio;
  app().onclick = e => {
    if (consNavClick(e, sec)) return;
    if (consCalClick(e)) return;
    const add = e.target.closest('[data-cons-add]'), del = e.target.closest('[data-cons-del]'), mv = e.target.closest('[data-cons-mv]');
    if (e.target.closest('[data-cons-delc]')) return consEliminarCiclo();
    const y = window.scrollY, redraw = a => { guardar(a); window.scrollTo(0, y); };
    const send = e.target.closest('[data-cons-send]'), reopen = e.target.closest('[data-cons-reopen]'), vote = e.target.closest('[data-cons-vote]');
    if (vote) {
      let comment = '';
      if (vote.dataset.consVote === 'changes') { comment = prompt('¿Qué cambios pides? El ciclo regresará a Borrador con tu comentario.'); if (!comment || !comment.trim()) return; }
      else if (!confirm('¿Aprobar este ciclo final? Cuando todos los scouters de la sección lo aprueben, se publica como versión oficial.')) return;
      return consRevisar(vote.dataset.consVote, comment);
    }
    if (send) {
      const falta = consFaltantes(sec, consFinal()), pe = periodoErr((S.cons.periodo || {}).ini, (S.cons.periodo || {}).fin);
      if (pe) falta.unshift('el periodo del ciclo (' + pe + ')');
      if (falta.length) return toast('Para enviarlo falta: ' + falta.join(', '), 5000);
      const sinCal = !(S.cons.cal || []).length ? ' OJO: el calendario del ciclo está vacío (todos los sábados serían actividad ordinaria).' : '';
      if (!confirm('¿Enviar el ciclo final de ' + sec + ' a la Mesa de integración? Los demás scouters de la sección deben aprobarlo (si eres el único, se aprueba al enviarlo). Quedará bloqueado mientras esté en revisión.' + sinCal)) return;
      return consPersist('sent').then(ok => ok && toast(S.cons.doc && S.cons.doc.status === 'approved' ? 'Ciclo aprobado: ya es el ciclo oficial ✓' : 'Ciclo enviado a la Mesa de integración ✓', 3500));
    }
    if (reopen) {
      if (!confirm(st === 'sent' ? '¿Retirar el envío? Se borran las aprobaciones y el ciclo vuelve a Borrador.' : `¿Crear la versión ${(d0.version || 0) + 1}? Parte del ciclo oficial vigente y volverá a pedir aprobación; mientras tanto los jóvenes siguen viendo la versión ${d0.version}.`)) return;
      return consPersist('draft').then(async ok => {   // una versión nueva parte del calendario ya ajustado desde el Calendario general (si lo hubo)
        const c = S.cons; if (!ok || st !== 'approved' || !c) return;
        try { const v = calVigentes(await API.secGet(sec)).find(x => x.suf === String(c.id).slice(12)); if (v && v.ajustado) { c.cal = v.items; await consPersist(); } } catch (err) {}
        if (S.cons === c) drawConsol();
      });
    }
    if (locked && (add || del || mv || e.target.closest('[data-cons-auto]') || e.target.closest('[data-cons-clear]')))
      return toast(!puede ? 'Solo los scouters de la sección pueden editar el ciclo.' : st !== 'draft' ? 'El ciclo está en revisión o aprobado. Retira el envío o crea una versión nueva para cambiarlo.' : 'Otro scouter está editando el ciclo: espera a que lo libere.');
    if (add) {
      const x = tomar(add); let a = consFinal();
      if (a.some(z => z.t === x.t && z.k === x.k)) a = a.filter(z => !(z.t === x.t && z.k === x.k));
      else { if (x.t === 'eje' || x.t === 'adv') a = a.filter(z => z.t !== x.t); a.push(x); }
      redraw(a);
    } else if (del) redraw(consFinal().filter(z => !(z.t === del.dataset.consDel && z.k === del.dataset.k)));
    else if (mv) {
      const a = consFinal(), i = a.findIndex(z => z.t === mv.dataset.t && z.k === mv.dataset.k);
      let j = i + (+mv.dataset.consMv); while (j >= 0 && j < a.length && a[j].t !== a[i].t) j += (+mv.dataset.consMv);
      if (i >= 0 && j >= 0 && j < a.length) { [a[i], a[j]] = [a[j], a[i]]; redraw(a); }
    } else if (e.target.closest('[data-cons-clear]')) { if (confirm('¿Vaciar el ciclo final propuesto?')) redraw([]); }
    else if (e.target.closest('[data-cons-auto]')) {
      const ej = consTop(R.ejes)[0]; if (!ej) return toast('Aún no hay ciclos que sumar');
      const its = consTop(R.items), a = [{ t: 'eje', k: ej.k, l: ejeOf(ej.k).nombre, d: '', e: ej.k }];
      [...its.filter(i => i.eje === ej.k).slice(0, PR.eje), ...its.filter(i => i.eje !== ej.k).slice(0, PR.otros)]
        .forEach(i => a.push({ t: 'item', k: i.k, l: i.nombre, d: i.desc, e: i.eje }));
      const es = consTop(R.esp), delEjeEsp = ejeOf(ej.k).especialidades, pick = [];
      const e1 = es.find(x => delEjeEsp.includes(x.k)); if (e1) pick.push(e1);
      es.forEach(x => { if (pick.length < 2 && !pick.includes(x)) pick.push(x); });
      pick.forEach(x => a.push({ t: 'esp', k: x.k, l: x.nombre, d: '', e: '' }));
      const av = consTop(R.adv)[0]; if (av) a.push({ t: 'adv', k: av.k, l: av.nombre, d: '', e: '' });
      redraw(a);
    } else if (e.target.closest('[data-cons-copy]')) {
      const a = consFinal(), g = t => a.filter(z => z.t === t), L = x => '  • ' + x.l + (x.d && PR.unidad !== 'act' ? ' — ' + x.d : '');
      const txt = [`CICLO FINAL PROPUESTO · ${C.nombre}`, '', 'Eje de énfasis: ' + (g('eje')[0] ? g('eje')[0].l : '—'), '', uni[0].toUpperCase() + uni.slice(1) + ':', ...g('item').map(L), '',
        'Especialidades:', ...g('esp').map(L), '', 'Aventura en la naturaleza: ' + (g('adv')[0] ? g('adv')[0].l : '—')].join('\n');
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('Texto copiado ✓'), () => toast('No se pudo copiar'));
    }
  };
}



// ---------------- PROGRAMA SEMANAL (Sesiones fusionadas, v33) ----------------
// Un programa = una reunión, salida, campamento o servicio de la sección: su cabecera (como el formato P6.3), los bloques de actividades (del ciclo oficial, del banco
// o libres), campos adicionales libres, asistencia, cuota y notas. Se guarda en el Drive de la sección (registro 'ses_*' en seccion.json).
// Solo los scouters de la sección editan; los administradores ven todo; los jóvenes ven el calendario de su sección (sin notas ni asistencia o cuota de otros).
const SES_TIPOS = ['Reunión', 'Salida', 'Campamento', 'Servicio', 'Otro'];
const SES_ASIS = [['P', 'Presente', '#16a34a'], ['J', 'Justificó', '#d97706'], ['A', 'Faltó', '#dc2626']];
const sesPad = n => String(n).padStart(2, '0');
const isoLocal = d => `${d.getFullYear()}-${sesPad(d.getMonth() + 1)}-${sesPad(d.getDate())}`;
const proximoSabado = () => { const d = new Date(); d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7)); return isoLocal(d); };
const sesFechaTxt = f => f ? new Date(f + 'T12:00:00').toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : 'Sin fecha';
const sesMonto = c => (c && c.c && Number(c.m) > 0) ? Number(c.m) : 0;   // sin casilla "pagó": con concepto y monto se asume pagado
const dinero = n => '$' + (Math.round(n * 100) / 100).toLocaleString('es-MX');
const sesEsLibre = a => String(a.k).indexOf('libre|') === 0;
// "Este programa contribuye al desarrollo de la progresión personal" (formato P6.3): se pueden marcar una o varias
const SES_CONTRIB = [['etapas', 'Etapas de progresión'], ['esp', 'Especialidades'], ['adv', 'Aventuras en la naturaleza'], ['mundo', 'Mundo mejor']];
const SES_CONTRIB_DE = { item: 'etapas', esp: 'esp', adv: 'adv' };   // al agregar un bloque del ciclo oficial se marca solo
// Medidas de seguridad: el scouter solo marca las que se cumplen (en salidas, campamentos y servicios se suman las del segundo grupo)
const SES_SEG_BASE = ['Botiquín de primeros auxilios completo y a la mano', 'Revisé el lugar: terreno, riesgos y salidas de emergencia', 'Lista de asistencia, fichas médicas y teléfonos de emergencia a la mano',
  'Alergias y medicamentos de los jóvenes revisados', 'Agua para hidratarse durante toda la actividad', 'Mínimo dos adultos presentes con los jóvenes (protección al menor)',
  'Plan B en caso de lluvia, frío o calor', 'Material y juegos revisados (sin riesgos)', 'Conteo de jóvenes al inicio, en los traslados y al cierre', 'Los jóvenes salen solo con su padre, madre o persona autorizada'];
const SES_SEG_SALIDA = ['Autorizaciones firmadas por los padres (FAES)', 'Transporte seguro, con conductor y seguro vigente', 'Fuego, herramientas y cocina solo con supervisión de un adulto',
  'Ruta, horarios y lugar compartidos con los padres', 'Dos scouters con teléfono y señal para emergencias', 'Ubicación del hospital o centro de salud más cercano'];
const sesTitulo = d => d.titulo || ((d.prog && d.prog.contribuye) || []).map(k => (SES_CONTRIB.find(x => x[0] === k) || [])[1]).filter(Boolean).join(' · ');

// Banco estándar de bloques de una reunión (el consejo cambia de nombre según la sección). Es el punto de partida; cada bloque se puede editar.
function sesBanco(sec) {
  const consejo = { Manada: 'Consejo de Roca', Tropa: 'Consejo de Patrulla', Comunidad: 'Consejo de Equipo / Asamblea', Clan: 'Consejo de Clan' }[sec] || 'Consejo';
  return [
    { act: 'Ceremonia de inauguración, honores a la bandera y oración scout', dur: 15, resp: 'Scouter de turno', obj: 'Mística, disciplina y encuadre de la reunión' },
    { act: 'Juego rompehielos / dinámica de integración', dur: 30, resp: 'Animación', obj: 'Activación física y trabajo en equipo' },
    { act: 'Actividad técnica / especialidades / sendero de progresión', dur: 45, resp: 'Scouters y guías', obj: 'Desarrollo de competencias y adelanto personal' },
    { act: consejo, dur: 30, resp: 'Guías', obj: 'Evaluación y toma de acuerdos' },
    { act: 'Gran juego de aplicación', dur: 45, resp: 'Jefatura de sección', obj: 'Aplicación práctica de lo aprendido y diversión' },
    { act: 'Ceremonia de clausura, entrega de insignias y avisos', dur: 15, resp: 'Jefe de sección', obj: 'Cierre formativo y retroalimentación' }];
}
const sesNuevoBloque = o => ({ id: 'b' + Math.random().toString(36).slice(2, 8), k: '', t: '', e: '', act: '', dur: '', resp: '', obj: '', desc: '', mat: '', ...o });
// Un "camino" (Comunidad) solo dice "Camino 2": se le antepone el eje (Cenit, Cúspide…) para distinguirlo; en las demás secciones se deja el nombre tal cual.
const sesEsCamino = (sec, x) => x && x.t === 'item' && PLAN_REGLA[sec] && PLAN_REGLA[sec].unidad !== 'act';
function sesItemRotulo(sec, x) {
  if (!sesEsCamino(sec, x)) return x.l;
  const ej = ((CATALOGO[sec] || {}).ejes || []).find(e => e.id === x.e);
  return ej && ej.simbolo && x.l.indexOf(ej.simbolo) < 0 ? `${ej.simbolo} · ${x.l}` : x.l;
}
const sesRecorta = (t, n) => { t = String(t || ''); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
// Cabecera, bloques y campos libres de un programa. Una sesión de la versión anterior (solo con actividades) se convierte en bloques al abrirla.
function sesProg(d) {
  if (!d.prog) d.prog = { eje: '', objetivo: '', materiales: '', seguridad: [], anexos: '', responsable: '', contribuye: [],
    bloques: (d.acts || []).map(a => sesNuevoBloque({ k: sesEsLibre(a) ? '' : a.k, act: a.l, e: a.e || '', t: sesEsLibre(a) ? '' : (a.t || 'item') })) };
  d.prog.bloques = d.prog.bloques || []; d.prog.contribuye = d.prog.contribuye || [];
  if (typeof d.prog.seguridad === 'string') { d.prog.seguridadOtra = d.prog.seguridad; d.prog.seguridad = []; }
  d.prog.seguridad = d.prog.seguridad || [];
  if (d.prog.extras) { const ex = d.prog.extras; delete d.prog.extras; ex.forEach(x => d.prog.bloques.push(sesNuevoBloque({ act: x.n, desc: x.v }))); }   // los campos adicionales de antes ahora son bloques
  return d.prog;
}
// Las actividades del ciclo oficial que lleva el programa (cuentan como cumplidas para quien asista)
function sesSyncActs(d) {
  const vistos = {}; d.acts = sesProg(d).bloques.filter(b => b.k && !vistos[b.k] && (vistos[b.k] = 1)).map(b => ({ k: b.k, l: b.act, e: b.e || '', t: b.t || 'item' }));
}
// Materiales del programa = el material de cada bloque, sin repetir
function sesMateriales(d) {
  const vistos = new Set(), out = [];
  sesProg(d).bloques.forEach(b => String(b.mat || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean).forEach(m => { const k = m.toLowerCase(); if (!vistos.has(k)) { vistos.add(k); out.push(m); } }));
  return out.join(', ');
}
// Eje temático del ciclo oficial que rige en la fecha del programa
function sesEjeCiclo(s, d) { const ver = sesUltimaVersion(s, d.fecha), e = ver && ver.final.find(x => x.t === 'eje'); return e ? e.l : ''; }
// Lo que se calcula solo antes de guardar: actividades del ciclo, materiales y eje temático
function sesSincronizar(s, d) { sesSyncActs(d); const P = sesProg(d); P.materiales = sesMateriales(d); const e = sesEjeCiclo(s, d); if (e) P.eje = e; }
const sesHm = m => m == null ? '' : sesPad(Math.floor(m / 60) % 24) + ':' + sesPad(m % 60);
// Hora de inicio y de fin de cada bloque, a partir de la hora de la sesión y la duración de cada uno
function sesHoras(d) {
  const p = sesProg(d), t = /^(\d{2}):(\d{2})$/.exec(d.hora || ''); let m = t ? (+t[1]) * 60 + (+t[2]) : null;
  return p.bloques.map(b => { const ini = m, dur = Number(b.dur) || 0; if (m !== null) m += dur; return { ini, fin: m, dur }; });
}
const sesHoraTxt = (h, b) => h.ini != null ? `${sesHm(h.ini)}–${sesHm(h.fin)}` : (Number(b.dur) ? b.dur + ' min' : '—');
const sesDurTxt = min => min >= 60 ? `${Math.floor(min / 60)} h${min % 60 ? ' ' + (min % 60) + ' min' : ''}` : min + ' min';

// ---- Asistencia y cuota: borrador -> enviada (en validación) -> validada. Corregir una validada exige un motivo y queda en la bitácora (r.hist) ----
const SES_EST = { borrador: ['✏️ Borrador', '#e2e8f0', '#475569'], enviada: ['📨 En validación', '#fef3c7', '#92400e'], validada: ['🔒 Validada', '#dcfce7', '#166534'] };
const sesAsisDe = r => r.asis || { estado: 'borrador' };
const sesBloq = r => sesAsisDe(r).estado !== 'borrador';
const sesEstBadge = r => { const e = SES_EST[sesAsisDe(r).estado] || SES_EST.borrador; return `<span class="badge" style="background:${e[1]};color:${e[2]}">${e[0]}</span>`; };
// Avisos: entradas de la bitácora de otro scouter que todavía no marco como vistas
const sesAvisos = (r, email) => (r.hist || []).filter(h => h.email !== email && ['reabrir', 'cambios', 'envio'].includes(h.tipo) && !(h.vistos || {})[email]);
const sesCuotaTxt = c => c && c.c ? `${c.c === 'Otro' && c.o ? c.o : c.c} ${dinero(Number(c.m) || 0)}` : 'sin cuota';
function sesCambioTxt(s, c) {
  const nom = em => { const m = s.miembros.find(x => x.email.toLowerCase() === em); return m ? m.nombre : em; };
  const al = k => (SES_ASIS.find(x => x[0] === k) || [])[1] || 'sin marcar';
  const val = (f, v) => f === 'prog.contribuye' ? String(v || '').split(',').filter(Boolean).map(k => (SES_CONTRIB.find(x => x[0] === k) || [])[1] || k).join(', ') || '—' : (v === '' || v == null ? '—' : String(v));
  if (c.k === 'a') return `${nom(c.em)}: asistencia ${al(c.de)} → ${al(c.a)}`;
  if (c.k === 'c') return `${nom(c.em)}: cuota ${sesCuotaTxt(c.de)} → ${sesCuotaTxt(c.a)}`;
  if (c.k === 'f') return `${c.n}: “${val(c.f, c.de)}” → “${val(c.f, c.a)}”`;
  if (c.op === 'add') return `Bloque agregado: ${c.act || '(sin nombre)'}`;
  if (c.op === 'del') return `Bloque quitado: ${c.act || '(sin nombre)'}`;
  if (c.op === 'orden') return 'Cambió el orden de los bloques';
  return `Bloque “${c.act || '(sin nombre)'}” · ${c.n}: “${val('', c.de)}” → “${val('', c.a)}”`;
}
// Estado de la asistencia y los botones que corresponden a quien la está viendo
function sesAsisEstadoHtml(s, r) {
  const AS = sesAsisDe(r), est = AS.estado, yo = me().email, b = (acc, txt, extra) => `<button type="button" class="btn ${extra || ''}" data-sacc="${acc}" style="padding:5px 12px;min-height:0;font-size:13px;margin:2px 4px 2px 0">${txt}</button>`;
  let msg = '', btns = '';
  const esSc = me().rol === 'scouter', evalCerrada = !!(r.eval && r.eval.estado === 'cerrada');
  if (est === 'borrador') {
    if (AS.pedido) msg += `<div class="hint" style="background:#fef3c7;color:#92400e;margin:6px 0">↩ <b>${esc(AS.pedido.by)}</b> pidió cambios (${consFecha(AS.pedido.at)}): “${esc(AS.pedido.comment)}”</div>`;
    if (AS.reabierta) msg += '<div class="hint" style="background:#ede9fe;color:#5b21b6;margin:6px 0">✏️ <b>Corrección en curso.</b> Lo que cambies queda en la bitácora y los demás scouters recibirán el aviso.</div>';
    msg += esSc ? '<small style="color:var(--mut)">Cuando el programa, la asistencia y la cuota estén listos, envíalos a validar: los otros scouters de la sección los validan (por mayoría; si eres el único, se validan al enviar) y quedan bloqueados. Si otro scouter pide cambios, edítalos aquí y vuelve a enviar.</small>'
      : '<small style="color:var(--mut)">Cuando el programa del sábado esté listo, envíalo: los scouters del Clan lo revisan y lo validan. Si piden cambios los verás aquí; edítalo y vuelve a enviarlo.</small>';
    btns = b('enviar', '📨 Enviar a validar');
  } else if (est === 'enviada') {
    const falta = (AS.req || []).filter(q => !(AS.votos || {})[q.email]).map(q => q.nombre), debo = (AS.req || []).some(q => q.email === yo) && !(AS.votos || {})[yo], hay = (AS.cEnv == null ? 1 : AS.cEnv) + Object.keys(AS.votos || {}).length;
    msg = `<div style="font-size:13px;margin:6px 0">Enviado por <b>${esc(AS.envio.nombre)}</b> (${consFecha(AS.envio.at)}). Validaciones: <b>${hay} de ${AS.need || 1}</b> necesarias${AS.n > 2 ? ` (mayoría de ${AS.n} scouters)` : ''}. Pueden validar: <b>${esc(falta.join(', ') || '—')}</b>. Mientras tanto nada se puede cambiar: quien quiera modificar algo pide cambios.</div>`;
    btns = AS.envio.email === yo ? b('retirar', '↩ Retirar envío', 'sec') : debo ? b('aprobar', '✔ Validar') + b('cambios', '✎ Pedir cambios', 'sec') : '';
  } else {
    const v = (r.hist || []).filter(h => h.tipo === 'validacion').pop();
    msg = `<div style="font-size:13px;margin:6px 0">🔒 ${esc((v && v.texto) || 'Validada')}${AS.validadaAt ? ' · ' + consFecha(AS.validadaAt) : ''}. ${evalCerrada ? 'Además ya está <b>evaluado</b>: no se puede modificar de ninguna manera.' : esSc ? 'Todo está bloqueado: para cambiar algo usa “Corregir”, con el motivo.' : 'Todo está bloqueado: si algo debe cambiar, avisa a tus scouters.'}</div>`;
    btns = esSc && !evalCerrada ? b('reabrir', '✏️ Corregir (con motivo)', 'sec') : '';
  }
  return `<div style="margin:4px 0"><span style="font-weight:600">${sesEstBadge(r)}</span>${msg}${s.puede ? `<div>${btns}</div>` : ''}</div>`;
}
// Bitácora de cambios de la asistencia y cuota, y los avisos para el scouter
function sesBitacoraHtml(s, r) {
  const yo = me().email, hist = r.hist || [], av = s.puede ? sesAvisos(r, yo) : [];
  const acc = { envio: 'envió el programa, la asistencia y la cuota a validar', retiro: 'retiró el envío', cambios: 'pidió cambios', reabrir: 'reabrió el programa validado para corregirlo', evaluacion: 'cerró la evaluación' };
  const ico = { envio: '📨', retiro: '↩', cambios: '↩', reabrir: '✏️', validacion: '🔒', evaluacion: '⭐' };
  const fila = h => {
    const cab = h.tipo === 'validacion' ? `<b>Validada.</b> ${esc(h.texto || '')}` : `<b>${esc(h.email === yo ? 'Tú' : h.by)}</b> ${acc[h.tipo] || h.tipo}${h.texto ? `: “${esc(h.texto)}”` : ''}`;
    const cc = h.tipo === 'reabrir' ? ((h.cambios || []).length ? `<ul style="margin:3px 0 0 18px;padding:0">${h.cambios.map(c => `<li>${esc(sesCambioTxt(s, c))}</li>`).join('')}</ul><small style="color:var(--mut)">Cambios hechos por: ${esc(Object.values(h.editores || {}).join(', '))}</small>` : '<div><small style="color:var(--mut)">Aún sin cambios.</small></div>') : '';
    return `<div style="padding:5px 8px;border-bottom:1px solid var(--bd);font-size:13px;${av.includes(h) ? 'background:#fef9c3;' : ''}"><small style="color:var(--mut)">${consFecha(h.at)}</small> ${ico[h.tipo] || ''} ${cab}${av.includes(h) ? ' <span class="badge" style="background:#f59e0b;color:#fff">nuevo</span>' : ''}${cc}</div>`;
  };
  const aviso = av.length ? `<div class="hint" style="background:#fef3c7;color:#92400e;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0">🔔 Hay ${av.length} aviso${av.length > 1 ? 's' : ''} de otro scouter sobre este programa. <button type="button" class="btn" data-sacc="visto" style="padding:4px 12px;min-height:0;font-size:13px">Enterado</button></div>` : '';
  return aviso + (hist.length ? `<details style="margin-top:6px"${av.length || sesAsisDe(r).reabierta ? ' open' : ''}><summary style="cursor:pointer;font-size:13px"><b>Bitácora de validación y cambios</b> (${hist.length})</summary>${hist.slice().reverse().map(fila).join('')}</details>` : '');
}
function sesBitDom() { const s = S.ses, r = s && s.list.find(x => x.id === s.abierta), el = $('#ses-bit'); if (r && el) el.innerHTML = sesBitacoraHtml(s, r); }
// Lo que cambia en el servidor (estado, bitácora) se copia al programa abierto
function sesTomar(r, rec) { r.data = rec.data; r.updated = rec.updated; r.by = rec.by; r.asis = rec.asis; r.hist = rec.hist; r.eval = rec.eval; }
const sesEvBadge = r => { const v = r.eval; if (!v) return '';
  if (v.estado !== 'cerrada') return '<span class="badge" style="background:#e0e7ff;color:#3730a3">⭐ Evaluación en curso</span>';
  return v.pct == null ? '<span class="badge" style="background:#e2e8f0;color:#475569">⭐ No se realizó</span>' : `<span class="badge" style="background:${v.aprueba ? '#dcfce7' : '#fee2e2'};color:${v.aprueba ? '#166534' : '#991b1b'}">⭐ ${v.pct} %</span>`; };
// Actividades que no se realizaron (evaluación cerrada con "No se realizó") y vuelven a sugerirse en los programas posteriores, las del ciclo primero
function sesPendientes(list, r) {
  const f = (r.data && r.data.fecha) || '', out = [], noRe = (r.data.prog && r.data.prog.noRe) || [];
  list.forEach(x => {
    if (x.id === r.id || x.deleted || !x.eval || x.eval.estado !== 'cerrada' || !((x.data.fecha || '') < f)) return;
    const bl = (x.data.prog && x.data.prog.bloques) || [];
    Object.keys(x.eval.items || {}).forEach(id => {
      const it = x.eval.items[id]; if (it.r !== 'noreal' || it.rep === false) return;
      const b = bl.find(z => z.id === id) || (id === 'total' ? sesNuevoBloque({ act: sesTitulo(x.data) || 'Programa del ' + sesFechaTxt(x.data.fecha) }) : null); if (!b) return;
      const key = x.id + '|' + id;
      const hecho = list.some(y => !y.deleted && (y.data.fecha || '') > (x.data.fecha || '') && ((y.data.prog && y.data.prog.bloques) || []).some(z => z.reDe === key || (b.k && z.k === b.k)));
      if (!hecho && !noRe.includes(key)) out.push({ key, de: x, b });
    });
  });
  return out.sort((a, c) => (c.b.k ? 1 : 0) - (a.b.k ? 1 : 0) || a.de.data.fecha.localeCompare(c.de.data.fecha));
}
function sesPendHtml(s, r) {
  const p = sesPendientes(s.list, r); if (!p.length) return '';
  return `<div class="hint" style="background:#fff7ed;border-color:#fdba74;color:#9a3412;margin:8px 0"><b>↻ Pendientes por reprogramar</b> <small>(no se realizaron en un programa anterior; las del ciclo van primero)</small>
    ${p.map(x => `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;border-top:1px solid #fed7aa;padding:5px 0;margin-top:4px"><span style="flex:1;min-width:200px">${x.b.k ? '📌 ' : ''}<b>${esc(x.b.act)}</b> <small>· del ${esc(sesFechaTxt(x.de.data.fecha))}</small></span>
      <button type="button" class="btn" data-sre-add="${esc(x.key)}" style="padding:3px 11px;min-height:0;font-size:12px">＋ Agregar a este programa</button>
      <button type="button" class="btn sec" data-sre-no="${esc(x.key)}" style="padding:3px 11px;min-height:0;font-size:12px">No reprogramar</button></div>`).join('')}</div>`;
}
// Resumen de la evaluación dentro del programa (la evaluación se hace en la pestaña Evaluación)
function sesEvResumenHtml(s, r) {
  const v = r.eval, est = sesAsisDe(r).estado;
  if (v && v.estado === 'cerrada') return `<div class="panel" style="border-left:5px solid ${v.pct == null ? '#94a3b8' : v.aprueba ? '#16a34a' : '#dc2626'}"><b>⭐ Evaluación</b> ${sesEvBadge(r)}
    <div style="font-size:13px;margin-top:4px">${v.pct == null ? 'Ninguna actividad se realizó.' : `${v.pct} % de las actividades funcionó: ${v.aprueba ? 'evaluación aprobatoria' : 'no llega al 60 %'}.`}${v.noreal ? ` ${v.noreal} no se realizó${v.noreal === 1 ? '' : 'ron'}.` : ''} El programa ya está evaluado: no se puede modificar.</div></div>`;
  if (est === 'validada' && s.puede && me().rol === 'scouter') return `<div class="panel" style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><span style="font-size:13px">⭐ ${v ? 'Evaluación en curso.' : 'Cuando se realice la actividad, evalúa qué funcionó.'}</span>
    <button class="btn sec" data-ses-evaluar="1" style="padding:5px 12px;min-height:0;font-size:13px">Ir a evaluar</button></div>`;
  return '';
}

async function sesAcc(accion) {
  const s = S.ses, r = s && s.list.find(x => x.id === s.abierta); if (!r || !s.puede) return;
  let motivo = '';
  if (accion === 'cambios') motivo = prompt('¿Qué cambios pides? (le llegan a quien envió la asistencia)');
  if (accion === 'reabrir') motivo = prompt('¿Por qué se corrige una asistencia ya validada? Queda en la bitácora y se avisa a los demás scouters.');
  if (motivo === null) return;
  if ((accion === 'cambios' || accion === 'reabrir') && !String(motivo).trim()) return toast('Escribe el motivo.', 3500);
  if (accion === 'enviar') {
    if (!r.data.hora) { const h = document.querySelector('[data-sf="hora"]'); if (h) { h.scrollIntoView({ block: 'center' }); h.focus(); } return toast('Falta la hora de inicio del programa. Captúrala antes de enviarlo a validar.', 5000); }
    if (!confirm('Al enviarla, la asistencia, la cuota, la fecha y el tipo quedan bloqueados mientras se validan. ¿Enviar?')) return;
    if (!(await sesPersist(r))) return;
  }
  const y = window.scrollY;
  try {
    const j = await API.sesAccion(s.sec, { id: r.id, accion, motivo: String(motivo).trim(), baseUpdated: r.updated });
    sesTomar(r, j.record);
    if (j.conflict) toast('Otro scouter cambió este programa: se cargó su versión. Revísalo y vuelve a intentarlo.', 5000);
    else if (accion !== 'visto') toast({ enviar: 'Enviada a validar', retirar: 'Envío retirado', aprobar: 'Listo, la validaste', cambios: 'Se pidieron los cambios', reabrir: 'Reabierta para corregir' }[accion] + (r.asis && r.asis.estado === 'validada' && accion === 'enviar' ? ': como eres el único scouter, quedó validada' : ''), 3500);
    s.err = '';
  } catch (e) { toast(e.message, 5000); }
  drawSesiones(); window.scrollTo(0, y);
}

// ---- PDF del programa: formato oficial P6.3 (se rellena el PDF original) y versión práctica (tabla minuto a minuto para usar en la actividad) ----
// Nombre corto de cada medida de seguridad (el campo del formato P6.3 es pequeño)
const SES_SEG_CORTA = { 0: 'Botiquín', 1: 'Lugar revisado', 2: 'Fichas médicas y teléfonos', 3: 'Alergias y medicamentos', 4: 'Agua', 5: 'Mínimo 2 adultos', 6: 'Plan B', 7: 'Material revisado', 8: 'Conteo de jóvenes', 9: 'Salida con padres o autorizado' };
const SES_SEG_CORTA_SALIDA = ['Autorizaciones FAES', 'Transporte seguro', 'Fuego y herramientas supervisados', 'Ruta compartida a padres', '2 scouters con teléfono', 'Hospital cercano'];
const sesSegCorta = x => { let i = SES_SEG_BASE.indexOf(x); if (i >= 0) return SES_SEG_CORTA[i]; i = SES_SEG_SALIDA.indexOf(x); return i >= 0 ? SES_SEG_CORTA_SALIDA[i] : x; };
const sesNorm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function sesEjeNombre(s, id) { const C = CATALOGO[s.sec], e = C && (C.ejes || []).find(x => x.id === id); return e ? e.nombre : ''; }
function sesDatosPdf(s, r) {
  const d = r.data, P = sesProg(d), hrs = sesHoras(d), tot = hrs.reduce((a, h) => a + h.dur, 0), ejeTxt = sesEjeCiclo(s, d) || P.eje || '';
  const ini = hrs.length && hrs[0].ini != null ? sesHm(hrs[0].ini) : (d.hora || ''), fin = hrs.length && hrs[hrs.length - 1].fin != null ? sesHm(hrs[hrs.length - 1].fin) : '';
  const eje = EJES.find(e => sesNorm(ejeTxt).includes(sesNorm(e.name)));
  return { d, P, hrs, tot, ejeTxt, ini, fin, eje };
}
// Los datos del programa como los espera el formato oficial P6.3 (el mismo del formato "Programa de actividades" del Clan)
function sesPdfOficial(s, r) {
  const { d, P, hrs, tot, ejeTxt, fin, eje } = sesDatosPdf(s, r), c = P.contribuye;
  return { type: 'programa', title: sesTitulo(d), photos: [], data: { grupo: CONFIG.GRUPO, seccion: s.sec, nombreSeccion: s.sec, scouter: P.responsable, lugar: d.lugar,
    seguridad: [...P.seguridad.map(sesSegCorta), P.seguridadOtra].filter(Boolean).join('; '), objetivo: P.objetivo, materiales: sesMateriales(d), eje: eje ? eje.n : 0,
    horaInicio: d.hora, horaFin: fin, fecha: d.fecha, duracion: tot ? sesDurTxt(tot) : '', cEtapas: c.includes('etapas'), cEsp: c.includes('esp'), cAventuras: c.includes('adv'), cMundo: c.includes('mundo'),
    filas: P.bloques.map((b, i) => ({ tiempo: sesHoraTxt(hrs[i], b), actividad: b.act, responsable: b.resp, funciono: false })), anexos: P.anexos } };
}
function sesPdfPractico(s, r) {
  const { d, P, hrs, tot, ejeTxt, fin } = sesDatosPdf(s, r);
  return { titulo: 'PROGRAMA DE ' + String(d.tipo || 'Reunión').toUpperCase(), grupo: CONFIG.GRUPO, seccion: s.sec, color: (CATALOGO[s.sec] || {}).color, fecha: d.fecha, hora: d.hora, lugar: d.lugar, tipo: d.tipo || 'Reunión',
    tema: sesTitulo(d), responsable: P.responsable, eje: ejeTxt, objetivo: P.objetivo, materiales: sesMateriales(d), cierre: fin, duracion: tot ? sesDurTxt(tot) : '',
    filas: P.bloques.map((b, i) => ({ hora: hrs[i].ini != null ? sesHm(hrs[i].ini) : '', dur: Number(b.dur) || 0, eje: sesEjeNombre(s, b.e) || ejeTxt, obj: b.obj, resp: b.resp, act: b.act, desc: b.desc, mat: b.mat })) };
}
async function sesPdf(kind) {
  const s = S.ses, r = s && s.list.find(x => x.id === s.abierta); if (!r) return;
  if (kind !== 'aviso' && !r.data.hora) { const h = document.querySelector('[data-sf="hora"]'); if (h && !h.disabled) { h.scrollIntoView({ block: 'center' }); h.focus(); } return toast('Falta la hora de inicio del programa. Captúrala antes de generar el PDF.', 5000); }
  const btn = document.querySelector(`[data-ses-pdf="${kind}"]`), txt0 = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = 'Generando…'; }
  try {
    if (s.puede && (!sesBloq(r) || r._avisoSucio)) await sesPersist();
    const bytes = kind === 'aviso' ? await avPdf(s, r) : kind === 'oficial' ? await PDFGen.build(sesPdfOficial(s, r), { nombre: me().nombre, email: me().email }, async () => '') : await PDFGen.buildPractico(sesPdfPractico(s, r));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const a = document.createElement('a'); a.href = url; a.download = `${kind === 'aviso' ? 'Aviso de salida' : kind === 'oficial' ? 'Programa P6.3' : 'Programa práctico'} ${s.sec} ${r.data.fecha || ''}.pdf`; document.body.appendChild(a); a.click(); a.remove();
    S.sesPdfUrl = url;
  } catch (e) { alert('No se pudo generar el PDF:\n' + e.message); }
  finally { if (btn) { btn.disabled = false; btn.textContent = txt0; } }
}

// Los jóvenes del Clan arman sus propios programas del sábado con este mismo módulo; los validan los scouters del Clan
const esClanJoven = u => !!u && u.rol === 'scout' && u.seccion === 'Clan';
const clanProgramaHomeHtml = () => `<div class="panel" style="padding:8px 14px;margin:6px 0;display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap">
  <span style="font-size:14px">📋 <b>Programa Semanal del Clan</b> · Ustedes arman el programa de cada sábado; los scouters del Clan lo validan.</span>
  <button class="btn sec" data-ses-clan="1" style="padding:5px 12px;min-height:0;font-size:13px">Abrir</button></div>`;
function sesSecciones(u) {
  const isGlobal = u.asignados.indexOf('*') > -1 || u.email === 'mic2.uruapan@scouts.org.mx' || u.email === 'admin.me.gp2.uruapan@gmail.com';
  let secs = Object.keys(CATALOGO);
  if (!isGlobal) { const mias = secs.filter(x => u.asignados.includes(x)); secs = mias.length ? mias : secs.filter(x => x === u.seccion); }
  return { secs: secs.length ? secs : Object.keys(CATALOGO), isGlobal };
}

async function viewProgramaSemanal() {
  if (S.ses && S.ses.t) await sesPersist();
  setHeader(); app().className = 'wide';
  const u = me(), cj = esClanJoven(u), { secs, isGlobal } = cj ? { secs: ['Clan'], isGlobal: false } : sesSecciones(u), opts = isGlobal ? [...secs, 'Todas'] : secs;
  if (cj || !avPuedeVer()) S.sesModo = 'programa';
  const modoAv = S.sesModo === 'aviso';
  const sec = opts.includes(S.sesSec) ? S.sesSec : (isGlobal ? 'Todas' : (secs.includes(u.seccion) ? u.seccion : secs[0]));
  S.sesSec = sec;
  const pill = x => `<button class="btn ${x === sec ? '' : 'sec'}" data-ses-sec="${x}" style="padding:5px 11px;min-height:0;font-size:12px;border-radius:999px;${x === sec && CATALOGO[x] ? `background:${CATALOGO[x].color};border-color:${CATALOGO[x].color};color:#fff;` : ''}">${x === 'Todas' ? '🗂 Todas (agenda unificada)' : esc(x)}</button>`;
  app().innerHTML = `${cj ? '<div style="margin-bottom:10px"><button class="btn sec" data-ses-home="1" style="padding:7px 13px;min-height:0;font-size:13px">← Volver al inicio</button></div>' : scouterTabBar(modoAv ? 'aviso' : 'programa')}${opts.length > 1 ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${opts.map(pill).join('')}</div>` : ''}<div id="ses-body"><p class="empty">${modoAv ? 'Cargando los avisos de salida…' : 'Cargando el programa…'}</p></div>`;
  if (!cj) bindTabBarEvents();
  app().onclick = sesClick;
  const lista = sec === 'Todas' ? secs : [sec];
  const pSc = !cj && sec !== 'Todas' ? API.scouts() : null; if (pSc) pSc.catch(() => {});   // la lista de integrantes se pide al mismo tiempo que los programas
  const cargas = await Promise.all(lista.map(async x => { try { return { sec: x, rs: await API.secGet(x) }; } catch (e) { return { sec: x, rs: [], err: e.message }; } }));
  if (S.sesSec !== sec || !$('#ses-body')) return;
  const ses = { sec, todas: sec === 'Todas', puede: sec !== 'Todas' && (cj ? API.secEscribeSes(u, sec) : API.secEscribe(u, sec)), saving: false, t: null, err: cargas.map(c => c.err).filter(Boolean).join(' · '),
    list: cargas.flatMap(c => c.rs.filter(r => r.type === 'sesion').map(r => ({ ...r, sec: c.sec }))),
    ofs: sec === 'Todas' ? [] : cargas[0].rs.filter(r => r.type === 'cicloOficial'), cal: sec === 'Todas' ? [] : calVigentes(cargas[0].rs), miembros: [], abierta: S.sesAbierta || null };
  if (cj) ses.miembros = ((cargas[0].rs.find(r => r.type === 'miembros') || {}).data || []).slice().sort((a, b) => a.nombre.localeCompare(b.nombre));
  else if (sec !== 'Todas') {
    ses.dir = (((cargas[0].rs.find(r => r.type === 'membresia') || {}).data) || {}).personas || [];   // listado de membresía (CUM, vencimientos, teléfonos) que carga el administrador
    try { const todos = await pSc; ses.todos = todos; ses.miembros = todos.filter(m => m.email && m.rol !== 'scouter' && m.rol !== 'inactivo' && (m.seccion || '') === sec).sort((a, b) => a.nombre.localeCompare(b.nombre)); }
    catch (e) { ses.err = (ses.err ? ses.err + ' · ' : '') + 'No se pudo leer la lista de integrantes: ' + e.message; }
  }
  if (S.sesSec !== sec || !$('#ses-body')) return;
  S.ses = ses; drawSesiones();
}

function drawSesiones() {
  const s = S.ses; if (!s || !$('#ses-body')) return;
  if (s.abierta && s.list.some(r => r.id === s.abierta)) { if (S.sesModo === 'aviso') drawAvisoDetalle(); else drawSesDetalle(); } else { s.abierta = S.sesAbierta = null; drawSesLista(); }
}

// Lo que el calendario del ciclo oficial dice de una fecha: la actividad que la cubre y el tipo de programa que le corresponde (Campamento, Servicio, Salida u Otro)
function sesCalDe(s, fecha) {
  for (const v of (s.cal || [])) { const it = v.items.find(i => calDiasDe(i).includes(fecha)); if (it) return { it, tipo: CAL_A_SES[it.tipo] || 'Otro' }; }
  return null;
}
// Al crear un programa o cambiarle la fecha (si aún no tiene bloques), toma el tipo del calendario del ciclo; devuelve true si lo cambió
function sesAplicarCal(s, d) {
  const c = sesCalDe(s, d.fecha); if (!c || d.tipo === c.tipo) return false;
  if (S.sesModo === 'aviso' && !['Salida', 'Campamento', 'Servicio'].includes(c.tipo)) return false;   // un aviso de salida siempre es fuera del local
  d.tipo = c.tipo; if (!d.lugar || d.lugar === 'Local Scout') d.lugar = '';
  toast(`Según el calendario del ciclo ese día hay: ${CAL_ICO[c.it.tipo] || ''} ${c.it.tipo}${c.it.txt ? ' – ' + c.it.txt : ''}. El tipo del programa quedó como «${c.tipo}» (puedes cambiarlo).`, 6000);
  return true;
}

function sesUltimaVersion(s, fecha) { const of = ofVigente(s.ofs, fecha), v = of && of.data && of.data.versiones; return v && v.length ? v[v.length - 1] : null; }

// Mes con el que abre la lista: el del próximo programa; si no hay, el del último; si no hay ninguno, el mes actual
function sesMesDefault(list) {
  const hoy = isoLocal(new Date()), f = list.map(r => r.data.fecha).filter(Boolean).sort(), prox = f.find(x => x >= hoy);
  return (prox || f[f.length - 1] || hoy).slice(0, 7);
}
function drawSesLista() {
  if (S.sesModo === 'aviso') return drawAvisoLista();
  const s = S.ses, body = $('#ses-body'), hoy = isoLocal(new Date());
  if (!s.mes || !/^\d{4}-\d{2}$/.test(s.mes)) s.mes = /^\d{4}-\d{2}$/.test(S.sesMes || '') ? S.sesMes : sesMesDefault(s.list);
  S.sesMes = s.mes;
  const delMes = s.list.filter(r => (r.data.fecha || '').slice(0, 7) === s.mes);
  const orden = [...delMes].sort((a, b) => (b.data.fecha || '').localeCompare(a.data.fecha || ''));
  const ver = sesUltimaVersion(s), items = ver ? ver.final.filter(x => x.t === 'item') : [];
  const cuenta = k => s.list.filter(r => (r.data.acts || []).some(a => a.k === k)).length, avisosTot = s.puede ? s.list.reduce((a, r) => a + sesAvisos(r, me().email).length, 0) : 0;
  const conSesion = items.filter(x => cuenta(x.k) > 0).length;
  const card = r => {
    const d = r.data, as = d.asistencia || {}, tot = Object.keys(as).length, pres = Object.values(as).filter(x => x === 'P').length, cuota = Object.values(d.cuota || {}).reduce((a, c) => a + sesMonto(c), 0);
    const nombres = ((d.prog && d.prog.bloques) || []).length ? d.prog.bloques.map(b => b.act).filter(Boolean) : (d.acts || []).map(a => a.l);
    const col = (CATALOGO[r.sec] || {}).color || '#64748b', pasada = (d.fecha || '9999') < hoy;
    return `<div class="panel" data-ses-open="${esc(r.id)}" data-ses-de="${esc(r.sec)}" style="cursor:pointer;border-left:5px solid ${col};margin:8px 0">
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline"><b>${esc(sesFechaTxt(d.fecha))}${d.hora ? ' · ' + esc(d.hora) : ''}</b>
        <span>${s.todas ? `<span class="badge" style="background:${col};color:#fff">${esc(r.sec)}</span> ` : ''}<span class="badge">${esc(d.tipo || 'Reunión')}</span> <span class="badge" style="background:${pasada ? '#e2e8f0' : '#dcfce7'};color:${pasada ? '#475569' : '#166534'}">${pasada ? 'Realizada' : 'Próxima'}</span> ${sesEstBadge(r)} ${sesEvBadge(r)}${s.puede && sesAvisos(r, me().email).length ? ' <span title="Aviso de otro scouter sin ver">🔔</span>' : ''}</span></div>
      <div style="font-size:15px;margin-top:2px">${esc(sesTitulo(d) || 'Programa sin enfoque definido')}${d.lugar ? ` <small style="color:var(--mut)">· ${esc(d.lugar)}</small>` : ''}</div>
      ${nombres.length ? `<div style="margin-top:4px">${nombres.slice(0, 4).map(a => `<span style="display:inline-block;background:#ece8fa;border-radius:999px;padding:2px 9px;font-size:12px;margin:2px 4px 2px 0">${esc(a)}</span>`).join('')}${nombres.length > 4 ? `<small style="color:var(--mut)">+${nombres.length - 4} más</small>` : ''}</div>` : ''}
      <div style="font-size:12px;color:var(--mut);margin-top:4px">${tot ? `Asistencia: ${pres} presentes de ${tot} marcados` : 'Sin asistencia registrada'}${cuota > 0 ? ` · Cuota recaudada: ${dinero(cuota)}` : ''}</div></div>`;
  };
  const cobertura = (!s.todas && items.length) ? `<div class="panel"><b>Actividades del ciclo oficial${ver.periodo ? ' ' + periodoCorto(ver.periodo.ini, ver.periodo.fin) : ''} (versión ${ver.v}) en el programa</b> <span class="badge">${conSesion}/${items.length}</span>
      <div style="margin-top:6px">${items.map(x => { const n = cuenta(x.k); return `<span title="${esc(x.d || '')}" style="display:inline-block;margin:2px 5px 2px 0;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:${n ? '#dcfce7' : '#fee2e2'};color:${n ? '#166534' : '#991b1b'}">${n ? '✓ ' + n + '× ' : '⚠ sin programar · '}${esc(sesItemRotulo(s.sec, x))}</span>`; }).join('')}</div></div>` : '';
  body.innerHTML = `
    <div class="panel" style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">
      <div><h2 style="margin:0">${s.todas ? 'Agenda unificada del Programa Semanal' : 'Programa Semanal de ' + esc(s.sec)}</h2>
        <small style="color:var(--mut)">${s.todas ? 'Reuniones, salidas y servicios de las 4 secciones, por fecha (solo lectura).' : ver ? `Ciclo oficial vigente${ver.periodo ? ' (' + periodoCorto(ver.periodo.ini, ver.periodo.fin) + ')' : ''}: versión ${ver.v}. Arma el programa de cada reunión con sus actividades; los jóvenes lo ven en su calendario.` : 'Aún no hay ciclo oficial aprobado: puedes armar programas con actividades del banco o libres y ligarlas al ciclo cuando se apruebe.'}</small></div>
      ${s.puede ? '<button class="btn" data-ses-new="1">➕ Nuevo programa</button>' : ''}</div>
    ${s.err ? `<div class="hint" style="background:#fee2e2;color:#991b1b">⚠ ${esc(s.err)}</div>` : ''}
    ${avisosTot ? `<div class="hint" style="background:#fef3c7;color:#92400e">🔔 Tienes ${avisosTot} aviso${avisosTot > 1 ? 's' : ''} de otro scouter sobre programas. Abre los programas marcados con 🔔.</div>` : ''}
    ${cobertura}
    <div class="panel" style="display:flex;justify-content:center;align-items:center;gap:12px;flex-wrap:wrap;padding:8px 12px"><button class="btn sec" data-ses-mes="-1" style="padding:4px 14px;min-height:0">‹</button>
      <b id="ses-mes" style="min-width:160px;text-align:center;font-size:16px">${esc(evMesTxt(s.mes))}</b><button class="btn sec" data-ses-mes="1" style="padding:4px 14px;min-height:0">›</button>
      <small style="color:var(--mut)">${orden.length} programa${orden.length === 1 ? '' : 's'}${s.mes !== hoy.slice(0, 7) ? ' · <a href="#" data-ses-mes="hoy">ir al mes actual</a>' : ''}</small></div>
    ${orden.length ? orden.map(card).join('') : `<p class="empty">${s.list.length ? `No hay programas en ${esc(evMesTxt(s.mes))}.` : 'Aún no hay programas.'}</p>`}`;
}

function drawSesDetalle() {
  const s = S.ses, r = s.list.find(x => x.id === s.abierta), d = r.data, est = sesAsisDe(r).estado, ed = s.puede && est === 'borrador', dis = ed ? '' : ' disabled', C = CATALOGO[s.sec];
  const P = sesProg(d), ver = sesUltimaVersion(s, d.fecha), ofer = ver ? ver.final.filter(x => ['item', 'esp', 'adv'].includes(x.t)) : [];
  const usados = new Set(P.bloques.map(b => b.k).filter(Boolean));
  const as = d.asistencia || {}, cu = d.cuota || {}, disA = dis;
  const cnt = c => s.miembros.filter(m => as[m.email.toLowerCase()] === c).length, sinMarcar = s.miembros.filter(m => !as[m.email.toLowerCase()]).length;
  const total = s.miembros.reduce((a, m) => a + sesMonto(cu[m.email.toLowerCase()]), 0);
  const fld = (lbl, inner, min) => `<div style="flex:1;min-width:${min || 150}px"><label class="lbl" style="font-size:12px">${lbl}</label>${inner}</div>`;
  const ejeCiclo = sesEjeCiclo(s, d), segs = [['Siempre', SES_SEG_BASE]].concat(['Salida', 'Campamento', 'Servicio'].includes(d.tipo) ? [['En salidas, campamentos y servicios', SES_SEG_SALIDA]] : []);
  const sp = (k, lbl, area, min) => fld(lbl, area ? `<textarea data-sp="${k}" rows="2"${dis}>${esc(P[k] || '')}</textarea>` : `<textarea rows="1" class="ag" data-una="1" data-sp="${k}"${dis}>${esc(P[k] || '')}</textarea>`, min);
  const hrs = sesHoras(d), totMin = hrs.reduce((a, h) => a + h.dur, 0);
  s.prev = []; const vistos = new Set(P.bloques.map(b => b.act.toLowerCase()));
  s.list.filter(x => x.id !== r.id).sort((a, b) => (b.data.fecha || '').localeCompare(a.data.fecha || '')).forEach(x => ((x.data.prog && x.data.prog.bloques) || []).forEach(b => {
    const n = (b.act || '').trim().toLowerCase(); if (n && !b.k && !vistos.has(n) && s.prev.length < 40) { vistos.add(n); s.prev.push(b); } }));
  const bloque = (b, i) => `<div class="panel" data-bloque="${esc(b.id)}" style="margin:8px 0;padding:10px;border-left:4px solid ${b.k ? C.color : '#94a3b8'}">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        <b data-bhora="${esc(b.id)}" style="min-width:92px;color:var(--p);font-size:13px">${esc(sesHoraTxt(hrs[i], b))}</b>
        <textarea rows="1" class="ag" data-una="1" data-sb="act" data-b="${esc(b.id)}" placeholder="Actividad" style="flex:2;min-width:200px"${dis}>${esc(b.act)}</textarea>
        <input type="number" data-sb="dur" data-b="${esc(b.id)}" min="0" step="5" value="${esc(b.dur)}" placeholder="min" style="width:92px;font:inherit;font-size:16px;padding:10px 11px;border:1px solid var(--bd);border-radius:10px;background:#fff"${dis}>
        ${ed ? `<span style="white-space:nowrap"><button type="button" class="btn sec" data-sb-mv="${esc(b.id)}" data-dir="-1" style="padding:3px 9px;min-height:0">↑</button> <button type="button" class="btn sec" data-sb-mv="${esc(b.id)}" data-dir="1" style="padding:3px 9px;min-height:0">↓</button> <button type="button" class="btn sec" data-sb-del="${esc(b.id)}" style="padding:3px 9px;min-height:0;color:#b91c1c;border-color:#b91c1c">✕</button></span>` : ''}</div>
      ${b.k ? `<small style="color:var(--mut)">📌 Del ciclo oficial: cuenta como cumplida para quien asista.</small>${(() => { const x = ofer.find(y => y.k === b.k); return x && sesEsCamino(s.sec, x) && x.d ? `<div style="font-size:13px;margin-top:3px"><b>${esc(sesItemRotulo(s.sec, x))}:</b> <span style="color:var(--mut)">${esc(x.d)}</span></div>` : ''; })()}` : ''}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
        ${fld('Responsable', `<textarea rows="1" class="ag" data-una="1" data-sb="resp" data-b="${esc(b.id)}"${dis}>${esc(b.resp)}</textarea>`)}
        ${fld('Objetivo', `<textarea rows="1" class="ag" data-una="1" data-sb="obj" data-b="${esc(b.id)}"${dis}>${esc(b.obj)}</textarea>`, 220)}
        ${fld('Material', `<textarea rows="1" class="ag" data-una="1" data-sb="mat" data-b="${esc(b.id)}"${dis}>${esc(b.mat)}</textarea>`)}</div>
      <div style="margin-top:6px"><label class="lbl" style="font-size:12px">Descripción / desarrollo (juegos, reglas, variantes)</label><textarea data-sb="desc" data-b="${esc(b.id)}" rows="3"${dis}>${esc(b.desc)}</textarea></div></div>`;
  const rotulo = { item: '', esp: 'Especialidad: ', adv: 'Aventura: ' };
  const agregar = ed ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center">
      <select id="ses-add-sel" style="flex:1;min-width:230px;width:auto"><option value="libre">Bloque en blanco (actividad libre)</option>
        ${ofer.length ? `<optgroup label="Del ciclo oficial v${ver.v}">${ofer.map(x => `<option value="of|${esc(x.k)}"${usados.has(x.k) ? ' disabled' : ''}>${rotulo[x.t] || ''}${esc(sesItemRotulo(s.sec, x))}${sesEsCamino(s.sec, x) && x.d ? ' — ' + esc(sesRecorta(x.d, 60)) : ''}${usados.has(x.k) ? ' (ya está)' : ''}</option>`).join('')}</optgroup>` : ''}
        <optgroup label="Banco estándar">${sesBanco(s.sec).map((b, i) => `<option value="bk|${i}">${esc(b.act)}</option>`).join('')}</optgroup>
        ${s.prev.length ? `<optgroup label="De programas anteriores">${s.prev.map((b, i) => `<option value="prev|${i}">${esc(b.act)}</option>`).join('')}</optgroup>` : ''}</select>
      <button type="button" class="btn" data-sb-add="1" style="min-height:0;padding:7px 14px">＋ Agregar bloque</button>
      ${P.bloques.length ? '' : '<button type="button" class="btn sec" data-sb-plantilla="1" style="min-height:0;padding:7px 14px">📋 Cargar la reunión estándar</button>'}</div>` : '';
  const fila = m => { const em = m.email.toLowerCase(), a = as[em] || '', c = cu[em] || {};
    return `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-bottom:1px solid var(--bd);padding:7px 0">
      <div style="flex:1;min-width:150px"><b style="font-size:14px">${esc(m.nombre)}</b></div>
      <div>${SES_ASIS.map(([k, l, col]) => `<button type="button" class="btn ${a === k ? '' : 'sec'}" data-sa="${esc(em)}" data-v="${k}"${disA} style="padding:4px 10px;min-height:0;font-size:12px;border-radius:999px;margin-right:3px;${a === k ? `background:${col};border-color:${col};color:#fff;` : ''}">${l}</button>`).join('')}</div>
      <div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap">
        <select data-scc="${esc(em)}"${disA} style="width:auto;padding:4px;font-size:12px"><option value="">Sin cuota</option><option${c.c === 'Cuota' ? ' selected' : ''}>Cuota</option><option${c.c === 'Otro' ? ' selected' : ''}>Otro</option></select>
        ${c.c === 'Otro' ? `<input type="text" data-sco="${esc(em)}" value="${esc(c.o || '')}" placeholder="¿Qué?"${disA} style="width:110px;padding:4px;font-size:12px">` : ''}
        ${c.c ? `<input type="number" min="0" step="1" data-scm="${esc(em)}" value="${c.m || ''}" placeholder="$"${disA} style="width:80px;padding:4px;font-size:12px">` : ''}</div></div>`; };
  $('#ses-body').innerHTML = `
    <div style="margin-bottom:10px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><button class="btn sec" data-ses-back="1" style="padding:7px 13px;min-height:0;font-size:13px">← Volver al Programa Semanal</button>
      <span><button class="btn sec" data-ses-pdf="oficial" style="padding:7px 13px;min-height:0;font-size:13px" title="Formato oficial P6.3 de la ASMAC, rellenado">📄 PDF oficial (P6.3)</button> <button class="btn sec" data-ses-pdf="practico" style="padding:7px 13px;min-height:0;font-size:13px" title="Tabla minuto a minuto para usar durante la actividad">📋 Programa práctico</button></span>
      <span id="ses-estado" style="font-size:12px;color:var(--mut);align-self:center"></span></div>
    <div class="panel" style="border-left:5px solid ${C.color}">
      <div id="ses-sinhora" class="hint" style="background:#fee2e2;border-color:#fca5a5;color:#991b1b;margin:0 0 10px;${ed && !d.hora ? '' : 'display:none'}">⚠ <b>Falta la hora de inicio.</b> Captúrala: el programa no se puede enviar a validar ni imprimir sin ella.</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        ${fld('Fecha', `<input type="date" data-sf="fecha" value="${esc(d.fecha || '')}"${disA}>`)}
        ${fld('Hora de inicio', `<input type="time" data-sf="hora" value="${esc(d.hora || '')}"${dis}>`)}
        ${fld('Tipo', `<select data-sf="tipo"${disA}>${SES_TIPOS.map(t => `<option${(d.tipo || 'Reunión') === t ? ' selected' : ''}>${t}</option>`).join('')}</select>`)}
        ${fld('Lugar', `<textarea rows="1" class="ag" data-una="1" data-sf="lugar"${dis}>${esc(d.lugar || '')}</textarea>`)}</div>
      <div style="margin-top:10px"><label class="lbl" style="font-size:12px">ESTE PROGRAMA CONTRIBUYE PARA EL DESARROLLO DE LA PROGRESIÓN PERSONAL</label>
        <div style="display:flex;gap:6px 18px;flex-wrap:wrap">${SES_CONTRIB.map(([k, l]) => `<label style="display:flex;gap:7px;align-items:center;font-size:14px"><input type="checkbox" data-scontrib="${k}"${P.contribuye.includes(k) ? ' checked' : ''}${dis} style="width:auto"> ${l}</label>`).join('')}</div></div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">
        ${sp('responsable', 'Scouter responsable')}
        ${ejeCiclo ? fld('Eje temático (del ciclo oficial vigente)', `<input type="text" value="${esc(ejeCiclo)}" disabled>`, 220) : sp('eje', 'Eje temático (aún no hay ciclo oficial: escríbelo)', false, 220)}</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">${sp('objetivo', 'Objetivo general', true, 220)}
        ${fld('Materiales (se arman solos con el material de cada bloque)', `<div id="ses-mats" style="min-height:60px;padding:9px 11px;border:1px solid var(--bd);border-radius:10px;background:#f3f3f6;font-size:14px">${esc(sesMateriales(d)) || '<span style="color:var(--mut)">Escribe el “Material” en cada bloque y aparecerá aquí.</span>'}</div>`, 220)}</div>
      <div style="margin-top:10px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><label class="lbl" style="font-size:12px;margin:0">MEDIDAS DE SEGURIDAD <span style="font-weight:400">(marca las que se cumplen)</span></label>
          ${ed ? '<button type="button" class="btn sec" data-sseg-all="1" style="padding:3px 11px;min-height:0;font-size:12px">✔ Marcar todas</button>' : ''}</div>
        ${segs.map(([g, l]) => `<div style="font-size:11px;color:var(--mut);margin-top:6px;text-transform:uppercase">${g}</div>${l.map(x => `<label style="display:flex;gap:8px;align-items:flex-start;padding:2px 0;font-size:14px"><input type="checkbox" data-sseg="${esc(x)}"${P.seguridad.includes(x) ? ' checked' : ''}${dis} style="width:auto;margin-top:3px"> ${esc(x)}</label>`).join('')}`).join('')}
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">${sp('seguridadOtra', 'Otra medida (opcional)', false, 220)}${sp('anexos', 'Anexos / FAES', false, 220)}</div></div></div>
    <div class="panel">${ed ? sesPendHtml(s, r) : ''}<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline"><b>Programa de la reunión</b>
        <small id="ses-tot" style="color:var(--mut)">${P.bloques.length ? `Duración total: <b>${sesDurTxt(totMin)}</b>${hrs.length && hrs[0].ini != null ? ` · ${sesHm(hrs[0].ini)} a ${sesHm(hrs[hrs.length - 1].fin)}` : ' · captura la hora de inicio para ver los horarios'}` : ''}</small></div>
      ${P.bloques.length ? P.bloques.map(bloque).join('') : '<p class="hint" style="margin:6px 0">Aún no hay bloques. Agrega actividades del ciclo oficial, del banco o libres, o carga la reunión estándar.</p>'}
      ${agregar}</div>
    ${avCard(s, r)}
    <div class="panel"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><b>Validación del programa, la asistencia y la cuota</b>
        ${ed && s.miembros.length ? '<button class="btn sec" data-sall="1" style="padding:5px 12px;min-height:0;font-size:12px">✔ Marcar a todos presentes</button>' : ''}</div>
      ${sesAsisEstadoHtml(s, r)}<div id="ses-bit">${sesBitacoraHtml(s, r)}</div>
      <div style="font-size:12px;color:var(--mut);margin:4px 0">Presentes ${cnt('P')} · Justificaron ${cnt('J')} · Faltaron ${cnt('A')} · Sin marcar ${sinMarcar} · <b>Cuota recaudada: ${dinero(total)}</b>. Una actividad del ciclo cuenta como cumplida para quien estuvo <b>presente</b>.</div>
      ${s.miembros.length ? s.miembros.map(fila).join('') : '<p class="empty">No hay integrantes registrados en esta sección.</p>'}</div>
    ${sesEvResumenHtml(s, r)}
    <div class="panel"><b>Notas / observaciones</b><textarea data-sf="notas" rows="4" placeholder="Qué pasó, acuerdos, pendientes…"${dis}>${esc(d.notas || '')}</textarea></div>
    ${ed ? '<div style="text-align:right"><button class="btn sec" data-ses-del="1" style="color:#b91c1c;border-color:#b91c1c">🗑 Eliminar programa</button></div>' : ''}`;
  const b = $('#ses-body'); b.oninput = b.onchange = sesCampo;
  if (!b._fo) { b._fo = 1; b.addEventListener('focusout', ev => { const s = S.ses; if (s && s.fechaPend && ev.target.dataset && ev.target.dataset.sf === 'fecha') setTimeout(() => { if (s.fechaPend && S.ses === s && s.abierta && $('#ses-body') === b) { s.fechaPend = false; const y = window.scrollY; drawSesDetalle(); window.scrollTo(0, y); } }, 250); }); }   // (onfocusout no existe como propiedad en los navegadores)
  sesEstado();
}
// Actualiza las horas de cada bloque y el total sin redibujar la pantalla (para no perder el cursor mientras se escribe)
function sesHorasDom() {
  const s = S.ses, r = s && s.list.find(x => x.id === s.abierta); if (!r) return;
  const d = r.data, P = sesProg(d), hrs = sesHoras(d), totMin = hrs.reduce((a, h) => a + h.dur, 0);
  const sh = $('#ses-sinhora'); if (sh) sh.style.display = d.hora ? 'none' : '';
  P.bloques.forEach((b, i) => { const el = document.querySelector(`[data-bhora="${b.id}"]`); if (el) el.textContent = sesHoraTxt(hrs[i], b); });
  const mt = $('#ses-mats'); if (mt) mt.innerHTML = esc(sesMateriales(d)) || '<span style="color:var(--mut)">Escribe el “Material” en cada bloque y aparecerá aquí.</span>';
  const t = $('#ses-tot'); if (t) t.innerHTML = P.bloques.length ? `Duración total: <b>${sesDurTxt(totMin)}</b>${hrs[0].ini != null ? ` · ${sesHm(hrs[0].ini)} a ${sesHm(hrs[hrs.length - 1].fin)}` : ' · captura la hora de inicio para ver los horarios'}` : '';
}

function sesEstado() {
  const el = $('#ses-estado'), s = S.ses; if (!el || !s) return;
  const r = s.list.find(x => x.id === s.abierta);
  el.textContent = s.saving ? 'Guardando…' : s.err ? '⚠ ' + s.err : !s.puede ? '👁 Solo lectura' : (r && sesBloq(r)) ? '🔒 Bloqueado: ' + (sesAsisDe(r).estado === 'enviada' ? 'en validación' : 'validado') : (r && r.updated ? 'Guardado ✓ ' + consFecha(r.updated) : '');
  el.style.color = s.err ? '#b91c1c' : 'var(--mut)';
}

function sesGuardar() { const s = S.ses; clearTimeout(s.t); s.t = setTimeout(() => { s.t = null; sesPersist(); }, 700); }
async function sesPersist(rec) {
  const s = S.ses; if (!s) return false;
  if (s.t) { clearTimeout(s.t); s.t = null; }
  const r = rec || s.list.find(x => x.id === s.abierta); if (!r) return false;
  if (sesBloq(r) && !r.deleted && !r._avisoSucio) return true;   // en validación o validado no hay nada que guardar (todo está bloqueado), salvo el aviso de salida
  if (!r.deleted && r.data && !sesBloq(r)) sesSincronizar(s, r.data);
  while (s.saving) await new Promise(res => setTimeout(res, 80));
  s.saving = true; sesEstado();
  try {
    const j = await API.secPut(s.sec, { id: r.id, type: 'sesion', data: r.data, baseUpdated: r.updated || 0, deleted: !!r.deleted }, CID);
    if (j.conflict) { sesTomar(r, j.record); s.err = ''; toast('Otro scouter cambió este programa: se cargó su versión.', 4500); s.saving = false; drawSesiones(); return false; }
    r.updated = j.record.updated; r.by = j.record.by; r.asis = j.record.asis; r.hist = j.record.hist; r.eval = j.record.eval; s.err = ''; r._avisoSucio = false; sesBitDom();
    if (r.deleted) s.list = s.list.filter(x => x.id !== r.id);
  } catch (e) { s.err = 'No se pudo guardar: ' + e.message; }
  s.saving = false; sesEstado();
  return !s.err;
}

// Cambios en los campos del programa abierto
function sesCampo(e) {
  const s = S.ses, r = s && s.list.find(x => x.id === s.abierta), el = e.target; if (!r || !s.puede) return;
  const d = r.data; let redibuja = false;
  if (el.dataset.av !== undefined) return avCampo(e);   // el aviso de salida se puede editar aunque el programa esté bloqueado
  if (sesBloq(r)) return;   // en validación o validado: todo está bloqueado
  if (el.dataset.sf === 'fecha') {   // se admite cualquier fecha (también pasadas). Al teclear, el navegador avisa en cada dígito del año: se ignoran los años incompletos y no se redibuja hasta salir del campo
    if (e.type === 'change' && /^\d{4}-\d{2}-\d{2}$/.test(el.value) && +el.value.slice(0, 4) >= 2000) { d.fecha = el.value; s.fechaPend = true; s.mes = S.sesMes = el.value.slice(0, 7); if (!sesProg(d).bloques.length) sesAplicarCal(s, d); } else return;
  } else if (el.dataset.sf) { if (e.type === 'change' || el.tagName === 'TEXTAREA' || el.type === 'text') d[el.dataset.sf] = el.value; if (el.dataset.sf === 'hora') sesHorasDom(); if (el.dataset.sf === 'tipo') redibuja = true;
    if (el.dataset.sf === 'lugar' && e.type === 'change' && avPuedeVer()) setTimeout(() => { if (S.ses === s && s.abierta === r.id && $('#ses-body') && avFuera(r.data) !== !!document.querySelector('[data-av=fuera]:checked')) avRedib(); }, 250); }   // al sacar la actividad del local aparece (o se oculta) el aviso de salida; con retraso para no perder el click que provocó salir del campo
  else if (el.dataset.sp !== undefined) sesProg(d)[el.dataset.sp] = el.value;
  else if (el.dataset.sb !== undefined) {
    const b = sesProg(d).bloques.find(x => x.id === el.dataset.b); if (!b) return;
    b[el.dataset.sb] = el.value;
    if (el.dataset.sb === 'dur' || el.dataset.sb === 'mat') sesHorasDom();
    if (el.dataset.sb === 'act' && b.k) sesSyncActs(d);
  } else if (el.dataset.scontrib !== undefined) { const c = sesProg(d).contribuye, k = el.dataset.scontrib; if (el.checked && !c.includes(k)) c.push(k); if (!el.checked) sesProg(d).contribuye = c.filter(x => x !== k); }
  else if (el.dataset.sseg !== undefined) { const g = sesProg(d).seguridad, k = el.dataset.sseg; if (el.checked && !g.includes(k)) g.push(k); if (!el.checked) sesProg(d).seguridad = g.filter(x => x !== k); }
  else if (el.dataset.scc !== undefined) {
    d.cuota = d.cuota || {};
    if (!el.value) delete d.cuota[el.dataset.scc]; else d.cuota[el.dataset.scc] = { ...(d.cuota[el.dataset.scc] || {}), c: el.value };
    redibuja = true;
  } else if (el.dataset.sco !== undefined) { if (d.cuota && d.cuota[el.dataset.sco]) d.cuota[el.dataset.sco].o = el.value; }
  else if (el.dataset.scm !== undefined) { if (d.cuota && d.cuota[el.dataset.scm]) { d.cuota[el.dataset.scm].m = Number(el.value) || 0; if (e.type === 'change') redibuja = true; } }
  else return;
  sesGuardar();
  if (redibuja) { const y = window.scrollY; drawSesDetalle(); window.scrollTo(0, y); }
}

async function sesClick(e) {
  const t = x => e.target.closest(x), s = S.ses;
  const sec = t('[data-ses-sec]');
  if (t('[data-ses-home]')) { if (s && s.t) await sesPersist(); S.sesAbierta = null; return viewHome(); }
  if (sec) { if (s && s.t) await sesPersist(); S.sesSec = sec.dataset.sesSec; S.sesAbierta = null; S.sesMes = null; return viewProgramaSemanal(); }
  if (!s || !$('#ses-body')) return;
  const mm = t('[data-ses-mes]');
  if (mm) { e.preventDefault(); s.mes = S.sesMes = mm.dataset.sesMes === 'hoy' ? isoLocal(new Date()).slice(0, 7) : mesMas(s.mes, Number(mm.dataset.sesMes)); return drawSesLista(); }
  const open = t('[data-ses-open]');
  if (open) {
    if (s.todas) { S.sesSec = open.dataset.sesDe; S.sesAbierta = open.dataset.sesOpen; return viewProgramaSemanal(); }
    s.abierta = S.sesAbierta = open.dataset.sesOpen; return drawSesiones();
  }
  if (t('[data-ses-back]')) { await sesPersist(); const ra = s.list.find(x => x.id === s.abierta); if (ra && ra.data.fecha) s.mes = S.sesMes = ra.data.fecha.slice(0, 7); s.abierta = S.sesAbierta = null; window.scrollTo(0, 0); return drawSesiones(); }
  const pdfB = t('[data-ses-pdf]'); if (pdfB) return sesPdf(pdfB.dataset.sesPdf);
  const goB = t('[data-av-go]'); if (goB) return avIr(goB.dataset.avGo);
  if (t('[data-ses-new]')) {
    const av = S.sesModo === 'aviso';
    const r = { id: 'ses_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type: 'sesion', sec: s.sec, updated: 0,
      data: { fecha: proximoSabado(), tipo: av ? 'Salida' : 'Reunión', lugar: av ? '' : 'Local Scout', hora: '', acts: [], notas: '', asistencia: {}, cuota: {},
        prog: { eje: '', objetivo: '', materiales: '', seguridad: [], anexos: '', responsable: '', contribuye: [], bloques: [] } } };
    if (av) r.data.aviso = { fuera: true }; sesAplicarCal(s, r.data);
    s.list.push(r); s.abierta = S.sesAbierta = r.id; s.mes = S.sesMes = r.data.fecha.slice(0, 7); drawSesiones(); window.scrollTo(0, 0); toast('⚠ Captura la hora de inicio: el programa no se puede enviar a validar ni imprimir sin ella.', 6000); return sesPersist(r);
  }
  if (t('[data-ses-evaluar]')) { await sesPersist(); S.evalSec = s.sec; S.evalAbierta = s.abierta; return viewEvaluacion(); }
  const r = s.list.find(x => x.id === s.abierta); if (!r || !s.puede) return;
  const d = r.data, P = sesProg(d), a = t('[data-sa]'), redib = () => { const y = window.scrollY; drawSesDetalle(); window.scrollTo(0, y); };
  const ac = t('[data-sacc]'); if (ac) return sesAcc(ac.dataset.sacc);
  const avB = t('[data-av-act]'); if (avB) return avClick(avB, s, r);
  if (sesBloq(r)) return;
  const reA = t('[data-sre-add]'), reN = t('[data-sre-no]');
  if (reA) {
    const p = sesPendientes(s.list, r).find(x => x.key === reA.dataset.sreAdd); if (!p) return;
    const b = sesNuevoBloque({ k: p.b.k, t: p.b.t, e: p.b.e, act: p.b.act, dur: p.b.dur, resp: p.b.resp, obj: p.b.obj, desc: p.b.desc, mat: p.b.mat, reDe: p.key }), c = SES_CONTRIB_DE[b.t];
    if (c && !P.contribuye.includes(c)) P.contribuye.push(c);
    P.bloques.push(b); sesSyncActs(d); sesGuardar(); return redib();
  }
  if (reN) { P.noRe = (P.noRe || []).concat(reN.dataset.sreNo); sesGuardar(); return redib(); }
  if (a) { d.asistencia = d.asistencia || {}; if (d.asistencia[a.dataset.sa] === a.dataset.v) delete d.asistencia[a.dataset.sa]; else d.asistencia[a.dataset.sa] = a.dataset.v; sesGuardar(); return redib(); }
  if (t('[data-sall]')) { d.asistencia = d.asistencia || {}; s.miembros.forEach(m => { const em = m.email.toLowerCase(); if (!d.asistencia[em]) d.asistencia[em] = 'P'; }); sesGuardar(); return drawSesDetalle(); }
  if (t('[data-sb-add]')) {
    const v = $('#ses-add-sel').value, [tipo, ref] = v.split('|'); let b;
    if (tipo === 'of') { const ver = sesUltimaVersion(s, d.fecha), x = ver && ver.final.find(y => y.k === ref); if (!x) return; b = sesNuevoBloque({ k: x.k, t: x.t, e: x.e || '', act: sesItemRotulo(s.sec, x), obj: sesEsCamino(s.sec, x) ? (x.d || '') : '' }); const c = SES_CONTRIB_DE[x.t]; if (c && !P.contribuye.includes(c)) P.contribuye.push(c); }
    else if (tipo === 'bk') { const x = sesBanco(s.sec)[+ref]; b = sesNuevoBloque({ act: x.act, dur: x.dur, resp: x.resp, obj: x.obj }); }
    else if (tipo === 'prev') { const x = s.prev[+ref]; if (!x) return; b = sesNuevoBloque({ act: x.act, dur: x.dur, resp: x.resp, obj: x.obj, desc: x.desc, mat: x.mat }); }
    else b = sesNuevoBloque({});
    P.bloques.push(b); sesSyncActs(d); sesGuardar(); return redib();
  }
  if (t('[data-sb-plantilla]')) { sesBanco(s.sec).forEach(x => P.bloques.push(sesNuevoBloque({ act: x.act, dur: x.dur, resp: x.resp, obj: x.obj }))); sesGuardar(); return redib(); }
  const mv = t('[data-sb-mv]');
  if (mv) { const i = P.bloques.findIndex(b => b.id === mv.dataset.sbMv), j = i + Number(mv.dataset.dir); if (i < 0 || j < 0 || j >= P.bloques.length) return; [P.bloques[i], P.bloques[j]] = [P.bloques[j], P.bloques[i]]; sesGuardar(); return redib(); }
  const bd = t('[data-sb-del]');
  if (bd) { P.bloques = P.bloques.filter(b => b.id !== bd.dataset.sbDel); sesSyncActs(d); sesGuardar(); return redib(); }
  if (t('[data-sseg-all]')) { const todas = [...SES_SEG_BASE, ...(['Salida', 'Campamento', 'Servicio'].includes(d.tipo) ? SES_SEG_SALIDA : [])]; P.seguridad = todas; sesGuardar(); return redib(); }
  if (t('[data-ses-del]')) {
    if (!confirm('¿Eliminar este programa con su asistencia y cuota? No se puede deshacer.')) return;
    r.deleted = true; await sesPersist(r); s.abierta = S.sesAbierta = null; window.scrollTo(0, 0); return drawSesiones();
  }
}

// ---- Calendario del joven: fecha, hora de inicio, tipo, lugar y eje temático. El horario y las actividades de cada sábado son una sorpresa ----
const sesEjeJoven = r => (r.data && r.data.prog && r.data.prog.eje) || '';
// Asistencia y cuota del joven: el servidor se las manda en 'mine'; el Clan recibe la sesión completa y se calcula aquí (solo cuando ya está validada)
function sesMine(r, email) {
  if (r.data.mine) return r.data.mine;
  const em = String(email || '').toLowerCase(), ok = !!(r.asis && r.asis.estado === 'validada');
  return ok ? { a: (r.data.asistencia || {})[em] || '', c: (r.data.cuota || {})[em] || null } : { a: '', c: null };
}
// El joven solo ve programas ya validados por los scouters (el servidor ya filtra a los de Manada, Tropa y Comunidad; el Clan recibe sus propios programas completos y se filtran aquí)
const calVisibleJoven = r => !esClanJoven(me()) || !!(r.asis && r.asis.estado === 'validada');
// Línea del inicio del joven (ocupa poco lugar; el detalle está en el calendario)
function calendarioHomeHtml(rs) {
  const hoy = isoLocal(new Date()), prox = rs.filter(r => r.type === 'sesion' && calVisibleJoven(r) && r.data && r.data.fecha && r.data.fecha >= hoy).sort((a, b) => a.data.fecha.localeCompare(b.data.fecha))[0];
  return `<div class="panel" id="calendario-joven-link" style="padding:8px 14px;margin:6px 0;display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap">
    <span style="font-size:14px">📅 <b>Calendario de mi sección</b> · ${prox ? `Próxima: ${esc(sesFechaTxt(prox.data.fecha))}${prox.data.hora ? ' · ' + esc(prox.data.hora) : ''}${prox.data.lugar ? ' · ' + esc(prox.data.lugar) : ''}${sesEjeJoven(prox) ? ' · Eje: ' + esc(sesEjeJoven(prox)) : ''}` : '<span style="color:var(--mut)">aún no hay actividades planeadas</span>'}</span>
    <button class="btn sec" data-cal-joven="1" style="padding:5px 12px;min-height:0;font-size:13px">Ver calendario</button></div>`;
}
async function viewCalendarioJoven() {
  setHeader(); app().className = 'wide';
  const u = me();
  app().innerHTML = `<div style="margin-bottom:10px"><button class="btn sec" id="cal-back" style="padding:7px 13px;min-height:0;font-size:13px">← Volver al inicio</button></div><div id="cal-joven"><p class="empty">Cargando el calendario…</p></div>`;
  $('#cal-back').onclick = () => viewHome();
  let rs = [];
  try { rs = await API.secGet(u.seccion); } catch (e) { const el = $('#cal-joven'); if (el) el.innerHTML = `<p class="empty">No se pudo cargar el calendario: ${esc(e.message)}</p>`; return; }
  const el = $('#cal-joven'); if (!el) return;
  S.calAnio = null; S.calMeses = null;
  el.innerHTML = calendarioJovenHtml(rs, u.seccion);
  // programas ya preparados + calendario del ciclo oficial de la sección (sus actividades y los sábados ordinarios); el programa de un día manda sobre lo del ciclo
  const sec = u.seccion, vig = calVigentes(rs), progs = rs.filter(r => r.type === 'sesion' && calVisibleJoven(r) && r.data && r.data.fecha).map(r => calDeSesion(sec, r));
  const delCiclo = vig.flatMap(v => v.items.map(it => ({ sec, id: 'cal|' + v.suf + '|' + (it.id || it.f), k: 'ciclo', fecha: it.f, ff: it.ff || '', hora: '', tipo: it.tipo, titulo: it.txt, lugar: '', eje: '', estado: 'aprobado', cid: v.suf })));
  calPintar($('#cal-main'), calPrep([...progs, ...delCiclo], vig.filter(v => v.per).map(v => ({ sec, cid: v.suf, per: v.per }))), false);
}
function calendarioJovenHtml(rs, sec) {
  return `<h2 style="margin:0 0 4px">📅 Calendario de ${esc(sec)}</h2><small style="color:var(--mut)">Aquí ves la fecha, la hora de inicio, el tipo, el lugar y el eje temático. El resto de cada programa es una sorpresa. Las actividades del ciclo ya traen fecha propuesta, pero pueden cambiar (por ejemplo, por el clima); los sábados sin actividad son reunión ordinaria en el local.</small>
    <div id="cal-main" style="margin-top:10px"></div>`;
}

// ---------------- ARRANQUE ----------------
// ---------------- CATÁLOGO (solo lectura) ----------------
// Datos en js/catalogo.js. Los jóvenes ven el de su sección; scouters y administradores pueden cambiar de sección.
function viewCatalogo() {
  setHeader(); app().className = 'wide';
  const u = me(), esScouter = u.rol === 'scouter';
  // el administrador (asignados "*") ve las 4 secciones; un scouter solo las que tiene asignadas
  const isGlobal = u.asignados.indexOf('*') > -1 || u.email === 'mic2.uruapan@scouts.org.mx' || u.email === 'admin.me.gp2.uruapan@gmail.com';
  let secs = Object.keys(CATALOGO);
  if (esScouter && !isGlobal) { const mias = secs.filter(s => u.asignados.includes(s)); secs = mias.length ? mias : secs.filter(s => s === u.seccion); }
  if (!secs.length) secs = Object.keys(CATALOGO);
  const sec = esScouter ? (secs.includes(S.catSec) ? S.catSec : (secs.includes(u.seccion) ? u.seccion : secs[0])) : (CATALOGO[u.seccion] ? u.seccion : secs[0]);
  S.catSec = sec;
  const C = CATALOGO[sec], V = C.vocab;
  const fEje = S.catEje || 'all', fPlano = S.catPlano || 'all';
  const pill = (attr, val, label, on, color) => `<button class="btn ${on ? '' : 'sec'}" ${attr}="${val}" style="padding:5px 11px;min-height:0;font-size:12px;border-radius:999px;${on && color ? `background:${color};border-color:${color};color:#fff;` : ''}">${esc(label)}</button>`;
  const chip = (t, c) => `<span style="display:inline-block;background:${c || '#ece8fa'};color:#1f2328;border-radius:999px;padding:3px 10px;font-size:12px;margin:2px 4px 2px 0">${esc(t)}</span>`;
  const ejeBy = id => C.ejes.find(e => e.id === id);
  const acts = C.actividades.filter(a => (fEje === 'all' || a.eje === fEje) && (fPlano === 'all' || a.plano === fPlano));

  const head = esScouter ? scouterTabBar('catalogo')
    : `<div style="margin-bottom:10px"><button class="btn sec" id="cat-back" style="padding:7px 13px;min-height:0;font-size:13px">← Mis registros</button></div>`;
  const secPills = esScouter && secs.length > 1 ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${secs.map(s => pill('data-cat-sec', s, s, s === sec, CATALOGO[s].color)).join('')}</div>` : '';

  const ejesHtml = C.ejes.map(e => `
    <div class="panel" style="margin:0;border-top:5px solid ${e.color}">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap">
        <h3 style="margin:0;font-size:16px">${esc(e.simbolo)}</h3><span class="badge" style="background:${e.color};color:#fff">${esc(e.nombre)}</span>
      </div>
      <p style="font-size:13px;color:var(--mut);margin:6px 0 8px"><b>${esc(V.competencia)}:</b> ${esc(e.competencia)}</p>
      ${e.inter.map(i => `<div style="border-left:3px solid ${e.color};background:var(--bg);border-radius:0 8px 8px 0;padding:7px 10px;margin:6px 0;font-size:13px">
        <b>${esc(V.intermedia)} ${i.n}</b> — ${esc(i.txt)}${i.saberes ? `<br><small style="color:var(--mut)">${esc(i.saberes)}</small>` : ''}
        <div style="margin-top:5px">${CAT_NIVELES.map(n => `<span style="display:inline-block;border:1px solid ${e.color};border-radius:999px;padding:1px 8px;font-size:11px;margin-right:4px;color:#444">${n}</span>`).join('')}</div></div>`).join('')}
      <div style="margin-top:8px;font-size:12px"><b>Especialidades:</b><br>${e.especialidades.map(x => chip(x, '#f1f5f9')).join('')}</div>
      <div style="margin-top:6px;font-size:12px"><b>Aventura sugerida:</b> ${esc(e.aventuraSugerida)}</div>
    </div>`).join('');

  const actsHtml = acts.map(a => {
    const e = ejeBy(a.eje);
    return `<div style="border:1px solid var(--bd);border-left:5px solid ${e.color};border-radius:10px;padding:9px 12px;background:#fff">
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline"><b style="font-size:14px">${esc(a.nombre)}</b>
        <span>${chip(e.simbolo, e.color + '33')}${chip(CAT_PLANOS[a.plano])}${chip(V.intermedia + ' ' + a.inter)}</span></div>
      <div style="font-size:13px;margin-top:4px">${esc(a.desc)}</div>
      ${a.origen === 'usuario' ? '<small style="color:var(--mut)">Actividad sugerida por el grupo</small>' : ''}</div>`;
  }).join('');

  app().innerHTML = `
    ${head}${secPills}
    <div class="panel" style="border-top:5px solid ${C.color}">
      <h2 style="margin:0">Guía de progresión de ${esc(C.nombre)}</h2>
      <small style="color:var(--mut)">${esc(C.miembros)} · ${esc(C.edad)} · Solo lectura (borrador en revisión)</small>
      <div style="margin-top:8px">${chip('Etapa: ' + V.etapa)}${chip('Competencia: ' + V.competencia)}${chip('Competencia intermedia: ' + V.intermedia)}${chip('Órgano: ' + V.organo)}</div>
      <details style="margin-top:8px"><summary style="cursor:pointer;font-weight:700">Regla de progresión</summary>
        <ul style="font-size:13px;margin:8px 0 0 18px;padding:0">${C.regla.map(r => `<li style="margin-bottom:3px">${esc(r)}</li>`).join('')}</ul></details>
    </div>
    <h3 style="margin:14px 0 8px">Ejes y avance inicial</h3>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px">${ejesHtml}</div>
    <div class="panel" style="margin-top:14px"><b>Aventuras en la Naturaleza</b>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-top:8px">
        ${C.aventuras.map(a => `<div style="background:var(--bg);border:1px solid var(--bd);border-radius:10px;padding:8px 10px"><small style="color:var(--mut)">${esc(a.tipo)}</small><br><b>${esc(a.nombre)}</b></div>`).join('')}
      </div></div>
    <div class="panel"><b>Actividades sugeridas</b> <span class="badge">${acts.length} de ${C.actividades.length}</span>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0 6px">${pill('data-cat-eje', 'all', 'Todos los ejes', fEje === 'all')}${C.ejes.map(e => pill('data-cat-eje', e.id, e.simbolo, fEje === e.id, e.color)).join('')}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">${pill('data-cat-plano', 'all', 'Todos los planos', fPlano === 'all')}${Object.keys(CAT_PLANOS).map(p => pill('data-cat-plano', p, CAT_PLANOS[p], fPlano === p)).join('')}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:8px">${actsHtml || '<p class="empty">Sin actividades con ese filtro.</p>'}</div>
    </div>`;

  app().onclick = e => {
    const s = e.target.closest('[data-cat-sec]'), j = e.target.closest('[data-cat-eje]'), p = e.target.closest('[data-cat-plano]');
    if (s) { S.catSec = s.dataset.catSec; S.catEje = 'all'; S.catPlano = 'all'; viewCatalogo(); }
    else if (j) { S.catEje = j.dataset.catEje; viewCatalogo(); }
    else if (p) { S.catPlano = p.dataset.catPlano; viewCatalogo(); }
  };
  if (esScouter) bindTabBarEvents(); else { const b = $('#cat-back'); if (b) b.onclick = viewHome; }
}


function boot() {
  S.rec = null;
  API.load();
  const u = me();
  if (!u) return viewLogin();
  if (u.rol === 'scouter') viewScouterInicio(); else viewHome();
}
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
boot();


