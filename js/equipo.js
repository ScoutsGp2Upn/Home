// Inventario físico del Grupo (solo administradores): casas de campaña, estufetas, banderas, cuerdas, botiquín, desechables, juegos…
// Es el segundo apartado de la pestaña Inventario («🏕 Inventario físico»). Libro de movimientos `equipo` en el 5.º Apps Script (backend/CodeGrupo.gs).
// - Cada artículo tiene estado (Bueno / Medio / Roto / De baja), cantidad, ubicación y, si se presta, «a cargo de» quién, desde cuándo y cuándo debe regresar.
// - Todo se calcula a partir de los movimientos: alta, edita, estado, presta, devuelve y anula. No hay segunda validación (se aprueba al capturar) para poder prestar al momento;
//   queda quién lo capturó. Lo registrado no se borra: un error se corrige con «Anular» y se captura el correcto.
// - Un artículo puede estar «dentro de» otro (p. ej. las vendas dentro del botiquín) y tener fecha de caducidad (medicamentos).
const EQ_EST = { bueno: ['Bueno', '#15803d', '🟢'], medio: ['Medio', '#b45309', '🟡'], roto: ['Roto', '#b91c1c', '🔴'], baja: ['De baja', '#64748b', '⚫'] };
const EQ_CATS = ['Casas de campaña', 'Cocina y estufetas', 'Gas', 'Banderas y tótems', 'Cuerdas y amarres', 'Lonas', 'Mesas y sillas', 'Juegos y deportes', 'Botiquín y medicamentos', 'Limpieza', 'Desechables', 'Herramientas', 'Otros'];
const EQ_CAD = 60;   // días de aviso antes de que caduque algo
const EQ_ST = 'width:100%;box-sizing:border-box;padding:8px;border:1px solid var(--bd);border-radius:8px';
const eqDias = (f, hoy) => Math.round((new Date(f + 'T12:00:00') - new Date(hoy + 'T12:00:00')) / 864e5);
let eqSeq = 0;
const eqNuevoArt = () => 'q:' + Date.now().toString(36) + (eqSeq++).toString(36) + Math.random().toString(36).slice(2, 5);
const eqCatCmp = (a, b) => { const i = EQ_CATS.indexOf(a), j = EQ_CATS.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || a.localeCompare(b); };

// Calcula el estado actual del equipo. movs = libro completo (solo cuentan los aprobados y no anulados).
// Devuelve { arts:{id:art}, lista:[art ordenados], nombres:{id:nombre}, pres:{idPrestamo:{...}}, anul:Set, stats }
function eqCalc(movs, hoy) {
  const ok = (movs || []).filter(m => m.status === 'approved').sort(invCmp);
  const anul = new Set(ok.filter(m => m.tipo === 'anula').map(m => m.ref));
  const nombres = {}; ok.filter(m => m.tipo === 'alta' && m.art).forEach(m => { nombres[m.art.id] = m.art.nombre; });
  const act = ok.filter(m => m.tipo !== 'anula' && !anul.has(m.id));
  const arts = {}, pres = {};
  act.filter(m => m.tipo === 'alta' && m.art).forEach(m => {
    const a = m.art;
    arts[a.id] = { id: a.id, nombre: a.nombre, cat: a.cat, det: a.det || '', cant: a.cant == null ? 1 : a.cant, estado: a.estado || 'bueno', ubic: a.ubic || '', caduca: a.caduca || '', en: a.en || '', prestamos: [], hist: [m] };
  });
  act.forEach(m => {
    const a = arts[m.ref]; if (!a || m.tipo === 'alta') return;
    a.hist.push(m);
    if (m.tipo === 'edita') Object.assign(a, m.cambios || {});
    else if (m.tipo === 'estado') a.estado = m.estado;
    else if (m.tipo === 'presta') { const p = { id: m.id, art: a.id, a: m.a, qty: m.qty, fecha: m.fecha, vence: m.vence || '', nota: m.nota || '', by: m.by || '', dev: 0, devs: [] }; a.prestamos.push(p); pres[m.id] = p; }
    else if (m.tipo === 'devuelve') {
      const p = pres[m.prestamo];
      if (p && p.art === a.id) { const q = Math.min(m.qty, p.qty - p.dev); if (q > 0) { p.dev += q; p.devs.push({ fecha: m.fecha, qty: q, estado: m.estado || '', nota: m.nota || '', by: m.by || '' }); } }
      if (m.estado) a.estado = m.estado;
    }
  });
  const lista = Object.values(arts);
  lista.forEach(a => {
    a.baja = a.estado === 'baja';
    a.abiertos = a.prestamos.filter(p => p.qty - p.dev > 0);
    a.fuera = a.abiertos.reduce((t, p) => t + p.qty - p.dev, 0);
    a.disp = Math.max(0, a.cant - a.fuera);
    a.vencidos = a.abiertos.filter(p => p.vence && p.vence < hoy);
    a.ultimo = a.prestamos[a.prestamos.length - 1] || null;
    a.cad = a.caduca ? eqDias(a.caduca, hoy) : null;
    a.porCad = !a.baja && a.cad != null && a.cad <= EQ_CAD;
    a.alerta = !a.baja && (a.vencidos.length > 0 || a.porCad || a.estado === 'roto');
  });
  lista.forEach(a => { a.contiene = lista.filter(x => x.en === a.id && !x.baja).sort((x, y) => x.nombre.localeCompare(y.nombre)); });
  lista.sort((a, b) => eqCatCmp(a.cat, b.cat) || a.nombre.localeCompare(b.nombre) || a.det.localeCompare(b.det));
  const vivos = lista.filter(a => !a.baja);
  const stats = {
    arts: vivos.length, piezas: vivos.reduce((t, a) => t + a.cant, 0), bueno: vivos.filter(a => a.estado === 'bueno').length, medio: vivos.filter(a => a.estado === 'medio').length, roto: vivos.filter(a => a.estado === 'roto').length,
    baja: lista.length - vivos.length, prestados: vivos.filter(a => a.fuera > 0).length, vencidos: vivos.reduce((t, a) => t + a.vencidos.length, 0), porCad: vivos.filter(a => a.porCad).length
  };
  return { arts, lista, nombres, pres, anul, stats };
}

