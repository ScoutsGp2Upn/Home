// ---------------- INFORME MENSUAL (scouters y administración) ----------------
// Un informe por sección y mes: registro 'informe_AAAA-MM' en seccion.json (type 'informe'). Mismo flujo que la Mesa de ciclos:
// borrador -> enviado -> aprobado por mayoría de los scouters de la sección (con un solo scouter se aprueba al enviar). Un informe aprobado se bloquea; se puede reabrir con un motivo.
// Lo que sale solo: actividades realizadas (SOLO sesiones validadas del mes), actividades por realizar (programas del mes siguiente), membresía (jóvenes vigentes, ingresos, bajas, enlaces por edad).
// Lo que captura el scouter: cuotas de patrullas (caja chica, aparte de las cuotas de los jóvenes), insignias entregadas (solo en una fecha en que el joven estuvo presente en una sesión validada), observaciones y quién elabora.
// rec.data = { mes, sec, elabora, obs, caja:{ant, ing:[{c,m}], egr:[{c,m}]}, insignias:[{em, n, ins, insN, c, fecha}], snap }. snap = los números calculados al guardar (así un informe aprobado no cambia después).
const INF_MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const INF_EST = { draft: ['✏️ Borrador', '#e2e8f0', '#475569'], sent: ['📨 En validación', '#fef3c7', '#92400e'], approved: ['✅ Aprobado', '#dcfce7', '#166534'] };
const INF_ENLACE = { Manada: 9, Tropa: 13, Comunidad: 17, Clan: 21 };   // edad base: el enlace es de la base + 0.5 a la base + 0.9 años
const infId = ym => 'informe_' + ym;
const infMesTxt = ym => INF_MESES[Number(ym.slice(5)) - 1] + ' ' + ym.slice(0, 4);
const infMesMas = (ym, n) => { const t = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5)) - 1 + n; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
const infUltimoDia = ym => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0);
const infNum = v => Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')) || 0;
const infValidada = r => !!(r.asis && r.asis.estado === 'validada');
const infFechaCorta = f => f ? new Date(f + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) : '';
// meses que se pueden elegir: de mayo 2026 hasta el mes que sigue al actual (mínimo diciembre 2026)
function infMeses() {
  const hoy = isoLocal(new Date()).slice(0, 7), fin = infMesMas(hoy, 1) > '2026-12' ? infMesMas(hoy, 1) : '2026-12', l = [];
  for (let m = '2026-05'; m <= fin; m = infMesMas(m, 1)) l.push(m);
  return l;
}
const infMesDefault = l => { const h = isoLocal(new Date()), m = h.slice(0, 7), p = Number(h.slice(8)) <= 10 ? infMesMas(m, -1) : m; return l.includes(p) ? p : l[l.length - 1]; };
// Edad en meses cumplidos a una fecha; enlace = edad entre base+0.5 y base+0.9 años (Manada 9.5, Tropa 13.5, Comunidad 17.5, Clan 21.5)
function infEdadMeses(nac, ref) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(nac || ''); if (!m) return null;
  let t = (ref.getFullYear() - Number(m[1])) * 12 + ref.getMonth() + 1 - Number(m[2]); if (ref.getDate() < Number(m[3])) t--;
  return t;
}
const infEsEnlace = (sec, nac, ref) => { const b = INF_ENLACE[sec], t = infEdadMeses(nac, ref); return b != null && t != null && t >= b * 12 + 6 && t < (b + 1) * 12; };
const infEdadTxt = (nac, ref) => { const t = infEdadMeses(nac, ref); return t == null ? '' : (Math.floor(t / 12 * 10) / 10).toFixed(1); };
// Fechas del mes en que el joven (email) estuvo presente en una sesión VALIDADA
const infPresentes = (ses, em, mes) => ses.filter(r => infValidada(r) && (r.data.fecha || '').slice(0, 7) === mes && (r.data.asistencia || {})[String(em || '').toLowerCase()] === 'P').map(r => r.data.fecha).sort();
const infInsOk = (ses, x) => ses.some(r => infValidada(r) && r.data.fecha === x.fecha && (r.data.asistencia || {})[String(x.em || '').toLowerCase()] === 'P');
const infDesc = d => sesTitulo(d) || ((d.prog && d.prog.bloques) || []).map(b => b.act).filter(Boolean).slice(0, 6).join(', ');
const infDataNueva = (sec, mes, u) => ({ mes, sec, elabora: (u && u.nombre) || '', obs: '', caja: { ant: '', ing: [], egr: [] }, cuotas: { ant: '', egr: [] }, insignias: [] });
// Finanzas: dos cuentas que no se mezclan. caja = finanzas de la sección (ingresos y egresos capturados); cuotas = cuotas de los jóvenes (los ingresos salen de las sesiones validadas; solo se capturan sus egresos)
function infNorm(d) { d.caja = d.caja || { ant: '', ing: [], egr: [] }; d.caja.ing = d.caja.ing || []; d.caja.egr = d.caja.egr || []; d.cuotas = d.cuotas || { ant: '', egr: [] }; d.cuotas.egr = d.cuotas.egr || []; d.insignias = d.insignias || []; return d; }
const infLista = (d, k) => k === 'cu_egr' ? d.cuotas.egr : d.caja[k];

// Evaluación de una actividad dentro del informe: la evaluación cerrada del programa; las actividades extraordinarias (salidas, campamentos, servicios…) no llevan programa detallado y se dan por cumplidas con su asistencia validada
const infEvTxt = ev => !ev ? '' : ev.k === 'eval' ? (ev.pct == null ? 'No se realizó' : ev.pct + ' %' + (ev.aprueba ? ' (aprobatoria)' : ' (no aprobatoria)')) : ev.k === 'asis' ? 'Cumplida por asistencia' : 'Sin evaluar';
// Cumplimiento del ciclo oficial que rige el mes: de las actividades del ciclo (etapas, especialidades y aventura), cuántas se realizaron según las evaluaciones cerradas
// de los programas del ciclo hasta este mes; calidad = promedio de esas evaluaciones; entregables = insignias registradas en los informes del ciclo. Se considera cumplido con más del 60 %.
function infCiclo(s) {
  const mes = s.mes, ini = cuatIni(mes), fin = mesMas(ini, 3), per = periodoCorto(ini, fin), d = s.rec.data;
  const of = (s.ofs || []).find(o => { const p = ofPer(o); return p && p.ini <= mes && mes <= p.fin && ((o.data || {}).versiones || []).length; });
  const ins = (s.informes || []).filter(r => r.id !== infId(mes) && r.data && r.id.slice(8) >= ini && r.id.slice(8) < mes).reduce((a, r) => a + ((r.data.insignias || []).length), 0) + (d.insignias || []).length;
  const progs = s.sesiones.filter(r => { const m = (r.data.fecha || '').slice(0, 7); return m >= ini && m <= mes && infValidada(r); }), cer = progs.filter(evCerrada);
  const conPct = cer.filter(r => r.eval.pct != null), prom = conPct.length ? Math.round(conPct.reduce((a, r) => a + r.eval.pct, 0) / conPct.length) : null;
  if (!of) return { hay: false, per, mes, fin, final: mes === fin, ins, prom, evaluados: cer.length };
  const ver = of.data.versiones[of.data.versiones.length - 1], plan = ver.final.filter(x => ['item', 'esp', 'adv'].includes(x.t)), hechas = new Set();
  cer.forEach(r => ((r.data.prog && r.data.prog.bloques) || []).forEach(b => { const it = r.eval.items[b.id]; if (b.k && it && it.r && it.r !== 'noreal') hechas.add(b.k); }));
  const tipo = t => { const l = plan.filter(x => x.t === t); return [l.filter(x => hechas.has(x.k)).length, l.length]; };
  const hecho = plan.filter(x => hechas.has(x.k)).length, pct = plan.length ? Math.round(hecho * 100 / plan.length) : null;
  return { hay: true, per, mes, fin, final: mes === fin, plan: plan.length, hechas: hecho, pct, cumple: pct == null ? null : pct > 60, tipos: { item: tipo('item'), esp: tipo('esp'), adv: tipo('adv') }, ins, prom, evaluados: cer.length, v: ver.v };
}
const infCicloTxt = c => !c ? '' : !c.hay ? `Ciclo ${c.per}: aún no hay un ciclo oficial aprobado para este periodo.`
  : `${c.final ? (c.cumple ? 'Ciclo CUMPLIDO' : 'Ciclo NO cumplido') : 'Avance del ciclo'} ${c.per}: ${c.hechas} de ${c.plan} actividades del ciclo realizadas (${c.pct == null ? '-' : c.pct + ' %'}) - etapas ${c.tipos.item[0]}/${c.tipos.item[1]}, especialidades ${c.tipos.esp[0]}/${c.tipos.esp[1]}, aventura ${c.tipos.adv[0]}/${c.tipos.adv[1]}. Evaluación promedio de los programas: ${c.prom == null ? '-' : c.prom + ' %'}. Insignias entregadas en el ciclo: ${c.ins}.`;

