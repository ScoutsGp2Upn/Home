// Aviso de salida (formato de la ASMAC). Se guarda en data.aviso del programa semanal y solo guarda lo que el scouter escribe o cambia;
// todo lo demás se calcula del programa (lugar, fecha, hora, responsable) y del directorio de membresía.
// Vive en su propia pestaña ("✈ Aviso de salida"); en el programa solo se ve una tarjeta con la casilla "fuera del local" y un resumen.
const AV_SECS = ['Manada', 'Tropa', 'Comunidad', 'Clan'];
const AV_ORD = [...AV_SECS, 'Enlace'];
const AV_CUENTA = { Manada: 'Lobatos', Tropa: 'Scouts', Comunidad: 'Caminantes', Clan: 'Rovers' };
const AV_TIPOS = ['Excursión', 'Campamento', 'Otra'];

// ¿Es fuera del local? Se deduce solo del lugar (si no dice "Local Scout"); el scouter puede forzarlo con la casilla
const avAuto = d => !!String(d.lugar || '').trim() && !/local\s*scout/i.test(d.lugar);
const avFuera = d => d.aviso && typeof d.aviso.fuera === 'boolean' ? d.aviso.fuera : avAuto(d);
const avPuedeVer = () => { const u = me(); return !!u && u.rol === 'scouter'; };
const avAsig = m => (Array.isArray(m.asignados) ? m.asignados : String(m.asignados || '').split(/[,;]/)).map(x => String(x).trim().toLowerCase()).filter(Boolean);
// Llave de una persona por nombre: sin acentos, sin importar el orden de las palabras ("PEREZ LOPEZ JUAN" = "Juan Pérez López")
const avKey = n => sesNorm(n).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).sort().join(' ');
const avUp = x => { const t = String(x || '').trim(); return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase(); };

// CUM y teléfonos que ya se capturaron en avisos anteriores (por si el directorio no los trae)
function avMemo(s, r) {
  const cum = {}, tel = {};
  s.list.filter(x => x.id !== r.id && x.data && x.data.aviso).sort((a, b) => (b.data.fecha || '').localeCompare(a.data.fecha || '')).forEach(x => {
    const a = x.data.aviso;
    Object.keys(a.cum || {}).forEach(k => { if (a.cum[k] && !cum[k]) cum[k] = a.cum[k]; });
    [[a.rLocal, ''], [a.rAct, (x.data.prog || {}).responsable]].forEach(([p, nd]) => { const n = avKey((p && p.n) || nd); if (n && p && p.tel && !tel[n]) tel[n] = p.tel; });
  });
  return { cum, tel };
}

// Todas las personas conocidas: el directorio de membresía (CUM, vencimiento, teléfono) y los usuarios del sistema (correo, secciones asignadas)
function avGente(s) {
  const mapa = {};
  (s.dir || []).forEach(p => {
    const k = avKey(p.nombre); if (!k) return;
    const ad = !!p.adulto;
    mapa[k] = { k, nombre: p.nombre, seccion: ad ? '' : avUp(p.seccion), cargo: ad ? avUp(p.seccion) : '', cum: p.cum || '', vence: p.vence || '', nac: p.nac || '', tel: p.tel || '', adulto: ad, email: '', asig: [], sis: false };
  });
  const base = s.todos && s.todos.length ? s.todos : s.miembros;
  base.forEach(m => {
    if (!m.nombre || m.rol === 'inactivo') return;
    const k = avKey(m.nombre), ad = m.rol === 'scouter'; let p = mapa[k];
    if (!p) p = mapa[k] = { k, nombre: m.nombre, seccion: '', cargo: '', cum: '', vence: '', nac: '', tel: '', adulto: ad, email: '', asig: [], sis: false };
    p.sis = true; p.email = (m.email || '').toLowerCase(); p.asig = avAsig(m);
    if (ad) { p.adulto = true; p.cargo = p.cargo || 'Scouter'; }
    if (!p.seccion && !ad) p.seccion = m.seccion || '';
    if (ad && m.seccion) p.seccion = m.seccion;
    if (!p.vence && m.vence) p.vence = m.vence;
    if (!p.nac && m.fecha_nac) p.nac = m.fecha_nac;
  });
  return Object.values(mapa);
}

