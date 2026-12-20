// Finanzas del Grupo (solo administradores). Libro de movimientos en el Drive de la cuenta de administración (5.º Apps Script, doc 'finanzas').
// Todo se calcula a partir de movimientos APROBADOS por otro administrador: anio, pago, beca, adeudo, renueva, obs, baja, alta, ingreso, gasto, gastoPaga, custodia, anula.
// Los jóvenes (CUM, nombre, nacimiento, vencimiento) vienen del directorio de membresía. Las compras de Inventario aprobadas entran solas como gasto «Compra de insignias».
// Regla de cobro: la cuota del año Y se cobra el MES SIGUIENTE al mes del vencimiento de ese año (el vencimiento ya renovado de Y+1 equivale al de Y menos un año).
const FIN_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const FIN_SECS = ['Manada', 'Tropa', 'Comunidad', 'Clan'];
const FIN_TABS = [['resumen', '📋 Resumen'], ['cuotas', '👥 Cuotas'], ['ingresos', '📥 Ingresos'], ['gastos', '📤 Gastos'], ['anio', '⚙ Año'], ['validar', '✅ Validar'], ['historial', '🕘 Historial']];
const FIN_EST = {
  pagada: ['Pagada', '#15803d'], exenta: ['Exenta (beca 100 %)', '#15803d'], parcial: ['Abono', '#b45309'], debe: ['Debe', '#b91c1c'],
  porCobrar: ['Por cobrar', '#2563eb'], sinFecha: ['Sin vencimiento este año', '#64748b'], sinCuota: ['Sin cuota definida', '#64748b']
};
const finPad = n => String(n).padStart(2, '0');
const finYear = f => Number(String(f || '').slice(0, 4)) || 0;
const finHoy = () => isoLocal(new Date());
const finMesTxt = ym => ym ? FIN_MES[Number(ym.slice(5, 7)) - 1].slice(0, 3) + ' ' + ym.slice(0, 4) : '';
const finRound = n => Math.round((Number(n) || 0) * 100) / 100;
const finMon = n => invMon(n);

// ================= Cálculo =================
// Movimientos vigentes: aprobados y no anulados (por un movimiento «anula» aprobado)
function finEfectivos(movs) {
  const ok = (movs || []).filter(m => m.status === 'approved').sort(invCmp), anul = new Set(ok.filter(m => m.tipo === 'anula').map(m => m.ref));
  return ok.filter(m => m.tipo !== 'anula' && !anul.has(m.id));
}
// Mes (AAAA-MM) en que se cobra la cuota del año y, o '' si ese año no le toca vencimiento
function finDueMonth(vence, y) {
  if (!vence || !/^\d{4}-\d{2}/.test(vence)) return '';
  let vy = Number(vence.slice(0, 4)), vm = Number(vence.slice(5, 7));
  if (vy === y + 1) vy = y; else if (vy !== y) return '';
  vm += 1; if (vm > 12) { vm = 1; vy += 1; }
  return vy + '-' + finPad(vm);
}
// Sección real: en el directorio «Enlace» es una etiqueta; se queda en la sección que le toca por edad
function finSec(p, ref) {
  if (p.seccion !== 'Enlace') return { sec: p.seccion || '', enlace: false };
  const s = FIN_SECS.find(x => infEsEnlace(x, p.nac, new Date(ref + 'T12:00:00')));
  return { sec: s || 'Enlace', enlace: true };
}

function finBase(movs, personas, invMovs, hoy) {
  const B = { hoy, cfg: {}, beca: {}, renov: {}, obs: {}, bajas: {}, pagos: [], adeudos: [], ingresos: [], gastos: [], cust: {}, dirOk: !!(personas && personas.length) }, paga = {};
  finEfectivos(movs).forEach(m => {
    const t = m.tipo, k = m.cum;
    if (t === 'anio') B.cfg[m.anio] = { cuota: m.cuota, saldoIni: m.saldoIni == null ? null : m.saldoIni, nota: m.nota || '' };
    else if (t === 'pago') B.pagos.push(m);
    else if (t === 'adeudo') B.adeudos.push(m);
    else if (t === 'beca') B.beca[m.anio + '|' + k] = { pct: m.pct, nota: m.nota || '' };
    else if (t === 'renueva') { if (!B.renov[k] || m.vence > B.renov[k]) B.renov[k] = m.vence; }
    else if (t === 'obs') { if (m.nota) B.obs[k] = m.nota; else delete B.obs[k]; }
    else if (t === 'baja') B.bajas[k] = m;
    else if (t === 'alta') delete B.bajas[k];
    else if (t === 'ingreso') B.ingresos.push(m);
    else if (t === 'gasto') B.gastos.push({ ...m, fechaPago: m.pagado ? m.fecha : '' });
    else if (t === 'gastoPaga') paga[m.ref] = m.fecha;
    else if (t === 'custodia') B.cust[m.anio] = m;
  });
  B.gastos.forEach(g => { if (!g.pagado && paga[g.id]) { g.pagado = true; g.fechaPago = paga[g.id]; } });
  (invMovs || []).filter(m => m.status === 'approved' && m.tipo === 'entrada').forEach(m => {
    const t = finRound(invTotalMov(m)); if (t > 0) B.gastos.push({ id: 'inv_' + m.id, tipo: 'gasto', fecha: m.fecha, concepto: 'Compra de insignias', monto: t, pagado: true, fechaPago: m.fecha, nota: m.nota || '', auto: true });
  });
  B.dir = {}; (personas || []).forEach(p => { if (p.cum) B.dir[p.cum.toUpperCase()] = p; });
  B.jovenes = (personas || []).filter(p => p.cum && !p.adulto && !B.bajas[p.cum.toUpperCase()]);
  B.adultos = (personas || []).filter(p => p.cum && p.adulto && !B.bajas[p.cum.toUpperCase()]);
  B.sinCum = (personas || []).filter(p => !p.cum && !p.adulto).map(p => p.nombre);
  const ys = new Set([finYear(hoy)]), fy = new Set();
  Object.keys(B.cfg).forEach(y => ys.add(Number(y)));
  [...B.pagos, ...B.ingresos].forEach(m => { ys.add(finYear(m.fecha)); fy.add(finYear(m.fecha)); });
  B.gastos.forEach(g => { [g.fecha, g.fechaPago].forEach(f => { if (f) { ys.add(finYear(f)); fy.add(finYear(f)); } }); });
  Object.keys(B.cfg).forEach(y => fy.add(Number(y)));
  B.anios = [...ys].filter(Boolean).sort();
  B.minY = fy.size ? Math.min(...fy) : finYear(hoy);
  const suma = (a, y, f, g) => finRound(a.filter(m => finYear(f(m)) === y).reduce((s, m) => s + g(m), 0));
  B.ingCuotas = y => suma(B.pagos, y, m => m.fecha, m => m.monto);
  B.ingExtra = y => suma(B.ingresos, y, m => m.fecha, m => m.monto);
  B.egr = y => suma(B.gastos.filter(g => g.pagado), y, g => g.fechaPago, g => g.monto);
  B.saldoIni = y => (B.cfg[y] && B.cfg[y].saldoIni != null) ? B.cfg[y].saldoIni : (y > B.minY ? B.saldoFin(y - 1) : 0);
  B.saldoFin = y => finRound(B.saldoIni(y) + B.ingCuotas(y) + B.ingExtra(y) - B.egr(y));
  return B;
}

// Deudas de años anteriores a «antes» de una persona: [{ anio, saldo }] (solo saldos > 0)
function finDeudas(B, cum, vence, antes) {
  const mesHoy = B.hoy.slice(0, 7), ys = new Set();
  Object.keys(B.cfg).forEach(y => ys.add(Number(y)));
  B.adeudos.filter(a => a.cum === cum).forEach(a => ys.add(a.anio));
  B.pagos.filter(a => a.cum === cum).forEach(a => ys.add(a.anio));
  return [...ys].filter(y => y < antes).sort().map(y => {
    const c = B.cfg[y], pct = (B.beca[y + '|' + cum] || {}).pct || 0, due = finDueMonth(vence, y);
    const owed = (c && due && due <= mesHoy ? Math.round(c.cuota * (1 - pct / 100)) : 0) + B.adeudos.filter(a => a.cum === cum && a.anio === y).reduce((s, a) => s + a.monto, 0);
    const paid = B.pagos.filter(a => a.cum === cum && a.anio === y).reduce((s, a) => s + a.monto, 0);
    return { anio: y, saldo: finRound(owed - paid) };
  }).filter(d => d.saldo > 0);
}