// Calcula lo que sale solo del sistema para el informe abierto (s.rec.data = lo capturado)
function infCalcular(s) {
  const mes = s.mes, sec = s.sec, d = infNorm(s.rec.data), fin = infUltimoDia(mes), isoFin = isoLocal(fin), sig = infMesMas(mes, 1);
  const porFecha = (a, b) => (a.data.fecha || '').localeCompare(b.data.fecha || '');
  const delMes = s.sesiones.filter(r => (r.data.fecha || '').slice(0, 7) === mes), val = delMes.filter(infValidada).sort(porFecha);
  const actividades = val.map(r => { const v = Object.values(r.data.asistencia || {}), pres = v.filter(x => x === 'P').length;
    const ev = evCerrada(r) ? { k: 'eval', pct: r.eval.pct, aprueba: r.eval.aprueba } : (r.data.tipo || 'Reunión') !== 'Reunión' ? { k: 'asis' } : { k: 'pend' };
    return { fecha: r.data.fecha, tipo: r.data.tipo || 'Reunión', desc: infDesc(r.data), lugar: r.data.lugar || '', pres, tot: v.length, pct: v.length ? Math.round(pres * 100 / v.length) : 0, ev }; });
  const evaluadas = actividades.filter(a => a.ev.k === 'eval'), conPct = evaluadas.filter(a => a.ev.pct != null);
  const evs = { evaluadas: evaluadas.length, porAsistencia: actividades.filter(a => a.ev.k === 'asis').length, sinEvaluar: actividades.filter(a => a.ev.k === 'pend').length, prom: conPct.length ? Math.round(conPct.reduce((a, x) => a + x.ev.pct, 0) / conPct.length) : null };
  const conAsis = actividades.filter(a => a.tot), prom = conAsis.length ? Math.round(conAsis.reduce((a, x) => a + x.pct, 0) / conAsis.length) : null;
  const redond1 = n => Math.round(n * 10) / 10, promPers = conAsis.length ? redond1(conAsis.reduce((a, x) => a + x.pres, 0) / conAsis.length) : null, promTot = conAsis.length ? redond1(conAsis.reduce((a, x) => a + x.tot, 0) / conAsis.length) : null;
  const porRealizar = s.sesiones.filter(r => (r.data.fecha || '').slice(0, 7) === sig).sort(porFecha).map(r => ({ fecha: r.data.fecha, hora: r.data.hora || '', tipo: r.data.tipo || 'Reunión', desc: infDesc(r.data), lugar: r.data.lugar || '' }));
  const vig = s.miembros.filter(m => m.rol === 'scout'), inact = s.miembros.filter(m => m.rol === 'inactivo');
  const jovenes = vig.map(m => ({ n: m.nombre, nac: m.fecha_nac || '', edad: infEdadTxt(m.fecha_nac, fin), ven: m.vence || '', enlace: infEsEnlace(sec, m.fecha_nac, fin) })).sort((a, b) => a.n.localeCompare(b.n));
  const ingresos = vig.filter(m => (m.ingreso || '').slice(0, 7) === mes).map(m => ({ n: m.nombre, fecha: m.ingreso })).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const bajasAcum = inact.map(m => m.nombre).sort(), prevB = s.prev && s.prev.data && s.prev.data.snap && s.prev.data.snap.mem && s.prev.data.snap.mem.bajasAcum;
  const bajas = prevB ? bajasAcum.filter(n => !prevB.includes(n)) : bajasAcum;
  const registrados = jovenes.filter(j => j.ven && j.ven >= isoFin).length;
  const cj = d.caja, prevCaja = s.prev && s.prev.data && s.prev.data.snap && s.prev.data.snap.caja, ant = prevCaja ? prevCaja.saldo : infNum(cj.ant);
  const ing = (cj.ing || []).reduce((a, x) => a + infNum(x.m), 0), egr = (cj.egr || []).reduce((a, x) => a + infNum(x.m), 0);
  // cuotas de los jóvenes: ingresos = lo registrado en las sesiones validadas del mes, por concepto
  const cu = d.cuotas, prevCu = s.prev && s.prev.data && s.prev.data.snap && s.prev.data.snap.cuotas, antCu = prevCu ? prevCu.saldo : infNum(cu.ant), det = {};
  val.forEach(r => Object.values(r.data.cuota || {}).forEach(c => { const m = sesMonto(c); if (m > 0) { const k = (c.c === 'Otro' && c.o) ? c.o : (c.c || 'Cuota'); det[k] = (det[k] || 0) + m; } }));
  const ingDet = Object.keys(det).sort().map(c => ({ c, m: det[c] })), ingCu = ingDet.reduce((a, x) => a + x.m, 0), egrCu = (cu.egr || []).reduce((a, x) => a + infNum(x.m), 0);
  const porCat = {}; (d.insignias || []).forEach(x => { porCat[x.c || 'Otras'] = (porCat[x.c || 'Otras'] || 0) + 1; });
  return { actividades, evs, ciclo: infCiclo(s), noValidadas: delMes.length - val.length, prom, promPers, promTot, porRealizar,
    mem: { total: jovenes.length, registrados, sinReg: jovenes.length - registrados, ingresos, bajas, bajasAcum, enlaces: jovenes.filter(j => j.enlace).map(j => ({ n: j.n, edad: j.edad })), jovenes },
    caja: { ant, ing, egr, saldo: ant + ing - egr, antFija: !!prevCaja },
    cuotas: { ant: antCu, ing: ingCu, ingDet, egr: egrCu, saldo: antCu + ingCu - egrCu, antFija: !!prevCu },
    ins: { total: (d.insignias || []).length, porCat } };
}

async function viewInformesMensuales() {
  if (S.inf && S.inf.t) await infPersist();
  setHeader(); app().className = 'wide';
  const u = me(), { secs, isGlobal } = sesSecciones(u), opts = isGlobal ? ['Todas', ...secs] : secs, meses = infMeses();
  const sec = opts.includes(S.infSec) ? S.infSec : (isGlobal ? 'Todas' : (secs.includes(u.seccion) ? u.seccion : secs[0]));
  const mes = meses.includes(S.infMes) ? S.infMes : infMesDefault(meses);
  S.infSec = sec; S.infMes = mes;
  const pill = x => `<button class="btn ${x === sec ? '' : 'sec'}" data-inf-sec="${x}" style="padding:5px 11px;min-height:0;font-size:12px;border-radius:999px;${x === sec && CATALOGO[x] ? `background:${CATALOGO[x].color};border-color:${CATALOGO[x].color};color:#fff;` : ''}">${x === 'Todas' ? '🗂 Consolidado del grupo' : esc(x)}</button>`;
  app().innerHTML = `${scouterTabBar('informes')}
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px">${opts.length > 1 ? opts.map(pill).join('') : ''}
      <span style="margin-left:auto;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn ${S.infAnual ? '' : 'sec'}" data-inf-anual="1" style="padding:6px 12px;min-height:0;font-size:13px">${S.infAnual ? '📋 Ver informe mensual' : '📅 Informe anual'}</button>
      <select id="inf-mes" style="padding:6px 8px;border:1px solid var(--bd);border-radius:8px;width:auto${S.infAnual ? ';display:none' : ''}">${meses.map(m => `<option value="${m}"${m === mes ? ' selected' : ''}>${infMesTxt(m)}</option>`).join('')}</select></span></div>
    <div id="inf-body"><p class="empty">Cargando el informe…</p></div>`;
  bindTabBarEvents();
  app().onclick = infClick; app().oninput = infInput; app().onchange = infChange;
  const lista = sec === 'Todas' ? secs : [sec];
  const cargas = await Promise.all(lista.map(async x => { try { return { sec: x, rs: await API.secGet(x) }; } catch (e) { return { sec: x, rs: [], err: e.message }; } }));
  if (S.infSec !== sec || S.infMes !== mes || !$('#inf-body')) return;
  const err = cargas.map(c => c.err).filter(Boolean).join(' · ');
  if (S.infAnual) { S.infAnio = S.infAnio || infAnioDe(mes); S.inf = { sec, mes, todas: true, anual: true, anio: S.infAnio, err, cargas }; return infDrawAnual(); }
  if (sec === 'Todas') { S.inf = { sec, mes, todas: true, err, cargas }; return infDraw(); }
  const rs = cargas[0].rs, s = { sec, mes, todas: false, puede: API.secEscribe(u, sec), saving: false, t: null, err, dirty: false, miembros: [],
    sesiones: rs.filter(r => r.type === 'sesion'), ofs: rs.filter(r => r.type === 'cicloOficial'), informes: rs.filter(r => r.type === 'informe'), rec: rs.find(r => r.id === infId(mes) && r.type === 'informe') || null,
    prev: rs.filter(r => r.type === 'informe' && r.id < infId(mes)).sort((a, b) => a.id.localeCompare(b.id)).pop() || null };
  if (!s.rec) s.rec = { id: infId(mes), type: 'informe', sec, status: 'draft', updated: 0, local: true, data: infDataNueva(sec, mes, u) };
  try { s.miembros = (await API.scouts()).filter(m => m.rol !== 'scouter' && (m.seccion || '') === sec); }
  catch (e) { s.err = (s.err ? s.err + ' · ' : '') + 'No se pudo leer la lista de integrantes: ' + e.message; }
  if (S.infSec !== sec || S.infMes !== mes || !$('#inf-body')) return;
  S.inf = s; infDraw();
}