// Aviso "efectivo": lo capturado + lo que se calcula del programa y del directorio
function avEf(s, r) {
  const d = r.data, a = d.aviso || {}, P = sesProg(d), { fin } = sesDatosPdf(s, r), memo = avMemo(s, r), gente = avGente(s), porK = {}; gente.forEach(p => { porK[p.k] = p; });
  const v = (x, y) => (x === undefined || x === null || String(x).trim() === '' ? y : x);
  const tipoD = d.tipo === 'Salida' ? 'Excursión' : d.tipo === 'Campamento' ? 'Campamento' : 'Otra';
  const tipo = AV_TIPOS.includes(a.tipo) ? a.tipo : tipoD;
  const sa = a.sal || {}, rg = a.reg || {}, tr = a.transp || {};
  const resp = (p, nom, cargo) => { p = p || {}; const n = v(p.n, nom), g = porK[avKey(n)]; return { n, cargo: v(p.cargo, n ? (g && g.cargo) || cargo : ''), tel: v(p.tel, (g && g.tel) || memo.tel[avKey(n)] || '') }; };
  const secs = a.secs && a.secs.length ? AV_SECS.filter(x => a.secs.includes(x)) : [s.sec];
  const sel = a.sel || {}, fAct = d.fecha || '';
  const on = (p, def) => { const x = sel[p.k] !== undefined ? sel[p.k] : (p.email && sel[p.email] !== undefined ? sel[p.email] : undefined); return x !== undefined ? !!x : def; };
  const cumDe = p => v((a.cum || {})[p.k], v(p.email && (a.cum || {})[p.email], p.cum || memo.cum[p.k] || (p.email && memo.cum[p.email]) || ''));
  const dato = (p, act) => ({ m: p, k: p.k, on: on(p, act), cum: cumDe(p), vence: p.vence, vencida: !!(p.vence && fAct && p.vence < fAct) });
  const enlaceVa = secs.includes('Tropa') || secs.includes('Comunidad');
  const jov = gente.filter(p => !p.adulto && p.nombre && (secs.includes(p.seccion) || (p.seccion === 'Enlace' && enlaceVa)))
    .sort((x, y) => AV_ORD.indexOf(x.seccion) - AV_ORD.indexOf(y.seccion) || x.nombre.localeCompare(y.nombre)).map(p => dato(p, true));
  const rk = [avKey(v((a.rAct || {}).n, P.responsable || '')), avKey((a.rLocal || {}).n)].filter(Boolean);
  const sc = gente.filter(p => p.adulto).map(p => dato(p, rk.includes(p.k) || (p.sis && (secs.includes(p.seccion) || secs.some(x => p.asig.includes(x.toLowerCase())))))).sort((x, y) => (y.on - x.on) || x.m.nombre.localeCompare(y.m.nombre));
  const extra = (a.extra || []).map(x => ({ n: x.n || '', cum: x.cum || '', t: x.t === 'J' ? 'J' : 'A' }));
  const cuentas = {}; AV_SECS.forEach(x => { cuentas[AV_CUENTA[x]] = jov.filter(j => j.on && j.m.seccion === x).length; });
  const aEnlace = jov.filter(j => j.on && j.m.seccion === 'Enlace').length;
  return {
    fuera: avFuera(d), tipo, otra: v(a.otra, tipo === 'Otra' ? (d.tipo || '') : ''), nombre: v(a.nombre, sesTitulo(d) || ''), lugar: v(a.lugar, d.lugar || ''),
    sal: { lugar: v(sa.lugar, 'Local Scout'), fecha: v(sa.fecha, d.fecha || ''), hora: v(sa.hora, d.hora || '') },
    reg: { lugar: v(rg.lugar, 'Local Scout'), fecha: v(rg.fecha, d.fecha || ''), hora: v(rg.hora, fin || '') },
    transp: { auto: !!tr.auto, pub: !!tr.pub, otro: !!tr.otro, otroTxt: tr.otroTxt || '' },
    rLocal: resp(a.rLocal, '', ''), rAct: resp(a.rAct, P.responsable || '', 'Scouter'),
    secs, jov, sc, extra, cuentas, aEnlace, croquis: a.croquis || '', mapa: a.mapa || {}, mapaA: v(a.mapaA, /local\s*scout/i.test(v(sa.lugar, 'Local Scout')) ? '' : v(sa.lugar, '')), mapaB: v(a.mapaB, v(a.lugar, d.lugar || '')),
    totM: jov.filter(j => j.on).length + extra.filter(x => x.t === 'J' && x.n.trim()).length, totA: sc.filter(j => j.on).length + extra.filter(x => x.t === 'A' && x.n.trim()).length
  };
}

// Datos para el PDF del aviso
async function avPdf(s, r) {
  const e = avEf(s, r), fecha = (r.data && r.data.fecha) || '';
  const info = { grupo: '2 URUAPAN', provincia: 'Michoacán', tipo: e.tipo, otra: e.otra, nombre: e.nombre, lugar: e.lugar, cuentas: e.cuentas, totM: e.totM, totA: e.totA,
    sal: e.sal, reg: e.reg, transp: e.transp, rLocal: e.rLocal, rAct: e.rAct, croquis: e.croquis, fecha,
    adultos: [...e.sc.filter(x => x.on).map(x => ({ n: x.m.nombre, cum: x.cum })), ...e.extra.filter(x => x.t === 'A' && x.n.trim()).map(x => ({ n: x.n, cum: x.cum }))],
    jovenes: [...e.jov.filter(x => x.on).map(x => ({ n: x.m.nombre, cum: x.cum })), ...e.extra.filter(x => x.t === 'J' && x.n.trim()).map(x => ({ n: x.n, cum: x.cum }))] };
  const prog = await PDFGen.build(sesPdfOficial(s, r), { nombre: me().nombre, email: me().email }, async () => '');
  return PDFGen.buildAviso(info, prog);
}

// ---- Pantalla ----
const avChk = (s, d) => `<label style="display:flex;gap:8px;align-items:center;font-size:15px;font-weight:700"><input type="checkbox" data-av="fuera"${avFuera(d) ? ' checked' : ''}${s.puede ? '' : ' disabled'} style="width:auto"> ✈ Actividad fuera del local (requiere Aviso de salida)</label>`;

// En el programa: solo la casilla, un resumen de lo que falta y el botón para abrir el aviso en su pestaña
function avCard(s, r) {
  if (!avPuedeVer()) return '';
  const d = r.data;
  if (!avFuera(d)) return `<div class="panel">${avChk(s, d)}<small style="color:var(--mut)">Se marca sola cuando el lugar no es “Local Scout”. Al marcarla se arma el Aviso de salida con los datos de este programa.</small></div>`;
  const e = avEf(s, r), falta = [];
  if (!e.rAct.n) falta.push('responsable'); else if (!e.rAct.tel) falta.push('teléfono del responsable');
  if (!(e.transp.auto || e.transp.pub || e.transp.otro)) falta.push('transporte');
  if (!e.croquis) falta.push('croquis');
  return `<div class="panel" style="border-left:5px solid #0e7490">${avChk(s, d)}
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px"><span style="font-size:14px"><b>✈ Aviso de salida</b> · ${esc(e.tipo)} · ${e.totM} muchachos · ${e.totA} adultos${falta.length ? ` · <span style="color:#92400e">falta: ${esc(falta.join(', '))}</span>` : ' · <span style="color:#166534">completo ✓</span>'}</span>
      <button class="btn" data-av-go="aviso" style="padding:6px 14px;min-height:0;font-size:13px">✈ Abrir aviso de salida</button></div></div>`;
}