// ================= Pantalla =================
const EQ_TABS = [['equipo', '📋 Equipo'], ['prestamos', '🤝 Préstamos'], ['agregar', '➕ Agregar'], ['historial', '🕘 Historial']];
function eqModoBar(modo) {
  return `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">${[['insignias', '🎖 Insignias y distintivos'], ['fisico', '🏕 Inventario físico']].map(([k, t]) => `<button class="btn ${modo === k ? '' : 'sec'}" data-eq-modo="${k}" style="padding:6px 14px;font-size:13px;border-radius:14px">${t}</button>`).join('')}</div>`;
}

async function viewEquipo(tab) {
  setHeader(); app().className = 'wide';
  const s = S.eq = S.eq || { tab: 'equipo', cat: 'todas', est: 'activos', q: '', form: null };
  S.eqModo = 'fisico'; if (tab) s.tab = tab; s.form = null;
  app().innerHTML = `${scouterTabBar('inventario')}<div id="inv-body">${eqModoBar('fisico')}<p class="empty">Cargando el inventario físico…</p></div>`;
  bindTabBarEvents();
  try {
    const [g, dir] = await Promise.all([API.grupoGet('equipo'), typeof finLeerDir === 'function' ? finLeerDir() : Promise.resolve(null)]);
    s.movs = g.movs; s.me = g.me; s.dir = (dir || []).map(p => p.nombre).filter(Boolean);
  } catch (e) {
    $('#inv-body').innerHTML = `${eqModoBar('fisico')}<div class="panel"><b>No se pudo abrir el inventario físico.</b><p class="empty" style="margin:6px 0 0">${esc(e.message)}</p><button class="btn" id="eq-reintentar" style="margin-top:10px">Reintentar</button></div>`;
    $('#eq-reintentar').onclick = () => viewEquipo();
    return;
  }
  eqDraw();
}

function eqGente() {
  const s = S.eq, set = new Set(s.dir || []);
  (s.C ? Object.values(s.C.pres) : []).forEach(p => set.add(p.a));
  return [...set].filter(Boolean).sort((a, b) => a.localeCompare(b));
}

function eqDraw() {
  const s = S.eq, hoy = invHoy(), C = s.C = eqCalc(s.movs, hoy), st = C.stats;
  if (grupoRO() && GRUPO_SOLO_ADMIN.includes(s.tab)) s.tab = 'equipo';
  const tabs = EQ_TABS.map(([id, t]) => `<button class="btn ${s.tab === id ? '' : 'sec'}" data-eq-tab="${id}" style="padding:6px 12px;font-size:13px;border-radius:14px">${t}${id === 'prestamos' && st.prestados ? ` (${st.prestados})` : ''}</button>`).join('');
  const av = [];
  if (st.vencidos) av.push(`<b>${st.vencidos}</b> ${st.vencidos === 1 ? 'préstamo vencido' : 'préstamos vencidos'}`);
  if (st.roto) av.push(`<b>${st.roto}</b> ${st.roto === 1 ? 'artículo roto' : 'artículos rotos'}`);
  if (st.porCad) av.push(`<b>${st.porCad}</b> por caducar o caducados`);
  const alerta = av.length ? `<div class="panel" style="border-color:#f59e0b;background:#fffbeb;margin-bottom:10px">⚠ ${av.join(' · ')}. <button class="btn" data-eq-alertas="1" style="padding:4px 10px;font-size:12px;margin-left:6px">Ver</button></div>` : '';
  $('#inv-body').innerHTML = `${eqModoBar('fisico')}<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px"><h2 style="margin:0">🏕 Inventario físico</h2>
    <div style="display:flex;gap:6px"><button class="btn sec" data-eq-pdf="1" style="padding:7px 12px;font-size:13px">📄 PDF del equipo</button><button class="btn sec" id="eq-ref" style="padding:7px 12px;font-size:13px" title="Recargar">🔄</button></div></div>
    ${alerta}<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${tabs}</div>
    <datalist id="eq-dl-gente">${eqGente().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <datalist id="eq-dl-cat">${[...new Set([...EQ_CATS, ...C.lista.map(a => a.cat)])].map(c => `<option value="${esc(c)}">`).join('')}</datalist>
    <div id="eq-form-box"></div><div id="eq-tabc"></div>`;
  ({ equipo: eqEquipo, prestamos: eqPrestamos, agregar: eqAgregar, historial: eqHistorial }[s.tab] || eqEquipo)(C);
  if (s.form) eqFormPinta();
  grupoQuitaEscritura($('#inv-body'));
  if (grupoRO()) $('#inv-body').insertAdjacentHTML('afterbegin', '<div class="hint" style="margin-bottom:10px">👁 Solo consulta: los administradores capturan los movimientos.</div>');
}