// ---- dibujo ----
const INF_T = 'width:100%;border-collapse:collapse;font-size:13px', INF_TH = 'text-align:left;padding:5px 8px;background:#f1f5f9;border-bottom:1px solid var(--bd)', INF_TD = 'padding:5px 8px;border-bottom:1px solid var(--bd);vertical-align:top';
const infKpi = (v, l, col) => `<div class="panel" style="margin:0;text-align:center;padding:10px"><div style="font-size:22px;font-weight:800;color:${col || 'var(--p)'}">${v}</div><div style="font-size:12px;color:var(--mut);font-weight:600">${l}</div></div>`;
const infEstBadge = st => { const e = INF_EST[st] || INF_EST.draft; return `<span class="badge" style="background:${e[1]};color:${e[2]}">${e[0]}</span>`; };

function infDraw() {
  const s = S.inf, body = $('#inf-body'); if (!s || !body) return;
  if (s.anual) return infDrawAnual();
  if (s.todas) return infDrawGrupo();
  const r = s.rec, d = infNorm(r.data), st = r.status, ed = s.puede && st === 'draft', dis = ed ? '' : ' disabled', col = (CATALOGO[s.sec] || {}).color || '#64748b';
  const sn = s.snap = (st === 'draft' || !d.snap) ? infCalcular(s) : d.snap, m = sn.mem, cj = sn.caja, cu = sn.cuotas || { ant: 0, ing: 0, ingDet: [], egr: 0, saldo: 0, antFija: true };
  const filas = k => (infLista(d, k) || []).map((x, i) => `<tr><td style="${INF_TD}"><input type="text" data-inf-caja="${k}" data-i="${i}" data-f="c" value="${esc(x.c || '')}" placeholder="Concepto"${dis}></td>
      <td style="${INF_TD};width:120px"><input type="number" min="0" step="any" data-inf-caja="${k}" data-i="${i}" data-f="m" value="${esc(x.m == null ? '' : x.m)}" placeholder="0" style="width:100%;padding:8px 10px;border:1px solid var(--bd);border-radius:8px"${dis}></td>
      <td style="${INF_TD};width:36px">${ed ? `<button class="btn sec" data-inf-del="${k}" data-i="${i}" style="padding:2px 8px;min-height:0" title="Quitar">✕</button>` : ''}</td></tr>`).join('');
  const bloqueCaja = (k, titulo) => `<div style="flex:1;min-width:260px"><b style="font-size:13px">${titulo}</b><table style="${INF_T}">${filas(k)}</table>${ed ? `<button class="btn sec" data-inf-add="${k}" style="padding:4px 10px;min-height:0;font-size:12px;margin-top:4px">＋ Agregar</button>` : ''}</div>`;
  // insignias
  const insRows = (d.insignias || []).map((x, i) => { const ok = infInsOk(s.sesiones, x);
    return `<tr><td style="${INF_TD}">${esc(x.n)}</td><td style="${INF_TD}">${esc(x.insN)} <small style="color:var(--mut)">· ${esc(x.c || '')}</small></td><td style="${INF_TD}">${esc(sesFechaTxt(x.fecha))}${!ok && st === 'draft' ? ' <span title="El joven no tiene asistencia validada ese día" style="color:#b91c1c">⚠ sin asistencia validada</span>' : ''}</td>
      <td style="${INF_TD};width:36px">${ed ? `<button class="btn sec" data-inf-insdel="${i}" style="padding:2px 8px;min-height:0" title="Quitar">✕</button>` : ''}</td></tr>`; }).join('');
  const conAsis = s.miembros.filter(x => x.rol === 'scout' && x.email && infPresentes(s.sesiones, x.email, s.mes).length).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const catalogo = insigniasDe(s.sec).filter(i => !i.tramite), grupos = INS_CATS.map(c => [c, catalogo.filter(i => i.c === c)]).filter(g => g[1].length);
  const formIns = ed ? `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:flex-end;margin-top:8px;padding:8px;background:#f8fafc;border-radius:8px">
      <div style="flex:1;min-width:150px"><label class="lbl" style="font-size:12px">Joven</label><select id="inf-i-em">${conAsis.length ? '' : '<option value="">(nadie con asistencia validada este mes)</option>'}${conAsis.map(x => `<option value="${esc(x.email)}">${esc(x.nombre)}</option>`).join('')}</select></div>
      <div style="flex:2;min-width:200px"><label class="lbl" style="font-size:12px">Insignia</label><select id="inf-i-ins">${grupos.map(([c, l]) => `<optgroup label="${esc(c)}">${l.map(i => `<option value="${esc(i.id)}">${esc(i.n)}</option>`).join('')}</optgroup>`).join('')}</select></div>
      <div style="flex:1;min-width:150px"><label class="lbl" style="font-size:12px">Fecha (día en que estuvo presente)</label><select id="inf-i-f">${conAsis.length ? infFechasOpts(s, conAsis[0].email) : ''}</select></div>
      <button class="btn" data-inf-insadd="1" style="padding:7px 12px"${conAsis.length ? '' : ' disabled'}>＋ Registrar</button></div>` : '';
  const catTxt = Object.keys(sn.ins.porCat).map(c => `${esc(c)}: <b>${sn.ins.porCat[c]}</b>`).join(' · ');
  body.innerHTML = `
    <div class="panel" style="border-top:5px solid ${col}"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center">
      <div><h2 style="margin:0">Informe mensual · ${esc(s.sec)} · ${infMesTxt(s.mes)}</h2><small style="color:var(--mut)">${esc(CONFIG.GRUPO || '')}</small></div>
      <div>${infEstBadge(st)} <span id="inf-estado" style="font-size:12px;color:var(--mut)"></span></div></div>
      ${s.err ? `<div class="hint" style="background:#fee2e2;color:#991b1b;margin-top:8px">⚠ ${esc(s.err)}</div>` : ''}
      ${r.cambios && st === 'draft' ? `<div class="hint" style="background:#fef3c7;color:#92400e;margin-top:8px">🔁 <b>${esc(r.cambios.by)}</b> pidió cambios: ${esc(r.cambios.comment)}</div>` : ''}
      ${r.reabierto && st === 'draft' ? `<div class="hint" style="background:#fef3c7;color:#92400e;margin-top:8px">🔓 <b>${esc(r.reabierto.by)}</b> reabrió el informe: ${esc(r.reabierto.comment)}</div>` : ''}
      <div id="inf-validacion" style="margin-top:8px">${infValidacionHtml(s)}</div></div>

    <div class="panel"><h3 style="margin-top:0">1. Actividades realizadas</h3>
      ${sn.actividades.length ? `<table style="${INF_T}"><tr><th style="${INF_TH}">Fecha</th><th style="${INF_TH}">Tipo</th><th style="${INF_TH}">Asistencia</th><th style="${INF_TH}">Evaluación</th><th style="${INF_TH}">Descripción</th></tr>
        ${sn.actividades.map(a => `<tr><td style="${INF_TD}">${esc(infFechaCorta(a.fecha))}</td><td style="${INF_TD}">${esc(a.tipo)}</td><td style="${INF_TD}">${a.tot ? `${a.pres} de ${a.tot} (${a.pct}%)` : '—'}</td><td style="${INF_TD};color:${a.ev && a.ev.k === 'pend' ? '#b45309' : a.ev && a.ev.k === 'eval' && a.ev.aprueba === false ? '#b91c1c' : 'inherit'}">${esc(infEvTxt(a.ev))}</td><td style="${INF_TD}">${esc(a.desc)}${a.lugar ? ` <small style="color:var(--mut)">· ${esc(a.lugar)}</small>` : ''}</td></tr>`).join('')}</table>
        <div style="margin-top:6px">Asistencia promedio: <b>${sn.prom == null ? '—' : sn.prom + '%'}</b>${sn.promPers != null ? ` (<b>${sn.promPers}</b> de ${sn.promTot} personas por actividad)` : ''} · ${sn.actividades.length} actividad${sn.actividades.length === 1 ? '' : 'es'}
          · Evaluación promedio: <b>${sn.evs && sn.evs.prom != null ? sn.evs.prom + '%' : '—'}</b> (${sn.evs ? sn.evs.evaluadas : 0} evaluada${sn.evs && sn.evs.evaluadas === 1 ? '' : 's'}${sn.evs && sn.evs.porAsistencia ? `, ${sn.evs.porAsistencia} extraordinaria${sn.evs.porAsistencia === 1 ? '' : 's'} por asistencia` : ''}${sn.evs && sn.evs.sinEvaluar ? `, <span style="color:#b45309">${sn.evs.sinEvaluar} sin evaluar</span>` : ''})</div>` : '<p class="empty" style="margin:4px 0">No hay programas validados en este mes.</p>'}
      ${sn.ciclo ? `<div id="inf-ciclo" style="margin-top:8px;padding:8px 12px;border-radius:8px;background:${sn.ciclo.hay ? (sn.ciclo.pct != null && sn.ciclo.cumple ? '#f0fdf4' : '#fffbeb') : '#f1f5f9'};font-size:13px">${esc(infCicloTxt(sn.ciclo))}</div>` : ''}
      ${sn.noValidadas && st === 'draft' ? `<div class="hint" style="background:#fef3c7;color:#92400e;margin-top:6px">⚠ ${sn.noValidadas} programa${sn.noValidadas > 1 ? 's' : ''} de este mes aún no ${sn.noValidadas > 1 ? 'están validados' : 'está validado'} y no se cuenta${sn.noValidadas > 1 ? 'n' : ''} en el informe. Se validan en la pestaña Programa Semanal.</div>` : ''}</div>

    <div class="panel"><h3 style="margin-top:0">2. Actividades por realizar (${infMesTxt(infMesMas(s.mes, 1))})</h3>
      ${sn.porRealizar.length ? `<table style="${INF_T}">${sn.porRealizar.map(a => `<tr><td style="${INF_TD};width:90px">${esc(infFechaCorta(a.fecha))}${a.hora ? ' · ' + esc(a.hora) : ''}</td><td style="${INF_TD};width:100px">${esc(a.tipo)}</td><td style="${INF_TD}">${esc(a.desc || 'Programa por definir')}${a.lugar ? ` <small style="color:var(--mut)">· ${esc(a.lugar)}</small>` : ''}</td></tr>`).join('')}</table>` : '<p class="empty" style="margin:4px 0">Aún no hay programas del mes siguiente.</p>'}</div>

    <div class="panel"><h3 style="margin-top:0">3. Membresía</h3>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px">${infKpi(m.total, 'Jóvenes vigentes')}${infKpi(m.registrados, 'Registrados', '#15803d')}${infKpi(m.sinReg, 'Sin registro vigente', '#b45309')}${infKpi(m.ingresos.length, 'Ingresos', '#0369a1')}${infKpi(m.bajas.length, 'Bajas', '#b91c1c')}${infKpi(m.enlaces.length, 'Enlaces', '#7c3aed')}</div>
      ${m.ingresos.length ? `<div style="margin-top:6px"><b>Ingresos:</b> ${esc(m.ingresos.map(x => x.n + ' (' + infFechaCorta(x.fecha) + ')').join(', '))}</div>` : ''}
      ${m.bajas.length ? `<div style="margin-top:4px"><b>Bajas:</b> ${esc(m.bajas.join(', '))}${s.prev ? '' : ' <small style="color:var(--mut)">(acumuladas: es el primer informe)</small>'}</div>` : ''}
      ${m.enlaces.length ? `<div style="margin-top:4px"><b>En etapa de enlace:</b> ${esc(m.enlaces.map(x => x.n + ' (' + x.edad + ' años)').join(', '))}</div>` : ''}
      <details style="margin-top:8px"><summary style="cursor:pointer;font-size:13px">Listado de jóvenes (${m.total})</summary><table style="${INF_T};margin-top:6px"><tr><th style="${INF_TH}">Nombre</th><th style="${INF_TH}">Nacimiento</th><th style="${INF_TH}">Edad</th><th style="${INF_TH}">Vence membresía</th></tr>
        ${m.jovenes.map(j => `<tr><td style="${INF_TD}">${esc(j.n)}${j.enlace ? ' <span class="badge" style="background:#ede9fe;color:#5b21b6">enlace</span>' : ''}</td><td style="${INF_TD}">${esc(j.nac || '—')}</td><td style="${INF_TD}">${esc(j.edad || '—')}</td><td style="${INF_TD}">${esc(j.ven || '—')}</td></tr>`).join('')}</table></details></div>

    <div class="panel"><h3 style="margin-top:0">4. Finanzas</h3>
      <small style="color:var(--mut)">Dos cuentas separadas que no se mezclan: las cuotas de los jóvenes (sus ingresos salen solos de las sesiones validadas del mes) y las finanzas de la sección.</small>
      <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:8px">
        <div style="flex:1;min-width:300px;border:1px solid var(--bd);border-radius:10px;padding:10px"><b>Cuotas de los jóvenes</b>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:8px 0"><b style="font-size:13px">Saldo anterior:</b> ${cu.antFija ? `<span>${dinero(cu.ant)}</span> <small style="color:var(--mut)">(saldo del informe anterior)</small>` : `<input type="number" step="any" data-inf-caja="cu_ant" value="${esc(d.cuotas.ant == null ? '' : d.cuotas.ant)}" placeholder="0" style="width:130px;padding:8px 10px;border:1px solid var(--bd);border-radius:8px"${dis}>`}</div>
          <b style="font-size:13px">Ingresos <small style="font-weight:400;color:var(--mut)">(de las sesiones validadas)</small></b>
          ${(cu.ingDet || []).length ? `<table style="${INF_T}" id="inf-cu-ing">${cu.ingDet.map(x => `<tr><td style="${INF_TD}">${esc(x.c)}</td><td style="${INF_TD};width:120px;text-align:right">${dinero(x.m)}</td></tr>`).join('')}</table>` : '<p class="empty" style="margin:4px 0">Sin cuotas registradas en las sesiones validadas del mes.</p>'}
          ${bloqueCaja('cu_egr', 'Egresos')}
          <div id="inf-cu-tot" style="margin-top:8px">${infCajaTotHtml(cu)}</div></div>
        <div style="flex:1;min-width:300px;border:1px solid var(--bd);border-radius:10px;padding:10px"><b>Finanzas de la sección</b>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:8px 0"><b style="font-size:13px">Saldo anterior:</b> ${cj.antFija ? `<span>${dinero(cj.ant)}</span> <small style="color:var(--mut)">(saldo del informe anterior)</small>` : `<input type="number" step="any" data-inf-caja="ant" value="${esc(d.caja.ant == null ? '' : d.caja.ant)}" placeholder="0" style="width:130px;padding:8px 10px;border:1px solid var(--bd);border-radius:8px"${dis}>`}</div>
          ${bloqueCaja('ing', 'Ingresos')}
          ${bloqueCaja('egr', 'Egresos')}
          <div id="inf-caja-tot" style="margin-top:8px">${infCajaTotHtml(cj)}</div></div></div></div>

    <div class="panel"><h3 style="margin-top:0">5. Progresiones e insignias entregadas</h3>
      ${(d.insignias || []).length ? `<table style="${INF_T}"><tr><th style="${INF_TH}">Joven</th><th style="${INF_TH}">Insignia</th><th style="${INF_TH}">Fecha</th><th style="${INF_TH}"></th></tr>${insRows}</table><div style="margin-top:6px">Total: <b>${sn.ins.total}</b>${catTxt ? ' · ' + catTxt : ''}</div>` : '<p class="empty" style="margin:4px 0">No se registraron insignias este mes.</p>'}
      ${formIns}
      ${ed ? '<small style="color:var(--mut)">Solo se puede elegir un día en que el joven estuvo presente en un programa validado. Obsidiana y Jade se tramitan y no se registran aquí.</small>' : ''}</div>

    <div class="panel"><h3 style="margin-top:0">6. Observaciones</h3>
      <textarea data-inf="obs" rows="4" placeholder="Acuerdos del consejo, felicitaciones, incidencias del mes…"${dis}>${esc(d.obs || '')}</textarea>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px"><div style="flex:1;min-width:220px"><label class="lbl" style="font-size:12px">Elaborado por (jefe de sección)</label><input type="text" data-inf="elabora" value="${esc(d.elabora || '')}"${dis}></div></div></div>

    <div class="panel" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="btn" data-inf-pdf="1">📄 Descargar PDF del informe</button><small style="color:var(--mut)">El PDF lleva los datos tal como están ahora.</small></div>`;
  infEstado();
}
const infCajaTotHtml = cj => `Ingresos: <b>${dinero(cj.ing)}</b> · Egresos: <b>${dinero(cj.egr)}</b> · Saldo actual: <b style="color:${cj.saldo < 0 ? '#b91c1c' : '#166534'}">${dinero(cj.saldo)}</b>`;
const infFechasOpts = (s, em) => infPresentes(s.sesiones, em, s.mes).map(f => `<option value="${f}">${esc(sesFechaTxt(f))}</option>`).join('');