// En la pestaña "Aviso de salida": el aviso completo
function avHtml(s, r) {
  if (!avPuedeVer()) return '';
  const d = r.data, dis = s.puede ? '' : ' disabled', fuera = avFuera(d);
  const chk = avChk(s, d);
  if (!fuera) return `<div class="panel">${chk}<small style="color:var(--mut)">Esta actividad se marcó como dentro del local, por eso no lleva aviso. Márcala para armar el Aviso de salida.</small></div>`;
  const e = avEf(s, r), f = (lbl, inner, min) => `<div style="flex:1;min-width:${min || 150}px"><label class="lbl" style="font-size:12px">${lbl}</label>${inner}</div>`;
  const tx = (k, val, ph) => `<textarea rows="1" class="ag" data-una="1" data-av="${k}"${ph ? ` placeholder="${esc(ph)}"` : ''}${dis}>${esc(val)}</textarea>`;
  const inp = (k, val, type, ph) => `<input type="${type || 'text'}" data-av="${k}" value="${esc(val)}"${ph ? ` placeholder="${esc(ph)}"` : ''}${dis}>`;
  const sub = t => `<div style="font-size:12px;font-weight:700;color:var(--p);text-transform:uppercase;margin:14px 0 4px">${t}</div>`;
  const cb = (k, on, lbl) => `<label style="display:flex;gap:7px;align-items:center;font-size:14px"><input type="checkbox" data-av="${k}"${on ? ' checked' : ''}${dis} style="width:auto"> ${lbl}</label>`;
  const fila = (x, txt) => `<div style="display:flex;gap:8px;align-items:center;border-bottom:1px solid var(--bd);padding:4px 0">
      <input type="checkbox" data-av="sel:${esc(x.k)}"${x.on ? ' checked' : ''}${dis} style="width:auto"><span style="flex:1;min-width:130px;font-size:14px">${esc(x.m.nombre)} ${txt ? `<small style="color:var(--mut)">${esc(txt)}</small>` : ''}${x.vencida ? ` <small style="color:#b91c1c;font-weight:700">⚠ membresía vencida ${esc(x.vence)}</small>` : ''}</span>
      <input type="text" data-av="cum:${esc(x.k)}" value="${esc(x.cum)}" placeholder="sin CUM"${dis} style="width:150px;padding:5px 8px;font-size:13px${x.cum ? '' : ';border-color:#f59e0b'}"></div>`;
  const cnt = AV_SECS.filter(x => e.secs.includes(x)).map(x => `${AV_CUENTA[x]}: <b>${e.cuentas[AV_CUENTA[x]]}</b>`).join(' · ') + (e.aEnlace ? ` · Enlace: <b>${e.aEnlace}</b>` : '');
  const resp = (k, t, p) => `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">${f(t + ' · Nombre', tx(k + '.n', p.n), 200)}${f('Cargo', tx(k + '.cargo', p.cargo), 110)}${f('Teléfono', inp(k + '.tel', p.tel, 'tel'), 130)}
      ${s.puede && e.sc.length ? f('Elegir de la lista', `<select data-av="pick:${k}"><option value="">—</option>${e.sc.map(x => `<option value="${esc(x.k)}">${esc(x.m.nombre)}</option>`).join('')}</select>`, 150) : ''}</div>`;
  const otras = e.secs.some(x => x !== s.sec);
  const bloq = sesBloq(r) ? '<div class="hint" style="margin:6px 0">🔒 El programa está en validación o validado: los cambios que hagas aquí se guardan en el aviso pero no modifican el programa.</div>' : '';
  const m = e.mapa, qv = s.avQ !== undefined ? s.avQ : (e.mapaB || '');
  return `<div class="panel" style="border-left:5px solid #0e7490">
    ${chk}
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px"><b>✈ Aviso de salida</b>
      <button class="btn sec" data-ses-pdf="aviso" style="padding:6px 13px;min-height:0;font-size:13px" title="Portada, lista de participantes y programa P6.3 en un solo PDF">📄 Aviso de salida (PDF)</button></div>
    <small style="color:var(--mut)">Lugar, fecha, hora y responsable se comparten con el programa de esa fecha: si los cambias aquí, cambian allá (y al revés). Falta revisar: transporte, croquis y CUM.${s.puede ? '' : ' (Solo lectura)'}</small>${bloq}
    ${sub('Actividad')}
    <div style="display:flex;gap:8px;flex-wrap:wrap">${f('Tipo', `<select data-av="tipo"${dis}>${AV_TIPOS.map(t => `<option${e.tipo === t ? ' selected' : ''}>${t}</option>`).join('')}</select>`, 140)}
      ${e.tipo === 'Otra' ? f('¿Cuál? (servicio, reunión de trabajo…)', tx('otra', e.otra), 200) : ''}${f('Nombre de la actividad', tx('nombre', e.nombre), 220)}${f('Lugar', tx('lugar', e.lugar), 220)}</div>
    ${sub('Participantes')}
    <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center"><span style="font-size:13px">Secciones que van:</span>${AV_SECS.map(x => cb('secs:' + x, e.secs.includes(x), x)).join('')}</div>
    ${otras ? '<small style="color:var(--mut)">Los integrantes de otras secciones solo aparecen en el aviso: no se agregan a este programa ni a su asistencia o cuotas.</small>' : ''}
    <div style="font-size:13px;margin:6px 0">${cnt} · <b>Muchachos: ${e.totM}</b> · <b>Scouters / adultos: ${e.totA}</b></div>
    <div style="font-size:12px;font-weight:700;margin-top:6px">Scouters / Dirigentes</div>
    ${e.sc.map(x => fila(x, x.m.cargo)).join('') || '<small style="color:var(--mut)">No hay scouters en la lista.</small>'}
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px"><span style="font-size:12px;font-weight:700">Jóvenes</span>
      ${s.puede ? '<span><button type="button" class="btn sec" data-av-act="jov-todos" style="padding:3px 10px;min-height:0;font-size:12px">✔ Todos</button> <button type="button" class="btn sec" data-av-act="jov-ninguno" style="padding:3px 10px;min-height:0;font-size:12px">Ninguno</button></span>' : ''}</div>
    ${e.jov.map(x => fila(x, e.secs.length > 1 || x.m.seccion === 'Enlace' ? x.m.seccion : '')).join('') || '<small style="color:var(--mut)">No hay integrantes de esas secciones.</small>'}
    <div style="font-size:12px;font-weight:700;margin-top:10px">Otros asistentes (papás, invitados…)</div>
    ${e.extra.map((x, i) => `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0"><select data-av="extra:${i}:t"${dis} style="width:auto"><option value="A"${x.t === 'A' ? ' selected' : ''}>Adulto</option><option value="J"${x.t === 'J' ? ' selected' : ''}>Joven</option></select>
      <input type="text" data-av="extra:${i}:n" value="${esc(x.n)}" placeholder="Nombre"${dis} style="flex:1;min-width:150px"><input type="text" data-av="extra:${i}:cum" value="${esc(x.cum)}" placeholder="CUM (opcional)"${dis} style="width:150px">
      ${s.puede ? `<button type="button" class="btn sec" data-av-act="x-del" data-i="${i}" style="padding:3px 9px;min-height:0;color:#b91c1c;border-color:#b91c1c">✕</button>` : ''}</div>`).join('')}
    ${s.puede ? '<button type="button" class="btn sec" data-av-act="x-add" style="padding:4px 12px;min-height:0;font-size:12px;margin-top:4px">＋ Agregar asistente</button>' : ''}
    ${sub('Traslado')}
    <div style="display:flex;gap:8px;flex-wrap:wrap">${f('Salida · Lugar', tx('sal.lugar', e.sal.lugar), 170)}${f('Fecha', inp('sal.fecha', e.sal.fecha, 'date'), 140)}${f('Hora', inp('sal.hora', e.sal.hora, 'time'), 110)}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${f('Regreso · Lugar', tx('reg.lugar', e.reg.lugar), 170)}${f('Fecha', inp('reg.fecha', e.reg.fecha, 'date'), 140)}${f('Hora', inp('reg.hora', e.reg.hora, 'time'), 110)}</div>
    ${sub('Transporte')}
    <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center">${cb('transp.auto', e.transp.auto, 'Automóvil')}${cb('transp.pub', e.transp.pub, 'Servicio público')}${cb('transp.otro', e.transp.otro, 'Otro')}
      <div style="flex:1;min-width:160px">${inp('transp.otroTxt', e.transp.otroTxt, 'text', 'Otro: ¿cuál?')}</div></div>
    ${sub('Responsables')}
    ${resp('rLocal', 'En el local', e.rLocal)}${resp('rAct', 'De la actividad', e.rAct)}
    ${sub('Croquis')}
    ${s.puede ? `<div style="font-size:12px;color:var(--mut)">Busca el lugar o la dirección (mapa de OpenStreetMap, gratis y sin clave) y márcalo como destino o como punto de salida. El croquis queda con el mapa, los puntos A/B y la dirección escrita.</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0"><input type="text" id="av-q" value="${esc(qv)}" placeholder="Ej. Parque Nacional, Uruapan, Michoacán" style="flex:1;min-width:200px">
      <button type="button" class="btn" data-av-act="mapa-buscar" style="padding:6px 14px;min-height:0;font-size:13px">🔍 Buscar</button></div>
    <div id="av-res">${avResHtml(s)}</div>` : ''}
    ${m.a || m.b ? `<div style="font-size:12px;margin:4px 0">${m.a ? `<b style="color:#2563eb">A · Salida:</b> ${esc(m.a.txt)}<br>` : ''}${m.b ? `<b style="color:#dc2626">B · Destino:</b> ${esc(m.b.txt)}` : ''}</div>` : ''}
    ${s.puede && (m.a || m.b) ? `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0">
      <button type="button" class="btn sec" data-av-act="mapa-z" data-d="1" style="padding:3px 11px;min-height:0">＋</button><button type="button" class="btn sec" data-av-act="mapa-z" data-d="-1" style="padding:3px 11px;min-height:0">－</button>
      <button type="button" class="btn sec" data-av-act="mapa-mv" data-x="-1" data-y="0" style="padding:3px 11px;min-height:0">◀</button><button type="button" class="btn sec" data-av-act="mapa-mv" data-x="0" data-y="-1" style="padding:3px 11px;min-height:0">▲</button>
      <button type="button" class="btn sec" data-av-act="mapa-mv" data-x="0" data-y="1" style="padding:3px 11px;min-height:0">▼</button><button type="button" class="btn sec" data-av-act="mapa-mv" data-x="1" data-y="0" style="padding:3px 11px;min-height:0">▶</button>
      <button type="button" class="btn sec" data-av-act="mapa-ajustar" style="padding:3px 11px;min-height:0;font-size:12px">⤢ Ajustar</button>
      <button type="button" class="btn sec" data-av-act="mapa-quitar-pt" style="padding:3px 11px;min-height:0;font-size:12px;color:#b91c1c;border-color:#b91c1c">Borrar puntos</button></div>` : ''}
    ${e.croquis ? `<div style="margin-top:8px"><img src="${esc(e.croquis)}" alt="Croquis" style="max-width:100%;max-height:340px;border:1px solid var(--bd);border-radius:8px">${s.puede ? '<div><button type="button" class="btn sec" data-av-act="croquis-quitar" style="padding:3px 10px;min-height:0;font-size:12px;margin-top:4px">Quitar croquis</button></div>' : ''}</div>` : ''}
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0 4px">
      <button type="button" class="btn sec" data-av-act="maps" style="padding:6px 13px;min-height:0;font-size:13px" title="Si prefieres tomar una captura de la ruta en Google Maps">🗺 Abrir ruta en Google Maps</button>
      ${s.puede ? '<span style="font-size:12px;color:var(--mut)">o sube una captura (reemplaza el croquis):</span>' : ''}</div>
    ${s.puede ? `<div style="display:flex;gap:8px;flex-wrap:wrap">${f('Punto de salida (para Google Maps)', tx('mapaA', e.mapaA, 'Si lo dejas vacío, Maps usa tu ubicación'), 200)}${f('Destino (para Google Maps)', tx('mapaB', e.mapaB), 200)}</div>
    <input type="file" accept="image/*" data-av="croquis" style="margin-top:6px">` : ''}
  </div>`;
}

