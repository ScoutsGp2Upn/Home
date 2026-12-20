// Inventario del Grupo (solo administradores). Libro de movimientos en el Drive de la cuenta de administración (5.º Apps Script, ver backend/CodeGrupo.gs).
// - Catálogo = todas las insignias entregables de js/insignias.js (una pieza por insignia; las 4 especialidades de Comunidad y Clan son las MISMAS piezas) + artículos que solo se manejan en el inventario.
// - Existencia = último conteo físico validado + entradas/salidas/ajustes validados posteriores − insignias entregadas en los informes mensuales APROBADOS (se descuentan solas).
//   Las insignias de informes en borrador o enviados son «comprometidas» (todavía no se descuentan). El conteo vale al cierre de su fecha: lo entregado ese mismo día ya está contado.
// - Todo movimiento lo captura un administrador y lo valida OTRO (con un solo administrador se aprueba al capturar). Lo aprobado no se edita: se corrige con un ajuste.
const INV_G = ['General', 'Manada', 'Tropa', 'Comunidad', 'Clan', 'Comunidad y Clan', 'Directivos y accesorios', 'Otros'];
const INV_NIV = { 1: 'Amarilla', 2: 'Verde', 3: 'Azul', 4: 'Roja' };
const INV_TIPOS = {
  entrada: ['📥', 'Compra / entrada', '#15803d'], salida: ['📤', 'Salida manual', '#b45309'], ajuste: ['⚖', 'Ajuste', '#7c3aed'],
  conteo: ['🔢', 'Conteo físico', '#0369a1'], precio: ['💲', 'Cambio de precios', '#be185d'], item: ['➕', 'Artículo nuevo', '#0f766e']
};
const INV_BAJO = 2;   // con esa cantidad o menos (y más de 0) se considera «bajo»
const invMon = n => '$' + (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const invSlug = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Precios del catálogo anterior (agosto 2026); se actualizan con cada compra (las entradas fijan el precio vigente). est = precio supuesto, por confirmar
function invPrecioIns(i) {
  if (i.c === 'Progresión personal') return { p: i.s === 'Comunidad' ? 25 : 19 };
  if (i.c === 'Aventuras en la naturaleza') return { p: 25 };
  if (i.c === 'Especialidades') return { p: i.s === 'Comunidad' || i.s === 'Clan' ? 30 : 25, est: i.nivel > 2 && (i.s === 'Manada' || i.s === 'Tropa') };
  if (i.s === 'GENERAL') return { p: /Escudo|Pañoleta/.test(i.n) ? 40 : 30 };
  if (/Huella|Kha/.test(i.n)) return { p: 21 };
  if (/Cordón de (liderazgo|servicio)/.test(i.n)) return { p: i.s === 'Tropa' ? 27 : 85 };
  if (i.s === 'Tropa' && i.c === 'Enlace') return { p: 25 };
  return { p: 27 };
}
// Insignias que se entregan pero que en el inventario se manejan por color (seisena) o que no son piezas del grupo: no se descuentan solas
const invSinArticulo = i => i.tramite || (i.s === 'Manada' && (i.c === 'Liderazgo' || /Insignia de sección Manada/.test(i.n)));
// Artículos que solo existen en el inventario (no se registran en los informes): se descuentan con «Salida manual»
const INV_EXTRAS = (() => {
  const L = [], add = (g, c, n, p) => L.push({ id: 'x:' + invSlug(g + '-' + n), g, c, n, p });
  ['Jefe de manada', 'Sub jefe de manada', 'Jefe de tropa', 'Sub jefe de tropa', 'Jefe de comunidad', 'Sub jefe de comunidad', 'Consejero rover responsable', 'Consejero rover', 'Jefe de grupo', 'Sub jefe de grupo', 'Colaborador']
    .forEach(n => add('Directivos y accesorios', 'Insignias de adultos', n, 27));
  [['Maderos', 95], ['Pañoleta de Gilwell', 389], ['Silbato económico', 168], ['Número de grupo', 14], ['Nudos de plástico', 15], ['Nudos de cuero', 55],
    ['Motas amarillas', 44], ['Motas verdes', 44], ['Motas azules', 44], ['Motas rojas', 44]].forEach(a => add('Directivos y accesorios', 'Accesorios', a[0], a[1]));
  ['Amarilla', 'Blanca', 'Café', 'Gris', 'Negra', 'Roja'].forEach(c => {
    add('Manada', 'Seisenas (por color)', 'Distintivo de seisena · ' + c, 27);
    add('Manada', 'Seisenas (por color)', 'Cinta de Seisenero · ' + c, 27);
    add('Manada', 'Seisenas (por color)', 'Cinta de Subseisenero · ' + c, 27);
  });
  add('Manada', 'Terminales', 'Insignia de sección Lobo Alfa', 21); add('Tropa', 'Terminales', 'Insignia de sección Águila Real', 25);
  add('Comunidad', 'Terminales', 'Insignia de sección Everest', 21); add('Clan', 'Terminales', 'Insignia de sección Baden Powell', 21);
  add('Comunidad', 'Proyectos', 'Pin de líder de proyecto', 85); add('Clan', 'Proyectos', 'Pin de líder de proyecto Clan', 85);
  return L;
})();

// Catálogo de artículos: { list, byId, byIns (id de insignia -> id de artículo), sinArt (id de insignia -> nombre) }
function invCatalogo() {
  if (invCatalogo.c) return invCatalogo.c;
  const list = [], byId = {}, byIns = {}, sinArt = {};
  const put = it => { list.push(it); byId[it.id] = it; (it.ins || []).forEach(x => { byIns[x] = it.id; }); };
  INSIGNIAS.forEach(i => {
    if (i.tramite) return;
    if (invSinArticulo(i)) { sinArt[i.id] = i.n; return; }
    const pr = invPrecioIns(i), g = i.s === 'GENERAL' ? 'General' : i.s;
    if (i.c === 'Especialidades') {
      const base = i.s === 'Tropa' ? i.esp.replace(/\s*\(.*\)$/, '') : i.esp, tema = i.s === 'Tropa' ? (/\((.*)\)$/.exec(i.esp) || [])[1] : '';
      if (i.s === 'Comunidad' || i.s === 'Clan') {   // son las mismas 4 especialidades en 4 niveles para ambas secciones: una sola pieza
        const id = 'i:cc/' + invSlug(i.esp) + '/' + i.nivel;
        if (byId[id]) { byId[id].ins.push(i.id); byIns[i.id] = id; return; }
        put({ id, g: 'Comunidad y Clan', c: 'Especialidades · ' + INV_NIV[i.nivel], n: base + ' · ' + INV_NIV[i.nivel], p: pr.p, ins: [i.id] });
        return;
      }
      put({ id: 'i:' + i.id, g, c: 'Especialidades · ' + INV_NIV[i.nivel], n: base + ' · ' + INV_NIV[i.nivel], sub: tema, p: pr.p, est: pr.est, ins: [i.id] });
      return;
    }
    put({ id: 'i:' + i.id, g, c: i.c, n: i.n, p: pr.p, ins: [i.id] });
  });
  INV_EXTRAS.forEach(x => put({ ...x, ins: [] }));
  const ord = it => INV_G.indexOf(it.g) * 1000;
  list.forEach((it, k) => { it.o = ord(it) + k; });
  return (invCatalogo.c = { list, byId, byIns, sinArt });
}

const invFechaMov = m => m.fecha || '';
const invCmp = (a, b) => invFechaMov(a).localeCompare(invFechaMov(b)) || (a.ts || 0) - (b.ts || 0);

// Calcula existencias. movs = libro (todos los estados); informes = [{ sec, r }] (registros tipo informe de las 4 secciones).
// Devuelve { items:{id:{...}}, orden:[ids], auto:[{ item, fecha, joven, sec, informe, aplicada }], sinArt:[{ n, sec, fecha, joven, mes }], desconocidas:[...], stats }
function invCalc(movs, informes) {
  const cat = invCatalogo(), items = {};
  cat.list.forEach(it => { items[it.id] = { ...it, precio: it.p, stock: 0, comp: 0, base: null, vivo: false, uso: false, ent: 0, sal: 0 }; });
  const ok = (movs || []).filter(m => m.status === 'approved').sort(invCmp);
  ok.filter(m => m.tipo === 'item' && m.nuevo).forEach(m => { const n = m.nuevo; items[n.id] = { id: n.id, g: n.g || 'Otros', c: n.c || 'Otros', n: n.n, p: n.p, precio: n.p, custom: true, stock: 0, comp: 0, base: null, vivo: true, uso: true, ent: 0, sal: 0, ins: [], o: 99000 + Object.keys(items).length }; });
  ok.forEach(m => { if (m.tipo === 'entrada' || m.tipo === 'precio') (m.lineas || []).forEach(l => { const it = items[l.item]; if (it && l.precio >= 0) it.precio = l.precio; }); });
  ok.filter(m => m.tipo === 'conteo').forEach(m => (m.lineas || []).forEach(l => { const it = items[l.item]; if (it) { it.base = { fecha: m.fecha, ts: m.ts || 0 }; it.stock = l.qty; it.ent = 0; it.sal = 0; it.vivo = true; if (l.qty > 0) it.uso = true; } }));
  const despues = (it, fecha, ts) => !it.base || fecha > it.base.fecha || (fecha === it.base.fecha && ts > it.base.ts);
  ok.forEach(m => {
    if (m.tipo !== 'entrada' && m.tipo !== 'salida' && m.tipo !== 'ajuste') return;
    (m.lineas || []).forEach(l => {
      const it = items[l.item]; if (!it || !despues(it, m.fecha, m.ts || 0)) return;
      const d = m.tipo === 'salida' ? -l.qty : l.qty;
      it.stock += d; it.vivo = true; it.uso = true; if (d > 0) it.ent += d; else it.sal -= d;
    });
  });
  const auto = [], sinArt = [], desconocidas = [];
  (informes || []).forEach(({ sec, r }) => {
    if (!r || r.deleted || r.type !== 'informe') return;
    const aplicada = r.status === 'approved', mes = String(r.id || '').slice(8);
    ((r.data && r.data.insignias) || []).forEach(x => {
      const fecha = x.fecha || (mes ? mes + '-01' : ''), id = cat.byIns[x.ins];
      if (!id) { (cat.sinArt[x.ins] ? sinArt : desconocidas).push({ n: x.insN || cat.sinArt[x.ins] || x.ins, sec, fecha, joven: x.n || '', mes, aplicada }); return; }
      const it = items[id];
      if (it.base && fecha <= it.base.fecha) return;   // ya estaba contada en el conteo físico
      auto.push({ item: id, fecha, joven: x.n || '', sec, informe: r.id, aplicada });
      it.uso = true; if (aplicada) { it.stock -= 1; it.sal += 1; it.vivo = true; } else it.comp += 1;
    });
  });
  const orden = Object.keys(items).sort((a, b) => items[a].o - items[b].o);
  const st = { valor: 0, piezas: 0, agotados: 0, bajos: 0, faltan: 0, costoFaltan: 0, comp: 0, sinConteo: 0, porAdquirir: [] };
  orden.forEach(id => {
    const it = items[id], s = it.stock;
    it.valor = Math.max(0, s) * it.precio; it.falta = Math.max(0, it.comp - Math.max(0, s));
    it.agotado = it.uso && s <= 0; it.bajo = it.uso && s > 0 && s <= INV_BAJO; it.neg = s < 0;
    st.valor += it.valor; st.piezas += Math.max(0, s); st.comp += it.comp;
    if (!it.base && !it.custom) st.sinConteo++;
    if (it.agotado) st.agotados++; if (it.bajo) st.bajos++;
    if (it.agotado || it.falta) { const f = it.falta; st.faltan += f; st.costoFaltan += f * it.precio; st.porAdquirir.push(id); }
  });
  const ult = ok.filter(m => m.tipo === 'conteo').slice(-1)[0];
  st.ultimoConteo = ult ? { fecha: ult.fecha, by: ult.by } : null;
  return { items, orden, auto, sinArt, desconocidas, stats: st };
}

// ================= Pantalla =================
const invHoy = () => isoLocal(new Date());
const invNuevoId = () => 'mv_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
// Inventario, Finanzas e Inventario físico: los administradores capturan y validan; los demás scouters solo consultan (el servidor igual rechaza cualquier escritura)
const grupoRO = () => !(typeof calEsAdmin === 'function' && calEsAdmin());
const GRUPO_SOLO_ADMIN = ['registrar', 'validar', 'agregar', 'anio'];   // pestañas que escriben
function grupoQuitaEscritura(root) {
  if (!grupoRO()) return;
  (root || document).querySelectorAll('[data-inv-del],[data-inv-rev],[data-inv-tab="registrar"],[data-inv-tab="validar"],[data-eq-new],[data-eq-dev],[data-eq-tab="agregar"],[data-fin-new],[data-fin-act],[data-fin-sync],[data-fin-alta],[data-fin-rev],[data-fin-lote],[data-fin-del],[data-fin-tab="anio"],[data-fin-tab="validar"],#fin-file').forEach(el => el.remove());
}
const invFecha = f => f ? new Date(f + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const INV_TABS = [['resumen', '📋 Resumen'], ['existencias', '📦 Existencias'], ['registrar', '✍ Registrar'], ['validar', '✅ Validar'], ['historial', '🕘 Historial']];

async function viewInventario(tab) {
  setHeader(); app().className = 'wide';
  if (S.eqModo === 'fisico' && typeof viewEquipo === 'function') return viewEquipo();   // el último apartado usado: «🏕 Inventario físico» (js/equipo.js)
  const s = S.inv = S.inv || { tab: 'resumen', g: 'todos', q: '', tipo: 'entrada', lineas: [], solo: '' };
  if (tab) s.tab = tab;
  app().innerHTML = `${scouterTabBar('inventario')}<div id="inv-body">${typeof eqModoBar === 'function' ? eqModoBar('insignias') : ''}<p class="empty">Cargando el inventario y los informes de las 4 secciones…</p></div>`;
  bindTabBarEvents();
  try {
    const secs = ['Manada', 'Tropa', 'Comunidad', 'Clan'];
    const [g, ...rs] = await Promise.all([API.grupoGet('inventario'), ...secs.map(x => API.secGet(x).then(r => ({ sec: x, r })).catch(() => ({ sec: x, fallo: true })))]);
    s.movs = g.movs; s.admins = g.admins; s.me = g.me;
    s.informes = []; s.fallas = [];
    rs.forEach(x => { if (x.fallo) s.fallas.push(x.sec); else x.r.filter(r => r.type === 'informe').forEach(r => s.informes.push({ sec: x.sec, r })); });
  } catch (e) {
    $('#inv-body').innerHTML = `${typeof eqModoBar === 'function' ? eqModoBar('insignias') : ''}<div class="panel"><b>No se pudo abrir el inventario.</b><p class="empty" style="margin:6px 0 0">${esc(e.message)}</p><button class="btn" id="inv-reintentar" style="margin-top:10px">Reintentar</button></div>`;
    $('#inv-reintentar').onclick = () => viewInventario();
    return;
  }
  invDraw();
}

function invCalcS() { const s = S.inv; return (s.calc = invCalc(s.movs, s.informes)); }
const invPend = s => (s.movs || []).filter(m => m.status === 'pending');
const invLabel = it => `${it.g} › ${it.n}`;

function invDraw() {
  const s = S.inv, C = invCalcS(), pend = invPend(s), ro = grupoRO(), porMi = ro ? 0 : pend.filter(m => m.byEmail !== s.me).length;
  if (ro && GRUPO_SOLO_ADMIN.includes(s.tab)) s.tab = 'resumen';
  const tabs = INV_TABS.map(([id, t]) => `<button class="btn ${s.tab === id ? '' : 'sec'}" data-inv-tab="${id}" style="padding:6px 12px;font-size:13px;border-radius:14px">${t}${id === 'validar' && pend.length ? ` (${pend.length})` : ''}</button>`).join('');
  const aviso = (s.fallas || []).length ? `<div class="panel" style="border-color:#f59e0b;background:#fffbeb;margin-bottom:10px">⚠ No se pudieron leer los informes de <b>${s.fallas.join(', ')}</b>: las insignias de esas secciones no se descuentan hasta que cargue (usa 🔄).</div>` : '';
  const solo = s.admins <= 1 && !ro ? `<div class="panel" style="border-color:#f59e0b;background:#fffbeb;margin-bottom:10px">Solo hay <b>un administrador</b> configurado: los movimientos se aprueban al capturarlos. Con dos o más, los valida otro.</div>` : '';
  $('#inv-body').innerHTML = `${typeof eqModoBar === 'function' ? eqModoBar('insignias') : ''}<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px"><h2 style="margin:0">📦 Inventario del Grupo</h2>
    <div style="display:flex;gap:6px"><button class="btn sec" data-inv-pdf="1" style="padding:7px 12px;font-size:13px">📄 PDF del inventario</button><button class="btn sec" id="inv-ref" style="padding:7px 12px;font-size:13px" title="Recargar">🔄</button></div></div>
    ${aviso}${solo}${porMi ? `<div class="panel" style="border-color:#2563eb;background:#eff6ff;margin-bottom:10px">🔔 Tienes <b>${porMi}</b> ${porMi === 1 ? 'movimiento' : 'movimientos'} de otro administrador por validar. <button class="btn" data-inv-tab="validar" style="padding:4px 10px;font-size:12px;margin-left:6px">Revisar</button></div>` : ''}
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${tabs}</div><div id="inv-tabc"></div>`;
  ({ resumen: invResumen, existencias: invExist, registrar: invRegistrar, validar: invValidar, historial: invHistorial }[s.tab] || invResumen)(C);
  grupoQuitaEscritura($('#inv-body'));
  if (ro) $('#inv-body').insertAdjacentHTML('afterbegin', '<div class="hint" style="margin-bottom:10px">👁 Solo consulta: los administradores capturan y validan los movimientos.</div>');
}

function invStat(l, v, c) { return `<div class="panel" style="flex:1;min-width:130px;margin:0;padding:10px 12px"><div style="font-size:12px;color:var(--mut)">${l}</div><div style="font-size:22px;font-weight:800;color:${c || 'inherit'}">${v}</div></div>`; }
function invSinConteoAviso(st) { return st.sinConteo > 100 ? `<div class="panel" style="border-color:#f59e0b;background:#fffbeb;margin-bottom:10px"><b>Todavía no hay un conteo físico validado.</b> ${grupoRO() ? 'Los administradores lo capturan en Registrar → Conteo físico.' : 'Cuenta las piezas que tienes y captúralas en <b>✍ Registrar → 🔢 Conteo físico</b>.'} A partir de ahí el inventario se mantiene solo con las entregas de los informes.</div>` : ''; }

function invResumen(C) {
  const st = C.stats, it = C.items, s = S.inv;
  const pa = st.porAdquirir.map(id => it[id]);
  const fila = x => `<tr><td>${esc(x.n)}<small style="display:block;color:var(--mut)">${esc(x.g)}${x.sub ? ' · ' + esc(x.sub) : ''}</small></td><td style="text-align:right">${x.stock}</td><td style="text-align:right">${x.comp || ''}</td><td style="text-align:right;font-weight:700;color:#b91c1c">${x.falta || (x.agotado ? '—' : '')}</td><td style="text-align:right">${invMon(x.precio)}</td></tr>`;
  const bajos = C.orden.map(id => it[id]).filter(x => x.bajo);
  const manual = C.sinArt.filter(x => x.aplicada);
  $('#inv-tabc').innerHTML = `${invSinConteoAviso(st)}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">${invStat('Valor del inventario', invMon(st.valor), '#3b1d8a')}${invStat('Piezas', st.piezas)}${invStat('Agotados', st.agotados, st.agotados ? '#b91c1c' : '')}${invStat('Por adquirir', pa.length ? pa.length + ' art.' : '0', pa.length ? '#b45309' : '')}${invStat('Comprometidas', st.comp, st.comp ? '#2563eb' : '')}</div>
    <p style="font-size:13px;color:var(--mut);margin:0 0 10px">${st.ultimoConteo ? `Último conteo físico: <b>${invFecha(st.ultimoConteo.fecha)}</b> (${esc(st.ultimoConteo.by || '')}). Las entregas de los informes aprobados con fecha posterior se descuentan solas.` : 'Aún no hay conteo físico validado.'}</p>
    ${pa.length ? `<div class="panel"><h3 style="margin-top:0">⚠ Por adquirir</h3><div style="overflow-x:auto"><table class="tbl" style="width:100%;border-collapse:collapse"><tr><th style="text-align:left">Artículo</th><th>Existencia</th><th>Compromet.</th><th>Faltan</th><th>Precio</th></tr>${pa.map(fila).join('')}</table></div>
      <p style="margin:8px 0 0"><b>${st.faltan}</b> ${st.faltan === 1 ? 'pieza' : 'piezas'} comprometidas sin existencia · costo aprox. <b>${invMon(st.costoFaltan)}</b></p></div>` : (st.sinConteo > 100 ? '' : '<div class="panel">✅ No hay artículos agotados ni insignias comprometidas sin existencia.</div>')}
    ${bajos.length ? `<details class="panel"><summary style="cursor:pointer;font-weight:700">Existencia baja (${INV_BAJO} o menos): ${bajos.length}</summary><div style="margin-top:6px">${bajos.map(x => `${esc(x.n)} <small style="color:var(--mut)">(${x.stock})</small>`).join(' · ')}</div></details>` : ''}
    ${manual.length ? `<details class="panel"><summary style="cursor:pointer;font-weight:700">Entregadas que se descuentan a mano (${manual.length})</summary><p style="margin:6px 0;font-size:13px;color:var(--mut)">Se manejan por color o no son piezas del catálogo: regístralas con «Salida manual».</p>${manual.map(x => `<div style="font-size:13px">${esc(x.n)} · ${esc(x.joven)} · ${esc(x.sec)} · ${invFecha(x.fecha)}</div>`).join('')}</details>` : ''}
    ${C.desconocidas.length ? `<div class="panel" style="border-color:#f59e0b">Hay ${C.desconocidas.length} insignia(s) en informes que no están en el catálogo del inventario: ${C.desconocidas.slice(0, 5).map(x => esc(x.n)).join(', ')}.</div>` : ''}`;
}

function invExist(C) {
  const s = S.inv, it = C.items, q = invNorm(s.q);
  const gs = ['todos', ...INV_G.filter(g => C.orden.some(id => it[id].g === g))];
  const filtra = x => (s.g === 'todos' || x.g === s.g) && (!q || invNorm(x.n + ' ' + (x.sub || '') + ' ' + x.c).includes(q)) && (s.solo === '' || (s.solo === 'agotado' ? x.agotado : s.solo === 'stock' ? x.stock > 0 : s.solo === 'sin' ? !x.base : true));
  const filas = C.orden.map(id => it[id]).filter(filtra);
  let cur = '', h = '';
  filas.forEach(x => {
    const k = x.g + ' · ' + x.c; if (k !== cur) { cur = k; h += `<tr><td colspan="5" style="background:#f1f5f9;font-weight:700;font-size:12px;padding:5px 8px">${esc(k)}</td></tr>`; }
    const col = x.neg ? '#b91c1c' : x.agotado ? '#b91c1c' : x.bajo ? '#b45309' : '';
    h += `<tr><td>${esc(x.n)}${x.sub ? `<small style="display:block;color:var(--mut)">${esc(x.sub)}</small>` : ''}${x.est ? ' <small title="Precio supuesto, por confirmar con la próxima compra" style="color:#b45309">(precio est.)</small>' : ''}${!x.base && !x.custom ? ' <small style="color:var(--mut)">sin conteo</small>' : ''}</td>
      <td style="text-align:right;font-weight:700;color:${col}">${x.stock}${x.neg ? ' ⚠' : ''}</td><td style="text-align:right;color:#2563eb">${x.comp || ''}</td><td style="text-align:right">${invMon(x.precio)}</td><td style="text-align:right">${invMon(x.valor)}</td></tr>`;
  });
  $('#inv-tabc').innerHTML = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${gs.map(g => `<button class="btn ${s.g === g ? '' : 'sec'}" data-inv-g="${esc(g)}" style="padding:4px 10px;font-size:12px;border-radius:14px">${g === 'todos' ? 'Todos' : esc(g)}</button>`).join('')}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px"><input id="inv-q" type="search" placeholder="🔍 Buscar artículo…" value="${esc(s.q)}" style="flex:1;min-width:180px;padding:8px 12px;border:1px solid var(--bd);border-radius:8px">
      <select id="inv-solo" style="padding:8px;border:1px solid var(--bd);border-radius:8px"><option value="">Todos</option><option value="stock"${s.solo === 'stock' ? ' selected' : ''}>Con existencia</option><option value="agotado"${s.solo === 'agotado' ? ' selected' : ''}>Agotados</option><option value="sin"${s.solo === 'sin' ? ' selected' : ''}>Sin conteo</option></select></div>
    <div class="panel" style="overflow-x:auto;padding:0"><table class="tbl" style="width:100%;border-collapse:collapse"><tr><th style="text-align:left">Artículo</th><th>Existencia</th><th>Compromet.</th><th>Precio</th><th>Valor</th></tr>${h || '<tr><td colspan="5" class="empty">Sin resultados.</td></tr>'}</table></div>
    <p style="font-size:12px;color:var(--mut)">Comunidad y Clan comparten las 16 piezas de especialidades (4 especialidades × 4 niveles). «Compromet.» = insignias de informes en borrador o enviados.</p>`;
}
const invNorm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function invTotalMov(m) { return (m.lineas || []).reduce((a, l) => a + (m.tipo === 'entrada' ? l.qty * l.precio : 0), 0); }
function invMovHtml(m, C, acc) {
  const T = INV_TIPOS[m.tipo] || ['•', m.tipo, '#334155'], st = { pending: ['Por validar', '#b45309'], approved: ['Aprobado', '#15803d'], rejected: ['Devuelto', '#b91c1c'] }[m.status] || ['', ''];
  const ls = m.tipo === 'item' ? `<div>Artículo nuevo: <b>${esc(m.nuevo.n)}</b> (${esc(m.nuevo.g)}) · ${invMon(m.nuevo.p)}</div>`
    : (m.lineas || []).map(l => { const it = C.items[l.item], n = it ? it.n : l.item; return `<div style="font-size:13px">${esc(it ? it.g + ' › ' : '')}${esc(n)} — <b>${m.tipo === 'precio' ? invMon(l.precio) : (m.tipo === 'ajuste' && l.qty > 0 ? '+' : '') + l.qty}</b>${m.tipo === 'entrada' ? ` × ${invMon(l.precio)}` : ''}</div>`; }).join('');
  const tot = m.tipo === 'entrada' ? `<div style="margin-top:4px"><b>Total de la compra: ${invMon(invTotalMov(m))}</b></div>` : '';
  return `<div class="panel" style="margin-bottom:8px;border-left:4px solid ${T[2]}">
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><b>${T[0]} ${T[1]}</b><span style="font-size:12px;font-weight:700;color:${st[1]}">${st[0]}</span></div>
    <div style="font-size:12px;color:var(--mut);margin-bottom:4px">${invFecha(m.fecha)} · captura: ${esc(m.by || '')}${m.rev ? ` · ${m.status === 'rejected' ? 'devolvió' : m.rev.auto ? 'aprobado al capturar' : 'validó'}: ${esc(m.rev.by || '')}` : ''}${m.nota ? ` · ${esc(m.nota)}` : ''}</div>
    <div style="max-height:220px;overflow:auto">${ls}</div>${tot}${m.rev && m.rev.nota && m.status === 'rejected' ? `<div style="margin-top:4px;color:#b91c1c;font-size:13px">Motivo: ${esc(m.rev.nota)}</div>` : ''}${acc || ''}</div>`;
}

function invValidar(C) {
  const s = S.inv, pend = invPend(s).sort((a, b) => b.ts - a.ts);
  $('#inv-tabc').innerHTML = pend.length ? pend.map(m => invMovHtml(m, C, m.byEmail === s.me
    ? `<div style="margin-top:8px;font-size:13px;color:var(--mut)">Esperando a que otro administrador lo valide. <button class="btn sec" data-inv-del="${m.id}" style="padding:4px 10px;font-size:12px;margin-left:6px">Retirar</button></div>`
    : `<div style="margin-top:8px;display:flex;gap:6px"><button class="btn" data-inv-rev="${m.id}" data-ok="1" style="padding:6px 12px;font-size:13px">✅ Aprobar</button><button class="btn sec" data-inv-rev="${m.id}" data-ok="0" style="padding:6px 12px;font-size:13px">↩ Devolver</button></div>`)).join('')
    : '<p class="empty">No hay movimientos por validar.</p>';
}

function invHistorial(C) {
  const s = S.inv, q = invNorm(s.hq || '');
  const movs = (s.movs || []).filter(m => m.status !== 'pending').filter(m => !q || (m.lineas || []).some(l => C.items[l.item] && invNorm(C.items[l.item].n).includes(q)) || invNorm(m.nota).includes(q) || (m.nuevo && invNorm(m.nuevo.n).includes(q)));
  const grupos = {};
  C.auto.forEach(a => { const k = a.informe + '|' + a.aplicada; (grupos[k] = grupos[k] || { informe: a.informe, sec: a.sec, aplicada: a.aplicada, fecha: a.fecha, ls: [] }); grupos[k].ls.push(a); if (a.fecha > grupos[k].fecha) grupos[k].fecha = a.fecha; });
  const filas = [...movs.map(m => ({ f: m.fecha, ts: m.ts || 0, h: invMovHtml(m, C) })),
    ...Object.values(grupos).filter(g => !q || g.ls.some(a => invNorm(C.items[a.item].n).includes(q))).map(g => ({ f: g.fecha, ts: 0, h: `<div class="panel" style="margin-bottom:8px;border-left:4px solid #64748b"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px"><b>🎖 Insignias entregadas · informe ${esc(g.informe.slice(8))} · ${esc(g.sec)}</b><span style="font-size:12px;font-weight:700;color:${g.aplicada ? '#15803d' : '#2563eb'}">${g.aplicada ? 'Descontadas solas' : 'Comprometidas (informe sin aprobar)'}</span></div><div style="max-height:200px;overflow:auto;margin-top:4px">${g.ls.map(a => `<div style="font-size:13px">${invFecha(a.fecha)} · ${esc(C.items[a.item].n)} <small style="color:var(--mut)">→ ${esc(a.joven)}</small></div>`).join('')}</div></div>` }))]
    .sort((a, b) => b.f.localeCompare(a.f) || b.ts - a.ts).slice(0, 150);
  $('#inv-tabc').innerHTML = `<input id="inv-hq" type="search" placeholder="🔍 Buscar artículo o nota…" value="${esc(s.hq || '')}" style="width:100%;box-sizing:border-box;padding:8px 12px;border:1px solid var(--bd);border-radius:8px;margin-bottom:8px">${filas.map(x => x.h).join('') || '<p class="empty">Todavía no hay movimientos.</p>'}`;
}

function invRegistrar(C) {
  const s = S.inv, T = s.tipo, hoy = invHoy();
  const pills = Object.keys(INV_TIPOS).map(k => `<button class="btn ${T === k ? '' : 'sec'}" data-inv-tipo="${k}" style="padding:5px 11px;font-size:13px;border-radius:14px">${INV_TIPOS[k][0]} ${INV_TIPOS[k][1]}</button>`).join('');
  const ayuda = { entrada: 'Compra o donación que ENTRA al inventario. El precio de compra pasa a ser el precio vigente del artículo y sirve para el gasto del mes en Finanzas.',
    salida: 'Entrega que no pasa por el informe mensual (cargos, accesorios, colores de seisena…). Las insignias de los informes se descuentan solas: NO las captures aquí.',
    ajuste: 'Corrige una diferencia (+ suma, − resta): merma, regalo, error. Lo aprobado nunca se edita: se corrige con un ajuste.',
    conteo: 'Cantidad REAL contada. Reemplaza la existencia de esos artículos y es el punto de partida: lo entregado después se descuenta de aquí.',
    precio: 'Actualiza el precio unitario sin mover existencias.', item: 'Agrega a la lista un artículo que no existe en el catálogo.' }[T];
  let cuerpo = '';
  if (T === 'conteo') {
    let cur = '';
    cuerpo = `<label style="display:flex;gap:6px;align-items:center;margin:6px 0"><input type="checkbox" id="inv-ceros" ${s.ceros === false ? '' : 'checked'}> Lo que deje vacío cuenta como 0</label><div style="max-height:60vh;overflow:auto;border:1px solid var(--bd);border-radius:8px"><table class="tbl" style="width:100%;border-collapse:collapse">${C.orden.map(id => C.items[id]).map(x => {
      const k = x.g + ' · ' + x.c, cab = k !== cur ? (cur = k, `<tr><td colspan="3" style="background:#f1f5f9;font-weight:700;font-size:12px;padding:5px 8px">${esc(k)}</td></tr>`) : '';
      return `${cab}<tr><td style="padding:3px 8px">${esc(x.n)}${x.sub ? `<small style="color:var(--mut)"> · ${esc(x.sub)}</small>` : ''}</td><td style="text-align:right;color:var(--mut);font-size:12px">hoy ${x.stock}</td><td style="width:90px"><input type="number" min="0" step="1" inputmode="numeric" data-inv-cnt="${esc(x.id)}" style="width:80px;padding:5px;border:1px solid var(--bd);border-radius:6px"></td></tr>`; }).join('')}</table></div>`;
  } else if (T === 'item') {
    cuerpo = `<div style="display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(180px,1fr))"><label>Nombre<input id="inv-in-n" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid var(--bd);border-radius:8px"></label>
      <label>Grupo<select id="inv-in-g" style="width:100%;padding:8px;border:1px solid var(--bd);border-radius:8px">${INV_G.map(g => `<option>${g}</option>`).join('')}</select></label>
      <label>Precio ($)<input id="inv-in-p" type="number" min="0" step="0.01" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid var(--bd);border-radius:8px"></label></div>`;
  } else {
    const conPrecio = T === 'entrada' || T === 'precio', conQty = T !== 'precio';
    cuerpo = `<datalist id="inv-dl">${C.orden.map(id => `<option value="${esc(invLabel(C.items[id]))}">`).join('')}</datalist>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:flex-end;margin:6px 0"><label style="flex:2;min-width:220px">Artículo<input id="inv-l-it" list="inv-dl" placeholder="Escribe para buscar…" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid var(--bd);border-radius:8px"></label>
      ${conQty ? `<label style="width:90px">${T === 'ajuste' ? 'Cantidad (+/−)' : 'Cantidad'}<input id="inv-l-q" type="number" step="1" inputmode="numeric" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid var(--bd);border-radius:8px"></label>` : ''}
      ${conPrecio ? `<label style="width:110px">${T === 'entrada' ? 'Precio compra' : 'Precio nuevo'}<input id="inv-l-p" type="number" min="0" step="0.01" inputmode="decimal" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid var(--bd);border-radius:8px"></label>` : ''}
      <button class="btn sec" id="inv-l-add" style="padding:8px 14px">＋ Agregar</button></div>
      <div id="inv-ls">${s.lineas.length ? s.lineas.map((l, i) => `<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid var(--bd);font-size:13px"><span>${esc(C.items[l.item] ? invLabel(C.items[l.item]) : l.item)} — <b>${T === 'precio' ? invMon(l.precio) : l.qty}</b>${T === 'entrada' ? ' × ' + invMon(l.precio) + ' = ' + invMon(l.qty * l.precio) : ''}</span><button class="btn sec" data-inv-lq="${i}" style="padding:1px 8px;min-height:0">✕</button></div>`).join('') + (T === 'entrada' ? `<div style="margin-top:6px"><b>Total: ${invMon(s.lineas.reduce((a, l) => a + l.qty * l.precio, 0))}</b></div>` : '') : '<p class="empty" style="margin:4px 0">Aún no hay artículos en este movimiento.</p>'}</div>`;
  }
  $('#inv-tabc').innerHTML = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${pills}</div><div class="panel"><p style="margin:0 0 8px;font-size:13px;color:var(--mut)">${ayuda}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><label>Fecha<input id="inv-f" type="date" value="${esc(s.fecha || hoy)}" max="${hoy}" style="padding:8px;border:1px solid var(--bd);border-radius:8px;display:block"></label>
    <label style="flex:1;min-width:200px">${T === 'entrada' ? 'Proveedor / nota' : T === 'salida' ? 'A quién / motivo' : 'Nota'}<input id="inv-nota" value="${esc(s.nota || '')}" maxlength="200" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid var(--bd);border-radius:8px;display:block"></label></div>
    ${cuerpo}<div style="margin-top:12px"><button class="btn" id="inv-enviar">${s.admins <= 1 ? 'Guardar' : 'Enviar a validar'}</button></div></div>`;
}

function invLeerForm() { const s = S.inv; s.fecha = ($('#inv-f') || {}).value || invHoy(); s.nota = (($('#inv-nota') || {}).value || '').trim(); }

async function invEnviar() {
  if (grupoRO()) return toast('Solo los administradores capturan en el Inventario', 3500);
  const s = S.inv, C = s.calc, T = s.tipo; invLeerForm();
  const mov = { id: invNuevoId(), tipo: T, fecha: s.fecha, nota: s.nota, lineas: [] };
  if (T === 'conteo') {
    const ceros = $('#inv-ceros').checked; s.ceros = ceros;
    document.querySelectorAll('[data-inv-cnt]').forEach(i => { const v = i.value.trim(); if (v !== '') mov.lineas.push({ item: i.dataset.invCnt, qty: Math.round(Number(v)) }); else if (ceros) mov.lineas.push({ item: i.dataset.invCnt, qty: 0 }); });
    if (mov.lineas.some(l => !(l.qty >= 0))) return toast('Revisa las cantidades del conteo', 3000);
    if (!mov.lineas.length) return toast('Captura al menos una cantidad');
    if (!confirm(`El conteo reemplaza la existencia de ${mov.lineas.length} artículos con lo que capturaste. ¿Enviarlo?`)) return;
  } else if (T === 'item') {
    const n = $('#inv-in-n').value.trim(), p = Number($('#inv-in-p').value);
    if (!n) return toast('Escribe el nombre'); if (!($('#inv-in-p').value !== '' && p >= 0)) return toast('Escribe el precio');
    mov.nuevo = { id: 'c:' + invSlug(n).slice(0, 24) + '-' + Math.random().toString(36).slice(2, 6), n, g: $('#inv-in-g').value, c: 'Otros', p };
  } else {
    if (!s.lineas.length) return toast('Agrega al menos un artículo');
    mov.lineas = s.lineas.map(l => ({ ...l }));
  }
  const b = $('#inv-enviar'); b.disabled = true; b.textContent = 'Guardando…';
  try {
    const r = await API.grupoMov('inventario', 'put', { mov });
    s.lineas = []; s.nota = ''; s.fecha = '';
    toast(r.mov && r.mov.status === 'approved' ? 'Movimiento guardado y aprobado' : 'Enviado: otro administrador debe validarlo', 3500);
    await invRecargar(r.mov && r.mov.status === 'pending' ? 'validar' : 'historial');
  } catch (e) { b.disabled = false; b.textContent = 'Enviar a validar'; toast('No se pudo: ' + e.message, 4000); }
}

async function invRecargar(tab) { const s = S.inv; if (tab) s.tab = tab; try { const g = await API.grupoGet('inventario'); s.movs = g.movs; s.admins = g.admins; } catch (e) { toast('No se pudo recargar: ' + e.message, 3500); } invDraw(); }

function invInfoPdf(C) {
  const s = S.inv, st = C.stats, it = C.items, hoy = invHoy();
  const grupos = INV_G.map(g => { const ids = C.orden.filter(id => it[id].g === g && (it[id].stock !== 0 || it[id].comp)); return { g, ids }; }).filter(x => x.ids.length)
    .map(x => ({ g: x.g, valor: invMon(x.ids.reduce((a, id) => a + it[id].valor, 0)), filas: x.ids.map(id => [it[id].n + (it[id].sub ? ' (' + it[id].sub + ')' : ''), it[id].stock, it[id].comp || '', invMon(it[id].precio), invMon(it[id].valor)]) }));
  return { titulo: 'INVENTARIO DE INSIGNIAS Y DISTINTIVOS', grupo: CONFIG.GRUPO || '', fecha: 'Al ' + invFecha(hoy),
    conteo: st.ultimoConteo ? `Último conteo físico validado: ${invFecha(st.ultimoConteo.fecha)}. Las entregas de los informes aprobados con fecha posterior ya están descontadas.` : 'Todavía no hay un conteo físico validado: las existencias son parciales.',
    stats: [['Valor del inventario', invMon(st.valor)], ['Piezas en existencia', String(st.piezas)], ['Artículos agotados', String(st.agotados)], ['Insignias comprometidas (informes sin aprobar)', String(st.comp)], ['Artículos por adquirir', String(st.porAdquirir.length)]],
    porAdquirir: st.porAdquirir.map(id => [it[id].n, it[id].stock, it[id].comp || '', it[id].falta || '—', invMon(it[id].falta * it[id].precio)]), total: invMon(st.costoFaltan), grupos };
}
async function invPdf(btn) {
  const C = S.inv.calc; btn.disabled = true;
  try {
    const bytes = await PDFGen.buildInventario(invInfoPdf(C));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const a = document.createElement('a'); a.href = url; a.download = `Inventario ${invHoy()}.pdf`; document.body.appendChild(a); a.click(); a.remove();
    S.invPdfUrl = url;
  } catch (e) { toast('No se pudo generar el PDF: ' + e.message, 4000); }
  btn.disabled = false;
}

document.addEventListener('click', async e => {
  const root = e.target.closest && e.target.closest('#inv-body'); if (!root || !S.inv) return;
  const s = S.inv, t = sel => e.target.closest(sel); let b;
  if ((b = t('[data-inv-tab]'))) { invLeerForm(); s.tab = b.dataset.invTab; return invDraw(); }
  if (t('#inv-ref')) { await viewInventario(); return; }
  if ((b = t('[data-inv-pdf]'))) return invPdf(b);
  if ((b = t('[data-inv-g]'))) { s.g = b.dataset.invG; return invDraw(); }
  if ((b = t('[data-inv-tipo]'))) { invLeerForm(); s.tipo = b.dataset.invTipo; s.lineas = []; return invDraw(); }
  if (t('#inv-l-add')) {
    const C = s.calc, lab = $('#inv-l-it').value.trim(), it = C.orden.map(id => C.items[id]).find(x => invLabel(x) === lab) || C.orden.map(id => C.items[id]).filter(x => invNorm(invLabel(x)).includes(invNorm(lab))).slice(0, 2).filter((x, i, a) => a.length === 1)[0];
    if (!it) return toast('Elige un artículo de la lista');
    const q = $('#inv-l-q') ? Number($('#inv-l-q').value) : 0, p = $('#inv-l-p') && $('#inv-l-p').value !== '' ? Number($('#inv-l-p').value) : null, T = s.tipo;
    if (T !== 'precio') { if (!Number.isInteger(q) || (T === 'ajuste' ? q === 0 : q < 1)) return toast(T === 'ajuste' ? 'La cantidad debe ser un entero distinto de 0' : 'La cantidad debe ser un entero mayor a 0', 3000); }
    if ((T === 'entrada' || T === 'precio') && !(p >= 0)) return toast('Escribe el precio');
    invLeerForm();
    const l = T === 'precio' ? { item: it.id, precio: p } : T === 'entrada' ? { item: it.id, qty: q, precio: p } : { item: it.id, qty: q };
    const i = s.lineas.findIndex(x => x.item === it.id); if (i >= 0) s.lineas[i] = l; else s.lineas.push(l);
    return invDraw();
  }
  if ((b = t('[data-inv-lq]'))) { invLeerForm(); s.lineas.splice(Number(b.dataset.invLq), 1); return invDraw(); }
  if (t('#inv-enviar')) return invEnviar();
  if ((b = t('[data-inv-del]'))) {
    if (!confirm('¿Retirar este movimiento pendiente?')) return;
    try { await API.grupoMov('inventario', 'del', { id: b.dataset.invDel }); toast('Movimiento retirado'); await invRecargar(); } catch (err) { toast('No se pudo: ' + err.message, 3500); }
    return;
  }
  if ((b = t('[data-inv-rev]'))) {
    const aprobar = b.dataset.ok === '1', nota = aprobar ? '' : (prompt('Motivo para devolverlo (opcional):') || '');
    if (!aprobar && nota === null) return;
    try { await API.grupoMov('inventario', 'review', { id: b.dataset.invRev, aprobar, nota }); toast(aprobar ? 'Movimiento aprobado' : 'Movimiento devuelto'); await invRecargar(); } catch (err) { toast('No se pudo: ' + err.message, 3500); }
  }
});
document.addEventListener('input', e => {
  if (!S.inv || !e.target.closest || !e.target.closest('#inv-body')) return;
  if (e.target.id === 'inv-q') { S.inv.q = e.target.value; const C = S.inv.calc, pos = e.target.selectionStart; invExist(C); const n = $('#inv-q'); n.focus(); n.setSelectionRange(pos, pos); }
  else if (e.target.id === 'inv-hq') { S.inv.hq = e.target.value; const pos = e.target.selectionStart; invHistorial(S.inv.calc); const n = $('#inv-hq'); n.focus(); n.setSelectionRange(pos, pos); }
});
document.addEventListener('change', e => { if (S.inv && e.target.id === 'inv-solo') { S.inv.solo = e.target.value; invExist(S.inv.calc); } });