// Estado de la validación y botones según quién mira
function infValidacionHtml(s) {
  const r = s.rec, st = r.status, u = me(), esMio = r.sentByEmail === u.email, btn = (a, t, sec) => `<button class="btn ${sec ? 'sec' : ''}" data-inf-act="${a}" style="padding:6px 12px;min-height:0;font-size:13px">${t}</button> `;
  if (st === 'sent') {
    const rv = r.review || { req: [], votos: {} }, ya = rv.req.filter(q => rv.votos[q.email]).map(q => q.nombre), faltan = rv.req.filter(q => !rv.votos[q.email]), yaVote = !!rv.votos[u.email];
    return `<div style="font-size:13px">📨 Enviado el ${consFecha(r.sentAt)} por <b>${esc(r.sentBy || r.by)}</b>.${ya.length ? ` Ya aprobaron: <b>${esc(ya.join(', '))}</b>.` : ''} Aprobaciones: <b>${1 + ya.length} de ${rv.need || rv.req.length + 1}</b> necesarias${rv.n > 2 ? ` (mayoría de ${rv.n} scouters)` : ''}. Pueden aprobar: <b>${esc(faltan.map(q => q.nombre).join(', ') || '—')}</b>.</div>
      ${s.puede ? `<div style="margin-top:6px">${esMio ? btn('retirar', '↩ Retirar el envío', true) : yaVote ? '<small>Ya aprobaste este informe.</small>' : btn('aprobar', '✅ Aprobar') + btn('cambios', '🔁 Pedir cambios', true)}</div>` : ''}`;
  }
  if (st === 'approved') return `<div style="font-size:13px">✅ Aprobado el ${consFecha(r.approvedAt)}. Elaboró y envió: <b>${esc(r.sentBy || r.by)}</b>${(r.aprobo || []).length > 1 ? ` · aprobaron: ${esc(r.aprobo.slice(1).join(', '))}` : ''}.</div>${s.puede ? `<div style="margin-top:6px">${btn('reabrir', '🔓 Reabrir para corregir', true)}</div>` : ''}`;
  if (r.local || !r.updated) return s.puede ? `<div style="font-size:13px">Aún no se ha guardado. Captura lo que falte y envíalo a validar.</div><div style="margin-top:6px">${btn('enviar', '📨 Enviar a validar')}</div>` : '<div style="font-size:13px;color:var(--mut)">Todavía no hay informe de esta sección y mes. Lo que ves se calcula en este momento.</div>';
  return s.puede ? `<div style="font-size:13px">Borrador guardado por ${esc(r.by)} (${consFecha(r.updated)}). Los demás scouters lo validan cuando lo envíes.</div><div style="margin-top:6px">${btn('enviar', '📨 Enviar a validar')}</div>` : '<div style="font-size:13px;color:var(--mut)">Borrador (solo lectura).</div>';
}
function infEstado() {
  const el = $('#inf-estado'), s = S.inf; if (!el || !s || s.todas) return;
  const r = s.rec;
  el.textContent = s.saving ? 'Guardando…' : s.err ? '' : !s.puede ? '👁 Solo lectura' : r.status !== 'draft' ? '🔒 Bloqueado' : (r.updated && !s.dirty ? 'Guardado ✓ ' + consFecha(r.updated) : s.dirty ? 'Sin guardar…' : '');
}