function finPersona(B, p, y) {
  const cum = p.cum.toUpperCase(), r = B.renov[cum], vence = r && r > (p.vence || '') ? r : (p.vence || ''), sc = finSec(p, B.hoy);
  const pct = (B.beca[y + '|' + cum] || {}).pct || 0, c = B.cfg[y], esp = c ? Math.round(c.cuota * (1 - pct / 100)) : null;
  const due = finDueMonth(vence, y), exig = !!due && due <= B.hoy.slice(0, 7);
  const pagado = finRound(B.pagos.filter(m => m.cum === cum && m.anio === y).reduce((s, m) => s + m.monto, 0));
  const adeudoY = B.adeudos.filter(m => m.cum === cum && m.anio === y).reduce((s, m) => s + m.monto, 0);
  let est;
  if (esp == null) est = adeudoY ? (pagado >= adeudoY ? 'pagada' : 'debe') : 'sinCuota';
  else if (esp === 0 && !pagado) est = 'exenta';
  else if (pagado >= esp) est = 'pagada';
  else if (pagado > 0) est = 'parcial';
  else est = !due ? 'sinFecha' : exig ? 'debe' : 'porCobrar';
  const debe = Math.max(0, finRound((esp != null && exig ? esp : 0) + adeudoY - pagado));
  const previos = finDeudas(B, cum, vence, y);
  return { cum, nombre: p.nombre, sec: sc.sec, enlace: sc.enlace, nac: p.nac || '', vence, due, exig, pct, esp, pagado, est, debe, falta: esp != null ? Math.max(0, esp - pagado) : 0, previos, prevTotal: finRound(previos.reduce((s, d) => s + d.saldo, 0)), obs: B.obs[cum] || '' };
}

// Todo lo del año y (pantalla y PDF)
function finAnio(B, y) {
  const ord = s => { const i = FIN_SECS.indexOf(s); return i < 0 ? 9 : i; };
  const rows = B.jovenes.map(p => finPersona(B, p, y)).sort((a, b) => ord(a.sec) - ord(b.sec) || a.nombre.localeCompare(b.nombre));
  const bajas = Object.values(B.bajas).map(m => { const dd = finDeudas(B, m.cum, '', 9999); return { cum: m.cum, nombre: m.nombre, seccion: m.seccion || '', vence: m.vence || '', nota: m.nota || '', deudas: dd, total: finRound(dd.reduce((s, d) => s + d.saldo, 0)) }; }).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const gY = B.gastos.filter(g => finYear(g.fecha) === y || (g.pagado && finYear(g.fechaPago) === y)).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const iY = B.ingresos.filter(m => finYear(m.fecha) === y).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const pY = B.pagos.filter(m => finYear(m.fecha) === y).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const T = { saldoIni: finRound(B.saldoIni(y)), cuotas: B.ingCuotas(y), extra: B.ingExtra(y), egr: B.egr(y), saldoFin: B.saldoFin(y), porPagar: finRound(B.gastos.filter(g => !g.pagado && finYear(g.fecha) === y).reduce((s, g) => s + g.monto, 0)) };
  T.ingresos = finRound(T.cuotas + T.extra); T.saldoSiPaga = finRound(T.saldoFin - T.porPagar);
  const por = FIN_SECS.map(s => { const r = rows.filter(x => x.sec === s); return { sec: s, n: r.length, alDia: r.filter(x => x.est === 'pagada' || x.est === 'exenta').length, deben: r.filter(x => x.est === 'debe' || (x.est === 'parcial' && x.debe > 0)).length, recaudado: finRound(r.reduce((a, x) => a + x.pagado, 0)) }; });
  const cu = B.cust[y], partes = [];
  if (cu) { let ac = 0; cu.partes.forEach((q, k) => { const last = k === cu.partes.length - 1, m = last ? finRound(T.saldoFin - ac) : q.monto; ac += m; partes.push({ quien: q.quien, nota: q.nota || '', monto: m, resto: last }); }); }
  const deben = rows.filter(r => r.debe > 0);
  return { y, T, rows, por, bajas, gastos: gY, ingresos: iY, pagos: pY, partes, custMov: cu || null, deben, debenTotal: finRound(deben.reduce((s, r) => s + r.debe, 0)),
    prevTotal: finRound(rows.reduce((s, r) => s + r.prevTotal, 0) + bajas.reduce((s, b) => s + b.total, 0)), cfg: B.cfg[y] || null };
}

// ================= Pantalla =================
const finNuevoId = () => invNuevoId();
async function finLeerDir() {
  for (const sec of FIN_SECS) { try { const rs = await API.secGet(sec), r = rs.find(x => x.type === 'membresia'); if (r && r.data && (r.data.personas || []).length) return r.data.personas; } catch (e) { /* se prueba con otra sección */ } }
  return null;
}
// Nombre sin acentos, mayúsculas ni espacios de más, y sin importar el orden de las palabras
const finKey = t => invNorm(t).replace(/[^a-z0-9ñ ]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' ');
// El vencimiento de un adulto que se edita en Membresía (hoja Usuarios) manda sobre el del directorio cuando es más reciente
function finVenceAdultos(personas, usuarios) {
  const k = finKey;
  const v = {}; (usuarios || []).forEach(u => { if (u.vence && (!v[k(u.nombre)] || u.vence > v[k(u.nombre)])) v[k(u.nombre)] = u.vence; });
  return personas.map(p => { const x = p.adulto && v[k(p.nombre)]; return x && x > (p.vence || '') ? { ...p, vence: x } : p; });
}
// Renovaciones capturadas en Finanzas que la hoja Usuarios (lo que ven los scouters, p. ej. en el Aviso de salida) todavía no tiene
function finSyncPend(B, usuarios) {
  const idx = {}; (usuarios || []).forEach(u => { if (u.email && u.rol !== 'inactivo') idx[finKey(u.nombre)] = u; });
  const out = [];
  Object.keys(B.renov || {}).forEach(cum => { const p = (B.dir || {})[cum.toUpperCase()], u = p && idx[finKey(p.nombre)]; if (u && B.renov[cum] > (u.vence || '')) out.push({ u, nombre: p.nombre, vence: B.renov[cum], antes: u.vence || '' }); });
  return out.sort((a, b) => a.nombre.localeCompare(b.nombre));
}
async function finSyncMembresia() {
  if (grupoRO()) return;
  const s = S.fin, pend = finSyncPend(s.B, s.usuarios);
  if (!pend.length || !confirm(`Se actualizará el vencimiento de ${pend.length} integrante${pend.length === 1 ? '' : 's'} en Membresía para que los scouters lo vean al día (p. ej. en el Aviso de salida). ¿Continuar?`)) return;
  let ok = 0, mal = 0;
  for (const x of pend) { try { await API.addUser({ email: x.u.email, nombre: x.u.nombre, rol: x.u.rol, seccion: x.u.seccion || '', vence: x.vence }); ok++; } catch (e) { mal++; } }
  S.scouts = [];
  try { s.usuarios = await API.scouts(); } catch (e) { /* se queda con la lista anterior */ }
  toast(mal ? `Se actualizaron ${ok}; ${mal} no se pudieron (revisa tu conexión y vuelve a intentar)` : `Membresía actualizada: ${ok} vencimiento${ok === 1 ? '' : 's'} ✓`, 4000);
  finDraw();
}
async function viewFinanzas(tab) {
  setHeader(); app().className = 'wide';
  const s = S.fin = S.fin || { tab: 'resumen', anio: finYear(finHoy()), q: '', sec: 'todas', est: 'todos', form: null };
  if (tab) s.tab = tab; s.form = null;
  app().innerHTML = `${scouterTabBar('finanzas')}<div id="fin-body"><p class="empty">Cargando las finanzas, el directorio y las compras de inventario…</p></div>`;
  bindTabBarEvents();
  try {
    const [g, inv, dir, us] = await Promise.all([API.grupoGet('finanzas'), API.grupoGet('inventario').catch(() => ({ movs: [] })), finLeerDir(), API.scouts().catch(() => [])]);
    s.movs = g.movs; s.admins = g.admins; s.me = g.me; s.invMovs = inv.movs; s.usuarios = us; s.personas = finVenceAdultos(dir || [], us);
  } catch (e) {
    $('#fin-body').innerHTML = `<div class="panel"><b>No se pudo abrir Finanzas.</b><p class="empty" style="margin:6px 0 0">${esc(e.message)}</p><button class="btn" id="fin-reintentar" style="margin-top:10px">Reintentar</button></div>`;
    $('#fin-reintentar').onclick = () => viewFinanzas();
    return;
  }
  finDraw();
}
const finPend = s => (s.movs || []).filter(m => m.status === 'pending');
function finCalcS() { const s = S.fin; s.B = finBase(s.movs, s.personas, s.invMovs, finHoy()); if (!s.B.anios.includes(s.anio)) s.B.anios.push(s.anio); s.B.anios.sort(); s.R = finAnio(s.B, s.anio); return s.R; }