// Pantalla de la pestaña "Aviso de salida" cuando hay un aviso abierto
function drawAvisoDetalle() {
  const s = S.ses, r = s.list.find(x => x.id === s.abierta), d = r.data;
  $('#ses-body').innerHTML = `
    <div style="margin-bottom:10px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><button class="btn sec" data-ses-back="1" style="padding:7px 13px;min-height:0;font-size:13px">← Volver a los avisos de salida</button>
      <button class="btn sec" data-av-go="prog" style="padding:7px 13px;min-height:0;font-size:13px" title="Abre el programa de esa fecha (bloques, asistencia, validación)">📋 Abrir el programa de esa fecha</button>
      <span id="ses-estado" style="font-size:12px;color:var(--mut);align-self:center"></span></div>
    <div class="panel" style="padding:8px 12px"><b>${esc(sesFechaTxt(d.fecha))}${d.hora ? ' · ' + esc(d.hora) : ''}</b> <span class="badge">${esc(d.tipo || 'Reunión')}</span> ${sesEstBadge(r)}</div>
    ${avHtml(s, r)}`;
  const b = $('#ses-body'); b.oninput = b.onchange = sesCampo;
  b.onkeydown = ev => { if (ev.key === 'Enter' && ev.target && ev.target.id === 'av-q') { ev.preventDefault(); avClick({ dataset: { avAct: 'mapa-buscar' } }, s, r); } };
  sesEstado();
}