// Consolidado del grupo (administración): lo aprobado de cada sección; el resto se muestra con su estado
function infDrawGrupo() {
  const s = S.inf, body = $('#inf-body'), tot = { ses: 0, pres: 0, tots: 0, mem: 0, ing: 0, baj: 0, enl: 0, caja: 0, cu: 0, ins: 0, ok: 0 };
  const fila = c => {
    const r = c.rs.find(x => x.type === 'informe' && x.id === infId(s.mes)), st = r ? r.status : null, sn = r && r.data && r.data.snap, col = (CATALOGO[c.sec] || {}).color || '#64748b';
    const aprob = st === 'approved' && sn;
    if (aprob) { tot.ok++; tot.ses += sn.actividades.length; sn.actividades.forEach(a => { tot.pres += a.pres; tot.tots += a.tot; }); tot.mem += sn.mem.total; tot.ing += sn.mem.ingresos.length; tot.baj += sn.mem.bajas.length; tot.enl += sn.mem.enlaces.length; tot.caja += sn.caja.saldo; tot.cu += (sn.cuotas ? sn.cuotas.saldo : 0); tot.ins += sn.ins.total; }
    return `<tr data-inf-sec="${esc(c.sec)}" style="cursor:pointer"><td style="${INF_TD};border-left:5px solid ${col}"><b>${esc(c.sec)}</b></td><td style="${INF_TD}">${r ? infEstBadge(st) : '<span class="badge">Sin informe</span>'}</td>
      ${aprob ? `<td style="${INF_TD}">${sn.actividades.length}</td><td style="${INF_TD}">${sn.prom == null ? '—' : sn.prom + '%'}</td><td style="${INF_TD}">${sn.mem.total}</td><td style="${INF_TD}">${sn.mem.ingresos.length}</td><td style="${INF_TD}">${sn.mem.bajas.length}</td><td style="${INF_TD}">${sn.mem.enlaces.length}</td><td style="${INF_TD}">${sn.cuotas ? dinero(sn.cuotas.saldo) : '—'}</td><td style="${INF_TD}">${dinero(sn.caja.saldo)}</td><td style="${INF_TD}">${sn.ins.total}</td>`
        : `<td style="${INF_TD};color:var(--mut)" colspan="9">${r ? 'Todavía no está aprobado: no se cuenta en el consolidado.' : 'La sección aún no ha elaborado su informe.'}</td>`}</tr>`;
  };
  const filas = s.cargas.map(fila).join('');
  body.innerHTML = `<div class="panel"><h2 style="margin:0">Consolidado del grupo · ${infMesTxt(s.mes)}</h2><small style="color:var(--mut)">Solo cuentan los informes aprobados por los scouters de cada sección. Toca una sección para ver su informe (solo lectura).</small>
    ${s.err ? `<div class="hint" style="background:#fee2e2;color:#991b1b;margin-top:8px">⚠ ${esc(s.err)}</div>` : ''}
    <div style="overflow-x:auto;margin-top:8px"><table style="${INF_T}"><tr><th style="${INF_TH}">Sección</th><th style="${INF_TH}">Estado</th><th style="${INF_TH}">Actividades</th><th style="${INF_TH}">Asistencia</th><th style="${INF_TH}">Jóvenes</th><th style="${INF_TH}">Ingresos</th><th style="${INF_TH}">Bajas</th><th style="${INF_TH}">Enlaces</th><th style="${INF_TH}">Cuotas jóvenes (saldo)</th><th style="${INF_TH}">Finanzas sección (saldo)</th><th style="${INF_TH}">Insignias</th></tr>
      ${filas}
      <tr id="inf-total" style="font-weight:700;background:#f8fafc"><td style="${INF_TD}" colspan="2">Total del grupo (${tot.ok} de ${s.cargas.length} aprobados)</td><td style="${INF_TD}">${tot.ses}</td><td style="${INF_TD}">${tot.tots ? Math.round(tot.pres * 100 / tot.tots) + '%' : '—'}</td><td style="${INF_TD}">${tot.mem}</td><td style="${INF_TD}">${tot.ing}</td><td style="${INF_TD}">${tot.baj}</td><td style="${INF_TD}">${tot.enl}</td><td style="${INF_TD}">${dinero(tot.cu)}</td><td style="${INF_TD}">${dinero(tot.caja)}</td><td style="${INF_TD}">${tot.ins}</td></tr></table></div></div>`;
}

