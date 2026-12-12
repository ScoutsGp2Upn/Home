// ---- Pestaña Evaluación: los scouters evalúan cada programa del sábado después de realizarlo ----
// Se evalúa el programa ya VALIDADO (la evaluación es un bloque aparte, no modifica el programa) y cuya fecha ya llegó.
// Por cada bloque: Funcionó Sí (1) · Parcial (0.5) · No (0), o "No se realizó" (no cuenta y se vuelve a sugerir en el próximo programa).
// Total = promedio de los bloques que sí se realizaron; es aprobatoria con más del 60 %. Al cerrarla ya no se puede cambiar el programa ni la evaluación.
const EV_OPC = [['si', 'Sí', '#16a34a'], ['parcial', 'Parcial', '#d97706'], ['no', 'No', '#dc2626'], ['noreal', 'No se realizó', '#64748b']];
const EV_VAL = { si: 1, parcial: 0.5, no: 0 };
const EV_ETQ = { si: 'Funcionó', parcial: 'Funcionó en parte', no: 'No funcionó', noreal: 'No se realizó' };

// Resultado de una evaluación: items = { <id del bloque | 'total'>: { r, n, rep } }, ids = los bloques que se evalúan
function evCalc(items, ids) {
  let sum = 0, n = 0, falta = 0, noreal = 0;
  ids.forEach(id => { const x = (items || {})[id]; if (!x || !x.r) { falta++; return; } if (x.r === 'noreal') noreal++; else { sum += EV_VAL[x.r]; n++; } });
  const pct = n ? Math.round(sum * 100 / n) : null;
  return { pct, aprueba: pct == null ? null : pct > 60, n, noreal, falta };
}
const evIds = r => { const b = (r.data.prog && r.data.prog.bloques) || []; return b.length ? b.map(x => x.id) : ['total']; };
const evCerrada = r => !!(r.eval && r.eval.estado === 'cerrada');
const evMesTxt = m => MESES_LARGO[mesNum(m).m - 1] + ' ' + mesNum(m).y;

async function viewEvaluacion() {
  setHeader(); app().className = 'wide';
  const u = me(), { secs } = sesSecciones(u);
  const sec = secs.includes(S.evalSec) ? S.evalSec : (secs.includes(u.seccion) ? u.seccion : secs[0]);
  S.evalSec = sec;
  const pills = secs.length > 1 ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">${secs.map(x => `<button class="btn ${x === sec ? '' : 'sec'}" data-ev-sec="${x}" style="padding:5px 11px;min-height:0;font-size:12px;border-radius:999px;${x === sec ? `background:${CATALOGO[x].color};border-color:${CATALOGO[x].color};color:#fff;` : ''}">${esc(x)}</button>`).join('')}</div>` : '';
  app().innerHTML = `${scouterTabBar('evaluacion')}${pills}<div id="ev-body"><p class="empty">Cargando los programas de ${esc(sec)}…</p></div>`;
  bindTabBarEvents();
  app().onclick = evClick; app().oninput = app().onchange = evCampo;
  let rs = [], err = '';
  try { rs = await API.secGet(sec); } catch (e) { err = 'No se pudieron leer los programas: ' + e.message; }
  if (S.evalSec !== sec || !$('#ev-body')) return;
  const list = rs.filter(r => r.type === 'sesion' && r.data);
  const ab = S.evalAbierta && list.find(r => r.id === S.evalAbierta);
  const mes = ab && ab.data.fecha ? ab.data.fecha.slice(0, 7) : (S.evalMes && mesNum(S.evalMes) ? S.evalMes : evMesDefault(list));
  S.ev = { sec, err, puede: API.secEscribe(u, sec), list, mes, cuat: cuatIni(mes), abierta: ab ? ab.id : null, borr: null };
  S.evalMes = mes; if (!ab) S.evalAbierta = null;
  drawEvaluacion();
}

function drawEvaluacion() {
  const v = S.ev; if (!v || !$('#ev-body')) return;
  const r = v.abierta && v.list.find(x => x.id === v.abierta);
  if (r) drawEvDetalle(r); else drawEvLista();
}