// Lista de la pestaña "Aviso de salida": las actividades fuera del local (por fecha, la más reciente primero)
function drawAvisoLista() {
  const s = S.ses, body = $('#ses-body'), hoy = isoLocal(new Date());
  const avs = s.list.filter(r => avFuera(r.data)).sort((a, b) => (b.data.fecha || '').localeCompare(a.data.fecha || ''));
  const card = r => {
    const d = r.data, col = (CATALOGO[r.sec] || {}).color || '#64748b', pasada = (d.fecha || '9999') < hoy;
    let res = ''; if (!s.todas) { const e = avEf(s, r); res = `✈ ${e.tipo} · ${e.totM} muchachos · ${e.totA} adultos${e.croquis ? ' · con croquis' : ''}`; }
    return `<div class="panel" data-ses-open="${esc(r.id)}" data-ses-de="${esc(r.sec)}" style="cursor:pointer;border-left:5px solid ${col};margin:8px 0">
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline"><b>${esc(sesFechaTxt(d.fecha))}${d.hora ? ' · ' + esc(d.hora) : ''}</b>
        <span>${s.todas ? `<span class="badge" style="background:${col};color:#fff">${esc(r.sec)}</span> ` : ''}<span class="badge" style="background:${pasada ? '#e2e8f0' : '#dcfce7'};color:${pasada ? '#475569' : '#166534'}">${pasada ? 'Realizada' : 'Próxima'}</span></span></div>
      <div style="font-size:15px;margin-top:2px">${esc(sesTitulo(d) || (d.aviso && d.aviso.nombre) || 'Salida sin nombre')}${d.lugar ? ` <small style="color:var(--mut)">· ${esc(d.lugar)}</small>` : ''}</div>
      ${res ? `<div style="font-size:12px;color:var(--mut);margin-top:4px">${esc(res)}</div>` : ''}</div>`;
  };
  body.innerHTML = `
    <div class="panel" style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">
      <div><h2 style="margin:0">${s.todas ? 'Avisos de salida de las 4 secciones' : 'Avisos de salida de ' + esc(s.sec)}</h2>
        <small style="color:var(--mut)">Aquí aparecen las actividades fuera del local (se detectan solas cuando el lugar de un programa no es “Local Scout”). Los datos se comparten con el programa de esa fecha.</small></div>
      ${s.puede ? '<button class="btn" data-ses-new="1">➕ Nuevo aviso de salida</button>' : ''}</div>
    ${s.err ? `<div class="hint" style="background:#fee2e2;color:#991b1b">⚠ ${esc(s.err)}</div>` : ''}
    ${avs.length ? avs.map(card).join('') : '<p class="empty">Aún no hay avisos de salida. Crea uno con el botón, o marca “fuera del local” en un programa.</p>'}`;
}