// ---- edición ----
function infGuardar() { const s = S.inf; s.dirty = true; clearTimeout(s.t); s.t = setTimeout(() => { s.t = null; infPersist(); }, 700); infEstado(); }
async function infPersist() {
  const s = S.inf; if (!s || s.todas || !s.puede) return true;
  if (s.t) { clearTimeout(s.t); s.t = null; }
  const r = s.rec; if (r.status !== 'draft' || (!s.dirty && r.updated)) return true;
  while (s.saving) await new Promise(res => setTimeout(res, 80));
  s.saving = true; infEstado();
  try {
    r.data.snap = infCalcular(s);
    const j = await API.secPut(s.sec, { id: r.id, type: 'informe', data: r.data, baseUpdated: r.updated || 0 }, CID);
    if (j.conflict) { s.rec = j.record; s.err = ''; s.dirty = false; s.saving = false; toast('Otro scouter cambió este informe: se cargó su versión.', 4500); infDraw(); return false; }
    s.rec = j.record; s.err = ''; s.dirty = false;
  } catch (e) { s.err = 'No se pudo guardar: ' + e.message; }
  s.saving = false; infEstado();
  return !s.err;
}
function infInput(e) {
  const s = S.inf, el = e.target; if (!s || s.todas || !$('#inf-body') || !s.puede || s.rec.status !== 'draft') return;
  const d = s.rec.data;
  if (el.dataset.inf) { d[el.dataset.inf] = el.value; return infGuardar(); }
  if (el.dataset.infCaja) {
    infNorm(d);
    if (el.dataset.infCaja === 'ant') d.caja.ant = el.value;
    else if (el.dataset.infCaja === 'cu_ant') d.cuotas.ant = el.value;
    else { const x = infLista(d, el.dataset.infCaja)[Number(el.dataset.i)]; if (!x) return; x[el.dataset.f] = el.value; }
    const cal = infCalcular(s), t = $('#inf-caja-tot'), t2 = $('#inf-cu-tot'); if (t) t.innerHTML = infCajaTotHtml(cal.caja); if (t2) t2.innerHTML = infCajaTotHtml(cal.cuotas);
    infGuardar();
  }
}
function infChange(e) {
  const s = S.inf, el = e.target; if (!$('#inf-body') || !el) return;
  if (el.id === 'inf-mes') { S.infMes = el.value; return viewInformesMensuales(); }
  if (el.id === 'inf-i-em' && s && !s.todas) { const f = $('#inf-i-f'); if (f) f.innerHTML = infFechasOpts(s, el.value); }
}
async function infClick(e) {
  const t = sel => e.target.closest(sel);
  if (!$('#inf-body')) return;
  let b;
  if ((b = t('[data-inf-sec]'))) { S.infSec = b.dataset.infSec; return viewInformesMensuales(); }
  if ((b = t('[data-inf-anual]'))) { S.infAnual = !S.infAnual; if (S.infAnual) S.infAnio = infAnioDe(S.infMes); return viewInformesMensuales(); }
  if ((b = t('[data-inf-anio]'))) { S.infAnio = Math.max(2026, Math.min(infAnioDe(isoLocal(new Date())) + 1, S.infAnio + Number(b.dataset.infAnio))); return viewInformesMensuales(); }
  if ((b = t('[data-inf-apdf]'))) return infAnualPdf(b);
  const s = S.inf; if (!s || s.todas) return;
  const d = s.rec.data, ed = s.puede && s.rec.status === 'draft';
  if ((b = t('[data-inf-act]'))) return infAccion(b.dataset.infAct);
  if ((b = t('[data-inf-pdf]'))) return infPdf(b);
  if (!ed) return;
  if ((b = t('[data-inf-add]'))) { infLista(d, b.dataset.infAdd).push({ c: '', m: '' }); infGuardar(); return infDraw(); }
  if ((b = t('[data-inf-del]'))) { infLista(d, b.dataset.infDel).splice(Number(b.dataset.i), 1); infGuardar(); return infDraw(); }
  if ((b = t('[data-inf-insdel]'))) { d.insignias.splice(Number(b.dataset.infInsdel), 1); infGuardar(); return infDraw(); }
  if ((b = t('[data-inf-insadd]'))) {
    const em = $('#inf-i-em').value, id = $('#inf-i-ins').value, fecha = $('#inf-i-f').value, ins = INSIGNIAS.find(i => i.id === id), jov = s.miembros.find(x => (x.email || '').toLowerCase() === em.toLowerCase());
    if (!em || !ins || !fecha || !jov) return toast('Elige el joven, la insignia y la fecha');
    if (d.insignias.some(x => x.em === em.toLowerCase() && x.ins === id)) return toast('Esa insignia ya está registrada para ese joven');
    d.insignias.push({ em: em.toLowerCase(), n: jov.nombre, ins: id, insN: ins.n, c: ins.c, fecha });
    d.insignias.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.n.localeCompare(b.n));
    infGuardar(); return infDraw();
  }
}
// Enviar a validar, retirar, aprobar, pedir cambios y reabrir
async function infAccion(accion) {
  const s = S.inf, r = s.rec, d = r.data; if (!s.puede) return;
  try {
    let j;
    if (accion === 'enviar') {
      if (!String(d.elabora || '').trim()) return toast('Escribe quién elabora el informe');
      const mal = (d.insignias || []).filter(x => !infInsOk(s.sesiones, x));
      if (mal.length) return toast(`${mal[0].n} no tiene asistencia validada el ${mal[0].fecha}: corrige o quita esa insignia`, 5000);
      s.dirty = true;
      if (!await infPersist()) return;
      j = await API.secPut(s.sec, { id: r.id, type: 'informe', data: s.rec.data, status: 'sent', baseUpdated: s.rec.updated || 0 }, CID);
    } else if (accion === 'retirar') {
      j = await API.secPut(s.sec, { id: r.id, type: 'informe', data: r.data, status: 'draft', baseUpdated: r.updated || 0 }, CID);
    } else {
      let comment = '';
      if (accion === 'cambios') { comment = (window.prompt('¿Qué cambios pides?') || '').trim(); if (!comment) return; }
      if (accion === 'reabrir') { comment = (window.prompt('Motivo para reabrir el informe aprobado:') || '').trim(); if (!comment) return; }
      j = await API.secReview(s.sec, { id: r.id, vote: accion === 'aprobar' ? 'approve' : accion === 'cambios' ? 'changes' : 'reopen', comment, baseUpdated: r.updated || 0 });
    }
    if (j.conflict) { s.rec = j.record; toast('Otro scouter cambió este informe: se cargó su versión.', 4500); return infDraw(); }
    s.rec = j.record; s.err = ''; s.dirty = false; infDraw();
    toast(accion === 'enviar' ? (j.record.status === 'approved' ? 'Informe aprobado ✓' : 'Informe enviado a validar ✓') : accion === 'aprobar' ? (j.record.status === 'approved' ? 'Informe aprobado ✓' : 'Aprobación registrada ✓') : 'Listo ✓', 3000);
  } catch (err) { s.err = err.message; toast('No se pudo: ' + err.message, 5000); infDraw(); }
}

// ---- PDF ----
function infPdfInfo(s) {
  const r = s.rec, d = r.data, sn = (r.status !== 'draft' && d.snap) ? d.snap : infCalcular(s);
  const snap = { ...sn, actividades: (sn.actividades || []).map(a => ({ ...a, evTxt: infEvTxt(a.ev) })), evLinea: sn.evs ? `Evaluación promedio: ${sn.evs.prom == null ? '-' : sn.evs.prom + '%'}   |   Evaluadas: ${sn.evs.evaluadas}   |   Extraordinarias por asistencia: ${sn.evs.porAsistencia}   |   Sin evaluar: ${sn.evs.sinEvaluar}` : '', cicloLinea: infCicloTxt(sn.ciclo) };
  return { titulo: 'INFORME MENSUAL', grupo: CONFIG.GRUPO || '', seccion: s.sec, color: (CATALOGO[s.sec] || {}).color, mes: infMesTxt(s.mes), mesSig: infMesTxt(infMesMas(s.mes, 1)),
    estado: (INF_EST[r.status] || INF_EST.draft)[0].replace(/^\S+\s/, ''), elabora: d.elabora || '', obs: d.obs || '', snap, caja: infNorm(d).caja, cuotas: d.cuotas, insignias: d.insignias || [],
    aprobo: r.status === 'approved' ? r.aprobo || [] : [] };
}
async function infPdf(btn) {
  const s = S.inf; if (!s || s.todas) return;
  const txt0 = btn.textContent; btn.disabled = true; btn.textContent = 'Generando…';
  try {
    if (s.puede && s.rec.status === 'draft') await infPersist();
    const bytes = await PDFGen.buildInforme(infPdfInfo(s));
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const a = document.createElement('a'); a.href = url; a.download = `Informe mensual ${s.sec} ${s.mes}.pdf`; document.body.appendChild(a); a.click(); a.remove();
    S.infPdfUrl = url;
  } catch (e) { alert('No se pudo generar el PDF:\n' + e.message); }
  finally { btn.disabled = false; btn.textContent = txt0; }
}