function finDraw() {
  const s = S.fin, ro = grupoRO(), R = finCalcS(), B = s.B, pend = finPend(s), porMi = ro ? 0 : pend.filter(m => m.byEmail !== s.me).length;
  if (ro && GRUPO_SOLO_ADMIN.includes(s.tab)) s.tab = 'resumen';
  const anios = [...new Set([...B.anios, finYear(finHoy()) + 1])].sort();
  const tabs = FIN_TABS.map(([id, t]) => `<button class="btn ${s.tab === id ? '' : 'sec'}" data-fin-tab="${id}" style="padding:6px 12px;font-size:13px;border-radius:14px">${t}${id === 'validar' && pend.length ? ` (${pend.length})` : ''}</button>`).join('');
  const solo = s.admins <= 1 && !ro ? `<div class="panel" style="border-color:#f59e0b;background:#fffbeb;margin-bottom:10px">Solo hay <b>un administrador</b> configurado: los movimientos se aprueban al capturarlos. Con dos o más, los valida otro.</div>` : '';
  const sinDir = !B.dirOk ? `<div class="panel" style="border-color:#f59e0b;background:#fffbeb;margin-bottom:10px">Todavía no hay directorio de membresía. Cárgalo en <b>Membresía → 📥 Cargar listado de membresía</b>: de ahí salen el CUM, el nombre y el vencimiento de cada joven.</div>` : '';
  $('#fin-body').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px"><h2 style="margin:0">💰 Finanzas del Grupo</h2>
    <div style="display:flex;gap:6px;align-items:center"><label style="font-size:13px">Año <select id="fin-anio" style="padding:6px;border:1px solid var(--bd);border-radius:8px;font-weight:700">${anios.map(a => `<option${a === s.anio ? ' selected' : ''}>${a}</option>`).join('')}</select></label>
    <button class="btn sec" data-fin-pdf="1" style="padding:7px 12px;font-size:13px">📄 PDF del año</button><button class="btn sec" id="fin-ref" style="padding:7px 12px;font-size:13px" title="Recargar">🔄</button></div></div>
    ${solo}${sinDir}${porMi ? `<div class="panel" style="border-color:#2563eb;background:#eff6ff;margin-bottom:10px">🔔 Tienes <b>${porMi}</b> ${porMi === 1 ? 'movimiento' : 'movimientos'} de otro administrador por validar. <button class="btn" data-fin-tab="validar" style="padding:4px 10px;font-size:12px;margin-left:6px">Revisar</button></div>` : ''}
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${tabs}</div><div id="fin-form-box"></div><div id="fin-tabc"></div>`;
  ({ resumen: finResumen, cuotas: finCuotas, ingresos: finIngresos, gastos: finGastos, anio: finAnioTab, validar: finValidar, historial: finHistorial }[s.tab] || finResumen)(R, B);
  if (s.form && !ro) finFormPinta();
  grupoQuitaEscritura($('#fin-body'));
  if (ro) $('#fin-body').insertAdjacentHTML('afterbegin', '<div class="hint" style="margin-bottom:10px">👁 Solo consulta: los administradores capturan y validan los movimientos.</div>');
}

const finStat = (l, v, c) => invStat(l, v, c);
const finFila = (a, b, o = {}) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:7px 0;${o.nb ? '' : 'border-bottom:1px solid #f0f1f3;'}"><span style="color:${o.b ? 'inherit' : 'var(--mut)'};${o.b ? 'font-weight:700' : ''}">${a}</span><strong style="color:${o.c || 'inherit'}">${b}</strong></div>`;

function finResumen(R, B) {
  const s = S.fin, ro = grupoRO(), T = R.T, y = R.y, vacio = !ro && !(s.movs || []).some(m => m.tipo !== 'anio' && m.tipo !== 'anula');
  const carga = vacio ? `<div class="panel" style="border-color:#2563eb;background:#eff6ff;margin-bottom:10px"><b>Carga inicial.</b> Todavía no hay movimientos. Si tienes el archivo <code>finanzas_inicial.json</code> (migración del sistema anterior), cárgalo una sola vez: el otro administrador lo valida con un solo botón.
    <div style="margin-top:8px"><input type="file" id="fin-file" accept=".json,application/json"></div></div>` : '';
  const sync = ro ? [] : finSyncPend(B, s.usuarios);
  const syncHtml = sync.length ? `<div class="panel" style="border-color:#f59e0b;background:#fffbeb;margin-bottom:10px"><b>Vencimientos por actualizar en Membresía (${sync.length}).</b> Estas renovaciones están en Finanzas, pero en Membresía (lo que ven los scouters, p. ej. en el Aviso de salida) todavía aparece el vencimiento anterior:
    <div style="margin-top:6px;font-size:13px">${sync.map(x => `${esc(x.nombre)} <small style="color:var(--mut)">${esc(x.antes || 'sin fecha')} → <b>${esc(x.vence)}</b></small>`).join(' · ')}</div>
    <button class="btn" data-fin-sync="1" style="margin-top:8px;padding:5px 12px;font-size:13px">Actualizar en Membresía</button></div>` : '';
  const sinCuota = !R.cfg && !ro ? `<div class="panel" style="border-color:#f59e0b;background:#fffbeb;margin-bottom:10px">El año <b>${y}</b> todavía no tiene cuota anual definida. <button class="btn" data-fin-tab="anio" style="padding:4px 10px;font-size:12px;margin-left:6px">Definirla</button></div>` : '';
  const dedeben = R.deben.slice().sort((a, b) => b.debe - a.debe).slice(0, 12);
  const prev = [...R.rows.filter(r => r.prevTotal > 0).map(r => ({ n: r.nombre, sec: r.sec, t: r.prevTotal, d: r.previos, o: r.obs, baja: false })), ...R.bajas.filter(b => b.total > 0).map(b => ({ n: b.nombre, sec: b.seccion, t: b.total, d: b.deudas, o: b.nota, baja: true }))];
  const pend = (B.gastos || []).filter(g => !g.pagado && finYear(g.fecha) === y);
  $('#fin-tabc').innerHTML = `${carga}${syncHtml}${sinCuota}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">${finStat('Saldo arrastrado', finMon(T.saldoIni))}${finStat('Ingresos del año', finMon(T.ingresos), '#15803d')}${finStat('Gastos pagados', finMon(T.egr), '#b91c1c')}${finStat('Saldo', finMon(T.saldoFin), T.saldoFin >= 0 ? '#3b1d8a' : '#b91c1c')}</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px">
    <div class="panel" style="margin:0"><h3 style="margin-top:0">Resumen financiero ${y}</h3>
      ${finFila(`Saldo arrastrado de ${y - 1}`, finMon(T.saldoIni))}${finFila(`Cuotas cobradas en ${y}`, finMon(T.cuotas), { c: '#15803d' })}${finFila('Ingresos adicionales', finMon(T.extra), { c: '#15803d' })}${finFila('Gastos pagados', finMon(T.egr), { c: '#b91c1c' })}${finFila('Saldo', finMon(T.saldoFin), { b: 1, nb: 1, c: T.saldoFin >= 0 ? '#15803d' : '#b91c1c' })}
      ${T.porPagar ? `<p style="margin:8px 0 0;font-size:13px;color:#b45309">Hay <b>${finMon(T.porPagar)}</b> de gastos por pagar; el saldo, ya descontados, quedaría en <b>${finMon(T.saldoSiPaga)}</b>.</p>` : ''}</div>
    <div class="panel" style="margin:0"><div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">Distribución del saldo</h3><button class="btn sec" data-fin-new="custodia" style="padding:4px 10px;font-size:12px">✏ Editar</button></div>
      ${R.partes.length ? R.partes.map(q => `<div style="padding:7px 0;border-bottom:1px solid #f0f1f3"><div style="display:flex;justify-content:space-between;gap:10px"><span>${esc(q.quien)}${q.resto ? ' <small style="color:var(--mut)">(el resto)</small>' : ''}</span><strong style="color:${q.monto < 0 ? '#b91c1c' : '#3b1d8a'}">${finMon(q.monto)}</strong></div>${q.nota ? `<div style="font-size:12px;color:var(--mut)">${esc(q.nota)}</div>` : ''}</div>`).join('')
        : `<p class="empty" style="margin:8px 0 0">Aún no está repartido: indica quién tiene el dinero (${finMon(T.saldoFin)}).</p>`}
      ${R.partes.some(q => q.monto < 0) ? '<p style="color:#b91c1c;font-size:13px;margin:6px 0 0">⚠ Los montos fijos ya suman más que el saldo: ajusta la distribución.</p>' : ''}</div></div>
    <div class="panel" style="margin-top:12px"><h3 style="margin-top:0">Cuotas ${y} por sección</h3><div style="overflow-x:auto"><table class="tbl" style="width:100%;border-collapse:collapse"><tr><th style="text-align:left">Sección</th><th>Jóvenes</th><th>Al corriente</th><th>Deben</th><th>Recaudado</th></tr>
      ${R.por.filter(x => x.n).map(x => `<tr><td>${esc(x.sec)}</td><td style="text-align:right">${x.n}</td><td style="text-align:right;color:#15803d;font-weight:700">${x.alDia}</td><td style="text-align:right;color:${x.deben ? '#b91c1c' : 'inherit'};font-weight:700">${x.deben}</td><td style="text-align:right">${finMon(x.recaudado)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">Sin jóvenes en el directorio.</td></tr>'}</table></div>
      ${R.deben.length ? `<p style="margin:8px 0 0">Ya deben la cuota ${y}: <b>${R.deben.length}</b> · ${finMon(R.debenTotal)} <button class="btn sec" data-fin-tab="cuotas" data-fin-est="debe" style="padding:3px 10px;font-size:12px;margin-left:6px">Ver quiénes</button></p>` : ''}</div>
    ${dedeben.length ? `<details class="panel" open><summary style="cursor:pointer;font-weight:700">Ya les toca pagar la cuota ${y} (${R.deben.length})</summary><div style="margin-top:6px">${dedeben.map(r => `<div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;padding:2px 0"><span>${esc(r.nombre)} <small style="color:var(--mut)">· ${esc(r.sec)} · venció ${esc(r.vence)}</small></span><b style="color:#b91c1c">${finMon(r.debe)}</b></div>`).join('')}${R.deben.length > dedeben.length ? `<small style="color:var(--mut)">y ${R.deben.length - dedeben.length} más (en la pestaña Cuotas)</small>` : ''}</div></details>` : ''}
    <div class="panel"><h3 style="margin-top:0">Adeudos de años anteriores</h3>${prev.length ? `<div style="overflow-x:auto"><table class="tbl" style="width:100%;border-collapse:collapse"><tr><th style="text-align:left">Persona</th><th style="text-align:left">Años</th><th>Debe</th><th style="text-align:left">Nota</th></tr>${prev.map(x => `<tr><td>${esc(x.n)}${x.baja ? ' <small style="color:var(--mut)">(baja)</small>' : ''}<small style="display:block;color:var(--mut)">${esc(x.sec)}</small></td><td>${x.d.map(d => `${d.anio}: ${finMon(d.saldo)}`).join('<br>')}</td><td style="text-align:right;font-weight:700;color:#b91c1c">${finMon(x.t)}</td><td style="font-size:12px;color:var(--mut)">${esc(x.o)}</td></tr>`).join('')}</table></div><p style="margin:8px 0 0"><b>Total: ${finMon(R.prevTotal)}</b></p>` : '<p class="empty" style="margin:0">Sin adeudos de años anteriores.</p>'}</div>
    ${pend.length ? `<div class="panel" style="border-color:#f59e0b"><h3 style="margin-top:0">Gastos por pagar</h3>${pend.map(g => `<div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><span>${esc(g.concepto)} <small style="color:var(--mut)">${esc(g.nota || '')}</small></span><b>${finMon(g.monto)}</b></div>`).join('')}</div>` : ''}`;
}

function finEstChip(r) {
  const e = FIN_EST[r.est], extra = r.est === 'porCobrar' ? ' ' + finMesTxt(r.due) : r.est === 'debe' ? ' ' + finMon(r.debe) : r.est === 'parcial' && r.debe ? ' (falta ' + finMon(r.debe) + ')' : '';
  return `<span style="font-weight:700;color:${e[1]};font-size:12px">${e[0]}${extra}</span>`;
}
function finCuotas(R, B) {
  const s = S.fin, q = invNorm(s.q), y = R.y;
  const filtra = r => (s.sec === 'todas' || r.sec === s.sec) && (!q || invNorm(r.nombre + ' ' + r.cum).includes(q)) && (s.est === 'todos' || (s.est === 'debe' ? r.debe > 0 : s.est === 'previos' ? r.prevTotal > 0 : r.est === s.est));
  const filas = R.rows.filter(filtra);
  const ests = [['todos', 'Todos'], ['debe', 'Deben'], ['previos', 'Con adeudo anterior'], ['pagada', 'Pagadas'], ['porCobrar', 'Por cobrar'], ['parcial', 'Abonos']];
  const acciones = '<option value="">Acción…</option><option value="pago">💵 Registrar pago</option><option value="beca">🎓 Beca (%)</option><option value="renueva">🔁 Renovó membresía</option><option value="obs">📝 Observación</option><option value="adeudo">⚠ Adeudo anterior</option><option value="baja">⏸ Dar de baja</option>';
  const nBecas = R.rows.filter(r => r.pct > 0).length;
  const h = filas.map(r => `<tr>
    <td>${esc(r.nombre)}${r.enlace ? ' <span class="badge" style="background:#ede9fe;color:#5b21b6">enlace</span>' : ''}<small style="display:block;color:var(--mut)">${esc(r.cum)} · ${esc(r.sec)}</small>${r.obs ? `<small style="display:block;color:#92400e">📝 ${esc(r.obs)}</small>` : ''}</td>
    <td style="font-size:12px;white-space:nowrap">${esc(r.vence || '—')}${r.due ? `<small style="display:block;color:var(--mut)">cobro: ${finMesTxt(r.due)}</small>` : ''}</td>
    <td style="text-align:right;white-space:nowrap">${r.esp == null ? '—' : finMon(r.esp)}${r.pct ? `<small style="display:block;color:#7c3aed">beca ${r.pct} %</small>` : ''}</td>
    <td style="text-align:right">${r.pagado ? finMon(r.pagado) : ''}</td><td>${finEstChip(r)}</td>
    <td style="text-align:right;color:#b91c1c;font-weight:700">${r.prevTotal ? finMon(r.prevTotal) + `<small style="display:block;font-weight:400">${r.previos.map(d => d.anio).join(', ')}</small>` : ''}</td>
    <td style="white-space:nowrap"><button class="btn" data-fin-new="pago" data-cum="${esc(r.cum)}" style="padding:3px 9px;font-size:12px" title="Registrar pago">💵</button> <select data-fin-act="${esc(r.cum)}" style="padding:4px;border:1px solid var(--bd);border-radius:6px;max-width:92px">${acciones}</select></td></tr>`).join('');
  const bajasH = R.bajas.length ? `<details class="panel"><summary style="cursor:pointer;font-weight:700">Bajas con historial (${R.bajas.length})</summary><div style="margin-top:6px">${R.bajas.map(b => `<div style="padding:6px 0;border-bottom:1px solid #f0f1f3;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b>${esc(b.nombre)}</b> <small style="color:var(--mut)">${esc(b.cum)}${b.seccion ? ' · ' + esc(b.seccion) : ''}${b.vence ? ' · venció ' + esc(b.vence) : ''}</small>${b.nota ? `<div style="font-size:12px;color:#92400e">${esc(b.nota)}</div>` : ''}</div>
      <div style="display:flex;gap:6px;align-items:center">${b.total ? `<b style="color:#b91c1c">Debe ${finMon(b.total)}</b><small>${b.deudas.map(d => d.anio).join(', ')}</small><button class="btn" data-fin-new="pago" data-cum="${esc(b.cum)}" style="padding:3px 9px;font-size:12px">💵</button>` : '<small style="color:#15803d">Sin adeudo</small>'}<button class="btn sec" data-fin-alta="${esc(b.cum)}" style="padding:3px 9px;font-size:12px">↩ Reactivar</button></div></div>`).join('')}</div></details>` : '';
  const ad = B.adultos.slice().sort((a, b) => (a.vence || '').localeCompare(b.vence || '')).map(p => { const r = B.renov[p.cum.toUpperCase()], v = r && r > (p.vence || '') ? r : (p.vence || ''), dias = v ? Math.round((new Date(v + 'T12:00:00') - new Date(B.hoy + 'T12:00:00')) / 864e5) : null; return `<tr><td>${esc(p.nombre)}<small style="display:block;color:var(--mut)">${esc(p.cum)}${p.cargo ? ' · ' + esc(p.cargo) : ''}</small></td><td>${esc(v || '—')}</td><td style="font-weight:700;color:${dias == null ? 'inherit' : dias < 0 ? '#b91c1c' : dias <= 60 ? '#b45309' : '#15803d'}">${dias == null ? '' : dias < 0 ? 'Vencida' : dias <= 60 ? 'Vence en ' + dias + ' días' : 'Vigente'}</td></tr>`; }).join('');
  $('#fin-tabc').innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">${finStat('Cuota anual ' + y, R.cfg ? finMon(R.cfg.cuota) : '—', '#3b1d8a')}${finStat('Ya deben', R.deben.length, R.deben.length ? '#b91c1c' : '')}${finStat('Por cobrar ahora', finMon(R.debenTotal), R.debenTotal ? '#b91c1c' : '')}${finStat('Con beca', nBecas, '#7c3aed')}${finStat('Adeudos anteriores', finMon(R.prevTotal), R.prevTotal ? '#b45309' : '')}</div>
    <p style="font-size:12px;color:var(--mut);margin:0 0 8px">La cuota ${y} se cobra el <b>mes siguiente</b> al mes del vencimiento. CUM, nombre, nacimiento y vencimiento vienen del directorio y no se editan aquí (la sección sale de la edad); al renovar usa «🔁 Renovó membresía».${B.sinCum.length ? ` Sin CUM (no entran a cuotas): ${esc(B.sinCum.join(', '))}.` : ''}</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">${['todas', ...FIN_SECS].map(x => `<button class="btn ${s.sec === x ? '' : 'sec'}" data-fin-sec="${x}" style="padding:4px 10px;font-size:12px;border-radius:14px">${x === 'todas' ? 'Todas' : x}</button>`).join('')}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"><input id="fin-q" type="search" placeholder="🔍 Buscar por nombre o CUM…" value="${esc(s.q)}" style="flex:1;min-width:180px;padding:8px 12px;border:1px solid var(--bd);border-radius:8px"><select id="fin-est" style="padding:8px;border:1px solid var(--bd);border-radius:8px">${ests.map(([k, t]) => `<option value="${k}"${s.est === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
    <div class="panel" style="overflow-x:auto;padding:0"><table class="tbl" style="width:100%;border-collapse:collapse"><tr><th style="text-align:left">Joven</th><th>Vence</th><th>Cuota ${y}</th><th>Pagado</th><th style="text-align:left">Estado</th><th>Adeudo anterior</th><th></th></tr>${h || '<tr><td colspan="7" class="empty">Sin resultados.</td></tr>'}</table></div>
    ${bajasH}${ad ? `<details class="panel"><summary style="cursor:pointer;font-weight:700">Adultos: vencimiento de membresía (${B.adultos.length})</summary><div style="overflow-x:auto;margin-top:6px"><table class="tbl" style="width:100%;border-collapse:collapse"><tr><th style="text-align:left">Adulto</th><th>Vence</th><th style="text-align:left">Estado</th></tr>${ad}</table></div></details>` : ''}`;
}

function finIngresos(R) {
  const y = R.y, extra = R.ingresos;
  $('#fin-tabc').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px"><div style="display:flex;gap:8px;flex-wrap:wrap">${finStat('Ingresos adicionales', finMon(R.T.extra), '#15803d')}${finStat('Cuotas cobradas', finMon(R.T.cuotas), '#15803d')}</div><button class="btn" data-fin-new="ingreso">➕ Ingreso adicional</button></div>
    <div class="panel" style="padding:0;overflow-x:auto"><table class="tbl" style="width:100%;border-collapse:collapse"><tr><th style="text-align:left">Fecha</th><th style="text-align:left">Concepto</th><th>Monto</th></tr>${extra.map(m => `<tr><td style="white-space:nowrap">${invFecha(m.fecha)}</td><td>${esc(m.concepto)}${m.nota ? `<small style="display:block;color:var(--mut)">${esc(m.nota)}</small>` : ''}</td><td style="text-align:right">${finMon(m.monto)}</td></tr>`).join('') || '<tr><td colspan="3" class="empty">Sin ingresos adicionales en este año.</td></tr>'}</table></div>
    <details class="panel"><summary style="cursor:pointer;font-weight:700">Pagos de cuotas recibidos en ${y} (${R.pagos.length})</summary><div style="overflow-x:auto"><table class="tbl" style="width:100%;border-collapse:collapse"><tr><th style="text-align:left">Fecha</th><th style="text-align:left">Persona</th><th>Cuota de</th><th>Monto</th></tr>${R.pagos.map(m => `<tr><td style="white-space:nowrap">${invFecha(m.fecha)}</td><td>${esc(m.nombre)}${m.nota ? `<small style="display:block;color:var(--mut)">${esc(m.nota)}</small>` : ''}</td><td style="text-align:center">${m.anio}</td><td style="text-align:right">${finMon(m.monto)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Sin pagos.</td></tr>'}</table></div></details>`;
}
function finGastos(R) {
  const y = R.y, por = {};
  R.gastos.forEach(g => { const f = g.pagado ? g.fechaPago : g.fecha, m = finYear(f) === y ? Number(f.slice(5, 7)) : Number(g.fecha.slice(5, 7)); (por[m] = por[m] || []).push(g); });
  const meses = Object.keys(por).map(Number).sort((a, b) => a - b);
  $('#fin-tabc').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px"><div style="display:flex;gap:8px;flex-wrap:wrap">${finStat('Gastos pagados', finMon(R.T.egr), '#b91c1c')}${finStat('Por pagar', finMon(R.T.porPagar), R.T.porPagar ? '#b45309' : '')}</div><button class="btn" data-fin-new="gasto">➕ Gasto</button></div>
    <p style="font-size:12px;color:var(--mut);margin:0 0 8px">Las compras de insignias que captures en <b>Inventario</b> entran solas aquí como «Compra de insignias» (no las captures dos veces).</p>
    ${meses.map(m => { const l = por[m], tot = l.reduce((a, g) => a + (g.pagado ? g.monto : 0), 0); return `<div class="panel" style="padding:0;overflow-x:auto"><div style="background:#f1f5f9;padding:6px 10px;font-weight:700;display:flex;justify-content:space-between"><span>${FIN_MES[m - 1]}</span><span>${finMon(tot)}</span></div><table class="tbl" style="width:100%;border-collapse:collapse">${l.map(g => `<tr><td>${esc(g.concepto)}${g.auto ? ' <span class="badge" style="background:#e0f2fe;color:#075985">Inventario</span>' : ''}${g.nota ? `<small style="display:block;color:var(--mut)">${esc(g.nota)}</small>` : ''}</td><td style="text-align:right;white-space:nowrap">${finMon(g.monto)}</td><td style="white-space:nowrap">${g.pagado ? '<small style="color:#15803d">Pagado</small>' : `<b style="color:#b45309;font-size:12px">Por pagar</b> <button class="btn sec" data-fin-new="gastoPaga" data-ref="${esc(g.id)}" style="padding:2px 8px;font-size:12px">Marcar pagado</button>`}</td></tr>`).join('')}</table></div>`; }).join('') || '<p class="empty">Sin gastos en este año.</p>'}`;
}
function finAnioTab(R, B) {
  const y = R.y, c = R.cfg, ant = B.saldoFin(y - 1);
  $('#fin-tabc').innerHTML = `<div class="panel"><h3 style="margin-top:0">Configuración del año ${y}</h3>
    ${finFila('Cuota anual del grupo', c ? finMon(c.cuota) : 'sin definir')}${finFila('Saldo inicial', c && c.saldoIni != null ? finMon(c.saldoIni) + ' (capturado)' : finMon(R.T.saldoIni) + (y > B.minY ? ` (saldo final de ${y - 1}: ${finMon(ant)})` : ' (primer año)'), { nb: 1 })}
    ${c && c.nota ? `<p style="font-size:13px;color:var(--mut)">${esc(c.nota)}</p>` : ''}
    <button class="btn" data-fin-new="anio" style="margin-top:8px">✏ ${c ? 'Cambiar' : 'Definir'} cuota y saldo de ${y}</button>
    <p style="font-size:12px;color:var(--mut);margin-bottom:0">La cuota anual es la del <b>grupo</b> (se cobra una vez al año), distinta de la cuota de patrulla de los informes. Cada año tiene la suya; los años cerrados no cambian. El único descuento es la <b>beca</b> en % por joven. Si dejas el saldo inicial vacío, se toma el saldo final del año anterior.</p></div>
    <div class="panel"><h3 style="margin-top:0">Cuotas definidas</h3>${Object.keys(B.cfg).sort().map(a => `<div>${a}: <b>${finMon(B.cfg[a].cuota)}</b>${B.cfg[a].saldoIni != null ? ` · saldo inicial ${finMon(B.cfg[a].saldoIni)}` : ''}</div>`).join('') || '<p class="empty" style="margin:0">Ninguna todavía.</p>'}</div>`;
}

// ---------- Movimientos: texto, validar, historial ----------
function finMovTxt(m) {
  const n = esc(m.nombre || ''), t = {
    anio: () => `Año ${m.anio}: cuota anual <b>${finMon(m.cuota)}</b>${m.saldoIni != null ? ` · saldo inicial <b>${finMon(m.saldoIni)}</b>` : ''}`,
    pago: () => `Pago de la cuota ${m.anio} · ${n} · <b>${finMon(m.monto)}</b>`, adeudo: () => `Adeudo del ${m.anio} · ${n} · <b>${finMon(m.monto)}</b>`,
    beca: () => `Beca ${m.anio} · ${n} · <b>${m.pct} %</b>`, renueva: () => `Renovó membresía · ${n} · vence <b>${esc(m.vence)}</b>`, obs: () => `Observación · ${n}`,
    baja: () => `Baja · ${n}${m.seccion ? ' (' + esc(m.seccion) + ')' : ''}`, alta: () => `Reactivación · ${n}`,
    ingreso: () => `Ingreso adicional · ${esc(m.concepto)} · <b>${finMon(m.monto)}</b>`, gasto: () => `Gasto · ${esc(m.concepto)} · <b>${finMon(m.monto)}</b>${m.pagado === false ? ' (por pagar)' : ''}`,
    gastoPaga: () => 'Gasto marcado como pagado', custodia: () => `Distribución del saldo ${m.anio}: ${(m.partes || []).map(q => esc(q.quien)).join(', ')}`, anula: () => 'Anula un movimiento anterior'
  }[m.tipo];
  return t ? t() : esc(m.tipo);
}
function finMovCard(m, acc) {
  const st = { pending: ['Por validar', '#b45309'], approved: ['Aprobado', '#15803d'], rejected: ['Devuelto', '#b91c1c'] }[m.status] || ['', ''];
  return `<div class="panel" style="margin-bottom:6px;padding:8px 12px;border-left:4px solid ${st[1]}"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span>${finMovTxt(m)}</span><span style="font-size:12px;font-weight:700;color:${st[1]}">${st[0]}</span></div>
    <div style="font-size:12px;color:var(--mut)">${invFecha(m.fecha)} · captura: ${esc(m.by || '')}${m.rev ? ` · ${m.status === 'rejected' ? 'devolvió' : m.rev.auto ? 'aprobado al capturar' : 'validó'}: ${esc(m.rev.by || '')}` : ''}${m.nota ? ` · ${esc(m.nota)}` : ''}</div>
    ${m.rev && m.rev.nota && m.status === 'rejected' ? `<div style="color:#b91c1c;font-size:13px">Motivo: ${esc(m.rev.nota)}</div>` : ''}${acc || ''}</div>`;
}
function finValidar() {
  const s = S.fin, pend = finPend(s).sort((a, b) => b.ts - a.ts), lotes = {}, sueltos = [];
  pend.forEach(m => { if (m.lote) (lotes[m.lote] = lotes[m.lote] || []).push(m); else sueltos.push(m); });
  const cab = Object.keys(lotes).map(l => {
    const ls = lotes[l], cuenta = {}; ls.forEach(m => { cuenta[m.tipo] = (cuenta[m.tipo] || 0) + 1; });
    const propio = ls[0].byEmail === s.me;
    return `<div class="panel" style="border-left:4px solid #2563eb"><b>📦 Carga de ${ls.length} movimientos</b> <small style="color:var(--mut)">(lote ${esc(l)} · captura: ${esc(ls[0].by || '')})</small>
      <div style="font-size:13px;margin:4px 0">${Object.keys(cuenta).map(k => `${cuenta[k]} ${esc(k)}`).join(' · ')}</div>
      ${propio ? '<div style="font-size:13px;color:var(--mut)">Esperando a que otro administrador valide el lote.</div>' : `<div style="display:flex;gap:6px"><button class="btn" data-fin-lote="${esc(l)}" data-ok="1" style="padding:6px 12px;font-size:13px">✅ Aprobar los ${ls.length}</button><button class="btn sec" data-fin-lote="${esc(l)}" data-ok="0" style="padding:6px 12px;font-size:13px">↩ Devolver el lote</button></div>`}
      <details style="margin-top:6px"><summary style="cursor:pointer;font-size:13px">Ver los movimientos</summary><div style="max-height:320px;overflow:auto;margin-top:6px">${ls.map(m => finMovCard(m)).join('')}</div></details></div>`;
  }).join('');
  $('#fin-tabc').innerHTML = cab + (sueltos.map(m => finMovCard(m, m.byEmail === s.me
    ? `<div style="margin-top:6px;font-size:13px;color:var(--mut)">Esperando a que otro administrador lo valide. <button class="btn sec" data-fin-del="${m.id}" style="padding:3px 10px;font-size:12px;margin-left:6px">Retirar</button></div>`
    : `<div style="margin-top:6px;display:flex;gap:6px"><button class="btn" data-fin-rev="${m.id}" data-ok="1" style="padding:5px 12px;font-size:13px">✅ Aprobar</button><button class="btn sec" data-fin-rev="${m.id}" data-ok="0" style="padding:5px 12px;font-size:13px">↩ Devolver</button></div>`)).join('')
    || (cab ? '' : '<p class="empty">No hay movimientos por validar.</p>'));
}
function finHistorial() {
  const s = S.fin, q = invNorm(s.hq || ''), anul = new Set((s.movs || []).filter(m => m.status === 'approved' && m.tipo === 'anula').map(m => m.ref));
  const l = (s.movs || []).filter(m => m.status !== 'pending').filter(m => !q || invNorm(finMovTxt(m).replace(/<[^>]+>/g, '') + ' ' + (m.nota || '')).includes(q)).sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.ts || 0) - (a.ts || 0)).slice(0, 200);
  $('#fin-tabc').innerHTML = `<input id="fin-hq" type="search" placeholder="🔍 Buscar persona, concepto o nota…" value="${esc(s.hq || '')}" style="width:100%;box-sizing:border-box;padding:8px 12px;border:1px solid var(--bd);border-radius:8px;margin-bottom:8px">
    <p style="font-size:12px;color:var(--mut);margin:0 0 8px">Lo aprobado no se edita ni se borra: si hay un error, se <b>anula</b> con otro movimiento (que también valida otro administrador) y se captura el correcto.</p>
    ${l.map(m => finMovCard(m, m.status === 'approved' && m.tipo !== 'anula' && !anul.has(m.id) ? `<div style="margin-top:4px"><button class="btn sec" data-fin-new="anula" data-ref="${m.id}" style="padding:2px 9px;font-size:12px">↩ Anular</button></div>` : anul.has(m.id) ? '<div style="margin-top:4px;font-size:12px;color:#b91c1c">Anulado</div>' : '')).join('') || '<p class="empty">Todavía no hay movimientos.</p>'}`;
}

// ---------- Formularios ----------
function finRowOf(cum) { const s = S.fin, R = s.R; return R.rows.find(r => r.cum === cum) || (R.bajas.find(b => b.cum === cum) ? { cum, nombre: R.bajas.find(b => b.cum === cum).nombre, sec: R.bajas.find(b => b.cum === cum).seccion, vence: '', previos: R.bajas.find(b => b.cum === cum).deudas, debe: 0, esp: null, pct: 0, obs: '', baja: true } : null); }
function finDefForm(kind, ctx) {
  const s = S.fin, R = s.R, y = R.y, hoy = finHoy(), r = ctx.cum ? finRowOf(ctx.cum) : null, per = r ? { cum: r.cum, nombre: r.nombre } : {};
  const F = (k, l, t, v, o = {}) => ({ k, l, t, v, ...o });
  const fecha = F('fecha', 'Fecha', 'date', hoy, { max: hoy });
  const nota = (l = 'Nota', v = '') => F('nota', l, 'text', v, { w: 2 });
  const defs = {
    pago: () => {
      const opts = []; if (r) { opts.push([y, `${y} · cuota del año${r.debe ? ' (debe ' + finMon(r.debe) + ')' : ''}`]); r.previos.forEach(d => opts.push([d.anio, `${d.anio} · adeudo anterior (${finMon(d.saldo)})`])); }
      const sel = ctx.anio || (r && r.debe ? y : (r && r.previos[0] ? r.previos[0].anio : y)), sug = sel === y ? (r && (r.debe || r.falta) ? (r.debe || r.falta) : '') : ((r.previos.find(d => d.anio === sel) || {}).saldo || '');
      return { tipo: 'pago', titulo: `💵 Registrar pago · ${r ? r.nombre : ''}`, base: per, req: ['monto'], campos: [F('anio', 'Pago de la cuota de', 'select', sel, { o: opts.length ? opts : [[y, String(y)]] }), F('monto', 'Monto ($)', 'number', sug, { min: 0.01, step: 0.01 }), fecha, nota()] };
    },
    beca: () => ({ tipo: 'beca', titulo: `🎓 Beca ${y} · ${r.nombre}`, base: { ...per, anio: y }, campos: [F('pct', 'Beca (% de descuento)', 'number', r.pct || 0, { min: 0, max: 100, step: 1 }), fecha, nota('Motivo / acuerdo')] }),
    renueva: () => { const v = r.vence ? (Number(r.vence.slice(0, 4)) + 1) + r.vence.slice(4) : ''; return { tipo: 'renueva', titulo: `🔁 Renovó membresía · ${r.nombre}`, ayuda: `Vencimiento actual: ${r.vence || 'sin dato'}. Escribe el nuevo vencimiento.`, base: per, req: ['vence'], campos: [F('vence', 'Nuevo vencimiento', 'date', v), fecha, nota()] }; },
    obs: () => ({ tipo: 'obs', titulo: `📝 Observación · ${r.nombre}`, ayuda: 'Reemplaza la observación anterior. Déjala vacía para quitarla.', base: per, campos: [F('nota', 'Observación', 'text', r.obs || '', { w: 3 }), fecha] }),
    adeudo: () => ({ tipo: 'adeudo', titulo: `⚠ Adeudo anterior · ${r.nombre}`, ayuda: 'Cuota que quedó pendiente de un año que ya no se calcula solo. Se liquida con pagos de ese año.', base: per, req: ['monto'], campos: [F('anio', 'Año del adeudo', 'number', y - 1, { min: 2000, max: y, step: 1 }), F('monto', 'Monto ($)', 'number', '', { min: 0.01, step: 0.01 }), fecha, nota('Detalle (qué años o conceptos)')] }),
    baja: () => ({ tipo: 'baja', titulo: `⏸ Dar de baja · ${r.nombre}`, ayuda: 'Sale de la lista de cuotas pero conserva su historial y adeudos. Recuerda darlo de baja también en Membresía.', base: { ...per, seccion: r.sec, vence: r.vence }, campos: [fecha, nota('Motivo')] }),
    ingreso: () => ({ tipo: 'ingreso', titulo: '📥 Ingreso adicional', base: {}, req: ['concepto', 'monto'], campos: [F('concepto', 'Concepto', 'text', '', { w: 2 }), F('monto', 'Monto ($)', 'number', '', { min: 0.01, step: 0.01 }), fecha, nota()] }),
    gasto: () => ({ tipo: 'gasto', titulo: '📤 Gasto', ayuda: 'Las compras de insignias se capturan en Inventario y entran solas.', base: {}, req: ['concepto', 'monto'], campos: [F('concepto', 'Concepto', 'text', '', { w: 2 }), F('monto', 'Monto ($)', 'number', '', { min: 0.01, step: 0.01 }), fecha, F('pagado', 'Ya está pagado', 'check', true), nota()] }),
    gastoPaga: () => ({ tipo: 'gastoPaga', titulo: '✔ Marcar el gasto como pagado', base: { ref: ctx.ref }, campos: [F('fecha', 'Fecha de pago', 'date', hoy, { max: hoy }), nota()] }),
    anio: () => { const c = R.cfg; return { tipo: 'anio', titulo: `⚙ Año ${y}`, base: { anio: y }, req: ['cuota'], campos: [F('cuota', `Cuota anual ${y} ($)`, 'number', c ? c.cuota : '', { min: 0, step: 1 }), F('saldoIni', 'Saldo inicial ($) · vacío = el del año anterior', 'number', c && c.saldoIni != null ? c.saldoIni : '', { step: 0.01 }), nota('Nota (acuerdo, etc.)', c ? c.nota : '')] }; },
    anula: () => ({ tipo: 'anula', titulo: '↩ Anular un movimiento', ayuda: 'El movimiento deja de contar. Otro administrador debe validar la anulación. Escribe el motivo.', base: { ref: ctx.ref }, req: ['nota'], campos: [fecha, nota('Motivo (obligatorio)')] }),
    custodia: () => { const cu = R.custMov, partes = cu ? cu.partes.map((q, k) => ({ quien: q.quien, nota: q.nota || '', monto: R.partes[k] ? R.partes[k].monto : (q.monto || 0) })) : [{ quien: '', monto: '', nota: '' }, { quien: '', monto: '', nota: '' }]; return { tipo: 'custodia', titulo: `💼 Distribución del saldo ${y} (${finMon(R.T.saldoFin)})`, ayuda: 'Indica quién tiene el dinero. A la última persona le toca el resto, para que siempre cuadre con el saldo.', base: { anio: y }, partes, campos: [fecha] }; }
  };
  return defs[kind]();
}
function finAbre(kind, ctx = {}) {
  if (grupoRO()) return toast('Solo los administradores capturan en Finanzas', 3500);
  const s = S.fin; if (['beca', 'renueva', 'obs', 'adeudo', 'baja', 'pago'].includes(kind) && !finRowOf(ctx.cum)) return toast('No se encontró a la persona');
  s.form = { kind, ctx, ...finDefForm(kind, ctx) }; finFormPinta(); const b = $('#fin-form'); if (b) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function finFormPinta() {
  const f = S.fin.form, box = $('#fin-form-box'); if (!box) return; if (!f) { box.innerHTML = ''; return; }
  const st = 'width:100%;box-sizing:border-box;padding:8px;border:1px solid var(--bd);border-radius:8px', mon = f.tipo === 'custodia';
  const campo = c => {
    const id = 'ff-' + c.k, w = c.w ? `grid-column:span ${c.w};` : '';
    if (c.t === 'select') return `<label style="${w}">${c.l}<select id="${id}" style="${st}">${c.o.map(([v, t]) => `<option value="${v}"${String(v) === String(c.v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
    if (c.t === 'check') return `<label style="${w}display:flex;gap:6px;align-items:center;padding-top:18px"><input type="checkbox" id="${id}"${c.v ? ' checked' : ''}> ${c.l}</label>`;
    return `<label style="${w}">${c.l}<input id="${id}" type="${c.t}" value="${esc(c.v)}"${c.min != null ? ` min="${c.min}"` : ''}${c.max != null ? ` max="${c.max}"` : ''}${c.step != null ? ` step="${c.step}" inputmode="decimal"` : ''} style="${st}"></label>`;
  };
  const partes = mon ? `<div id="fin-partes" style="grid-column:1/-1">${f.partes.map((q, i) => { const last = i === f.partes.length - 1; return `<div style="display:grid;grid-template-columns:2fr 1fr 2fr auto;gap:6px;margin-bottom:6px;align-items:end"><label>${last ? 'Quién (recibe el resto)' : 'Quién'}<input data-fin-pq="${i}" value="${esc(q.quien)}" style="${st}"></label>
      <label>${last ? 'Monto (resto)' : 'Monto ($)'}${last ? `<input disabled value="${esc(q.monto === '' ? 'el resto' : finMon(q.monto))}" style="${st};background:#f1f5f9">` : `<input data-fin-pm="${i}" type="number" min="0" step="0.01" value="${esc(q.monto)}" style="${st}">`}</label>
      <label>Nota<input data-fin-pn="${i}" value="${esc(q.nota)}" style="${st}"></label><button class="btn sec" data-fin-pdel="${i}" style="padding:6px 10px"${f.partes.length < 2 ? ' disabled' : ''}>✕</button></div>`; }).join('')}<button class="btn sec" id="fin-padd" style="padding:4px 12px;font-size:13px">＋ Agregar persona</button></div>` : '';
  box.innerHTML = `<div class="panel" id="fin-form" style="border-color:#3b1d8a;border-width:2px"><b>${esc(f.titulo)}</b>${f.ayuda ? `<p style="margin:4px 0 8px;font-size:13px;color:var(--mut)">${esc(f.ayuda)}</p>` : ''}
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-top:8px">${f.campos.map(campo).join('')}${partes}</div>
    <div style="margin-top:12px;display:flex;gap:8px"><button class="btn" id="fin-ok">${S.fin.admins <= 1 ? 'Guardar' : 'Enviar a validar'}</button><button class="btn sec" id="fin-cancel">Cancelar</button></div></div>`;
}
function finLeeForm() {
  const f = S.fin.form, v = {};
  f.campos.forEach(c => { const el = $('#ff-' + c.k); if (!el) return; v[c.k] = c.t === 'check' ? el.checked : c.t === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value.trim(); });
  if (f.tipo === 'custodia') f.partes = f.partes.map((q, i) => ({ quien: (($('[data-fin-pq="' + i + '"]') || {}).value || '').trim(), monto: i === f.partes.length - 1 ? '' : (($('[data-fin-pm="' + i + '"]') || {}).value || ''), nota: (($('[data-fin-pn="' + i + '"]') || {}).value || '').trim() }));
  return v;
}
async function finEnviarForm() {
  const s = S.fin, f = s.form, v = finLeeForm(), mov = { id: finNuevoId(), tipo: f.tipo, fecha: v.fecha || finHoy(), ...f.base };
  Object.keys(v).forEach(k => { if (k !== 'fecha' && !(v[k] === null && k !== 'saldoIni')) mov[k] = v[k]; });
  if (f.tipo === 'custodia') {
    if (f.partes.some(q => !q.quien)) return toast('Escribe el nombre de cada persona');
    mov.partes = f.partes.map((q, i) => ({ quien: q.quien, nota: q.nota, ...(i < f.partes.length - 1 ? { monto: Number(q.monto) || 0 } : {}) }));
  }
  if (f.tipo === 'pago') mov.anio = Number(mov.anio);
  if (mov.saldoIni === null || mov.saldoIni === '') delete mov.saldoIni;
  const falta = (f.req || []).find(k => mov[k] === undefined || mov[k] === null || mov[k] === '');
  if (falta) return toast('Falta: ' + ((f.campos.find(c => c.k === falta) || {}).l || falta), 3000);
  const b = $('#fin-ok'); b.disabled = true; b.textContent = 'Guardando…';
  try {
    const r = await API.grupoMov('finanzas', 'put', { mov });
    s.form = null; toast(r.mov && r.mov.status === 'approved' ? 'Guardado y aprobado' : 'Enviado: otro administrador debe validarlo', 3500);
    await finRecargar(r.mov && r.mov.status === 'pending' && s.tab === 'validar' ? 'validar' : null);
  } catch (e) { b.disabled = false; b.textContent = s.admins <= 1 ? 'Guardar' : 'Enviar a validar'; toast('No se pudo: ' + e.message, 4000); }
}
async function finRecargar(tab) {
  const s = S.fin; if (tab) s.tab = tab;
  try { const [g, inv] = await Promise.all([API.grupoGet('finanzas'), API.grupoGet('inventario').catch(() => ({ movs: s.invMovs || [] }))]); s.movs = g.movs; s.admins = g.admins; s.invMovs = inv.movs; } catch (e) { toast('No se pudo recargar: ' + e.message, 3500); }
  finDraw();
}

// ---------- Carga inicial (migración) ----------
async function finCargaInicial(file) {
  if (grupoRO()) return;
  let d; try { d = JSON.parse(await file.text()); } catch (e) { return toast('El archivo no es un JSON válido', 3500); }
  if (!d || !Array.isArray(d.movs) || !d.movs.length || !/^[A-Za-z0-9_-]{3,40}$/.test(d.lote || '')) return toast('El archivo no es una migración de Finanzas', 3500);
  const cuenta = {}; d.movs.forEach(m => { cuenta[m.tipo] = (cuenta[m.tipo] || 0) + 1; });
  if (!confirm(`Se cargarán ${d.movs.length} movimientos (${Object.keys(cuenta).map(k => cuenta[k] + ' ' + k).join(', ')}).${S.fin.admins > 1 ? ' Quedarán por validar por otro administrador.' : ''} ¿Continuar?`)) return;
  try { const r = await API.grupoMov('finanzas', 'putLote', { lote: d.lote, movs: d.movs }); toast(`Se cargaron ${r.n} movimientos`, 3500); await finRecargar(S.fin.admins > 1 ? 'validar' : 'resumen'); } catch (e) { toast('No se pudo cargar: ' + e.message, 5000); }
}

// ---------- PDF ----------
function finInfoPdf(R, B) {
  const y = R.y, T = R.T, m = finMon;
  const sec = [
    { h: `RESUMEN FINANCIERO ${y}`, cols: [['Concepto', 300], ['Monto', 215]], right: [1], filas: [[`Saldo arrastrado de ${y - 1}`, m(T.saldoIni)], [`Cuotas cobradas en ${y}`, m(T.cuotas)], ['Ingresos adicionales', m(T.extra)], ['Total de ingresos', m(T.ingresos)], ['Gastos pagados', m(T.egr)], ['SALDO', m(T.saldoFin)], ...(T.porPagar ? [['Gastos por pagar', m(T.porPagar)], ['Saldo si se pagan todos', m(T.saldoSiPaga)]] : [])] }
  ];
  if (R.partes.length) sec.push({ h: 'DISTRIBUCION DEL SALDO', cols: [['Quien tiene el dinero', 200], ['Monto', 90], ['Nota', 225]], right: [1], filas: R.partes.map(q => [q.quien + (q.resto ? ' (el resto)' : ''), m(q.monto), q.nota]) });
  sec.push({ h: `CUOTAS ${y} POR SECCION${R.cfg ? ' (cuota anual ' + m(R.cfg.cuota) + ')' : ''}`, cols: [['Seccion', 150], ['Jovenes', 70], ['Al corriente', 80], ['Deben', 70], ['Recaudado', 100]], right: [1, 2, 3, 4], filas: R.por.filter(x => x.n).map(x => [x.sec, x.n, x.alDia, x.deben, m(x.recaudado)]) });
  if (R.deben.length) sec.push({ h: `YA LES TOCA PAGAR LA CUOTA ${y} (${R.deben.length})`, cols: [['Joven', 230], ['Seccion', 70], ['Vencio', 70], ['Cobro desde', 70], ['Debe', 70]], right: [4], filas: R.deben.map(r => [r.nombre, r.sec, r.vence, finMesTxt(r.due), m(r.debe)]), pie: 'Total por cobrar ahora: ' + m(R.debenTotal) });
  const prev = [...R.rows.filter(r => r.prevTotal > 0).map(r => [r.nombre, r.sec, r.previos.map(d => `${d.anio}: ${m(d.saldo)}`).join(' / '), m(r.prevTotal), r.obs]), ...R.bajas.filter(b => b.total > 0).map(b => [b.nombre + ' (baja)', b.seccion, b.deudas.map(d => `${d.anio}: ${m(d.saldo)}`).join(' / '), m(b.total), b.nota])];
  if (prev.length) sec.push({ h: 'ADEUDOS DE ANOS ANTERIORES', cols: [['Persona', 180], ['Seccion', 60], ['Anos', 120], ['Debe', 60], ['Nota', 150]], right: [3], filas: prev, pie: 'Total de adeudos anteriores: ' + m(R.prevTotal) });
  if (R.ingresos.length) sec.push({ h: 'INGRESOS ADICIONALES', cols: [['Fecha', 70], ['Concepto', 345], ['Monto', 100]], right: [2], filas: R.ingresos.map(x => [invFecha(x.fecha), x.concepto, m(x.monto)]), pie: 'Total: ' + m(T.extra) });
  if (R.gastos.length) sec.push({ h: 'GASTOS', cols: [['Fecha', 70], ['Concepto', 290], ['Estado', 55], ['Monto', 100]], right: [3], filas: R.gastos.map(g => [invFecha(g.pagado ? g.fechaPago : g.fecha), g.concepto + (g.nota ? ' - ' + g.nota : ''), g.pagado ? 'Pagado' : 'Por pagar', m(g.monto)]), pie: 'Total de gastos pagados: ' + m(T.egr) });
  return { titulo: `FINANZAS DEL GRUPO ${y}`, grupo: CONFIG.GRUPO || '', fecha: 'Al ' + invFecha(B.hoy), intro: 'Cuotas de membresia del grupo, ingresos adicionales y gastos. Solo para administradores.', secciones: sec };
}
async function finPdf(btn) {
  const s = S.fin; btn.disabled = true;
  try {
    const bytes = await PDFGen.buildTablas(finInfoPdf(s.R, s.B));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const a = document.createElement('a'); a.href = url; a.download = `Finanzas ${s.R.y}.pdf`; document.body.appendChild(a); a.click(); a.remove();
    S.finPdfUrl = url;
  } catch (e) { toast('No se pudo generar el PDF: ' + e.message, 4000); }
  btn.disabled = false;
}

// ---------- Eventos ----------
document.addEventListener('click', async e => {
  const root = e.target.closest && e.target.closest('#fin-body'); if (!root || !S.fin) return;
  const s = S.fin, t = sel => e.target.closest(sel); let b;
  if ((b = t('[data-fin-tab]'))) { if (b.dataset.finEst) s.est = b.dataset.finEst; s.tab = b.dataset.finTab; s.form = null; return finDraw(); }
  if (t('#fin-ref')) return viewFinanzas();
  if (t('[data-fin-sync]')) return finSyncMembresia();
  if ((b = t('[data-fin-pdf]'))) return finPdf(b);
  if ((b = t('[data-fin-sec]'))) { s.sec = b.dataset.finSec; return finDraw(); }
  if ((b = t('[data-fin-new]'))) return finAbre(b.dataset.finNew, { cum: b.dataset.cum, ref: b.dataset.ref });
  if (t('#fin-cancel')) { s.form = null; return finFormPinta(); }
  if (t('#fin-ok')) return finEnviarForm();
  if (t('#fin-padd')) { finLeeForm(); s.form.partes.push({ quien: '', monto: '', nota: '' }); return finFormPinta(); }
  if ((b = t('[data-fin-pdel]'))) { finLeeForm(); s.form.partes.splice(Number(b.dataset.finPdel), 1); return finFormPinta(); }
  if ((b = t('[data-fin-alta]'))) {
    const bj = s.R.bajas.find(x => x.cum === b.dataset.finAlta); if (!bj || !confirm(`¿Reactivar a ${bj.nombre}? Volverá a la lista de cuotas si sigue en el directorio.`)) return;
    try { const r = await API.grupoMov('finanzas', 'put', { mov: { id: finNuevoId(), tipo: 'alta', fecha: finHoy(), cum: bj.cum, nombre: bj.nombre } }); toast(r.mov && r.mov.status === 'approved' ? 'Reactivado' : 'Enviado: otro administrador debe validarlo', 3000); await finRecargar(); } catch (er) { toast('No se pudo: ' + er.message, 4000); }
    return;
  }
  if ((b = t('[data-fin-rev]'))) {
    const ok = b.dataset.ok === '1', nota = ok ? '' : (prompt('Motivo de la devolución:') || ''); if (!ok && !nota.trim()) return toast('Escribe el motivo');
    try { await API.grupoMov('finanzas', 'review', { id: b.dataset.finRev, aprobar: ok, nota }); toast(ok ? 'Aprobado' : 'Devuelto'); await finRecargar(); } catch (er) { toast('No se pudo: ' + er.message, 4000); } return;
  }
  if ((b = t('[data-fin-lote]'))) {
    const ok = b.dataset.ok === '1', nota = ok ? '' : (prompt('Motivo de la devolución del lote:') || ''); if (!ok && !nota.trim()) return toast('Escribe el motivo');
    if (ok && !confirm('¿Aprobar TODOS los movimientos de esta carga?')) return;
    try { const r = await API.grupoMov('finanzas', 'reviewLote', { lote: b.dataset.finLote, aprobar: ok, nota }); toast(`${r.n} movimientos ${ok ? 'aprobados' : 'devueltos'}`, 3000); await finRecargar('resumen'); } catch (er) { toast('No se pudo: ' + er.message, 4000); } return;
  }
  if ((b = t('[data-fin-del]'))) { try { await API.grupoMov('finanzas', 'del', { id: b.dataset.finDel }); toast('Retirado'); await finRecargar(); } catch (er) { toast('No se pudo: ' + er.message, 4000); } }
});
document.addEventListener('change', e => {
  const root = e.target.closest && e.target.closest('#fin-body'); if (!root || !S.fin) return;
  const s = S.fin, el = e.target;
  if (el.id === 'fin-anio') { s.anio = Number(el.value); s.form = null; return finDraw(); }
  if (el.id === 'fin-est') { s.est = el.value; return finDraw(); }
  if (el.id === 'fin-file') { const f = el.files && el.files[0]; if (f) finCargaInicial(f); return; }
  if (el.dataset && el.dataset.finAct !== undefined) { const k = el.value, cum = el.dataset.finAct; el.value = ''; if (k) finAbre(k, { cum }); return; }
  if (el.id === 'ff-anio' && s.form && s.form.kind === 'pago') { const r = finRowOf(s.form.ctx.cum), a = Number(el.value), sug = a === s.R.y ? (r.debe || r.falta || '') : ((r.previos.find(d => d.anio === a) || {}).saldo || ''), m = $('#ff-monto'); if (m) m.value = sug; }
});
document.addEventListener('input', e => {
  const root = e.target.closest && e.target.closest('#fin-body'); if (!root || !S.fin) return;
  const s = S.fin, el = e.target;
  if (el.id === 'fin-q') { s.q = el.value; const p = el.selectionStart; finDraw(); const n = $('#fin-q'); if (n) { n.focus(); n.setSelectionRange(p, p); } }
  else if (el.id === 'fin-hq') { s.hq = el.value; const p = el.selectionStart; finDraw(); const n = $('#fin-hq'); if (n) { n.focus(); n.setSelectionRange(p, p); } }
});