// Navegación entre el programa y el aviso de la misma fecha
async function avIr(a) {
  const s = S.ses; if (!s) return;
  if (s.t) await sesPersist();
  S.sesModo = a === 'aviso' ? 'aviso' : 'programa'; S.sesAbierta = s.abierta; window.scrollTo(0, 0);
  return viewProgramaSemanal();
}

// Programa -> aviso: si en la pestaña del aviso se cambia un dato que también es del programa (y el programa aún se puede editar), se escribe en el programa
// y se quita la copia del aviso. Devuelve true si se atendió (o se ignoró un valor a medias) y false si el campo es solo del aviso
function avPasa(s, r, k, val, e) {
  if (S.sesModo !== 'aviso' || sesBloq(r)) return false;
  const d = r.data, a = d.aviso, q = (o, t) => { if (o && o[t] !== undefined) delete o[t]; };
  if (k === 'lugar') { d.lugar = val; q(a, 'lugar'); }
  else if (k === 'sal.hora') { d.hora = val; q(a.sal, 'hora'); }
  else if (k === 'sal.fecha') {
    if (e.type !== 'change' || !/^\d{4}-\d{2}-\d{2}$/.test(val) || +val.slice(0, 4) < 2000) return 'ignora';   // al teclear el año, el navegador avisa en cada dígito
    d.fecha = val; s.mes = S.sesMes = val.slice(0, 7); q(a.sal, 'fecha');
  } else if (k === 'rAct.n') { sesProg(d).responsable = val; q(a.rAct, 'n'); }
  else if (k === 'tipo') {
    d.tipo = val === 'Excursión' ? 'Salida' : val === 'Campamento' ? 'Campamento' : (['Reunión', 'Salida', 'Campamento'].includes(d.tipo) ? 'Otro' : d.tipo); delete a.tipo;
  } else return false;
  return true;
}

// Guarda el aviso aunque el programa esté en validación o validado (el aviso no forma parte de lo que se valida)
function avGuardar(r) { r._avisoSucio = true; sesGuardar(); }

function avComprime(file, max) {
  return new Promise((ok, no) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, (max || 900) / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .72));
    };
    im.onerror = () => { URL.revokeObjectURL(u); no(new Error('No se pudo leer la imagen')); };
    im.src = u;
  });
}

// Cambios en los campos del aviso (data-av="ruta"). Las rutas con ":" son listas; las demás son "a.b" dentro de data.aviso
async function avCampo(e) {
  const s = S.ses, r = s && s.list.find(x => x.id === s.abierta), el = e.target; if (!r || !s.puede) return;
  const d = r.data, a = d.aviso = d.aviso || {}, k = el.dataset.av, chk = el.type === 'checkbox', val = chk ? el.checked : el.value;
  let redibuja = false;
  if (k === 'croquis') {
    if (e.type !== 'change' || !el.files || !el.files[0]) return;
    try { a.croquis = await avComprime(el.files[0], 900); } catch (er) { alert(er.message); return; }
    avGuardar(r); return avRedib();
  }
  const p = k.split(':');
  if (p[0] === 'sel') { a.sel = a.sel || {}; a.sel[p[1]] = !!val; redibuja = true; }
  else if (p[0] === 'cum') { a.cum = a.cum || {}; a.cum[p[1]] = val; }
  else if (p[0] === 'secs') { const act = AV_SECS.filter(x => (a.secs && a.secs.length ? a.secs : [s.sec]).includes(x)); const n = val ? [...new Set([...act, p[1]])] : act.filter(x => x !== p[1]); a.secs = n.length ? n : [s.sec]; redibuja = true; }
  else if (p[0] === 'extra') { const x = (a.extra || [])[+p[1]]; if (!x) return; x[p[2]] = val; }
  else if (p[0] === 'pick') {
    if (e.type !== 'change' || !val) return;
    const g = avEf(s, r).sc.find(x => x.k === val); if (!g) return;
    const o = a[p[1]] = a[p[1]] || {}; o.n = g.m.nombre; o.cargo = g.m.cargo || 'Scouter'; o.tel = g.m.tel || o.tel || '';
    if (p[1] === 'rAct') avPasa(s, r, 'rAct.n', o.n, e);
    redibuja = true;
  } else {
    if (chk && e.type === 'input') return;   // las casillas avisan dos veces (input y change)
    const pasa = avPasa(s, r, k, val, e);
    if (pasa === 'ignora') return;
    if (!pasa) {
      const q = k.split('.'); let o = a; for (let i = 0; i < q.length - 1; i++) o = o[q[i]] = o[q[i]] || {};
      o[q[q.length - 1]] = val;
    }
    if (k === 'fuera' || k === 'tipo' || k === 'sal.fecha') redibuja = true;
    if (pasa) { sesGuardar(); if (redibuja && e.type === 'change') avRedib(); return; }
  }
  if (chk && e.type === 'input') return;
  avGuardar(r);
  if (redibuja && e.type === 'change') avRedib();
}
function avRedib() { const y = window.scrollY; if (S.sesModo === 'aviso') drawAvisoDetalle(); else drawSesDetalle(); window.scrollTo(0, y); }