// ---------------- INFORME ANUAL (para padres de familia: sin nombres de jóvenes) ----------------
// Se arma solo con los informes mensuales APROBADOS del año (snap): lo pendiente o sin aprobar no cuenta. Por sección, o del grupo completo (administración).
const infAnioDe = ym => Number(String(ym).slice(0, 4));
const INF_FUERA = ['Salida', 'Campamento'];
function infAnualCalc(cargas, anio) {
  const pre = String(anio), hoy = isoLocal(new Date()), mesHoy = hoy.slice(0, 7), anioHoy = infAnioDe(hoy);
  const mIni = anio === 2026 ? 5 : 1, mFin = anio < anioHoy ? 12 : anio === anioHoy ? Number(mesHoy.slice(5)) - 1 : 0;   // meses con informe esperado
  const secs = cargas.map(c => {
    const aprob = c.rs.filter(r => r.type === 'informe' && r.status === 'approved' && r.data && r.data.snap && r.id.slice(8, 12) === pre).sort((a, b) => a.id.localeCompare(b.id));
    const mm = aprob.map(r => Number(r.id.slice(13, 15))), acts = [];
    aprob.forEach(r => (r.data.snap.actividades || []).forEach(a => acts.push({ ...a, m: Number(r.id.slice(13, 15)) })));
    const sn = aprob.length ? aprob[aprob.length - 1].data.snap : null, suma = f => aprob.reduce((a, r) => a + (f(r.data.snap) || 0), 0), porCat = {};
    aprob.forEach(r => { const pc = (r.data.snap.ins || {}).porCat || {}; Object.keys(pc).forEach(k => { porCat[k] = (porCat[k] || 0) + pc[k]; }); });
    const ciclos = c.rs.filter(r => r.type === 'cicloOficial').map(o => {
      const p = ofPer(o); if (!p || p.fin < pre + '-01' || p.ini > pre + '-12') return null;
      const cierre = c.rs.find(r => r.type === 'informe' && r.status === 'approved' && r.id === infId(p.fin) && r.data && r.data.snap && r.data.snap.ciclo), cy = cierre && cierre.data.snap.ciclo;
      return { sec: c.sec, per: periodoCorto(p.ini, p.fin), pct: cy && cy.hay ? cy.pct : null, estado: cy && cy.hay ? (cy.cumple ? 'cumplido' : 'no cumplido') : (p.fin >= mesHoy ? 'en curso' : 'sin informe de cierre') };
    }).filter(Boolean);
    const faltan = []; for (let m = mIni; m <= mFin; m++) if (!mm.includes(m)) faltan.push(INF_MESES[m - 1]);
    return { sec: c.sec, mm, acts, ciclos, faltan, ins: { total: suma(x => x.ins && x.ins.total), porCat },
      cuotas: { ing: suma(x => x.cuotas && x.cuotas.ing), egr: suma(x => x.cuotas && x.cuotas.egr), saldo: sn && sn.cuotas ? sn.cuotas.saldo : 0 },
      caja: { ing: suma(x => x.caja && x.caja.ing), egr: suma(x => x.caja && x.caja.egr), saldo: sn && sn.caja ? sn.caja.saldo : 0 } };
  });
  const media = (l, f) => l.length ? Math.round(l.reduce((a, x) => a + f(x), 0) / l.length * 10) / 10 : null, acts = secs.flatMap(x => x.acts), conAsis = acts.filter(a => a.tot);
  const meses = INF_MESES.map((_, i) => { const l = conAsis.filter(a => a.m === i + 1); return { m: i + 1, n: l.length, pct: l.length ? Math.round(media(l, a => a.pct)) : null, pers: media(l, a => a.pres), tot: media(l, a => a.tot), hay: secs.some(x => x.mm.includes(i + 1)) }; });
  const porCat = {}; secs.forEach(x => Object.keys(x.ins.porCat).forEach(k => { porCat[k] = (porCat[k] || 0) + x.ins.porCat[k]; }));
  const ciclos = secs.flatMap(x => x.ciclos), suma = f => secs.reduce((a, x) => a + f(x), 0);
  return { anio, secs, meses, esGrupo: cargas.length > 1, mIni, mFin,
    asis: { pct: conAsis.length ? Math.round(media(conAsis, a => a.pct)) : null, pers: media(conAsis, a => a.pres), tot: media(conAsis, a => a.tot), n: conAsis.length },
    acts: { total: acts.length, local: acts.filter(a => a.tipo === 'Reunión').length, fuera: acts.filter(a => INF_FUERA.includes(a.tipo)).length, otras: acts.filter(a => a.tipo !== 'Reunión' && !INF_FUERA.includes(a.tipo)).length },
    ciclos: { lista: ciclos, total: ciclos.length, cumplidos: ciclos.filter(c => c.estado === 'cumplido').length, noCumplidos: ciclos.filter(c => c.estado === 'no cumplido').length, pendientes: ciclos.filter(c => c.estado !== 'cumplido' && c.estado !== 'no cumplido').length },
    ins: { total: suma(x => x.ins.total), porCat },
    cuotas: { ing: suma(x => x.cuotas.ing), egr: suma(x => x.cuotas.egr), saldo: suma(x => x.cuotas.saldo) },
    caja: { ing: suma(x => x.caja.ing), egr: suma(x => x.caja.egr), saldo: suma(x => x.caja.saldo) },
    informes: { aprobados: suma(x => x.mm.length), esperados: Math.max(0, mFin - mIni + 1) * secs.length } };
}
// Gráfica de barras: asistencia promedio por mes; los 3 meses con más asistencia van en color fuerte
function infBarrasSvg(meses, color) {
  const W = 640, H = 240, L = 34, B = 44, T = 24, bw = (W - L - 8) / 12, alto = H - T - B, top = meses.filter(m => m.n).sort((a, b) => b.pct - a.pct).slice(0, 3).map(m => m.m);
  const grid = [0, 50, 100].map(v => { const y = H - B - alto * v / 100; return `<line x1="${L}" y1="${y}" x2="${W - 8}" y2="${y}" stroke="#e5e7eb"/><text x="${L - 4}" y="${y + 4}" font-size="10" text-anchor="end" fill="#57606a">${v}%</text>`; }).join('');
  const bars = meses.map((m, i) => { const x = L + i * bw + bw * .15, w = bw * .7, cx = x + w / 2, ab = INF_MESES[i].slice(0, 3);
    if (!m.n) return `<text x="${cx}" y="${H - B + 14}" font-size="10" text-anchor="middle" fill="#57606a">${ab}</text><text x="${cx}" y="${H - B - 6}" font-size="10" text-anchor="middle" fill="#9aa4ae">${m.hay ? '0' : '—'}</text>`;
    const h = Math.max(2, alto * m.pct / 100), y = H - B - h;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${color}" opacity="${top.includes(m.m) ? 1 : .45}"/><text x="${cx}" y="${y - 4}" font-size="11" font-weight="700" text-anchor="middle" fill="#1f2328">${m.pct}%</text><text x="${cx}" y="${H - B + 14}" font-size="10" text-anchor="middle" fill="#57606a">${ab}</text><text x="${cx}" y="${H - B + 27}" font-size="9" text-anchor="middle" fill="#57606a">${m.pers == null ? '' : m.pers + ' pers.'}</text>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px;height:auto" role="img" aria-label="Asistencia promedio por mes">${grid}${bars}</svg>`;
}
const infAnualAlcance = (s, A) => A.esGrupo ? 'Grupo 2 Paricutín (las 4 secciones)' : s.sec;
function infDrawAnual() {
  const s = S.inf, body = $('#inf-body'); if (!s || !body) return;
  const A = s.A = infAnualCalc(s.cargas, s.anio), col = A.esGrupo ? '#3b1d8a' : ((CATALOGO[s.sec] || {}).color || '#3b1d8a'), mejores = A.meses.filter(m => m.n).sort((a, b) => b.pct - a.pct).slice(0, 3);
  const acd = A.acts, rec = A.cuotas.ing + A.caja.ing;
  const fin = (t, c) => `<div style="flex:1;min-width:250px"><b style="font-size:13px">${t}</b><div style="font-size:13px;margin-top:4px">Recabado: <b>${dinero(c.ing)}</b><br>Gastado: <b>${dinero(c.egr)}</b><br>Saldo al cierre: <b style="color:${c.saldo < 0 ? '#b91c1c' : '#166534'}">${dinero(c.saldo)}</b></div></div>`;
  const cat = Object.keys(A.ins.porCat);
  body.innerHTML = `
    <div class="panel" style="border-top:5px solid ${col}"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center">
      <div><h2 style="margin:0">Informe anual ${A.anio} · ${esc(infAnualAlcance(s, A))}</h2><small style="color:var(--mut)">${esc(CONFIG.GRUPO || '')} · versión para padres de familia: sin nombres de jóvenes</small></div>
      <span style="white-space:nowrap"><button class="btn sec" data-inf-anio="-1" style="padding:3px 10px;min-height:0">‹</button> <b id="inf-anio" style="display:inline-block;min-width:48px;text-align:center">${A.anio}</b> <button class="btn sec" data-inf-anio="1" style="padding:3px 10px;min-height:0">›</button></span></div>
      <div id="inf-anual-cob" style="font-size:13px;margin-top:8px">Se calcula con los <b>informes mensuales aprobados</b>: <b>${A.informes.aprobados}</b> de ${A.informes.esperados} esperados.${A.secs.some(x => x.faltan.length) ? ` <span style="color:#92400e">Faltan por aprobar: ${A.secs.filter(x => x.faltan.length).map(x => `${A.esGrupo ? esc(x.sec) + ' (' : '('}${x.faltan.join(', ')})`).join(' · ')}.</span>` : ''}</div>
      ${s.err ? `<div class="hint" style="background:#fee2e2;color:#991b1b;margin-top:8px">⚠ ${esc(s.err)}</div>` : ''}
      <div style="margin-top:8px"><button class="btn" data-inf-apdf="1">📄 Descargar PDF para padres de familia</button></div></div>
    ${A.informes.aprobados ? `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:12px">
      ${infKpi(A.asis.pct == null ? '—' : A.asis.pct + '%', 'Asistencia promedio' + (A.asis.pers != null ? ` (${A.asis.pers} de ${A.asis.tot} personas)` : ''))}
      ${infKpi(acd.total, 'Actividades realizadas')}
      ${infKpi(`${acd.local} / ${acd.fuera}`, 'Locales (reuniones) / fuera (salidas y campamentos)')}
      ${infKpi(`${A.ciclos.cumplidos} de ${A.ciclos.total}`, 'Ciclos cumplidos de los aprobados')}
      ${infKpi(A.ins.total, 'Insignias entregadas')}
      ${infKpi(dinero(rec), 'Dinero recabado en el año')}</div>
    <div class="panel"><h3 style="margin-top:0">Asistencia promedio por mes</h3>${infBarrasSvg(A.meses, col)}
      <div style="margin-top:6px"><small style="color:var(--mut)">${mejores.length ? `Meses con más asistencia: <b>${mejores.map(m => `${INF_MESES[m.m - 1]} (${m.pct}%)`).join(', ')}</b>. ` : ''}Barras fuertes = los 3 mejores meses; “—” = sin informe aprobado.</small></div></div>
    <div class="panel"><h3 style="margin-top:0">Actividades</h3><div style="font-size:13px">Locales (reuniones de sábado): <b>${acd.local}</b> · Fuera de la sede (salidas y campamentos): <b>${acd.fuera}</b>${acd.otras ? ` · Servicio y otras: <b>${acd.otras}</b>` : ''}</div></div>
    <div class="panel"><h3 style="margin-top:0">Ciclos de programa</h3>
      ${A.ciclos.lista.length ? `<div style="font-size:13px;margin-bottom:6px">Ciclos aprobados: <b>${A.ciclos.total}</b> · Cumplidos: <b>${A.ciclos.cumplidos}</b>${A.ciclos.noCumplidos ? ` · No cumplidos: <b>${A.ciclos.noCumplidos}</b>` : ''}${A.ciclos.pendientes ? ` · En curso o sin cierre: <b>${A.ciclos.pendientes}</b>` : ''}</div>
        <table style="${INF_T}"><tr>${A.esGrupo ? `<th style="${INF_TH}">Sección</th>` : ''}<th style="${INF_TH}">Ciclo</th><th style="${INF_TH}">Resultado</th></tr>
        ${A.ciclos.lista.map(c => `<tr>${A.esGrupo ? `<td style="${INF_TD}">${esc(c.sec)}</td>` : ''}<td style="${INF_TD}">${esc(c.per)}</td><td style="${INF_TD}">${esc(c.estado.charAt(0).toUpperCase() + c.estado.slice(1))}${c.pct != null ? ` (${c.pct} % de las actividades del ciclo)` : ''}</td></tr>`).join('')}</table>` : '<p class="empty" style="margin:0">No hay ciclos oficiales aprobados en este año.</p>'}</div>
    <div class="panel"><h3 style="margin-top:0">Insignias entregadas</h3><div style="font-size:13px">Total: <b>${A.ins.total}</b>${cat.length ? ' · ' + cat.map(c => `${esc(c)}: <b>${A.ins.porCat[c]}</b>`).join(' · ') : ''}</div></div>
    <div class="panel"><h3 style="margin-top:0">Dinero</h3><div style="display:flex;gap:16px;flex-wrap:wrap">${fin('Cuotas de los jóvenes', A.cuotas)}${fin('Finanzas de la sección' + (A.esGrupo ? 'es' : ''), A.caja)}</div>
      <small style="color:var(--mut)">Son dos cuentas separadas. El saldo al cierre es el del último informe aprobado del año.</small></div>
    ${A.esGrupo ? `<div class="panel"><h3 style="margin-top:0">Por sección</h3><div style="overflow-x:auto"><table style="${INF_T}"><tr><th style="${INF_TH}">Sección</th><th style="${INF_TH}">Informes aprobados</th><th style="${INF_TH}">Actividades</th><th style="${INF_TH}">Asistencia</th><th style="${INF_TH}">Ciclos cumplidos</th><th style="${INF_TH}">Insignias</th><th style="${INF_TH}">Cuotas (saldo)</th><th style="${INF_TH}">Finanzas (saldo)</th></tr>
      ${A.secs.map(x => { const ca = x.acts.filter(a => a.tot), p = ca.length ? Math.round(ca.reduce((a, y) => a + y.pct, 0) / ca.length) : null; return `<tr data-inf-sec="${esc(x.sec)}" style="cursor:pointer"><td style="${INF_TD};border-left:5px solid ${(CATALOGO[x.sec] || {}).color || '#64748b'}"><b>${esc(x.sec)}</b></td><td style="${INF_TD}">${x.mm.length}</td><td style="${INF_TD}">${x.acts.length}</td><td style="${INF_TD}">${p == null ? '—' : p + '%'}</td><td style="${INF_TD}">${x.ciclos.filter(c => c.estado === 'cumplido').length} de ${x.ciclos.length}</td><td style="${INF_TD}">${x.ins.total}</td><td style="${INF_TD}">${dinero(x.cuotas.saldo)}</td><td style="${INF_TD}">${dinero(x.caja.saldo)}</td></tr>`; }).join('')}</table></div></div>` : ''}
    ` : `<div class="panel"><p class="empty" style="margin:0">Todavía no hay informes mensuales aprobados en ${A.anio}. El informe anual se llena solo cuando los scouters aprueban cada informe mensual.</p></div>`}`;
}
async function infAnualPdf(btn) {
  const s = S.inf; if (!s || !s.anual || !s.A) return;
  const txt0 = btn.textContent; btn.disabled = true; btn.textContent = 'Generando…';
  try {
    const A = s.A, bytes = await PDFGen.buildInformeAnual({ titulo: 'INFORME ANUAL ' + A.anio, grupo: CONFIG.GRUPO || '', alcance: infAnualAlcance(s, A), color: A.esGrupo ? '#3b1d8a' : (CATALOGO[s.sec] || {}).color, A, mesesTxt: INF_MESES });
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const a = document.createElement('a'); a.href = url; a.download = `Informe anual ${A.esGrupo ? 'Grupo' : s.sec} ${A.anio}.pdf`; document.body.appendChild(a); a.click(); a.remove();
    S.infPdfUrl = url;
  } catch (e) { alert('No se pudo generar el PDF:\n' + e.message); }
  finally { btn.disabled = false; btn.textContent = txt0; }
}