// Mes con el que abre la lista: el más reciente con programas por evaluar; si no hay, el mes actual
function evMesDefault(list) {
  const hoy = isoLocal(new Date()), x = list.filter(r => r.data.fecha && r.data.fecha <= hoy && sesAsisDe(r).estado === 'validada' && !evCerrada(r)).sort((a, b) => b.data.fecha.localeCompare(a.data.fecha))[0];
  return x ? x.data.fecha.slice(0, 7) : hoy.slice(0, 7);
}
// Programas de un ciclo (cuatrimestre): los de sus 4 meses
const evDelCiclo = (list, ini) => list.filter(r => r.data.fecha && r.data.fecha.slice(0, 7) >= ini && r.data.fecha.slice(0, 7) <= mesMas(ini, 3)).sort((a, b) => a.data.fecha.localeCompare(b.data.fecha));
// Resumen de las evaluaciones cerradas de una lista de programas
function evResumen(progs) {
  const hoy = isoLocal(new Date()), cer = progs.filter(evCerrada), con = cer.filter(r => r.eval.pct != null);
  return { total: progs.length, cerradas: cer.length, prom: con.length ? Math.round(con.reduce((a, r) => a + r.eval.pct, 0) / con.length) : null, aprueban: con.filter(r => r.eval.aprueba).length,
    porEvaluar: progs.filter(r => sesAsisDe(r).estado === 'validada' && (r.data.fecha || '9999') <= hoy && !evCerrada(r)).length, sinValidar: progs.filter(r => sesAsisDe(r).estado !== 'validada').length };
}

function drawEvLista() {
  const v = S.ev, hoy = isoLocal(new Date()), C = CATALOGO[v.sec], ini = v.cuat, fin = mesMas(ini, 3), progs = evDelCiclo(v.list, ini), R = evResumen(progs);
  const pend = sesPendientes(v.list, { id: '', data: { fecha: '9999-12-31', prog: {} } });
  const card = r => {
    const d = r.data, est = sesAsisDe(r).estado, lista = est === 'validada' && d.fecha <= hoy && !evCerrada(r);
    return `<div class="panel" data-ev-open="${esc(r.id)}" style="cursor:pointer;border-left:5px solid ${C.color};margin:6px 0">
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline"><b>${esc(sesFechaTxt(d.fecha))}${d.hora ? ' · ' + esc(d.hora) : ''}</b>
        <span><span class="badge">${esc(d.tipo || 'Reunión')}</span> ${sesEstBadge(r)} ${sesEvBadge(r)}${lista ? ' <span class="badge" style="background:#fef3c7;color:#92400e">por evaluar</span>' : ''}</span></div>
      <div style="font-size:14px;margin-top:2px">${esc(sesTitulo(d) || (d.prog && d.prog.eje) || 'Programa sin enfoque definido')}${d.lugar ? ` <small style="color:var(--mut)">· ${esc(d.lugar)}</small>` : ''}</div></div>`;
  };
  const delMes = v.list.filter(r => r.data.fecha && r.data.fecha.slice(0, 7) === v.mes).sort((a, b) => a.data.fecha.localeCompare(b.data.fecha));
  const meses = delMes.length ? delMes.map(card).join('') : '<p class="empty">Sin programas este mes.</p>';
  $('#ev-body').innerHTML = `
    <div class="panel" style="border-top:5px solid ${C.color}">
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center"><h2 style="margin:0">Evaluación · ${esc(C.nombre)}</h2>
        <span><button class="btn sec" data-ev-mes="-1" style="padding:4px 12px;min-height:0">‹</button> <b id="ev-mes" style="display:inline-block;min-width:150px;text-align:center">${esc(evMesTxt(v.mes))}</b> <button class="btn sec" data-ev-mes="1" style="padding:4px 12px;min-height:0">›</button></span></div>
      <div style="margin-top:4px"><b id="ev-cuat" style="font-size:13px">Ciclo ${esc(periodoCorto(ini, fin))}</b> <small style="color:var(--mut)">· ${delMes.length} programa${delMes.length === 1 ? '' : 's'} este mes</small></div>
      <small style="color:var(--mut)">Después de cada actividad, los scouters evalúan el programa del sábado: qué funcionó y qué no. Cada actividad vale Sí = 1, Parcial = 0.5, No = 0; la evaluación es aprobatoria con más del 60 %. Lo que no se realizó vuelve a sugerirse en el siguiente programa.</small>
      <div style="margin-top:8px;font-size:13px">${R.total} programa${R.total === 1 ? '' : 's'} · <b>${R.cerradas}</b> evaluado${R.cerradas === 1 ? '' : 's'}${R.prom != null ? ` · promedio <b>${R.prom} %</b> (${R.aprueban} de ${R.cerradas} aprobatoria${R.aprueban === 1 ? '' : 's'})` : ''}${R.porEvaluar ? ` · <b style="color:#92400e">${R.porEvaluar} por evaluar</b>` : ''}${R.sinValidar ? ` · ${R.sinValidar} sin validar` : ''}</div>
      ${v.err ? `<div class="hint" style="background:#fee2e2;color:#991b1b;margin-top:8px">⚠ ${esc(v.err)}</div>` : ''}
      ${!v.puede ? '<div class="hint" style="margin-top:8px">👁 Solo lectura: evalúan los scouters de la sección.</div>' : ''}</div>
    ${pend.length ? `<div class="hint" style="background:#fff7ed;border-color:#fdba74;color:#9a3412"><b>↻ Pendientes por reprogramar (${pend.length})</b>: ${pend.map(p => `${p.b.k ? '📌 ' : ''}${esc(p.b.act)} <small>(${esc(sesFechaTxt(p.de.data.fecha))})</small>`).join(' · ')}. Aparecen al armar el siguiente programa.</div>` : ''}
    ${meses}`;
}