function avClick(btn, s, r) {
  const d = r.data, a = d.aviso = d.aviso || {}, act = btn.dataset.avAct;
  if (act === 'x-add') { a.extra = (a.extra || []).concat([{ n: '', cum: '', t: 'A' }]); }
  else if (act === 'x-del') { a.extra = (a.extra || []).filter((x, i) => i !== +btn.dataset.i); }
  else if (act === 'jov-todos' || act === 'jov-ninguno') { a.sel = a.sel || {}; avEf(s, r).jov.forEach(j => { a.sel[j.k] = act === 'jov-todos'; }); }
  else if (act === 'croquis-quitar') { delete a.croquis; }
  else if (act === 'maps') {
    const e = avEf(s, r), u = 'https://www.google.com/maps/dir/?api=1' + (e.mapaA ? '&origin=' + encodeURIComponent(e.mapaA) : '') + '&destination=' + encodeURIComponent(e.mapaB || e.lugar);
    window.open(u, '_blank', 'noopener'); return;
  }
  else if (act === 'mapa-buscar') return avBuscar();
  else if (act === 'mapa-usar') {
    const x = (s.avRes || [])[+btn.dataset.i]; if (!x) return;
    a.mapa = a.mapa || {}; a.mapa[btn.dataset.p === 'a' ? 'a' : 'b'] = { lat: x.lat, lon: x.lon, txt: x.txt }; delete a.mapa.v; s.avRes = null; s.avMsg = '';
    return avMapaGen(s, r);
  }
  else if (act === 'mapa-quitar-pt') { delete a.mapa; delete a.croquis; }
  else if (act === 'mapa-ajustar') { if (a.mapa) delete a.mapa.v; return avMapaGen(s, r); }
  else if (act === 'mapa-z' || act === 'mapa-mv') {
    const m = a.mapa || {}, v = m.v || avAjuste([m.a, m.b].filter(Boolean)); if (!v) return;
    if (act === 'mapa-z') v.z = Math.max(3, Math.min(18, v.z + (+btn.dataset.d)));
    else { const c = avMundo(v.lat, v.lon, v.z), n = avInv(c.x + (+btn.dataset.x) * AV_W / 3, c.y + (+btn.dataset.y) * AV_H / 3, v.z); v.lat = n.lat; v.lon = n.lon; }
    m.v = v; return avMapaGen(s, r);
  }
  avGuardar(r); avRedib();
}

// ---- Croquis con OpenStreetMap (sin clave): se busca el lugar con Nominatim, se arman los mosaicos del mapa en un canvas y se guarda como imagen ----
const AV_W = 800, AV_H = 520, AV_T = 256;
const avMundo = (lat, lon, z) => { const n = AV_T * Math.pow(2, z), sn = Math.sin(lat * Math.PI / 180); return { x: (lon + 180) / 360 * n, y: (0.5 - Math.log((1 + sn) / (1 - sn)) / (4 * Math.PI)) * n }; };
const avInv = (x, y, z) => { const n = AV_T * Math.pow(2, z); return { lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI, lon: x / n * 360 - 180 }; };
// Centro y zoom con los que caben todos los puntos
function avAjuste(pts) {
  if (!pts.length) return null;
  if (pts.length === 1) return { lat: pts[0].lat, lon: pts[0].lon, z: 16 };
  for (let z = 17; z >= 3; z--) {
    const w = pts.map(p => avMundo(p.lat, p.lon, z)), x0 = Math.min(...w.map(p => p.x)), x1 = Math.max(...w.map(p => p.x)), y0 = Math.min(...w.map(p => p.y)), y1 = Math.max(...w.map(p => p.y));
    if (x1 - x0 <= AV_W * .7 && y1 - y0 <= AV_H * .6 || z === 3) { const c = avInv((x0 + x1) / 2, (y0 + y1) / 2, z); return { lat: c.lat, lon: c.lon, z }; }
  }
}
const avTileDef = (z, x, y) => new Promise(ok => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = () => ok(null); im.src = `https://tile.openstreetmap.org/${z}/${x}/${y}.png`; });
// Dibuja el mapa. window.AV_TILE (z,x,y) -> Promise<imagen|null> permite sustituir la descarga de mosaicos (pruebas)
async function avDibuja(v, A, B) {
  const c = document.createElement('canvas'); c.width = AV_W; c.height = AV_H;
  const g = c.getContext('2d'), n = Math.pow(2, v.z), ct = avMundo(v.lat, v.lon, v.z), x0 = ct.x - AV_W / 2, y0 = ct.y - AV_H / 2, trabajos = []; let ok = 0;
  g.fillStyle = '#e5e7eb'; g.fillRect(0, 0, AV_W, AV_H);
  for (let tx = Math.floor(x0 / AV_T); tx <= Math.floor((x0 + AV_W) / AV_T); tx++) for (let ty = Math.floor(y0 / AV_T); ty <= Math.floor((y0 + AV_H) / AV_T); ty++) {
    if (ty < 0 || ty >= n) continue;
    trabajos.push((window.AV_TILE || avTileDef)(v.z, ((tx % n) + n) % n, ty).then(im => { if (im) { g.drawImage(im, Math.round(tx * AV_T - x0), Math.round(ty * AV_T - y0), AV_T, AV_T); ok++; } }));
  }
  await Promise.all(trabajos);
  if (!ok) throw new Error('No se pudieron descargar los mapas. Revisa tu conexión.');
  const pin = (p, letra, col) => {
    const w = avMundo(p.lat, p.lon, v.z), px = w.x - x0, py = w.y - y0;
    g.fillStyle = col; g.strokeStyle = '#fff'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(px, py); g.lineTo(px - 11, py - 24); g.lineTo(px + 11, py - 24); g.closePath(); g.fill();
    g.beginPath(); g.arc(px, py - 32, 16, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letra, px, py - 32);
  };
  if (A) pin(A, 'A', '#2563eb'); if (B) pin(B, 'B', '#dc2626');
  const filas = [[A, 'A', 'Salida', '#2563eb'], [B, 'B', 'Destino', '#dc2626']].filter(x => x[0]), alto = 10 + filas.length * 22;
  g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, AV_H - alto, AV_W, alto);
  g.font = '14px sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  filas.forEach(([p, l, t, col], i) => {
    let tx = `${l} · ${t}: ${p.txt}`; while (tx.length > 8 && g.measureText(tx).width > AV_W - 24) tx = tx.slice(0, -2);
    if (tx.length < `${l} · ${t}: ${p.txt}`.length) tx += '…';
    g.fillStyle = col; g.fillText(tx, 12, AV_H - alto + 16 + i * 22);
  });
  g.font = '11px sans-serif'; g.textAlign = 'right'; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(AV_W - 190, AV_H - alto - 16, 190, 16);
  g.fillStyle = '#333'; g.fillText('© OpenStreetMap contributors', AV_W - 6, AV_H - alto - 8);
  return c.toDataURL('image/jpeg', .82);
}
async function avMapaGen(s, r) {
  const a = r.data.aviso = r.data.aviso || {}, m = a.mapa || {}, pts = [m.a, m.b].filter(Boolean); if (!pts.length) return;
  s.avMsg = 'Armando el mapa…'; avResDom();
  try {
    const v = m.v || avAjuste(pts); a.croquis = await avDibuja(v, m.a, m.b); a.mapa = m; s.avMsg = '';
    avGuardar(r);
  } catch (er) { s.avMsg = er.message; }
  avRedib();
}
const avResHtml = s => `${s.avMsg ? `<div class="hint" style="margin:4px 0">${esc(s.avMsg)}</div>` : ''}${(s.avRes || []).map((x, i) => `<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--bd);padding:4px 0"><span style="flex:1;min-width:200px;font-size:13px">${esc(x.txt)}</span>
    <button type="button" class="btn sec" data-av-act="mapa-usar" data-i="${i}" data-p="a" style="padding:3px 10px;min-height:0;font-size:12px">A · Salida</button><button type="button" class="btn" data-av-act="mapa-usar" data-i="${i}" data-p="b" style="padding:3px 10px;min-height:0;font-size:12px">B · Destino</button></div>`).join('')}`;
