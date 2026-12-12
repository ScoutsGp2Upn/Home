// Aviso de salida (formato de la ASMAC). Se guarda en data.aviso del programa semanal y solo guarda lo que el scouter escribe o cambia;
// todo lo demás se calcula del programa (lugar, fecha, hora, responsable) y de las listas de integrantes.
const AV_SECS = ['Manada', 'Tropa', 'Comunidad', 'Clan'];
const AV_CUENTA = { Manada: 'Lobatos', Tropa: 'Scouts', Comunidad: 'Caminantes', Clan: 'Rovers' };
const AV_TIPOS = ['Excursión', 'Campamento', 'Otra'];

// ¿Es fuera del local? Se deduce solo del lugar (si no dice "Local Scout"); el scouter puede forzarlo con la casilla
const avAuto = d => !!String(d.lugar || '').trim() && !/local\s*scout/i.test(d.lugar);
const avFuera = d => d.aviso && typeof d.aviso.fuera === 'boolean' ? d.aviso.fuera : avAuto(d);
const avPuedeVer = () => { const u = me(); return !!u && u.rol === 'scouter'; };
const avAsig = m => (Array.isArray(m.asignados) ? m.asignados : String(m.asignados || '').split(/[,;]/)).map(x => String(x).trim().toLowerCase()).filter(Boolean);

// CUM y teléfonos que ya se capturaron en avisos anteriores (el CUM no viene en la lista de integrantes, se recuerda de la última vez)
function avMemo(s, r) {
  const cum = {}, tel = {};
  s.list.filter(x => x.id !== r.id && x.data && x.data.aviso).sort((a, b) => (b.data.fecha || '').localeCompare(a.data.fecha || '')).forEach(x => {
    const a = x.data.aviso;
    Object.keys(a.cum || {}).forEach(k => { if (a.cum[k] && !cum[k]) cum[k] = a.cum[k]; });
    [[a.rLocal, ''], [a.rAct, (x.data.prog || {}).responsable]].forEach(([p, nd]) => { const n = sesNorm((p && p.n) || nd); if (n && p && p.tel && !tel[n]) tel[n] = p.tel; });
  });
  return { cum, tel };
}