function evInicia(r) {
  const v = S.ev, e = r.eval || {};
  v.borr = { id: r.id, items: JSON.parse(JSON.stringify(e.items || {})), obs: e.obs || '' };
}
function drawEvDetalle(r) {
  const v = S.ev, d = r.data, hoy = isoLocal(new Date()), C = CATALOGO[v.sec], est = sesAsisDe(r).estado, cerrada = evCerrada(r);
  if (!v.borr || v.borr.id !== r.id) evInicia(r);
  const P = (d.prog && d.prog.bloques) || [], ids = evIds(r), hrs = P.length ? sesHoras(d) : [];
  const motivo = est !== 'validada' ? `Este programa todavía no está validado (${(SES_EST[est] || SES_EST.borrador)[0]}). Se evalúa cuando los scouters lo validan.`
    : (d.fecha || '9999') > hoy ? 'Este programa se evalúa después de realizarse: su fecha aún no llega.' : !v.puede ? 'Solo los scouters de la sección evalúan.' : '';
  const ed = !cerrada && !motivo, b = v.borr, items = ed ? b.items : (r.eval ? r.eval.items : {});
  const fila = (id, i) => {
    const bl = P.find(x => x.id === id) || { act: sesTitulo(d) || 'Todo el programa', dur: '', resp: '' }, it = items[id] || {};
    return `<div class="panel" style="margin:8px 0;padding:10px;border-left:4px solid ${bl.k ? C.color : '#94a3b8'}">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:baseline"><b style="min-width:90px;color:var(--p);font-size:13px">${P.length ? esc(sesHoraTxt(hrs[i], bl)) : ''}</b><b style="flex:1;min-width:200px">${bl.k ? '📌 ' : ''}${esc(bl.act || '(sin nombre)')}</b>${bl.resp ? `<small style="color:var(--mut)">Resp.: ${esc(bl.resp)}</small>` : ''}</div>
      <div style="margin-top:6px">${EV_OPC.map(([k, l, col]) => `<button type="button" class="btn ${it.r === k ? '' : 'sec'}" data-ev-r="${k}" data-b="${esc(id)}"${ed ? '' : ' disabled'} style="padding:4px 12px;min-height:0;font-size:12px;border-radius:999px;margin:2px 4px 2px 0;${it.r === k ? `background:${col};border-color:${col};color:#fff;` : ''}">${l}</button>`).join('')}</div>
      <textarea rows="1" class="ag" data-una="1" data-ev-n="${esc(id)}" placeholder="Comentario (opcional): qué funcionó, qué cambiarías"${ed ? '' : ' disabled'} style="margin-top:6px">${esc(it.n || '')}</textarea>
      ${it.r === 'noreal' ? `<label style="display:flex;gap:7px;align-items:center;font-size:13px;margin-top:6px"><input type="checkbox" data-ev-rep="${esc(id)}"${it.rep !== false ? ' checked' : ''}${ed ? '' : ' disabled'} style="width:auto"> Volver a sugerirla en el próximo programa${bl.k ? ' (es del ciclo)' : ''}</label>` : ''}</div>`;
  };
  const c = evCalc(items, ids);
  const total = c.pct == null ? `<b>${c.falta ? `Faltan ${c.falta} por evaluar` : 'Ninguna actividad se realizó'}</b>`
    : `<b style="font-size:18px">${c.pct} %</b> <span class="badge" style="background:${c.aprueba ? '#dcfce7' : '#fee2e2'};color:${c.aprueba ? '#166534' : '#991b1b'}">${c.aprueba ? '✓ Aprobatoria' : 'No aprobatoria (se requiere más de 60 %)'}</span>${c.falta ? ` <small style="color:var(--mut)">· faltan ${c.falta} por evaluar</small>` : ''}`;
  $('#ev-body').innerHTML = `
    <div style="margin-bottom:10px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><button class="btn sec" data-ev-back="1" style="padding:7px 13px;min-height:0;font-size:13px">← Volver a la evaluación</button>
      <button class="btn sec" data-ev-prog="1" style="padding:7px 13px;min-height:0;font-size:13px">Ver el programa</button></div>
    <div class="panel" style="border-left:5px solid ${C.color}"><b>${esc(sesFechaTxt(d.fecha))}${d.hora ? ' · ' + esc(d.hora) : ''}</b> <span class="badge">${esc(d.tipo || 'Reunión')}</span> ${sesEstBadge(r)} ${sesEvBadge(r)}
      <div style="font-size:14px;margin-top:2px">${esc(sesTitulo(d) || (d.prog && d.prog.eje) || 'Programa sin enfoque definido')}${d.lugar ? ` <small style="color:var(--mut)">· ${esc(d.lugar)}</small>` : ''}</div>
      ${motivo ? `<div class="hint" style="margin-top:8px">${esc(motivo)}</div>` : ''}
      ${cerrada ? `<div class="hint" style="margin-top:8px;background:#dcfce7;border-color:#86efac;color:#166534">🔒 Evaluación cerrada${r.eval.byEmail ? ' por ' + esc(r.eval.by) : ''} (${consFecha(r.eval.at)}). El programa y su evaluación ya no se pueden modificar.</div>` : ''}</div>
    <div class="panel"><b>¿Funcionó cada actividad?</b> <small style="color:var(--mut)">Sí = 1 · Parcial = 0.5 · No = 0 · “No se realizó” no cuenta (por ejemplo, si llegaron pocos jóvenes) y se vuelve a sugerir.</small>
      ${ids.map(fila).join('')}
      <div id="ev-total" style="margin-top:8px;padding:8px 12px;border-radius:8px;background:#f1f5f9">${total}</div></div>
    <div class="panel"><b>Observaciones generales</b><textarea data-ev-obs="1" rows="3" placeholder="Cómo estuvo el sábado en general, acuerdos…"${ed ? '' : ' disabled'}>${esc(ed ? b.obs : (r.eval ? r.eval.obs : ''))}</textarea>
      ${ed ? '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn sec" data-ev-save="1">💾 Guardar evaluación</button><button class="btn" data-ev-close="1">🔒 Cerrar evaluación</button></div><small style="color:var(--mut)">Puedes guardarla y seguir después. Al cerrarla es definitiva: ya no se podrá cambiar ni el programa ni la evaluación.</small>' : ''}</div>`;
}

