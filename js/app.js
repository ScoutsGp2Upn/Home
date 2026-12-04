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
      if (r.needsPassword) viewSetPassword(); else boot();
    }
    catch (err) { $('#er').textContent = err.message === 'Failed to fetch' ? 'Sin conexión. Intenta de nuevo.' : err.message; $('#go').disabled = false; }
  };
}

// ---------------- CREAR CONTRASEÑA (primer ingreso) ----------------
function viewSetPassword() {
  const u = API.pendingUser(); if (!u) return viewLogin();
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
      <div style="margin-top:8px">${colsHtml(recs, 'Aún sin registros.', u.seccion)}</div>
    </div>`;
  app().onclick = homeClick(recs);
  const sb = $('#sync'); if (sb) sb.onclick = async () => { toast('Sincronizando…'); try { await API.sync(); toast('Respaldado en Drive ✓'); viewHome(); } catch (e) { toast('No se pudo sincronizar: ' + e.message, 3500); } };
  if (!API.isDemo()) API.sync().then(() => { if ($('.new-grid')) refreshList(); }).catch(() => {});
}
async function refreshList() { /* la lista se actualiza al volver a entrar */ }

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

// ---------------- SCOUTER ----------------
async function viewScouter() {
  setHeader(); app().className = '';
  app().innerHTML = `<h2>Integrantes asignados</h2><div class="panel" id="sl">Cargando…</div>`;
  try {
    const list = await API.scouts();
    S.scouts = list;
    $('#sl').innerHTML = list.length
      ? list.map(s => `<div class="sc-row"><button class="rec" data-sc="${esc(s.email)}" data-nm="${esc(s.nombre)}" style="--c:#3b1d8a"><div class="t"><b>${esc(s.nombre)}</b><small>${rolName(s)} · ${esc(s.seccion)} · ${esc(s.email)}</small></div></button>
          <button class="btn sec" data-rp="${esc(s.email)}" data-nm="${esc(s.nombre)}">Restablecer contraseña</button></div>`).join('')
      : 'No tienes integrantes asignados.';
    $('#sl').onclick = async e => {
      const r = e.target.closest('[data-rp]'), b = e.target.closest('[data-sc]');
      if (r) {
        if (!confirm(`¿Restablecer la contraseña de ${r.dataset.nm}? Volverá a entrar con su CUM y creará una nueva.`)) return;
        try { await API.resetPass(r.dataset.rp); toast('Contraseña restablecida'); } catch (err) { toast('No se pudo: ' + err.message, 3500); }
      } else if (b) viewScoutRecords(b.dataset.sc, b.dataset.nm);
    };
  } catch (e) { $('#sl').textContent = 'Error: ' + e.message; }
}
async function viewScoutRecords(email, nombre) {
  app().className = 'wide';
  app().innerHTML = `<button class="back" id="bk">← Mis integrantes</button><h2>${esc(nombre)}</h2><div class="panel" id="rl">Cargando…</div>`;
  $('#bk').onclick = viewScouter;
  try {
    const recs = (await API.scoutRecords(email)).sort((a, b) => b.updated - a.updated);
    $('#rl').innerHTML = colsHtml(recs, 'Sin registros.', ((S.scouts || []).find(s => s.email === email) || {}).seccion);
    $('#rl').onclick = e => { const b = e.target.closest('[data-open]'); if (b) { S.back = () => viewScoutRecords(email, nombre); openEditor(recs.find(r => r.id === b.dataset.open), true, email, nombre); } };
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
function openEditor(rec, ro, owner, ownerName) {
  const isApproved = rec.status === 'approved';
  const isScout = me() && me().rol === 'scout';
  const effectiveRo = ro || (isScout && isApproved);
  S.rec = rec; S.ro = effectiveRo; S.owner = owner; S.ownerName = ownerName; S.pdfUrl = null;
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
    S.rec.status = 'approved';
    await API.saveRecord(S.rec); scheduleSync(); drawEditor();
    toast('Formato validado y protegido ✓');
  };
  if ($('#unval')) $('#unval').onclick = async () => {
    if (!confirm('¿Desbloquear este formato para permitir que el joven lo edite?')) return;
    S.rec.status = 'draft';
    await API.saveRecord(S.rec); scheduleSync(); drawEditor();
    toast('Formato desbloqueado para edición');
  };
  if ($('#scdel')) $('#scdel').onclick = deleteRec;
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