// Aviso "efectivo": lo capturado + lo que se calcula del programa
function avEf(s, r) {
  const d = r.data, a = d.aviso || {}, P = sesProg(d), { fin } = sesDatosPdf(s, r), memo = avMemo(s, r);
  const v = (x, y) => (x === undefined || x === null || String(x).trim() === '' ? y : x);
  const tipoD = d.tipo === 'Salida' ? 'Excursión' : d.tipo === 'Campamento' ? 'Campamento' : 'Otra';
  const tipo = AV_TIPOS.includes(a.tipo) ? a.tipo : tipoD;
  const sa = a.sal || {}, rg = a.reg || {}, tr = a.transp || {};
  const resp = (p, nom, cargo) => { p = p || {}; const n = v(p.n, nom); return { n, cargo: v(p.cargo, n ? cargo : ''), tel: v(p.tel, memo.tel[sesNorm(n)] || '') }; };
  const secs = a.secs && a.secs.length ? AV_SECS.filter(x => a.secs.includes(x)) : [s.sec];
  const base = s.todos && s.todos.length ? s.todos : s.miembros, sel = a.sel || {}, ord = x => AV_SECS.indexOf(x || '');
  const on = (k, def) => sel[k] !== undefined ? !!sel[k] : def;
  const cumDe = k => v((a.cum || {})[k], memo.cum[k] || '');
  const jov = base.filter(m => m.email && m.rol !== 'scouter' && m.rol !== 'inactivo' && secs.includes(m.seccion || ''))
    .sort((x, y) => ord(x.seccion) - ord(y.seccion) || x.nombre.localeCompare(y.nombre)).map(m => { const k = m.email.toLowerCase(); return { m, k, on: on(k, true), cum: cumDe(k) }; });
  const sc = base.filter(m => m.email && m.rol === 'scouter').map(m => {
    const k = m.email.toLowerCase(), asig = avAsig(m), def = secs.includes(m.seccion || '') || secs.some(x => asig.includes(x.toLowerCase()));
    return { m, k, on: on(k, def), cum: cumDe(k) };
  }).sort((x, y) => (y.on - x.on) || x.m.nombre.localeCompare(y.m.nombre));
  const extra = (a.extra || []).map(x => ({ n: x.n || '', cum: x.cum || '', t: x.t === 'J' ? 'J' : 'A' }));
  const cuentas = {}; AV_SECS.forEach(x => { cuentas[AV_CUENTA[x]] = jov.filter(j => j.on && j.m.seccion === x).length; });
  return {
    fuera: avFuera(d), tipo, otra: v(a.otra, tipo === 'Otra' ? (d.tipo || '') : ''), nombre: v(a.nombre, sesTitulo(d) || ''), lugar: v(a.lugar, d.lugar || ''),
    sal: { lugar: v(sa.lugar, 'Local Scout'), fecha: v(sa.fecha, d.fecha || ''), hora: v(sa.hora, d.hora || '') },
    reg: { lugar: v(rg.lugar, 'Local Scout'), fecha: v(rg.fecha, d.fecha || ''), hora: v(rg.hora, fin || '') },
    transp: { auto: !!tr.auto, pub: !!tr.pub, otro: !!tr.otro, otroTxt: tr.otroTxt || '' },
    rLocal: resp(a.rLocal, '', ''), rAct: resp(a.rAct, P.responsable || '', 'Scouter'),
    secs, jov, sc, extra, cuentas, croquis: a.croquis || '', mapaA: v(a.mapaA, /local\s*scout/i.test(v(sa.lugar, 'Local Scout')) ? '' : v(sa.lugar, '')), mapaB: v(a.mapaB, v(a.lugar, d.lugar || '')),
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
function avHtml(s, r) {
  if (!avPuedeVer()) return '';
  const d = r.data, dis = s.puede ? '' : ' disabled', fuera = avFuera(d);
  const chk = `<label style="display:flex;gap:8px;align-items:center;font-size:15px;font-weight:700"><input type="checkbox" data-av="fuera"${fuera ? ' checked' : ''}${dis} style="width:auto"> ✈ Actividad fuera del local (requiere Aviso de salida)</label>`;
  if (!fuera) return `<div class="panel">${chk}<small style="color:var(--mut)">Se marca sola cuando el lugar no es “Local Scout”. Al marcarla se arma el Aviso de salida con los datos del programa.</small></div>`;
  const e = avEf(s, r), f = (lbl, inner, min) => `<div style="flex:1;min-width:${min || 150}px"><label class="lbl" style="font-size:12px">${lbl}</label>${inner}</div>`;
  const tx = (k, val, ph) => `<textarea rows="1" class="ag" data-una="1" data-av="${k}"${ph ? ` placeholder="${esc(ph)}"` : ''}${dis}>${esc(val)}</textarea>`;
  const inp = (k, val, type, ph) => `<input type="${type || 'text'}" data-av="${k}" value="${esc(val)}"${ph ? ` placeholder="${esc(ph)}"` : ''}${dis}>`;
  const sub = t => `<div style="font-size:12px;font-weight:700;color:var(--p);text-transform:uppercase;margin:14px 0 4px">${t}</div>`;
  const cb = (k, on, lbl) => `<label style="display:flex;gap:7px;align-items:center;font-size:14px"><input type="checkbox" data-av="${k}"${on ? ' checked' : ''}${dis} style="width:auto"> ${lbl}</label>`;
  const fila = (x, txt) => `<div style="display:flex;gap:8px;align-items:center;border-bottom:1px solid var(--bd);padding:4px 0">
      <input type="checkbox" data-av="sel:${esc(x.k)}"${x.on ? ' checked' : ''}${dis} style="width:auto"><span style="flex:1;min-width:130px;font-size:14px">${esc(x.m.nombre)} ${txt ? `<small style="color:var(--mut)">${esc(txt)}</small>` : ''}</span>
      <input type="text" data-av="cum:${esc(x.k)}" value="${esc(x.cum)}" placeholder="CUM"${dis} style="width:150px;padding:5px 8px;font-size:13px"></div>`;
  const cnt = AV_SECS.filter(x => e.secs.includes(x)).map(x => `${AV_CUENTA[x]}: <b>${e.cuentas[AV_CUENTA[x]]}</b>`).join(' · ');
  const resp = (k, t, p) => `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">${f(t + ' · Nombre', tx(k + '.n', p.n), 200)}${f('Cargo', tx(k + '.cargo', p.cargo), 110)}${f('Teléfono', inp(k + '.tel', p.tel, 'tel'), 130)}</div>`;
  return `<div class="panel" style="border-left:5px solid #3b82d4">
    ${chk}
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px"><b>✈ Aviso de salida</b>
      <button class="btn sec" data-ses-pdf="aviso" style="padding:6px 13px;min-height:0;font-size:13px" title="Portada, lista de participantes y programa P6.3 en un solo PDF">📄 Aviso de salida (PDF)</button></div>
    <small style="color:var(--mut)">Se llena solo con los datos del programa. Revisa lo que falta: responsable, transporte, croquis y CUM.${s.puede ? '' : ' (Solo lectura)'}</small>
    ${sub('Actividad')}
    <div style="display:flex;gap:8px;flex-wrap:wrap">${f('Tipo', `<select data-av="tipo"${dis}>${AV_TIPOS.map(t => `<option${e.tipo === t ? ' selected' : ''}>${t}</option>`).join('')}</select>`, 140)}
      ${e.tipo === 'Otra' ? f('¿Cuál? (servicio, reunión de trabajo…)', tx('otra', e.otra), 200) : ''}${f('Nombre de la actividad', tx('nombre', e.nombre), 220)}${f('Lugar', tx('lugar', e.lugar), 220)}</div>
    ${sub('Participantes')}
    <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center"><span style="font-size:13px">Secciones que van:</span>${AV_SECS.map(x => cb('secs:' + x, e.secs.includes(x), x)).join('')}</div>
    <div style="font-size:13px;margin:6px 0">${cnt} · <b>Muchachos: ${e.totM}</b> · <b>Scouters / adultos: ${e.totA}</b></div>
    <div style="font-size:12px;font-weight:700;margin-top:6px">Scouters / Dirigentes</div>
    ${e.sc.map(x => fila(x, '')).join('') || '<small style="color:var(--mut)">No hay scouters en la lista.</small>'}
    <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px"><span style="font-size:12px;font-weight:700">Jóvenes</span>
      ${s.puede ? '<span><button type="button" class="btn sec" data-av-act="jov-todos" style="padding:3px 10px;min-height:0;font-size:12px">✔ Todos</button> <button type="button" class="btn sec" data-av-act="jov-ninguno" style="padding:3px 10px;min-height:0;font-size:12px">Ninguno</button></span>' : ''}</div>
    ${e.jov.map(x => fila(x, e.secs.length > 1 ? x.m.seccion : '')).join('') || '<small style="color:var(--mut)">No hay integrantes de esas secciones.</small>'}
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
    <div style="display:flex;gap:8px;flex-wrap:wrap">${f('Punto de salida (para Google Maps)', tx('mapaA', e.mapaA, 'Si lo dejas vacío, Maps usa tu ubicación'), 200)}${f('Destino', tx('mapaB', e.mapaB), 200)}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0">
      <button type="button" class="btn sec" data-av-act="maps" style="padding:6px 13px;min-height:0;font-size:13px">🗺 Abrir ruta en Google Maps</button>
      ${s.puede ? '<span style="font-size:12px;color:var(--mut)">Toma la captura de la ruta y súbela aquí:</span>' : ''}</div>
    ${s.puede ? '<input type="file" accept="image/*" data-av="croquis">' : ''}
    ${e.croquis ? `<div style="margin-top:8px"><img src="${esc(e.croquis)}" alt="Croquis" style="max-width:100%;max-height:340px;border:1px solid var(--bd);border-radius:8px">${s.puede ? '<div><button type="button" class="btn sec" data-av-act="croquis-quitar" style="padding:3px 10px;min-height:0;font-size:12px;margin-top:4px">Quitar croquis</button></div>' : ''}</div>` : ''}
  </div>`;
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
  else {
    if (chk && e.type === 'input') return;   // las casillas avisan dos veces (input y change)
    const q = k.split('.'); let o = a; for (let i = 0; i < q.length - 1; i++) o = o[q[i]] = o[q[i]] || {};
    o[q[q.length - 1]] = val;
    if (k === 'fuera' || k === 'tipo') redibuja = true;
  }
  if (chk && e.type === 'input') return;
  avGuardar(r);
  if (redibuja && e.type === 'change') avRedib();
}
function avRedib() { const y = window.scrollY; drawSesDetalle(); window.scrollTo(0, y); }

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
  avGuardar(r); avRedib();
}