function evTotalDom() {
  const v = S.ev, r = v && v.list.find(x => x.id === v.abierta); if (!r || !v.borr || !$('#ev-total')) return;
  const c = evCalc(v.borr.items, evIds(r));
  $('#ev-total').innerHTML = c.pct == null ? `<b>${c.falta ? `Faltan ${c.falta} por evaluar` : 'Ninguna actividad se realizó'}</b>`
    : `<b style="font-size:18px">${c.pct} %</b> <span class="badge" style="background:${c.aprueba ? '#dcfce7' : '#fee2e2'};color:${c.aprueba ? '#166534' : '#991b1b'}">${c.aprueba ? '✓ Aprobatoria' : 'No aprobatoria (se requiere más de 60 %)'}</span>${c.falta ? ` <small style="color:var(--mut)">· faltan ${c.falta} por evaluar</small>` : ''}`;
}
function evCampo(e) {
  const v = S.ev, el = e.target; if (!v || !v.borr) return;
  if (el.dataset.evN !== undefined) { const it = v.borr.items[el.dataset.evN] = v.borr.items[el.dataset.evN] || {}; it.n = el.value; }
  else if (el.dataset.evObs !== undefined) v.borr.obs = el.value;
  else if (el.dataset.evRep !== undefined && e.type === 'change') { const it = v.borr.items[el.dataset.evRep]; if (it) it.rep = el.checked; }
}
async function evGuardar(cerrar) {
  const v = S.ev, r = v && v.list.find(x => x.id === v.abierta), b = v && v.borr; if (!r || !b) return;
  const c = evCalc(b.items, evIds(r));
  if (cerrar) {
    if (c.falta) return toast(`Falta evaluar ${c.falta} actividad${c.falta === 1 ? '' : 'es'} antes de cerrar la evaluación.`, 4000);
    if (!confirm('Al cerrar la evaluación ya no se podrá cambiar ni la evaluación ni el programa. ¿Cerrarla?')) return;
  }
  const y = window.scrollY;
  try {
    const j = await API.sesAccion(v.sec, { id: r.id, accion: cerrar ? 'cerrar' : 'evaluar', eval: { items: b.items, obs: b.obs }, baseUpdated: r.updated });
    sesTomar(r, j.record);
    if (j.conflict) toast('Otro scouter cambió este programa: se cargó su versión. Revísalo y vuelve a intentarlo.', 5000);
    else toast(cerrar ? 'Evaluación cerrada ✓' : 'Evaluación guardada ✓', 3000);
    if (cerrar || j.conflict) v.borr = null;
  } catch (e) { toast(e.message, 5000); }
  drawEvaluacion(); window.scrollTo(0, y);
}
async function evClick(e) {
  const t = x => e.target.closest(x), v = S.ev;
  const sec = t('[data-ev-sec]'); if (sec) { S.evalSec = sec.dataset.evSec; S.evalAbierta = null; return viewEvaluacion(); }
  if (!v || !$('#ev-body')) return;
  const cu = t('[data-ev-mes]'); if (cu) { v.mes = S.evalMes = mesMas(v.mes, Number(cu.dataset.evMes)); v.cuat = cuatIni(v.mes); return drawEvaluacion(); }
  const op = t('[data-ev-open]'); if (op) { v.abierta = S.evalAbierta = op.dataset.evOpen; v.borr = null; window.scrollTo(0, 0); return drawEvaluacion(); }
  if (t('[data-ev-back]')) { v.abierta = S.evalAbierta = null; v.borr = null; window.scrollTo(0, 0); return drawEvaluacion(); }
  if (t('[data-ev-prog]')) { S.sesSec = v.sec; S.sesAbierta = v.abierta; S.sesModo = 'programa'; return viewProgramaSemanal(); }
  const rb = t('[data-ev-r]');
  if (rb && v.borr) {
    const it = v.borr.items[rb.dataset.b] = v.borr.items[rb.dataset.b] || {};
    if (it.r === rb.dataset.evR) delete it.r; else { it.r = rb.dataset.evR; if (it.r === 'noreal') it.rep = it.rep !== false; else delete it.rep; }
    const y = window.scrollY; drawEvaluacion(); window.scrollTo(0, y); return;
  }
  if (t('[data-ev-save]')) return evGuardar(false);
  if (t('[data-ev-close]')) return evGuardar(true);
}