const eqBtn = 'padding:3px 10px;font-size:12px';
function eqMovTxt(m, C) {
  const nom = id => esc(C.nombres[id] || (C.arts[id] || {}).nombre || id);
  const p = m.tipo === 'devuelve' ? C.pres[m.prestamo] : null;
  const campos = { nombre: 'nombre', cat: 'categoría', det: 'detalle', cant: 'cantidad', ubic: 'ubicación', caduca: 'caducidad', en: 'dentro de' };
  return {
    alta: () => `➕ <b>Alta</b> · ${esc(m.art.nombre)}${m.art.det ? ' (' + esc(m.art.det) + ')' : ''} · ${m.art.cant} · ${EQ_EST[m.art.estado || 'bueno'][0]}`,
    edita: () => `✏ <b>Cambió</b> ${nom(m.ref)}: ${Object.keys(m.cambios || {}).map(k => `${campos[k] || k} → <b>${esc(k === 'en' ? (C.nombres[m.cambios[k]] || m.cambios[k] || 'ninguno') : (m.cambios[k] === '' ? 'vacío' : m.cambios[k]))}</b>`).join(', ')}`,
    estado: () => `${(EQ_EST[m.estado] || ['', '', '•'])[2]} <b>Estado</b> de ${nom(m.ref)} → <b>${(EQ_EST[m.estado] || [m.estado])[0]}</b>`,
    presta: () => `🤝 <b>Prestó</b> ${nom(m.ref)}${m.qty > 1 ? ' (' + m.qty + ')' : ''} a <b>${esc(m.a)}</b>${m.vence ? ' · devolver ' + invFecha(m.vence) : ''}`,
    devuelve: () => `↩ <b>Devolvió</b> ${nom(m.ref)}${m.qty > 1 ? ' (' + m.qty + ')' : ''}${p ? ' · ' + esc(p.a) : ''}${m.estado ? ' · quedó <b>' + EQ_EST[m.estado][0] + '</b>' : ''}`,
    anula: () => { const o = (S.eq.movs || []).find(x => x.id === m.ref); return `🚫 <b>Anuló</b>: ${o && o.tipo !== 'anula' ? eqMovTxt(o, C) : 'un movimiento'}`; }
  }[m.tipo]();
}
function eqMovLinea(m, C) {
  return `<div style="font-size:13px;padding:4px 0;border-bottom:1px solid #f0f1f3">${eqMovTxt(m, C)}<div style="font-size:12px;color:var(--mut)">${invFecha(m.fecha)} · ${esc(m.by || '')}${m.nota ? ' · ' + esc(m.nota) : ''}</div></div>`;
}

function eqCard(a, C, hoy) {
  const E = EQ_EST[a.estado], det = a.det ? `<small style="color:var(--mut)"> · ${esc(a.det)}</small>` : '';
  const dentro = a.en && C.arts[a.en] ? ` · 📦 en ${esc(C.arts[a.en].nombre)}` : '';
  const prest = a.abiertos.map(p => `<div style="font-size:13px;margin-top:4px">🤝 En poder de <b>${esc(p.a)}</b>${a.cant > 1 ? ` (${p.qty - p.dev})` : ''} desde ${invFecha(p.fecha)}${p.vence ? ` · devolver ${invFecha(p.vence)}${p.vence < hoy ? ' <b style="color:#b91c1c">⚠ vencido</b>' : ''}` : ''}${p.nota ? ` · <i>${esc(p.nota)}</i>` : ''} <button class="btn" data-eq-dev="${a.id}" data-p="${p.id}" style="${eqBtn};margin-left:4px">↩ Devolver</button></div>`).join('');
  const libre = !a.baja && a.disp > 0 ? `<div style="font-size:13px;color:#15803d;margin-top:4px">✅ Disponible${a.cant > 1 || a.abiertos.length ? ` (${a.disp} de ${a.cant})` : ''}</div>` : '';
  const up = a.ultimo && !a.abiertos.length ? (() => { const u = a.ultimo, d = u.devs[u.devs.length - 1]; return `<div style="font-size:12px;color:var(--mut)">Último en tenerlo: <b>${esc(u.a)}</b> · ${invFecha(u.fecha)}${d ? ' → devuelto ' + invFecha(d.fecha) : ''}</div>`; })() : '';
  const cad = a.cad == null ? '' : `<div style="font-size:13px;margin-top:4px;color:${a.cad < 0 ? '#b91c1c' : a.porCad ? '#b45309' : 'var(--mut)'}">${a.cad < 0 ? '⚠ Caducó' : a.porCad ? '⏳ Caduca' : 'Caduca'} ${invFecha(a.caduca)}${a.cad >= 0 && a.porCad ? ` (en ${a.cad} d)` : ''}</div>`;
  const cont = a.contiene.length ? `<details style="margin-top:4px"><summary style="cursor:pointer;font-size:13px">📦 Contiene (${a.contiene.length})</summary><div style="font-size:13px;padding:4px 0 0 12px">${a.contiene.map(x => `<div>${esc(x.nombre)}${x.det ? ' <small style="color:var(--mut)">' + esc(x.det) + '</small>' : ''} ×${x.cant} ${EQ_EST[x.estado][2]}${x.cad != null && x.cad < 0 ? ' <b style="color:#b91c1c">caducó</b>' : x.porCad ? ' <b style="color:#b45309">caduca ' + invFecha(x.caduca) + '</b>' : ''}</div>`).join('')}</div></details>` : '';
  const acc = `<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">${!a.baja && a.disp > 0 && a.estado !== 'roto' ? `<button class="btn" data-eq-new="presta" data-id="${a.id}" style="${eqBtn}">🤝 Prestar</button>` : ''}<button class="btn sec" data-eq-new="estado" data-id="${a.id}" style="${eqBtn}">${a.baja ? '♻ Reactivar' : '🔧 Estado / baja'}</button><button class="btn sec" data-eq-new="edita" data-id="${a.id}" style="${eqBtn}">✏ Editar</button></div>`;
  const hist = `<details style="margin-top:4px"><summary style="cursor:pointer;font-size:12px;color:var(--mut)">🕘 Historial de este artículo (${a.hist.length})</summary><div style="margin-top:4px">${[...a.hist].reverse().map(m => eqMovLinea(m, C)).join('')}</div></details>`;
  return `<div class="panel" style="margin-bottom:8px;border-left:4px solid ${E[1]}${a.baja ? ';opacity:.75' : ''}">
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${esc(a.nombre)}${det}</b><span style="font-size:12px;font-weight:700;color:${E[1]}">${E[2]} ${E[0]}${a.cant > 1 ? ` · ×${a.cant}` : ''}</span></div>
    <div style="font-size:12px;color:var(--mut)">${esc(a.cat)}${a.ubic ? ' · 📍 ' + esc(a.ubic) : ''}${dentro}</div>${prest}${libre}${up}${cad}${cont}${acc}${hist}</div>`;
}

