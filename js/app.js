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
    Manada: { imgs: seq('manada', 'm', 16), hero: 'assets/manada/hero.png', color: '#b45309', nombre: 'Manada' },
    Tropa: { imgs: seq('tropa', 't', 18), bg: 'assets/tropa/mapa.jpg', color: '#166534', nombre: 'Tropa' },
    Comunidad: { imgs: ['c1-brujula', 'c2-sendero', 'c3-mochila', 'c4-fogata', 'c5-montana', 'c6-tienda'].map(n => `assets/comunidad/${n}.svg`), color: '#1d4ed8', nombre: 'Comunidad' },
    Clan: { imgs: seq('clan', 'c', 4), color: '#b91c1c', nombre: 'Clan' }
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
      ${API.isDemo() ? '<div class="demo">MODO DEMO: los datos solo se guardan en este dispositivo.<br>Prueba: scout@demo.mx / MIC0000001 · scouter@demo.mx / MIC0000002</div>' : ''}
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
async function viewHome() {
  setHeader(); app().className = 'wide';
  const u = me();
  const recs = (await API.localRecords(u.email)).filter(r => !r.deleted).sort((a, b) => b.updated - a.updated);
  app().innerHTML = `
    ${secBanner(u)}
    <div class="panel">
      <b>Crear nuevo</b>
      <div class="new-grid" style="margin-top:10px">
        ${formsFor(u.seccion).map(k => [k, FORMS[k]]).map(([k, F], i) => `<button class="new-card" data-new="${k}" style="--c:${F.color}">${artImg(u.seccion, i, 'deco')}<b>${esc(F.label)}</b><small>${esc(F.sub)}</small></button>`).join('')}
      </div>
    </div>
    <div class="panel">
      <div style="display:flex;justify-content:space-between;align-items:center"><b>Mis registros</b>
        ${API.isDemo() ? '' : '<button class="btn sec" id="sync" style="min-height:36px;padding:6px 12px">Sincronizar</button>'}</div>
      <div style="margin-top:8px" id="home-records">${colsHtml(recs, 'Aún sin registros.', u.seccion)}</div>
    </div>`;
  app().onclick = homeClick(recs);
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
    const n = e.target.closest('[data-new]'), o = e.target.closest('[data-open]');
    if (n) {
      const type = n.dataset.new, u = me();
      const rec = { key: u.email + '|' + uid('r'), owner: u.email, type, title: FORMS[type].label + ' ' + new Date().toLocaleDateString('es-MX', { month: 'short', year: 'numeric' }), data: newData(type, u), photos: [] };
      rec.id = rec.key.split('|')[1];
      await API.saveRecord(rec);
      openEditor(rec, false, u.email, u.nombre);
    } else if (o) {
      const r = recs.find(x => x.id === o.dataset.open);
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
function scouterTabBar(activeTab) {
  const isGlobal = me() && (me().asignados.indexOf('*') > -1 || me().email === 'mic2.uruapan@scouts.org.mx' || me().email === 'admin.me.gp2.uruapan@gmail.com');
  const tabs = isGlobal ? [
    { id: 'membresia', label: '👥 Membresía', fn: viewScouter },
    { id: 'ciclos', label: '🔄 Ciclos de Programa', fn: viewCiclosConsolidados },
    { id: 'informes', label: '📊 Informes Mensuales', fn: viewInformesMensuales },
    { id: 'calendario', label: '📅 Calendario', fn: viewCalendario }
  ] : [
    { id: 'membresia', label: '👥 Membresía', fn: viewScouter },
    { id: 'programa', label: '📋 Programa Semanal', fn: viewProgramaSemanal },
    { id: 'informes', label: '📊 Informe Mensual', fn: viewInformesMensuales },
    { id: 'calendario', label: '📅 Calendario', fn: viewCalendario }
  ];

  return `
    <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:10px;margin-bottom:14px;border-bottom:1px solid var(--bd);-webkit-overflow-scrolling:touch">
      ${tabs.map(t => `
        <button class="btn ${activeTab === t.id ? '' : 'sec'}" data-nav-tab="${t.id}" style="padding:7px 13px;font-size:13px;white-space:nowrap;font-weight:600;border-radius:10px">
          ${t.label}
        </button>
      `).join('')}
    </div>
  `;
}

function bindTabBarEvents() {
  const isGlobal = me() && (me().asignados.indexOf('*') > -1 || me().email === 'mic2.uruapan@scouts.org.mx' || me().email === 'admin.me.gp2.uruapan@gmail.com');
  document.querySelectorAll('[data-nav-tab]').forEach(btn => {
    btn.onclick = () => {
      const tab = btn.dataset.navTab;
      if (tab === 'membresia') viewScouter();
      else if (tab === 'ciclos') viewCiclosConsolidados();
      else if (tab === 'programa') viewProgramaSemanal();
      else if (tab === 'informes') viewInformesMensuales();
      else if (tab === 'calendario') viewCalendario();
    };
  });
}

function filterScouts(list) {
  const q = (S.searchQuery || '').trim().toLowerCase();
  const sec = S.secFilter || 'all';
  return list.filter(s => {
    const isInactive = s.rol === 'inactivo';
    if (sec === 'inactivo') {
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

  app().innerHTML = `
    ${scouterTabBar('membresia')}
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
      <h2 style="margin:0">Membresía e Integrantes</h2>
      <div style="display:flex;gap:6px">
        <button class="btn sec" id="btnRefreshScouts" style="padding:8px 12px;font-size:14px" title="Recargar lista">🔄</button>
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
          <input type="text" id="nu_cum" placeholder="${isEditing && user.hasCum ? 'Dejar en blanco para mantener CUM actual' : 'Ej. MIC2610052'}">
        </div>
        <div>
          <label style="display:block;font-size:13px;font-weight:600;margin-bottom:4px">Fecha de nacimiento</label>
          <input type="date" id="nu_nac" value="${esc(user ? user.fecha_nac : '')}">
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
        rol,
        seccion,
        asignados
      });
      m.remove();
      toast(isEditing ? 'Integrante actualizado correctamente ✓' : 'Integrante registrado correctamente ✓', 3000);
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
  app().innerHTML = `<button class="back" id="bk">← Mis integrantes</button><h2>${esc(nombre)}</h2><div class="panel" id="rl">Cargando…</div>`;
  $('#bk').onclick = viewScouter;
  try {
    const recs = (await API.scoutRecords(email, sec)).sort((a, b) => b.updated - a.updated);
    $('#rl').innerHTML = colsHtml(recs, 'Sin registros.', sec);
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
function openEditor(rec, ro, owner, ownerName, seccion = null) {
  const isApproved = rec.status === 'approved';
  const isScout = me() && me().rol === 'scout';
  const effectiveRo = ro || (isScout && isApproved);
  S.rec = rec; S.ro = effectiveRo; S.owner = owner; S.ownerName = ownerName; S.seccion = seccion; S.pdfUrl = null;
  if (!ro) S.back = viewHome;
  drawEditor();
}

function drawEditor() {
  const { rec, ro } = S, F = FORMS[rec.type];
  const isScouter = me() && me().rol === 'scouter';
  app().className = '';
  const y = window.scrollY;
  app().onclick = null;
  app().innerHTML = `
    <button class="back" id="bk">← ${isScouter ? 'Volver' : 'Mis registros'}</button>
    ${rec.status === 'approved' ? `<div class="hint" style="background:#dcfce7;border-color:#86efac;color:#166534"><b>✅ Formato validado por el Scouter</b>. Queda protegido contra modificaciones del joven.</div>` : (rec.status === 'submitted' ? `<div class="hint" style="background:#fef3c7;border-color:#fde68a;color:#92400e"><b>⏳ Enviado a revisión</b>. Tu scouter lo validará próximamente.</div>` : '')}
    ${isScouter ? `<div class="hint">Vista del scouter. Integrante: <b>${esc(S.ownerName)}</b></div>` : ''}
    <div class="panel">
      <label class="lbl">${esc(F.label)} — nombre del registro</label>
      <input type="text" class="title-input" id="rt" value="${esc(rec.title)}"${ro ? ' disabled' : ''}>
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
  $('#bk').onclick = $('#bk2').onclick = () => S.back();
  $('#pdf').onclick = doPdf;
  if ($('#cp')) $('#cp').onclick = copyDialog;
  if ($('#subm')) $('#subm').onclick = () => {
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
    $('#rt').oninput = e => { S.rec.title = e.target.value; scheduleSave(); };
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
  t.innerHTML = `<span>En el local: ${c.local}</span><span>Fuera del local: ${c.fuera}</span><span>Total: ${c.total}</span>`;
}

function onField(e) {
  const el = e.target, p = el.dataset.path; if (!p || S.ro) return;
  setPath(S.rec.data, p, el.type === 'checkbox' ? el.checked : el.value);
  if (p === 'nombre' && el.value.trim()) {
    const inputTitle = $('#rt');
    if (inputTitle && (!S.rec.title || S.rec.title.startsWith(FORMS[S.rec.type].label))) {
      S.rec.title = el.value.trim();
      inputTitle.value = S.rec.title;
    }
  }
  updateTotals(); scheduleSave();
  if (/senderos\.\d+\.sendero$/.test(p)) drawPhotos();
}

function onFormClick(e) {
  if (S.ro) return;
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.eje) {
    const cur = getPath(S.rec.data, t.dataset.eje), n = +t.dataset.n;
    setPath(S.rec.data, t.dataset.eje, cur === n ? '' : n);
    t.parentElement.querySelectorAll('.eje-btn').forEach(b => b.classList.toggle('on', +b.dataset.n === (cur === n ? 0 : n)));
    scheduleSave();
  } else if (t.dataset.ods) {
    let arr = getPath(S.rec.data, t.dataset.ods); if (!Array.isArray(arr)) arr = [];
    const n = +t.dataset.n; arr = arr.includes(n) ? arr.filter(x => x !== n) : [...arr, n].sort((a, b) => a - b);
    setPath(S.rec.data, t.dataset.ods, arr); t.classList.toggle('on'); scheduleSave();
  } else if (t.dataset.add) {
    let arr = getPath(S.rec.data, t.dataset.add); if (!Array.isArray(arr)) { arr = []; setPath(S.rec.data, t.dataset.add, arr); }
    arr.push({}); scheduleSave(); drawEditor();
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

// Helper para clasificar actividades del calendario
function getActClass(txt) {
  if (!txt) return null;
  const t = String(txt).toLowerCase().trim();
  if (t === 'local') return { type: 'local', label: 'Local', bg: '#dcfce7', color: '#166534', border: '#86efac' };
  if (t.includes('campamento') || t.includes('excursión') || t.includes('excursion') || t.includes('salida') || t.includes('paseo') || t.includes('balseada') || t.includes('tiamba') || t.includes('patzingo') || t.includes('eeas')) {
    return { type: 'camp', label: 'Salida / Campamento', bg: '#ffedd5', color: '#9a3412', border: '#fdba74' };
  }
  if (t.includes('servicio') || t.includes('maraton') || t.includes('aztecavo') || t.includes('reforestación') || t.includes('reforestacion') || t.includes('carrera') || t.includes('km de peso') || t.includes('posada') || t.includes('fuego') || t.includes('desfile') || t.includes('traslado')) {
    return { type: 'service', label: 'Servicio / Grupo', bg: '#f3e8ff', color: '#6b21a8', border: '#d8b4fe' };
  }
  if (t.includes('consejo') || t.includes('junta') || t.includes('capacitación') || t.includes('capacitacion') || t.includes('cim') || t.includes('asamblea') || t.includes('café') || t.includes('cafe') || t.includes('sesión') || t.includes('sesion')) {
    return { type: 'adults', label: 'Consejo / Adultos', bg: '#dbeafe', color: '#1e40af', border: '#93c5fd' };
  }
  if (t.includes('suspensión') || t.includes('suspension') || t.includes('vacaciones')) {
    return { type: 'suspend', label: 'Suspensión', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' };
  }
  if (t.includes('actividad económica') || t.includes('actividad economica') || t.includes('bolis')) {
    return { type: 'economic', label: 'Actividad Económica', bg: '#fef9c3', color: '#854d0e', border: '#fde047' };
  }
  return { type: 'other', label: 'Actividad', bg: '#e0f2fe', color: '#0369a1', border: '#7dd3fc' };
}

// 1. CALENDARIO
function viewCalendario() {
  setHeader(); app().className = 'wide';
  const data = (window.CONFIG && window.CONFIG.CALENDAR_DATA) || [];
  const currentMonth = S.calMonth || 'Todos';
  const currentSec = S.calSec || 'Todas';
  const query = (S.calQuery || '').toLowerCase().trim();

  const meses = ['Todos', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const secciones = [
    { id: 'Todas', label: 'Todas' },
    { id: 'Manada', label: '🐺 Manada' },
    { id: 'Tropa', label: '⚜️ Tropa' },
    { id: 'Comunidad', label: '🧭 Comunidad' },
    { id: 'Clan', label: '🏕️ Clan' },
    { id: 'Dirigentes', label: 'Dirigentes' }
  ];

  const filtered = data.filter(ev => {
    if (currentMonth !== 'Todos' && ev.mes !== currentMonth) return false;
    if (currentSec !== 'Todas') {
      const k = currentSec.toLowerCase();
      if (!ev[k] || !String(ev[k]).trim()) return false;
    }
    if (query) {
      const rowTxt = `${ev.mes} ${ev.dia} ${ev.fecha} ${ev.manada || ''} ${ev.tropa || ''} ${ev.comunidad || ''} ${ev.clan || ''} ${ev.dirigentes || ''} ${ev.obs || ''}`.toLowerCase();
      if (!rowTxt.includes(query)) return false;
    }
    return true;
  });

  app().innerHTML = `
    ${scouterTabBar('calendario')}
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
      <div>
        <h2 style="margin:0">Calendario Oficial de Actividades</h2>
        <small style="color:var(--mut)">Plan general y salidas del Grupo 2 Paricutín</small>
      </div>
      <div style="display:flex;gap:6px">
        <button class="btn sec" id="btnExportCal" style="padding:7px 12px;font-size:13px">📥 Imprimir / PDF</button>
      </div>
    </div>

    <!-- Buscador y Filtros -->
    <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">
      <input type="text" id="calSearchInput" placeholder="🔍 Buscar actividad, campamento o lugar..." value="${esc(S.calQuery || '')}" style="flex:1;min-width:220px;padding:8px 12px;font-size:14px;border:1px solid var(--bd);border-radius:8px">
    </div>

    <!-- Filtro de Meses -->
    <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:8px;margin-bottom:8px;-webkit-overflow-scrolling:touch">
      ${meses.map(m => `
        <button class="btn ${currentMonth === m ? '' : 'sec'}" data-cal-month="${m}" style="padding:4px 10px;font-size:12px;border-radius:14px;white-space:nowrap">
          ${m}
        </button>
      `).join('')}
    </div>

    <!-- Filtro de Sección -->
    <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:8px;margin-bottom:14px;-webkit-overflow-scrolling:touch">
      ${secciones.map(sec => `
        <button class="btn ${currentSec === sec.id ? '' : 'sec'}" data-cal-sec="${sec.id}" style="padding:4px 10px;font-size:12px;border-radius:14px;white-space:nowrap">
          ${sec.label}
        </button>
      `).join('')}
    </div>

    <!-- Lista de Eventos -->
    <div style="display:flex;flex-direction:column;gap:10px" id="calEventsList">
      ${filtered.length ? filtered.map(ev => {
        // Checar si hay campamentos o salidas coincidentes
        const secActs = [ev.manada, ev.tropa, ev.comunidad, ev.clan].filter(Boolean);
        const campCount = secActs.filter(a => {
          const l = a.toLowerCase();
          return l.includes('campamento') || l.includes('excursión') || l.includes('salida') || l.includes('paseo') || l.includes('tiamba') || l.includes('patzingo');
        }).length;
        const isCampCoincidence = campCount >= 2;

        return `
          <div class="panel" style="margin:0;padding:12px 14px;border-left:5px solid ${isCampCoincidence ? '#f59e0b' : 'var(--p)'};background:${isCampCoincidence ? '#fffbeb' : '#fff'}">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:8px;margin-bottom:8px">
              <div style="display:flex;align-items:center;gap:8px">
                <span style="background:var(--p);color:#fff;font-weight:700;font-size:13px;padding:3px 8px;border-radius:6px">
                  ${esc(ev.mes)} ${esc(ev.fecha)}
                </span>
                <b style="font-size:14px;color:var(--tx)">${esc(ev.dia)}</b>
                ${isCampCoincidence ? `<span style="background:#fef3c7;border:1px solid #fde68a;color:#92400e;font-size:11px;font-weight:700;padding:2px 6px;border-radius:6px">⛺ Salida Múltiple</span>` : ''}
              </div>
              ${ev.obs ? `<span style="font-size:12px;color:#b45309;font-weight:600">📌 ${esc(ev.obs)}</span>` : ''}
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px">
              ${ev.manada ? `
                <div style="background:#fff7ed;padding:6px 10px;border-radius:6px;border:1px solid #ffedd5">
                  <div style="font-size:11px;font-weight:700;color:#c2410c">🐺 MANADA</div>
                  <div style="font-size:13px;color:#431407">${esc(ev.manada)}</div>
                </div>` : ''}

              ${ev.tropa ? `
                <div style="background:#f0fdf4;padding:6px 10px;border-radius:6px;border:1px solid #dcfce7">
                  <div style="font-size:11px;font-weight:700;color:#15803d">⚜️ TROPA</div>
                  <div style="font-size:13px;color:#14532d">${esc(ev.tropa)}</div>
                </div>` : ''}

              ${ev.comunidad ? `
                <div style="background:#eff6ff;padding:6px 10px;border-radius:6px;border:1px solid #dbeafe">
                  <div style="font-size:11px;font-weight:700;color:#1d4ed8">🧭 COMUNIDAD</div>
                  <div style="font-size:13px;color:#1e3a8a">${esc(ev.comunidad)}</div>
                </div>` : ''}

              ${ev.clan ? `
                <div style="background:#fef2f2;padding:6px 10px;border-radius:6px;border:1px solid #fee2e2">
                  <div style="font-size:11px;font-weight:700;color:#b91c1c">🏕️ CLAN</div>
                  <div style="font-size:13px;color:#7f1d1d">${esc(ev.clan)}</div>
                </div>` : ''}

              ${ev.dirigentes ? `
                <div style="background:#f5f3ff;padding:6px 10px;border-radius:6px;border:1px solid #ede9fe;grid-column:1/-1">
                  <div style="font-size:11px;font-weight:700;color:#6d28d9">👔 CONSEJO / DIRIGENTES</div>
                  <div style="font-size:13px;color:#4c1d95">${esc(ev.dirigentes)}</div>
                </div>` : ''}
            </div>
          </div>
        `;
      }).join('') : '<div class="panel" style="text-align:center;color:var(--mut);padding:24px">No hay actividades que coincidan con los filtros seleccionados.</div>'}
    </div>
  `;

  bindTabBarEvents();

  const search = $('#calSearchInput');
  if (search) {
    search.oninput = e => {
      S.calQuery = e.target.value;
      viewCalendario();
    };
  }

  document.querySelectorAll('[data-cal-month]').forEach(btn => {
    btn.onclick = () => {
      S.calMonth = btn.dataset.calMonth;
      viewCalendario();
    };
  });

  document.querySelectorAll('[data-cal-sec]').forEach(btn => {
    btn.onclick = () => {
      S.calSec = btn.dataset.calSec;
      viewCalendario();
    };
  });

  const btnExp = $('#btnExportCal');
  if (btnExp) {
    btnExp.onclick = () => window.print();
  }
}

// 2. PROGRAMA SEMANAL
function viewProgramaSemanal() {
  setHeader(); app().className = 'wide';
  const u = me();
  const isGlobal = u && (u.asignados.indexOf('*') > -1 || u.email === 'mic2.uruapan@scouts.org.mx' || u.email === 'admin.me.gp2.uruapan@gmail.com');
  const mySec = (u && u.asignados && u.asignados[0] !== '*' && u.asignados[0]) || (u && u.seccion) || 'Manada';
  const currentSec = S.progSec || mySec;

  const defaultBlocks = [
    { hora: '16:00 - 16:15', act: 'Ceremonia de Inauguración / Honores a la Bandera / Oración Scout', resp: 'Scouter de turno', obj: 'Mística, disciplina y encuadre sabatino' },
    { hora: '16:15 - 16:45', act: 'Juego Rompehielos / Dinámica de Integración y Energía', resp: 'Animación', obj: 'Activación física y trabajo en equipo' },
    { hora: '16:45 - 17:30', act: 'Actividad Técnica Scout / Especialidades / Sendero de Progresión', resp: 'Scouters y Guías', obj: 'Desarrollo de competencias y adelanto personal' },
    { hora: '17:30 - 18:00', act: 'Consejo de Roca / Consejo de Patrulla / Nivel / Asamblea', resp: 'Seiseneros / Guías', obj: 'Evaluación de patrulla y toma de acuerdos' },
    { hora: '18:00 - 18:45', act: 'Gran Juego de Aplicación o Dinámica Grupal de Sección', resp: 'Jefatura de Sección', obj: 'Aplicación práctica de lo aprendido y diversión' },
    { hora: '18:45 - 19:00', act: 'Ceremonia de Clausura, Entrega de Insignias y Avisos', resp: 'Jefe de Sección', obj: 'Cierre formativo, mística y retroalimentación' }
  ];

  app().innerHTML = `
    ${scouterTabBar('programa')}
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
      <div>
        <h2 style="margin:0">Programa Semanal Sabatino</h2>
        <small style="color:var(--mut)">Cronograma y planeación de reunión semanal para ${esc(currentSec)}</small>
      </div>
      <div style="display:flex;gap:6px">
        <button class="btn sec" id="btnPrintProg" style="padding:7px 12px;font-size:13px">🖨️ Imprimir</button>
      </div>
    </div>

    <div class="panel" style="margin-bottom:14px">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px">
        <div>
          <label style="display:block;font-size:12px;font-weight:600;margin-bottom:3px">Sección</label>
          <select id="progSecSelect" style="width:100%;padding:7px;border:1px solid var(--bd);border-radius:6px">
            <option value="Manada"${currentSec === 'Manada' ? ' selected' : ''}>🐺 Manada</option>
            <option value="Tropa"${currentSec === 'Tropa' ? ' selected' : ''}>⚜️ Tropa</option>
            <option value="Comunidad"${currentSec === 'Comunidad' ? ' selected' : ''}>🧭 Comunidad</option>
            <option value="Clan"${currentSec === 'Clan' ? ' selected' : ''}>🏕️ Clan</option>
          </select>
        </div>
        <div>
          <label style="display:block;font-size:12px;font-weight:600;margin-bottom:3px">Fecha de la Reunión</label>
          <input type="date" id="progFecha" value="${new Date().toISOString().split('T')[0]}" style="width:100%;padding:6px;border:1px solid var(--bd);border-radius:6px">
        </div>
        <div>
          <label style="display:block;font-size:12px;font-weight:600;margin-bottom:3px">Lugar</label>
          <input type="text" id="progLugar" value="Parque Nacional / Local Scout" style="width:100%;padding:6px;border:1px solid var(--bd);border-radius:6px">
        </div>
      </div>
    </div>

    <div class="panel">
      <h3 style="margin-top:0;font-size:15px">Bloques de la Reunión</h3>
      <div style="display:flex;flex-direction:column;gap:10px">
        ${defaultBlocks.map((b, i) => `
          <div style="display:flex;gap:10px;padding:10px;background:var(--bg);border-radius:8px;border:1px solid var(--bd);align-items:flex-start;flex-wrap:wrap">
            <div style="min-width:100px;font-weight:700;color:var(--p);font-size:13px">${b.hora}</div>
            <div style="flex:1;min-width:200px">
              <div style="font-weight:600;font-size:14px;margin-bottom:2px">${esc(b.act)}</div>
              <div style="font-size:12px;color:var(--mut)"><b>Objetivo:</b> ${esc(b.obj)}</div>
            </div>
            <div style="min-width:120px;font-size:12px;background:#fff;padding:4px 8px;border-radius:6px;border:1px solid var(--bd)">
              <b>Resp:</b> ${esc(b.resp)}
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  bindTabBarEvents();

  const secSelect = $('#progSecSelect');
  if (secSelect) {
    secSelect.onchange = e => {
      S.progSec = e.target.value;
      viewProgramaSemanal();
    };
  }

  const btnP = $('#btnPrintProg');
  if (btnP) btnP.onclick = () => window.print();
}

// 3. CICLOS DE PROGRAMA CONSOLIDADOS (ADMINISTRADOR)
function viewCiclosConsolidados() {
  setHeader(); app().className = 'wide';
  const u = me();
  
  const sections = [
    { name: 'Manada', label: '🐺 Manada de Gualas', color: '#ea580c', enf: 'Cuidado del Entorno y Manada Limpia', dur: 'Mayo - Agosto 2026', totalAct: 14, outAct: 3 },
    { name: 'Tropa', label: '⚜️ Tropa de San Patricio', color: '#16a34a', enf: 'Técnica de Campismo y Autonomía de Patrullas', dur: 'Mayo - Agosto 2026', totalAct: 16, outAct: 4 },
    { name: 'Comunidad', label: '🧭 Comunidad de Caminantes', color: '#2563eb', enf: 'Proyectos de Servicio Comunitario y Senderos de Vida', dur: 'Mayo - Agosto 2026', totalAct: 15, outAct: 5 },
    { name: 'Clan', label: '🏕️ Clan de Rovers', color: '#dc2626', enf: 'Liderazgo, Servicio Grupal y Horquilla Rover', dur: 'Mayo - Agosto 2026', totalAct: 12, outAct: 4 }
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

// 4. INFORMES MENSUALES
function viewInformesMensuales() {
  setHeader(); app().className = 'wide';
  const u = me();
  const isGlobal = u && (u.asignados.indexOf('*') > -1 || u.email === 'mic2.uruapan@scouts.org.mx' || u.email === 'admin.me.gp2.uruapan@gmail.com');
  const currentSec = S.infSec || (isGlobal ? 'Todas' : (u.asignados[0] || 'Manada'));
  const currentMonth = S.infMonth || 'Mayo';

  const scoutsList = S.scouts || [];
  const activeScouts = scoutsList.filter(s => s.rol !== 'inactivo');

  app().innerHTML = `
    ${scouterTabBar('informes')}
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px">
      <div>
        <h2 style="margin:0">Informes Mensuales de Actividades</h2>
        <small style="color:var(--mut)">Resumen mensual de reuniones, asistencias y avance de progresión</small>
      </div>
      <div style="display:flex;gap:6px">
        <button class="btn sec" id="btnPrintInf" style="padding:7px 12px;font-size:13px">🖨️ Imprimir informe</button>
      </div>
    </div>

    <!-- Selectores de Mes y Sección -->
    <div class="panel" style="margin-bottom:14px">
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <div style="flex:1;min-width:140px">
          <label style="display:block;font-size:12px;font-weight:600;margin-bottom:3px">Mes del Informe</label>
          <select id="infMonthSelect" style="width:100%;padding:7px;border:1px solid var(--bd);border-radius:6px">
            ${['Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'].map(m => `
              <option value="${m}"${currentMonth === m ? ' selected' : ''}>${m} 2026</option>
            `).join('')}
          </select>
        </div>
        ${isGlobal ? `
          <div style="flex:1;min-width:140px">
            <label style="display:block;font-size:12px;font-weight:600;margin-bottom:3px">Sección</label>
            <select id="infSecSelect" style="width:100%;padding:7px;border:1px solid var(--bd);border-radius:6px">
              <option value="Todas"${currentSec === 'Todas' ? ' selected' : ''}>Consolidado Grupal</option>
              <option value="Manada"${currentSec === 'Manada' ? ' selected' : ''}>🐺 Manada</option>
              <option value="Tropa"${currentSec === 'Tropa' ? ' selected' : ''}>⚜️ Tropa</option>
              <option value="Comunidad"${currentSec === 'Comunidad' ? ' selected' : ''}>🧭 Comunidad</option>
              <option value="Clan"${currentSec === 'Clan' ? ' selected' : ''}>🏕️ Clan</option>
            </select>
          </div>
        ` : ''}
      </div>
    </div>

    <!-- Indicadores Clave -->
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-bottom:14px">
      <div class="panel" style="margin:0;text-align:center;padding:12px">
        <div style="font-size:24px;font-weight:800;color:var(--p)">4</div>
        <div style="font-size:12px;color:var(--mut);font-weight:600">Reuniones Sabatinas</div>
      </div>
      <div class="panel" style="margin:0;text-align:center;padding:12px">
        <div style="font-size:24px;font-weight:800;color:#15803d">1</div>
        <div style="font-size:12px;color:var(--mut);font-weight:600">Salidas / Campamentos</div>
      </div>
      <div class="panel" style="margin:0;text-align:center;padding:12px">
        <div style="font-size:24px;font-weight:800;color:#b45309">${activeScouts.length || '35+'}</div>
        <div style="font-size:12px;color:var(--mut);font-weight:600">Membresía Activa</div>
      </div>
      <div class="panel" style="margin:0;text-align:center;padding:12px">
        <div style="font-size:24px;font-weight:800;color:#0369a1">92%</div>
        <div style="font-size:12px;color:var(--mut);font-weight:600">Asistencia Promedio</div>
      </div>
    </div>

    <!-- Observaciones del Consejo de Sección / Jefatura -->
    <div class="panel">
      <h3 style="margin-top:0;font-size:15px">Acuerdos y Observaciones del Consejo</h3>
      <textarea style="width:100%;height:100px;padding:8px;border:1px solid var(--bd);border-radius:6px;font-family:inherit;font-size:13px" placeholder="Registra aquí los acuerdos de consejo, felicitaciones, entrega de adelantos o incidencias del mes..."></textarea>
    </div>
  `;

  bindTabBarEvents();

  const mSel = $('#infMonthSelect');
  if (mSel) {
    mSel.onchange = e => {
      S.infMonth = e.target.value;
      viewInformesMensuales();
    };
  }

  const sSel = $('#infSecSelect');
  if (sSel) {
    sSel.onchange = e => {
      S.infSec = e.target.value;
      viewInformesMensuales();
    };
  }

  const btnP = $('#btnPrintInf');
  if (btnP) btnP.onclick = () => window.print();
}

// ---------------- ARRANQUE ----------------
function boot() {
  S.rec = null;
  API.load();
  const u = me();
  if (!u) return viewLogin();
  if (u.rol === 'scouter') viewScouter(); else viewHome();
}
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
boot();