function avResDom() { const el = $('#av-res'), s = S.ses; if (el && s) el.innerHTML = avResHtml(s); }
async function avBuscar() {
  const s = S.ses, q = String(($('#av-q') || {}).value || '').trim(); if (!s || !q) return;
  s.avQ = q; s.avMsg = 'Buscando…'; s.avRes = []; avResDom();
  try {
    const j = await (await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=mx&accept-language=es&q=' + encodeURIComponent(q))).json();
    s.avRes = (j || []).map(x => ({ lat: +x.lat, lon: +x.lon, txt: String(x.display_name || '').split(',').slice(0, 4).join(',').trim() })).filter(x => isFinite(x.lat) && isFinite(x.lon));
    s.avMsg = s.avRes.length ? 'Elige el resultado correcto:' : 'No se encontró. Prueba con la colonia y la ciudad, o la dirección completa.';
  } catch (er) { s.avMsg = 'No se pudo buscar (¿sin conexión?). Puedes subir una captura del mapa en su lugar.'; }
  avResDom();
}

// ---- Listado de membresía (membresia.json): lo carga un administrador; se guarda en las 4 secciones y actualiza nacimiento y vencimiento de los usuarios ya registrados ----
async function membresiaImportar(file) {
  let j; try { j = JSON.parse(await file.text()); } catch (e) { return alert('El archivo no es un membresia.json válido.'); }
  const per = ((j && j.personas) || []).filter(p => p && String(p.nombre || '').trim());
  if (!per.length) return alert('El archivo no trae personas.');
  let us; try { us = await API.scouts(); } catch (e) { return alert('No se pudo leer la lista de integrantes: ' + e.message); }
  const idx = {}; us.forEach(u => { idx[avKey(u.nombre)] = u; });
  const cambios = [];
  per.forEach(p => { const u = idx[avKey(p.nombre)]; if (!u) return; const nac = p.nac && String(u.fecha_nac || '').slice(0, 10) !== p.nac, ven = p.vence && String(u.vence || '').slice(0, 10) !== p.vence; if (nac || ven) cambios.push({ u, p, nac: !!nac, ven: !!ven }); });
  const sin = per.filter(p => !idx[avKey(p.nombre)]).length, sinCum = per.filter(p => !p.cum).length, conTel = per.filter(p => p.tel).length;
  if (!confirm(`Listado de membresía: ${per.length} personas (${conTel} con teléfono, ${sinCum} sin CUM).\n\n• Se guardará para los avisos de salida de las 4 secciones.\n• ${per.length - sin} ya están registradas en el sistema; a ${cambios.length} se les actualizará la fecha de nacimiento y/o el vencimiento.\n• ${sin} no están registradas (solo aparecerán en los avisos).\n\n¿Continuar?`)) return;
  try { const r = await API.membresiaPut({ generado: j.generado || '', personas: per }); if (r.fallas && r.fallas.length) alert('El listado no se pudo guardar en: ' + r.fallas.join(', ') + '. Revisa que el Code.gs nuevo esté publicado en esas secciones.'); }
  catch (e) { return alert('No se pudo guardar el listado: ' + e.message); }
  let ok = 0, mal = 0;
  for (let i = 0; i < cambios.length; i += 4) {
    await Promise.all(cambios.slice(i, i + 4).map(async ({ u, p, nac, ven }) => {
      try { await API.addUser({ email: u.email, nombre: u.nombre, rol: u.rol, seccion: u.seccion || '', asignados: (u.asignados || []).join(','), ...(nac ? { fecha_nac: p.nac } : {}), ...(ven ? { vence: p.vence } : {}) }); ok++; } catch (e) { mal++; }
    }));
  }
  toast(`Listado cargado ✓ (${per.length} personas)${cambios.length ? ` · usuarios actualizados: ${ok}${mal ? ', con error: ' + mal : ''}` : ''}`, 5000);
}