function eqEquipo(C) {
  const s = S.eq, hoy = invHoy(), q = invNorm(s.q), st = C.stats;
  const cats = ['todas', ...[...new Set(C.lista.map(a => a.cat))].sort(eqCatCmp)];
  const filtro = { activos: a => !a.baja, todos: () => true, bueno: a => !a.baja && a.estado === 'bueno', medio: a => !a.baja && a.estado === 'medio', roto: a => !a.baja && a.estado === 'roto', baja: a => a.baja, fuera: a => !a.baja && a.fuera > 0, disp: a => !a.baja && a.disp > 0, alertas: a => a.alerta }[s.est] || (() => true);
  const filas = C.lista.filter(a => filtro(a) && (s.cat === 'todas' || a.cat === s.cat) && (!q || invNorm(a.nombre + ' ' + a.det + ' ' + a.cat + ' ' + a.ubic + ' ' + a.abiertos.map(p => p.a).join(' ')).includes(q)));
  let cur = '', h = '';
  filas.forEach(a => { if (a.cat !== cur) { cur = a.cat; h += `<div style="background:#f1f5f9;font-weight:700;font-size:12px;padding:5px 8px;margin:10px 0 6px;border-radius:6px">${esc(cur)}</div>`; } h += eqCard(a, C, hoy); });
  const opt = (v, t) => `<option value="${v}"${s.est === v ? ' selected' : ''}>${t}</option>`;
  $('#eq-tabc').innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">${invStat('Artículos', st.arts)}${invStat('Piezas', st.piezas)}${invStat('Prestados ahora', st.prestados, st.prestados ? '#2563eb' : '')}${invStat('Estado medio', st.medio, st.medio ? '#b45309' : '')}${invStat('Rotos', st.roto, st.roto ? '#b91c1c' : '')}${invStat('De baja', st.baja, '#64748b')}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px"><input id="eq-q" type="search" placeholder="🔍 Buscar (nombre, detalle, lugar, quién lo tiene)…" value="${esc(s.q)}" style="flex:1;min-width:200px;padding:8px 12px;border:1px solid var(--bd);border-radius:8px">
      <select id="eq-cat" style="padding:8px;border:1px solid var(--bd);border-radius:8px">${cats.map(c => `<option value="${esc(c)}"${s.cat === c ? ' selected' : ''}>${c === 'todas' ? 'Todas las categorías' : esc(c)}</option>`).join('')}</select>
      <select id="eq-est" style="padding:8px;border:1px solid var(--bd);border-radius:8px">${opt('activos', 'En uso (sin bajas)')}${opt('todos', 'Todos')}${opt('bueno', '🟢 Bueno')}${opt('medio', '🟡 Medio')}${opt('roto', '🔴 Roto')}${opt('baja', '⚫ De baja')}${opt('fuera', '🤝 Prestados')}${opt('disp', '✅ Disponibles')}${opt('alertas', '⚠ Con alertas')}</select></div>
    <div id="eq-lista">${h || (C.lista.length ? '<p class="empty">Sin resultados con esos filtros.</p>' : '<div class="panel"><b>Todavía no hay equipo registrado.</b><p class="empty" style="margin:6px 0 0">' + (grupoRO() ? 'Los administradores lo dan de alta.' : 'Ve a <b>➕ Agregar</b> para dar de alta tus casas de campaña, estufetas, banderas, etc. Con «Alta rápida» puedes pegar una lista completa.') + '</p></div>')}</div>`;
}
function eqListaDraw() { const C = S.eq.C; const q = $('#eq-q'), pos = q ? q.selectionStart : 0; eqEquipo(C); grupoQuitaEscritura($('#eq-tabc')); const n = $('#eq-q'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }

function eqPrestamos(C) {
  const hoy = invHoy(), por = {};
  C.lista.forEach(a => a.abiertos.forEach(p => { (por[p.a] = por[p.a] || []).push({ a, p }); }));
  const quienes = Object.keys(por).sort((x, y) => x.localeCompare(y));
  $('#eq-tabc').innerHTML = quienes.length ? `<p style="font-size:13px;color:var(--mut);margin:0 0 8px">Lo que está fuera ahora, agrupado por la persona a cuyo cargo quedó.</p>` + quienes.map(n => `<div class="panel" style="margin-bottom:8px"><b>👤 ${esc(n)}</b> <small style="color:var(--mut)">(${por[n].length})</small>
      ${por[n].map(({ a, p }) => `<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;padding:5px 0;border-top:1px solid #f0f1f3;font-size:13px"><span>${esc(a.nombre)}${a.det ? ' <small style="color:var(--mut)">' + esc(a.det) + '</small>' : ''}${p.qty - p.dev > 1 ? ' ×' + (p.qty - p.dev) : ''}<small style="display:block;color:${p.vence && p.vence < hoy ? '#b91c1c' : 'var(--mut)'}">desde ${invFecha(p.fecha)}${p.vence ? ' · devolver ' + invFecha(p.vence) + (p.vence < hoy ? ' ⚠ vencido' : '') : ''}${p.nota ? ' · ' + esc(p.nota) : ''}</small></span><button class="btn" data-eq-dev="${a.id}" data-p="${p.id}" style="${eqBtn}">↩ Devolver</button></div>`).join('')}</div>`).join('')
    : '<div class="panel">✅ No hay nada prestado: todo el equipo está en el almacén.</div>';
}

function eqHistorial(C) {
  const s = S.eq, q = invNorm(s.hq || '');
  const l = (s.movs || []).filter(m => m.status === 'approved').filter(m => !q || invNorm(eqMovTxt(m, C).replace(/<[^>]+>/g, '') + ' ' + (m.nota || '') + ' ' + (m.by || '')).includes(q)).sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.ts || 0) - (a.ts || 0)).slice(0, 200);
  $('#eq-tabc').innerHTML = `<input id="eq-hq" type="search" placeholder="🔍 Buscar artículo, persona o nota…" value="${esc(s.hq || '')}" style="width:100%;box-sizing:border-box;padding:8px 12px;border:1px solid var(--bd);border-radius:8px;margin-bottom:8px">
    <p style="font-size:12px;color:var(--mut);margin:0 0 8px">Nada se borra: si hay un error, usa <b>Anular</b> y captura el movimiento correcto.</p>
    ${l.map(m => { const an = C.anul.has(m.id); return `<div class="panel" style="margin-bottom:6px;padding:8px 12px${an ? ';opacity:.55' : ''}"><div style="${an ? 'text-decoration:line-through' : ''}">${eqMovLinea(m, C)}</div>${an ? '<div style="font-size:12px;color:#b91c1c">Anulado</div>' : m.tipo !== 'anula' ? `<button class="btn sec" data-eq-new="anula" data-ref="${m.id}" style="${eqBtn};margin-top:4px">↩ Anular</button>` : ''}</div>`; }).join('') || '<p class="empty">Todavía no hay movimientos.</p>'}`;
}

function eqAgregar(C) {
  const s = S.eq, d = s.alta = s.alta || { cat: '', ubic: '', estado: 'bueno' }, hoy = invHoy();
  const cont = C.lista.filter(a => !a.baja).map(a => `<option value="${a.id}">${esc(a.nombre + (a.det ? ' (' + a.det + ')' : ''))}</option>`).join('');
  $('#eq-tabc').innerHTML = `<div class="panel"><b>➕ Agregar un artículo</b>
    <p style="margin:4px 0 8px;font-size:13px;color:var(--mut)">Si tienes varias piezas iguales que se prestan por separado (3 casas de campaña, 2 estufetas…), mejor da de alta <b>una ficha por pieza</b> o usa la «Alta rápida» de abajo: así puedes saber quién tiene cada una. Para cosas que se manejan por cantidad (vasos, platos, jabón) basta una ficha con la cantidad.</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px">
      <label style="grid-column:span 2">Nombre<input id="eqa-n" maxlength="80" placeholder="Casa de campaña 4 personas" style="${EQ_ST}"></label>
      <label>Categoría<input id="eqa-c" list="eq-dl-cat" value="${esc(d.cat)}" placeholder="Elige o escribe…" style="${EQ_ST}"></label>
      <label style="grid-column:span 2">Modelo / tamaño / color<input id="eqa-d" maxlength="120" placeholder="Coleman · 4 personas · verde" style="${EQ_ST}"></label>
      <label>Cantidad<input id="eqa-q" type="number" min="0" step="1" value="1" inputmode="numeric" style="${EQ_ST}"></label>
      <label>Estado<select id="eqa-e" style="${EQ_ST}">${['bueno', 'medio', 'roto'].map(k => `<option value="${k}"${d.estado === k ? ' selected' : ''}>${EQ_EST[k][2]} ${EQ_EST[k][0]}</option>`).join('')}</select></label>
      <label>¿Dónde se guarda?<input id="eqa-u" maxlength="80" value="${esc(d.ubic)}" placeholder="Bodega, casa de…" style="${EQ_ST}"></label>
      <label>Caduca (medicinas, opcional)<input id="eqa-cad" type="date" style="${EQ_ST}"></label>
      <label>Va dentro de (opcional)<select id="eqa-en" style="${EQ_ST}"><option value="">— (ninguno)</option>${cont}</select></label>
      <label style="grid-column:span 2">Nota<input id="eqa-nota" maxlength="200" style="${EQ_ST}"></label></div>
    <div style="margin-top:10px"><button class="btn" id="eq-alta-btn">Agregar</button></div></div>
    <details class="panel" style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">⚡ Alta rápida (pegar una lista)</summary>
      <p style="margin:6px 0;font-size:13px;color:var(--mut)">Una línea por artículo: <code>Nombre ; detalle ; cantidad</code> (el detalle y la cantidad son opcionales). La cantidad <b>3</b> crea 3 fichas separadas (Casa de campaña 1, 2, 3) para prestarlas y revisarlas una por una (hasta 20). La cantidad <b>x100</b> crea una sola ficha de 100 piezas (vasos, platos, jabón). Ejemplo:<br><code>Casa de campaña ; Coleman 4p verde ; 3</code><br><code>Estufeta ; Coleman 2 hornillas ; 2</code><br><code>Vasos desechables ; 12 oz ; x100</code></p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px"><label>Categoría de toda la lista<input id="eqr-c" list="eq-dl-cat" value="${esc(d.cat)}" style="${EQ_ST}"></label><label>¿Dónde se guardan?<input id="eqr-u" maxlength="80" value="${esc(d.ubic)}" style="${EQ_ST}"></label></div>
      <textarea id="eqr-t" rows="7" placeholder="Casa de campaña ; Coleman 4p verde ; 3" style="${EQ_ST};margin-top:8px;font-family:inherit"></textarea>
      <button class="btn" id="eq-rapida-btn">Agregar la lista</button></details>`;
}

// ---------- Formularios (prestar, devolver, estado, editar, anular) ----------
function eqDefForm(kind, ctx, C) {
  const hoy = invHoy(), a = ctx.id ? C.arts[ctx.id] : null, F = (k, l, t, v, o = {}) => ({ k, l, t, v, ...o });
  const fecha = (min) => F('fecha', 'Fecha', 'date', hoy, { max: hoy, ...(min ? { min } : {}) });
  const nota = (l = 'Nota', v = '') => F('nota', l, 'text', v, { w: 2 });
  const estOpts = (sin) => [...(sin ? [['', sin]] : []), ...['bueno', 'medio', 'roto', 'baja'].map(k => [k, EQ_EST[k][2] + ' ' + EQ_EST[k][0]])];
  const defs = {
    presta: () => ({ tipo: 'presta', titulo: `🤝 Prestar · ${a.nombre}${a.det ? ' (' + a.det + ')' : ''}`, ayuda: 'Queda a nombre de quien se lo lleva, con la fecha, para saber siempre quién lo tuvo por última vez.', base: a.disp > 1 ? { ref: a.id } : { ref: a.id, qty: 1 }, req: ['a'],
      campos: [F('a', 'A cargo de', 'text', '', { w: 2, list: 'eq-dl-gente', ph: 'Nombre de quien se lo lleva' }), ...(a.disp > 1 ? [F('qty', `Cantidad (hay ${a.disp})`, 'number', a.disp, { min: 1, max: a.disp, step: 1 })] : []), fecha(), F('vence', 'Debe devolverlo el (opcional)', 'date', '', {}), nota('Actividad / nota')] }),
    devuelve: () => { const p = a.prestamos.find(x => x.id === ctx.p), pend = p.qty - p.dev; return { tipo: 'devuelve', titulo: `↩ Devolver · ${a.nombre}`, ayuda: `Lo tenía ${p.a} desde ${invFecha(p.fecha)}. Revisa que esté completo y anota si faltó algo o llegó dañado.`, base: { ref: a.id, prestamo: p.id, ...(pend === 1 ? { qty: 1 } : {}) },
      campos: [...(pend > 1 ? [F('qty', `Cantidad que regresa (faltan ${pend})`, 'number', pend, { min: 1, max: pend, step: 1 })] : []), F('estado', 'Estado al regresar', 'select', '', { o: estOpts(`Sin cambio (sigue ${EQ_EST[a.estado][0]})`) }), fecha(p.fecha), nota('¿Faltó algo o llegó dañado?')] }; },
    estado: () => ({ tipo: 'estado', titulo: `🔧 Estado · ${a.nombre}${a.det ? ' (' + a.det + ')' : ''}`, ayuda: a.baja ? 'Está dado de baja. Cambia el estado para reactivarlo.' : 'Cambia el estado, o dalo de baja si ya no sirve (el motivo es obligatorio). La baja conserva todo su historial.', base: { ref: a.id }, campos: [F('estado', 'Estado', 'select', a.estado, { o: estOpts() }), fecha(), nota('Motivo / nota')] }),
    edita: () => ({ tipo: 'edita', titulo: `✏ Editar · ${a.nombre}`, ayuda: 'Cambia solo lo que haga falta. Para préstamos o estado usa sus propios botones.', base: { ref: a.id },
      campos: [F('nombre', 'Nombre', 'text', a.nombre, { w: 2 }), F('cat', 'Categoría', 'text', a.cat, { list: 'eq-dl-cat' }), F('det', 'Modelo / tamaño / color', 'text', a.det, { w: 2 }), F('cant', 'Cantidad', 'number', a.cant, { min: 0, step: 1 }), F('ubic', '¿Dónde se guarda?', 'text', a.ubic), F('caduca', 'Caduca', 'date', a.caduca),
        F('en', 'Va dentro de', 'select', a.en, { o: [['', '— (ninguno)'], ...C.lista.filter(x => !x.baja && x.id !== a.id).map(x => [x.id, x.nombre + (x.det ? ' (' + x.det + ')' : '')])] }), fecha(), nota('Motivo del cambio')] }),
    anula: () => ({ tipo: 'anula', titulo: '↩ Anular un movimiento', ayuda: 'El movimiento deja de contar (como si no se hubiera hecho). Escribe el motivo y, si hace falta, captura el correcto.', base: { ref: ctx.ref }, req: ['nota'], campos: [fecha(), nota('Motivo (obligatorio)')] })
  };
  return defs[kind]();
}
function eqAbre(kind, ctx = {}) {
  if (grupoRO()) return toast('Solo los administradores capturan en el Inventario físico', 3500);
  const s = S.eq; if (ctx.id && !s.C.arts[ctx.id]) return toast('No se encontró el artículo');
  s.form = { kind, ctx, ...eqDefForm(kind, ctx, s.C) }; eqFormPinta(); const b = $('#eq-form'); if (b) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function eqFormPinta() {
  const f = S.eq.form, box = $('#eq-form-box'); if (!box) return; if (!f) { box.innerHTML = ''; return; }
  const campo = c => {
    const id = 'ef-' + c.k, w = c.w ? `grid-column:span ${c.w};` : '';
    if (c.t === 'select') return `<label style="${w}">${c.l}<select id="${id}" style="${EQ_ST}">${c.o.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(c.v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    return `<label style="${w}">${c.l}<input id="${id}" type="${c.t}" value="${esc(c.v)}"${c.list ? ` list="${c.list}"` : ''}${c.ph ? ` placeholder="${esc(c.ph)}"` : ''}${c.min != null ? ` min="${c.min}"` : ''}${c.max != null ? ` max="${c.max}"` : ''}${c.t === 'number' ? ` step="${c.step || 1}" inputmode="numeric"` : ''} style="${EQ_ST}"></label>`;
  };
  box.innerHTML = `<div class="panel" id="eq-form" style="border-color:#3b1d8a;border-width:2px;margin-bottom:12px"><b>${esc(f.titulo)}</b>${f.ayuda ? `<p style="margin:4px 0 8px;font-size:13px;color:var(--mut)">${esc(f.ayuda)}</p>` : ''}
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-top:8px">${f.campos.map(campo).join('')}</div>
    <div style="margin-top:12px;display:flex;gap:8px"><button class="btn" id="eq-ok">Guardar</button><button class="btn sec" id="eq-cancel">Cancelar</button></div></div>`;
}
function eqLeeForm() {
  const v = {}; S.eq.form.campos.forEach(c => { const el = $('#ef-' + c.k); if (!el) return; v[c.k] = c.t === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value.trim(); });
  return v;
}
async function eqEnviarForm() {
  const s = S.eq, f = s.form, v = eqLeeForm(), C = s.C, a = f.ctx.id ? C.arts[f.ctx.id] : null;
  const mov = { id: invNuevoId(), tipo: f.tipo, fecha: v.fecha || invHoy(), nota: v.nota || '', ...f.base };
  if (f.tipo === 'presta') {
    if (!v.a) return toast('Escribe a cargo de quién queda');
    mov.a = v.a; if (v.qty != null) mov.qty = v.qty; if (!Number.isInteger(mov.qty) || mov.qty < 1 || mov.qty > a.disp) return toast(`La cantidad debe ser de 1 a ${a.disp}`, 3000);
    mov.vence = v.vence || ''; if (mov.vence && mov.vence < mov.fecha) return toast('La fecha de devolución no puede ser anterior al préstamo', 3000);
  } else if (f.tipo === 'devuelve') {
    const p = a.prestamos.find(x => x.id === f.ctx.p), pend = p.qty - p.dev;
    if (v.qty != null) mov.qty = v.qty; if (!Number.isInteger(mov.qty) || mov.qty < 1 || mov.qty > pend) return toast(`La cantidad debe ser de 1 a ${pend}`, 3000);
    if (mov.fecha < p.fecha) return toast('La devolución no puede ser anterior al préstamo', 3000);
    if (v.estado) mov.estado = v.estado;
  } else if (f.tipo === 'estado') {
    mov.estado = v.estado; if (mov.estado === a.estado) return toast('Ese ya es su estado actual');
    if (mov.estado === 'baja' && !mov.nota) return toast('Escribe el motivo de la baja', 3000);
    if (mov.estado === 'baja' && a.fuera > 0 && !confirm('Este artículo todavía está prestado. ¿Darlo de baja de todos modos?')) return;
  } else if (f.tipo === 'edita') {
    const cb = {}; ['nombre', 'cat', 'det', 'ubic', 'caduca', 'en'].forEach(k => { if ((v[k] || '') !== (a[k] || '')) cb[k] = v[k] || ''; });
    if (v.cant != null && v.cant !== a.cant) cb.cant = v.cant;
    if (cb.nombre === '' || cb.cat === '') return toast('El nombre y la categoría no pueden quedar vacíos', 3000);
    if (!Object.keys(cb).length) return toast('No hay cambios');
    mov.cambios = cb;
  } else if (f.tipo === 'anula') { if (!mov.nota) return toast('Escribe el motivo', 3000); if (!confirm('¿Anular este movimiento?')) return; }
  const b = $('#eq-ok'); b.disabled = true; b.textContent = 'Guardando…';
  try { await API.grupoMov('equipo', 'put', { mov }); s.form = null; toast('Guardado'); await eqRecargar(); }
  catch (e) { b.disabled = false; b.textContent = 'Guardar'; toast('No se pudo: ' + e.message, 4000); }
}

// ---------- Altas ----------
async function eqAlta() {
  const s = S.eq, v = id => (($('#' + id) || {}).value || '').trim();
  const cant = v('eqa-q') === '' ? 1 : Number(v('eqa-q')), art = { id: eqNuevoArt(), nombre: v('eqa-n'), cat: v('eqa-c'), det: v('eqa-d'), cant, estado: v('eqa-e') || 'bueno', ubic: v('eqa-u'), caduca: v('eqa-cad'), en: v('eqa-en') };
  if (!art.nombre) return toast('Escribe el nombre'); if (!art.cat) return toast('Elige o escribe la categoría');
  if (!Number.isInteger(cant) || cant < 0 || cant > 9999) return toast('La cantidad debe ser un entero de 0 a 9999', 3000);
  const b = $('#eq-alta-btn'); b.disabled = true; b.textContent = 'Guardando…';
  try {
    await API.grupoMov('equipo', 'put', { mov: { id: invNuevoId(), tipo: 'alta', fecha: invHoy(), nota: v('eqa-nota'), art } });
    s.alta = { cat: art.cat, ubic: art.ubic, estado: art.estado }; toast(`«${art.nombre}» agregado`); await eqRecargar();
  } catch (e) { b.disabled = false; b.textContent = 'Agregar'; toast('No se pudo: ' + e.message, 4000); }
}
async function eqRapida() {
  const s = S.eq, v = id => (($('#' + id) || {}).value || '').trim(), cat = v('eqr-c'), ubic = v('eqr-u'), movs = [], hoy = invHoy();
  if (!cat) return toast('Escribe la categoría de la lista');
  const add = (nombre, det, cant) => movs.push({ id: invNuevoId(), tipo: 'alta', fecha: hoy, nota: '', art: { id: eqNuevoArt(), nombre, cat, det, cant, estado: 'bueno', ubic, caduca: '', en: '' } });
  const lineas = v('eqr-t').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  for (const ln of lineas) {
    const [n, d = '', q = ''] = ln.split(';').map(x => x.trim()), lote = /^x/i.test(q), cant = q === '' ? 1 : Number(q.replace(/^x/i, ''));
    if (!n) return toast('Hay una línea sin nombre: ' + ln, 3500);
    if (!Number.isInteger(cant) || cant < 1 || cant > 9999) return toast('Cantidad no válida en: ' + ln, 3500);
    if (!lote && cant > 20) return toast(`«${n}»: para más de 20 piezas escribe x${cant} (una sola ficha con la cantidad)`, 4500);
    if (!lote && cant > 1) for (let i = 1; i <= cant; i++) add(`${n} ${i}`, d, 1); else add(n, d, cant);
  }
  if (!movs.length) return toast('Escribe al menos una línea');
  if (movs.length > 500) return toast('Son demasiados (máximo 500 por lista)', 3500);
  if (!confirm(`Se agregarán ${movs.length} artículos en «${cat}». ¿Continuar?`)) return;
  const b = $('#eq-rapida-btn'); b.disabled = true; b.textContent = 'Guardando…';
  try { await API.grupoMov('equipo', 'putLote', { lote: 'eq-' + Date.now().toString(36), movs }); s.alta = { ...(s.alta || {}), cat, ubic }; toast(`${movs.length} artículos agregados`, 3000); s.tab = 'equipo'; s.est = 'activos'; s.cat = 'todas'; await eqRecargar(); }
  catch (e) { b.disabled = false; b.textContent = 'Agregar la lista'; toast('No se pudo: ' + e.message, 4000); }
}
async function eqRecargar() { const s = S.eq; try { const g = await API.grupoGet('equipo'); s.movs = g.movs; } catch (e) { toast('No se pudo recargar: ' + e.message, 3500); } eqDraw(); }

// ---------- PDF ----------
function eqInfoPdf(C, hoy) {
  const st = C.stats, d = x => invFecha(x), sec = [];
  sec.push({ h: 'RESUMEN', cols: [['Concepto', 300], ['Valor', 215]], right: [1], filas: [['Artículos en uso', st.arts], ['Piezas', st.piezas], ['En buen estado', st.bueno], ['Estado medio', st.medio], ['Rotos (reparar o dar de baja)', st.roto], ['Prestados ahora', st.prestados], ['Préstamos vencidos', st.vencidos], ['Dados de baja', st.baja]].map(x => [x[0], String(x[1])]) });
  const fuera = []; C.lista.filter(a => !a.baja).forEach(a => a.abiertos.forEach(p => fuera.push([a.nombre + (a.det ? ' (' + a.det + ')' : ''), p.a, p.qty - p.dev, d(p.fecha), p.vence ? d(p.vence) + (p.vence < hoy ? ' (vencido)' : '') : '—'])));
  if (fuera.length) sec.push({ h: 'PRESTADO AHORA', cols: [['Artículo', 195], ['A cargo de', 120], ['Cant.', 35], ['Desde', 80], ['Devolver', 85]], right: [2], filas: fuera.sort((x, y) => x[1].localeCompare(y[1])) });
  const rev = C.lista.filter(a => !a.baja && (a.estado !== 'bueno' || a.porCad)).map(a => [a.nombre + (a.det ? ' (' + a.det + ')' : ''), a.cat, EQ_EST[a.estado][0], a.cad != null && a.porCad ? (a.cad < 0 ? 'Caducó ' : 'Caduca ') + d(a.caduca) : '']);
  if (rev.length) sec.push({ h: 'POR REVISAR (medio, roto o por caducar)', cols: [['Artículo', 220], ['Categoría', 120], ['Estado', 60], ['Caducidad', 115]], filas: rev });
  [...new Set(C.lista.filter(a => !a.baja).map(a => a.cat))].sort(eqCatCmp).forEach(c => sec.push({ h: c.toUpperCase(), cols: [['Artículo', 160], ['Detalle', 110], ['Cant.', 32], ['Estado', 48], ['Ubicación / a cargo de', 165]], right: [2],
    filas: C.lista.filter(a => !a.baja && a.cat === c).map(a => [a.nombre, a.det, a.cant, EQ_EST[a.estado][0], a.abiertos.length ? 'Prestado a ' + a.abiertos.map(p => p.a).join(', ') : a.ubic]) }));
  const bajas = C.lista.filter(a => a.baja);
  if (bajas.length) sec.push({ h: 'DADOS DE BAJA', cols: [['Artículo', 230], ['Categoría', 120], ['Cant.', 40], ['Motivo', 125]], right: [2], filas: bajas.map(a => { const m = [...a.hist].reverse().find(x => x.tipo === 'estado' && x.estado === 'baja'); return [a.nombre + (a.det ? ' (' + a.det + ')' : ''), a.cat, a.cant, m ? m.nota : '']; }) });
  return { titulo: 'INVENTARIO FÍSICO DEL GRUPO', grupo: CONFIG.GRUPO || '', fecha: 'Al ' + d(hoy), intro: 'Equipo del grupo: estado, ubicación y quién lo tiene prestado. Solo para administradores.', secciones: sec };
}
async function eqPdf(btn) {
  const s = S.eq; btn.disabled = true;
  try {
    const bytes = await PDFGen.buildTablas(eqInfoPdf(s.C, invHoy()));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const a = document.createElement('a'); a.href = url; a.download = `Inventario fisico ${invHoy()}.pdf`; document.body.appendChild(a); a.click(); a.remove();
    S.eqPdfUrl = url;
  } catch (e) { toast('No se pudo generar el PDF: ' + e.message, 4000); }
  btn.disabled = false;
}

// ---------- Eventos ----------
document.addEventListener('click', async e => {
  const root = e.target.closest && e.target.closest('#inv-body'); if (!root) return;
  const t = sel => e.target.closest(sel); let b;
  if ((b = t('[data-eq-modo]'))) { S.eqModo = b.dataset.eqModo; return S.eqModo === 'fisico' ? viewEquipo() : viewInventario(); }
  if (S.eqModo !== 'fisico' || !S.eq || !S.eq.C) return;
  const s = S.eq;
  if ((b = t('[data-eq-tab]'))) { s.tab = b.dataset.eqTab; s.form = null; return eqDraw(); }
  if (t('[data-eq-alertas]')) { s.tab = 'equipo'; s.est = 'alertas'; s.cat = 'todas'; s.q = ''; s.form = null; return eqDraw(); }
  if (t('#eq-ref')) return viewEquipo();
  if ((b = t('[data-eq-pdf]'))) return eqPdf(b);
  if ((b = t('[data-eq-new]'))) return eqAbre(b.dataset.eqNew, { id: b.dataset.id, ref: b.dataset.ref });
  if ((b = t('[data-eq-dev]'))) return eqAbre('devuelve', { id: b.dataset.eqDev, p: b.dataset.p });
  if (t('#eq-cancel')) { s.form = null; return eqFormPinta(); }
  if (t('#eq-ok')) return eqEnviarForm();
  if (t('#eq-alta-btn')) return eqAlta();
  if (t('#eq-rapida-btn')) return eqRapida();
});
document.addEventListener('input', e => {
  if (S.eqModo !== 'fisico' || !S.eq || !S.eq.C || !e.target.closest || !e.target.closest('#inv-body')) return;
  if (e.target.id === 'eq-q') { S.eq.q = e.target.value; eqListaDraw(); }
  else if (e.target.id === 'eq-hq') { S.eq.hq = e.target.value; const pos = e.target.selectionStart; eqHistorial(S.eq.C); grupoQuitaEscritura($('#eq-tabc')); const n = $('#eq-hq'); n.focus(); n.setSelectionRange(pos, pos); }
});
document.addEventListener('change', e => {
  if (S.eqModo !== 'fisico' || !S.eq || !S.eq.C || !e.target.closest || !e.target.closest('#inv-body')) return;
  if (e.target.id === 'eq-cat') { S.eq.cat = e.target.value; eqEquipo(S.eq.C); grupoQuitaEscritura($('#eq-tabc')); }
  else if (e.target.id === 'eq-est') { S.eq.est = e.target.value; eqEquipo(S.eq.C); grupoQuitaEscritura($('#eq-tabc')); }
});
