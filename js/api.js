// Comunicación con el backend (Apps Script) o modo demo local
const API = (() => {
  const getActiveEndpoints = () => {
    const urls = [];
    if (CONFIG.API_URLS) {
      Object.entries(CONFIG.API_URLS).forEach(([sec, u]) => {
        if (u && typeof u === 'string' && u.trim()) urls.push({ sec, url: u.trim() });
      });
    }
    if (urls.length === 0 && CONFIG.API_URL && CONFIG.API_URL.trim()) {
      urls.push({ sec: 'default', url: CONFIG.API_URL.trim() });
    }
    return urls;
  };

  const isDemo = () => getActiveEndpoints().length === 0;
  let session = null; // {token, user, apiUrl}

  function getEndpointForSection(sec) {
    if (!sec || !CONFIG.API_URLS) return null;
    const norm = String(sec).trim().toLowerCase();
    for (const [k, url] of Object.entries(CONFIG.API_URLS)) {
      if (k.toLowerCase() === norm && url && typeof url === 'string') return url.trim();
    }
    return null;
  }

  function load() {
    try { session = JSON.parse(localStorage.getItem('bs_session') || 'null'); } catch (e) { session = null; }
    return session;
  }
  function save(s) { session = s; localStorage.setItem('bs_session', JSON.stringify(s)); }
  function logout() { session = null; localStorage.removeItem('bs_session'); }

  async function call(action, payload = {}, overrideUrl = null) {
    let url = overrideUrl;
    if (!url && session && session.user && session.user.seccion) {
      url = getEndpointForSection(session.user.seccion);
    }
    if (!url) {
      url = (session && session.apiUrl) || (pending && pending.apiUrl) || (getActiveEndpoints()[0] && getActiveEndpoints()[0].url);
    }
    if (!url) throw new Error('Servidor no configurado');
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // evita preflight CORS
      body: JSON.stringify({ action, token: session && session.token, ...payload })
    });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'Error del servidor');
    return j;
  }

  // ---- acceso: 1er ingreso con CUM -> crear contraseña; después correo + contraseña ----
  let pending = null; // {email, user, setupToken, apiUrl} (solo en memoria)
  const demoPass = () => { try { return JSON.parse(localStorage.getItem('bs_demo_pass') || '{}'); } catch (e) { return {}; } };
  const demoAsig = a => Array.isArray(a) ? a : String(a || '').split(',').map(x => x.trim()).filter(Boolean);

  // Devuelve {needsPassword:true} si debe crear contraseña; si no, deja la sesión iniciada.
  async function login(email, secret) {
    email = email.trim().toLowerCase();
    const endpoints = getActiveEndpoints();
    if (endpoints.length === 0) {
      const u = (CONFIG.DEMO_USERS || []).find(x => x.email === email);
      const pw = demoPass()[email];
      const user = u && { email: u.email, nombre: u.nombre, rol: u.rol, seccion: u.seccion, asignados: demoAsig(u.asignados) };
      if (!u) throw new Error('Correo o contraseña incorrectos');
      if (pw) {
        if (pw !== secret) throw new Error('Correo o contraseña incorrectos');
        save({ token: 'demo', user }); return { needsPassword: false };
      }
      if (u.cum.toUpperCase() !== secret.trim().toUpperCase()) throw new Error('Correo o contraseña incorrectos');
      pending = { email, user, cum: u.cum.toUpperCase() };
      return { needsPassword: true, user };
    }

    const attempts = await Promise.allSettled(
      endpoints.map(async ep => {
        const j = await call('login', { email, password: secret.trim() }, ep.url);
        return { ...j, apiUrl: ep.url, section: ep.sec };
      })
    );

    // Priorizar el endpoint que coincida exactamente con la sección del usuario
    const matching = attempts.find(a => {
      if (a.status !== 'fulfilled' || !a.value || !a.value.ok) return false;
      const u = a.value.user;
      if (!u) return false;
      if (u.seccion && a.value.section && u.seccion.toLowerCase() === a.value.section.toLowerCase()) return true;
      if (u.asignados && Array.isArray(u.asignados) && u.asignados.length && a.value.section) {
        return u.asignados.some(sec => sec.toLowerCase() === a.value.section.toLowerCase());
      }
      return false;
    });

    const successful = matching || attempts.find(a => a.status === 'fulfilled' && a.value && a.value.ok);
    if (!successful) {
      const specificErr = attempts.find(a => a.status === 'rejected' && a.reason && !String(a.reason.message).includes('incorrectos'));
      if (specificErr) throw specificErr.reason;
      throw new Error('Correo o contraseña incorrectos');
    }

    const j = successful.value;
    const asigSec = (j.user && j.user.asignados && j.user.asignados[0] !== '*' && j.user.asignados[0]) || '';
    const finalApiUrl = (j.user && j.user.seccion && getEndpointForSection(j.user.seccion)) || (asigSec && getEndpointForSection(asigSec)) || j.apiUrl;
    if (j.needsPassword) {
      pending = { email, user: j.user, setupToken: j.setupToken, apiUrl: finalApiUrl };
      return { needsPassword: true, user: j.user };
    }
    save({ token: j.token, user: j.user, apiUrl: finalApiUrl });
    return { needsPassword: false };
  }

  function pendingUser() { return pending && pending.user; }
  function cancelSetup() { pending = null; }

  async function setPassword(pw) {
    if (!pending) throw new Error('Vuelve a iniciar sesión');
    if (pw.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres');
    if (isDemo()) {
      if (pw.toUpperCase() === pending.cum) throw new Error('La contraseña no puede ser tu CUM');
      const m = demoPass(); m[pending.email] = pw; localStorage.setItem('bs_demo_pass', JSON.stringify(m));
      save({ token: 'demo', user: pending.user });
    } else {
      const j = await call('setPassword', { token: pending.setupToken, password: pw }, pending.apiUrl);
      save({ token: j.token, user: j.user, apiUrl: pending.apiUrl });
    }
    pending = null;
  }

  // ---- registros ----
  async function localRecords(email) {
    const all = await DB.byOwner('records', email);
    return all;
  }

  async function saveRecord(rec) {
    rec.updated = Date.now();
    rec.dirty = true;
    await DB.put('records', rec);
    return rec;
  }

  // Sube lo pendiente y baja lo nuevo. Devuelve true si hubo conexión.
  async function sync() {
    if (isDemo() || !session) return false;
    const email = session.user.email;
    const local = await localRecords(email);
    // fotos pendientes
    const photos = await DB.byOwner('photos', email);
    const pendingPhotos = photos.filter(p => p.dirty);
    for (const p of pendingPhotos) {
      let meta = { recType: p.recType || '', recTitle: p.recTitle || '', eje: p.eje || '', ref: p.ref || '', sendero: '' };
      for (const r of local) {
        const matched = (r.photos || []).find(ph => ph.id === p.id);
        if (matched) {
          meta.recType = r.type || '';
          meta.recTitle = (r.data && r.data.nombre) || r.title || '';
          meta.eje = (r.data && r.data.eje) || '';
          meta.ref = matched.ref || '';
          if (r.type === 'caminata' && r.data && Array.isArray(r.data.senderos)) {
            if (matched.ref) {
              meta.sendero = matched.ref;
            } else if (r.data.senderos.length === 1) {
              meta.sendero = r.data.senderos[0].sendero || '';
            }
          }
          break;
        }
      }
      await call('photoUp', { id: p.id, dataUrl: p.dataUrl, ...meta });
      p.dirty = false;
      await DB.put('photos', p);
    }
    const dirty = local.filter(r => r.dirty);
    const sentAt = {};
    dirty.forEach(r => sentAt[r.id] = r.updated);
    const j = await call('sync', {
      records: dirty.map(r => { const c = { ...r }; delete c.key; delete c.owner; return c; })
    });
    const map = {};
    local.forEach(r => map[r.id] = r);
    for (const s of j.records) {
      const l = map[s.id];
      if (l && l.dirty && l.updated !== sentAt[l.id]) continue; // cambió mientras sincronizaba
      if (!l || s.updated >= l.updated) {
        await DB.put('records', { ...s, key: email + '|' + s.id, owner: email, dirty: false });
      }
    }
    await pullHistory(email).catch(() => {});
    return true;
  }

  // Trae (solo lectura) lo que el joven hizo en otras secciones. Cada backend responde con lo que puede leer.
  // Máximo una vez cada 6 h; si un backend aún no tiene la acción "history", se ignora.
  async function pullHistory(email) {
    const u = session.user, k = 'bs_hist_' + email;
    if (u.rol !== 'scout' || Date.now() - (+localStorage.getItem(k) || 0) < 6 * 3600 * 1000) return;
    const res = await Promise.allSettled(getActiveEndpoints().map(ep => call('history', {}, ep.url)));
    if (!res.some(r => r.status === 'fulfilled')) return;
    const best = {};
    res.forEach(r => (r.status === 'fulfilled' ? r.value.records || [] : []).forEach(s => {
      if (s.sec && s.sec !== u.seccion && (!best[s.id] || s.updated > best[s.id].updated)) best[s.id] = s;
    }));
    const map = {};
    (await localRecords(email)).forEach(r => map[r.id] = r);
    for (const s of Object.values(best)) {
      const l = map[s.id];
      if (l && (l.dirty || l.updated >= s.updated)) continue;
      await DB.put('records', { ...s, key: email + '|' + s.id, owner: email, dirty: false });
    }
    localStorage.setItem(k, String(Date.now()));
  }

  // ---- fotos ----
  async function putPhoto(owner, id, dataUrl) {
    await DB.put('photos', { key: owner + '|' + id, owner, id, dataUrl, dirty: !isDemo() });
  }
  async function getPhoto(owner, id) {
    const p = await DB.get('photos', owner + '|' + id);
    if (p) return p.dataUrl;
    if (isDemo() || !session) return null;
    try {
      const j = await call('photoGet', { id, email: owner });
      if (j.dataUrl) { await DB.put('photos', { key: owner + '|' + id, owner, id, dataUrl: j.dataUrl, dirty: false }); }
      return j.dataUrl;
    } catch (e) { return null; }
  }

  function uint8ToBase64(bytes) {
    let binary = '';
    const len = bytes.byteLength;
    const chunkSize = 8192;
    for (let i = 0; i < len; i += chunkSize) {
      const chunk = bytes.subarray(i, Math.min(i + chunkSize, len));
      binary += String.fromCharCode.apply(null, chunk);
    }
    return btoa(binary);
  }

  // ---- pdf upload to Drive ----
  async function uploadPdf(owner, rec, bytes) {
    if (isDemo() || !session) return;
    const pdfBase64 = uint8ToBase64(bytes);
    const sendero = (rec.data && Array.isArray(rec.data.senderos) && rec.data.senderos[0] && (rec.data.senderos[0].sendero || rec.data.senderos[0].camino)) || '';
    return await call('pdfUp', {
      email: owner,
      id: rec.id,
      recType: rec.type,
      recTitle: rec.title,
      nombre: (rec.data && rec.data.nombre) || '',
      eje: (rec.data && rec.data.eje) || '',
      sendero: sendero,
      data: rec.data,
      pdfBase64
    });
  }

  // ---- scouter ----
  async function scouts() {
    if (isDemo()) {
      return (CONFIG.DEMO_USERS || []).map(u => ({ email: u.email, nombre: u.nombre, rol: u.rol, seccion: u.seccion, fecha_nac: u.fecha_nac || '', ingreso: u.ingreso || '', vence: u.vence || '', asignados: demoAsig(u.asignados) }));
    }
    const endpoints = getActiveEndpoints();
    const results = await Promise.allSettled(
      endpoints.map(async ep => {
        try {
          const j = await call('scouts', {}, ep.url);
          return (j.scouts || []).map(s => ({ ...s, apiUrl: ep.url, sectionKey: ep.sec }));
        } catch (e) {
          return [];
        }
      })
    );
    const norm = s => (s.nombre || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const map = {};
    results.forEach(r => {
      if (r.status === 'fulfilled' && Array.isArray(r.value)) {
        r.value.forEach(s => {
          const key = norm(s) || (s.email ? s.email.toLowerCase() : 'u_' + Math.random());
          if (!map[key]) {
            map[key] = s;
          } else {
            // Combinar registros duplicados entre hojas
            if (!map[key].email && s.email) map[key].email = s.email;
            if (!map[key].seccion && s.seccion) map[key].seccion = s.seccion;
            if (!map[key].fecha_nac && s.fecha_nac) map[key].fecha_nac = s.fecha_nac;
            if (!map[key].ingreso && s.ingreso) map[key].ingreso = s.ingreso;
            if (s.vence && (!map[key].vence || s.vence > map[key].vence)) map[key].vence = s.vence;   // si una hoja quedó atrasada, manda el vencimiento más reciente
            if (s.hasCum) map[key].hasCum = true;
            if (s.rol) map[key].rol = s.rol;
            if (s.asignados && s.asignados.length) map[key].asignados = s.asignados;
          }
        });
      }
    });
    const list = Object.values(map);
    list.sort((a, b) => (a.rol + (a.seccion || 'ZZZ') + a.nombre).localeCompare(b.rol + (b.seccion || 'ZZZ') + b.nombre));
    return list;
  }
  async function resetPass(email) {
    if (isDemo()) { const m = demoPass(); delete m[email]; localStorage.setItem('bs_demo_pass', JSON.stringify(m)); return; }
    const endpoints = getActiveEndpoints();
    // Intentar restablecer en todos los endpoints configurados donde exista el usuario
    await Promise.allSettled(
      endpoints.map(ep => call('resetPass', { email }, ep.url).catch(() => {}))
    );
  }
  // Copia un acta/ciclo de un scout a otros scouts. Devuelve cuántos se copiaron.
  async function copyRecord(ownerEmail, rec, targets, porNombre, deNombre) {
    if (!isDemo()) {
      const endpoints = getActiveEndpoints();
      let total = 0;
      for (const ep of endpoints) {
        try {
          const res = await call('copyRecord', { email: ownerEmail, id: rec.id, targets }, ep.url);
          if (res && res.copied) total += res.copied;
        } catch (e) {}
      }
      return total;
    }
    let n = 0;
    for (const t of targets) {
      const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const copy = JSON.parse(JSON.stringify(rec));
      Object.assign(copy, { id, key: t + '|' + id, owner: t, updated: Date.now(), dirty: false, copiedFrom: { por: porNombre, de: deNombre } });
      for (const p of copy.photos || []) {
        const d = await getPhoto(ownerEmail, p.id); if (d) await putPhoto(t, p.id, d);
      }
      await DB.put('records', copy); n++;
    }
    return n;
  }
  async function scoutRecords(email, seccion = null) {
    if (isDemo()) return (await localRecords(email)).filter(r => !r.deleted);
    const targetUrl = getEndpointForSection(seccion);
    if (targetUrl) {
      try {
        const j = await call('scoutRecords', { email }, targetUrl);
        if (j && j.ok && Array.isArray(j.records)) {
          return j.records.filter(r => !r.deleted);
        }
      } catch (e) {}
    }
    const endpoints = getActiveEndpoints();
    for (const ep of endpoints) {
      try {
        const j = await call('scoutRecords', { email }, ep.url);
        if (j && j.ok && Array.isArray(j.records) && j.records.length) {
          return j.records.filter(r => !r.deleted);
        }
      } catch (e) {}
    }
    return [];
  }

  // ---- registros a nivel sección (Fase 1): un archivo por sección en el Drive de esa sección (acciones secGet / secPut / secLock) ----
  const LOCK_TTL = 60000;   // el bloqueo de edición vence a los 60 s si no se renueva (el cliente lo renueva cada 20 s)
  const demoSecKey = sec => 'bs_demo_sec_' + sec;
  const demoSecRead = sec => { try { return JSON.parse(localStorage.getItem(demoSecKey(sec)) || '[]'); } catch (e) { return []; } };
  // Edita (y envía) el ciclo de una sección solo el scouter de esa sección; los administradores solo lo ven
  const secEscribe = (u, sec) => !!u && u.rol === 'scouter' && (String(u.seccion || '') === sec || (u.asignados || []).some(a => String(a).toLowerCase() === sec.toLowerCase()));
  // Los jóvenes del Clan arman sus propios programas del sábado: pueden crearlos, enviarlos y retirarlos (los validan los scouters de la sección)
  const secEscribeSes = (u, sec) => secEscribe(u, sec) || (!!u && u.rol === 'scout' && sec === 'Clan' && String(u.seccion || '') === 'Clan');
  const lockVivo = (l, now) => !!l && !l.deleted && Number(l.until) > now;
  const demoScouters = sec => (CONFIG.DEMO_USERS || []).filter(x => x.rol === 'scouter' && (x.seccion === sec || demoAsig(x.asignados).some(a => a.toLowerCase() === sec.toLowerCase())));
// ---- Reglas de la Mesa de integración (copia exacta de Code.gs; en producción las aplica el servidor) ----
// cicloSeccion.status: draft -> sent (en revisión) -> approved (versión publicada en 'cicloOficial'). Si hay otros scouters en la sección todos deben aprobar;
// si es el único, se aprueba al enviar. Un scouter puede pedir cambios: vuelve a draft con su comentario (rec.cambios).
// Varios ciclos por sección, cada uno con su periodo: 'cicloSeccion_<cid>' (cid p. ej. 2027-ENE) se publica en 'cicloOficial_<cid>'.
// El id antiguo 'cicloSeccion' (sin periodo) se publica en 'cicloOficial'. data.periodo = {ini:'2027-01', fin:'2027-04'} (mes inicial y final, ambos incluidos).
// Los ciclos enviados o aprobados no deben traslaparse.
// Informe mensual ('informe_AAAA-MM', un registro por sección y mes): usa el mismo flujo draft -> sent -> approved por mayoría (no publica ciclo oficial). Un informe aprobado se bloquea; cualquier scouter de la sección lo puede reabrir con un motivo (vote 'reopen').
function mesaSufijo_(id) { return String(id).slice(12); }
// Calendario del ciclo: actividades [{id, f, ff, tipo, txt}] con fecha. Se limpia lo que llega del cliente.
function calCicloData_(d) {
  var items = ((d && d.items) || []).filter(function (x) { return x && /^\d{4}-\d{2}-\d{2}$/.test(String(x.f || '')); }).slice(0, 80).map(function (x) {
    return { id: String(x.id || '').slice(0, 24), f: x.f, ff: /^\d{4}-\d{2}-\d{2}$/.test(String(x.ff || '')) && x.ff > x.f ? x.ff : '', tipo: String(x.tipo || '').slice(0, 40), txt: String(x.txt || '').slice(0, 120), v: Number(x.v) || 0 }; });
  return { periodo: (d && d.periodo) || null, items: items };
}
function mesaPeriodoErr_(p) {
  var re = /^\d{4}-(0[1-9]|1[0-2])$/;
  if (!p || !re.test(p.ini || '') || !re.test(p.fin || '')) return 'Falta el periodo del ciclo: Enero–Abril, Mayo–Agosto o Septiembre–Diciembre';
  if (p.fin < p.ini) return 'El mes final no puede ser anterior al mes inicial';
  var y = Number(p.ini.slice(0, 4)), m = Number(p.ini.slice(5)), t = y * 12 + m - 1 + 3, fin = Math.floor(t / 12) + '-' + ('0' + (t % 12 + 1)).slice(-2);
  if ([1, 5, 9].indexOf(m) < 0 || p.fin !== fin) return 'Los ciclos son de 4 meses y 3 por año: Enero–Abril, Mayo–Agosto o Septiembre–Diciembre';   // calendario homologado en todas las secciones
  return '';
}
function mesaVerificar_(recs, id, p) {
  var e = mesaPeriodoErr_(p); if (e) throw new Error(e);
  var hit = null;
  recs.forEach(function (x) { var q = x.data && x.data.periodo;
    if (x.type === 'cicloSeccion' && x.id !== id && !x.deleted && (x.status === 'sent' || x.status === 'approved') && q && q.ini && q.fin && p.ini <= q.fin && p.fin >= q.ini) hit = x; });
  if (hit) throw new Error('El periodo se traslapa con otro ciclo de la sección (' + hit.data.periodo.ini + ' a ' + hit.data.periodo.fin + '). Los ciclos no deben traslaparse.');
}
function mesaPublicar_(recs, ex, now) {
  if (ex.type === 'informe') {
    var ap = [ex.sentBy];
    ((ex.review && ex.review.req) || []).forEach(function (q) { var v = ex.review.votos[q.email]; if (v) ap.push(v.nombre); });
    ex.status = 'approved'; ex.approvedAt = now; ex.aprobo = ap;
    return;
  }
  var of = null, ofId = 'cicloOficial' + mesaSufijo_(ex.id), per = (ex.data && ex.data.periodo) || null;
  recs.forEach(function (x) { if (x.id === ofId) of = x; });
  if (!of) { of = { id: ofId, type: 'cicloOficial', sec: ex.sec, status: 'published', data: { versiones: [] }, updated: now }; recs.push(of); }
  var aprobo = [ex.sentBy];
  ((ex.review && ex.review.req) || []).forEach(function (q) { var v = ex.review.votos[q.email]; if (v) aprobo.push(v.nombre); });
  var n = of.data.versiones.length + 1;
  of.data.versiones.push({ v: n, final: (ex.data && ex.data.final) || [], cal: (ex.data && ex.data.calendario) || [], periodo: per, at: now, envio: ex.sentBy, aprobo: aprobo });
  of.data.periodo = per;
  of.updated = now;
  ex.status = 'approved'; ex.version = n; ex.approvedAt = now;
}
// Informe mensual: una insignia solo se registra en un día en que el joven estuvo presente en una sesión validada.
function infVerificar_(recs, d) {
  (d.insignias || []).forEach(function (x) {
    var ok = recs.some(function (s) { return s.type === 'sesion' && !s.deleted && s.asis && s.asis.estado === 'validada' && s.data && s.data.fecha === x.fecha && (s.data.asistencia || {})[String(x.em || '').toLowerCase()] === 'P'; });
    if (!ok) throw new Error((x.n || x.em) + ' no tiene asistencia validada el ' + x.fecha + ': la insignia "' + (x.insN || x.ins) + '" no se puede registrar en esa fecha');
  });
}
// Guardar / enviar / retirar el envío / nueva versión. Devuelve el registro a guardar.
function mesaPut_(recs, ex, r, me, scouters, now, sec) {
  if (r.type === 'calciclo') return { id: r.id, type: 'calciclo', sec: sec, status: 'open', data: calCicloData_(r.data), updated: now, by: me.nombre, byEmail: me.email };   // ajustes de fecha del calendario aprobado: no pasan por la Mesa
  var st = ex ? ex.status : 'draft', want = r.status === 'sent' ? 'sent' : 'draft';
  if (ex && ex.type === 'informe' && st === 'approved') return ex;   // un informe aprobado está bloqueado: se reabre con un motivo
  if (ex && ex.type === 'informe' && st === 'sent' && want === 'draft' && ex.sentByEmail !== me.email) return ex;   // en validación solo quien lo envió puede retirarlo
  if (want === 'sent' && st !== 'draft') return ex;
  var rec = { id: r.id, type: r.type, sec: sec, status: want, data: r.data || {}, updated: now, by: me.nombre, byEmail: me.email };
  if (ex && ex.version) rec.version = ex.version;
  if (want === 'draft' && st !== 'draft') { rec.data = ex.data; return rec; }
  if (want === 'draft') { if (ex && ex.cambios) rec.cambios = ex.cambios; if (ex && ex.reabierto) rec.reabierto = ex.reabierto; return rec; }
  if (r.type === 'informe') infVerificar_(recs, rec.data); else mesaVerificar_(recs, r.id, rec.data.periodo);
  var req = scouters.filter(function (s) { return s.email !== me.email; }).map(function (s) { return { email: s.email, nombre: s.nombre }; });
  rec.sentAt = now; rec.sentBy = me.nombre; rec.sentByEmail = me.email; rec.review = { req: req, votos: {}, n: scouters.length, need: Math.min(Math.floor(scouters.length / 2) + 1, req.length + 1) };   // mayoría de los scouters de la sección, contando a quien envía (1->1, 2->2, 3->2, 4->3)
  if (rec.review.need <= 1) mesaPublicar_(recs, rec, now);
  return rec;
}
// Un scouter (que no envió el ciclo) aprueba o pide cambios. Modifica ex.
function mesaRevisar_(recs, ex, me, vote, comment, now) {
  if (ex && ex.type === 'informe' && ex.status === 'approved' && vote === 'reopen') {
    if (!String(comment || '').trim()) throw new Error('Escribe el motivo para reabrir el informe');
    ex.status = 'draft'; ex.reabierto = { by: me.nombre, byEmail: me.email, comment: String(comment).trim(), at: now };
    delete ex.review; delete ex.sentAt; delete ex.sentBy; delete ex.sentByEmail; delete ex.approvedAt; delete ex.aprobo;
    ex.updated = now;
    return;
  }
  if (!ex || ex.status !== 'sent') throw new Error('El ciclo no está en revisión');
  if (ex.sentByEmail === me.email) throw new Error('Quien envía el ciclo no lo aprueba: lo revisan los otros scouters de la sección');
  if (vote === 'changes') {
    if (!String(comment || '').trim()) throw new Error('Escribe qué cambios pides');
    ex.status = 'draft'; ex.cambios = { by: me.nombre, byEmail: me.email, comment: String(comment).trim(), at: now };
    delete ex.review; delete ex.sentAt; delete ex.sentBy; delete ex.sentByEmail;
  } else {
    ex.review.votos[me.email] = { nombre: me.nombre, at: now };
    var hay = 1 + Object.keys(ex.review.votos).length, need = ex.review.need || (ex.review.req.length + 1);   // los ciclos enviados antes de esta regla pedían a todos
    if (hay >= need) { if (ex.type !== 'informe') mesaVerificar_(recs, ex.id, ex.data.periodo); mesaPublicar_(recs, ex, now); }
  }
  ex.updated = now;
}
// Sesiones (reunión, salida, campamento…): un registro 'ses_*' por sesión. Control por baseUpdated; el contenido (fecha, programa, asistencia, cuota, notas) lo arma el scouter.
// La validación cubre TODOS los campos del registro: borrador -> enviada (la validan los demás scouters) -> validada (bloqueada).
// Validan por mayoría de los scouters de la sección (cuenta quien envía): 1 -> 1, 2 -> 2, 3 -> 2, 4 -> 3. Si el único es quien envía, se valida al enviar.
// Si otro scouter quiere cambiar algo: pide cambios (vuelve a borrador), edita, y lo envía de nuevo para que el otro lo valide.
// Para corregir un registro validado hay que reabrirlo con un motivo: queda en la bitácora (rec.hist) con quién y qué cambió, y los demás scouters reciben el aviso hasta que lo marcan como visto.
function sesCuotaTxt_(c) { return c ? String(c.c || '') + '|' + String(c.o || '') + '|' + (Number(c.m) || 0) : ''; }
var SES_CAMPOS_ = [['fecha', 'Fecha'], ['hora', 'Hora de inicio'], ['tipo', 'Tipo'], ['lugar', 'Lugar'], ['titulo', 'Título'], ['notas', 'Notas']];
var SES_PROG_CAMPOS_ = [['responsable', 'Scouter responsable'], ['eje', 'Eje temático'], ['objetivo', 'Objetivo general'], ['anexos', 'Anexos / FAES'], ['seguridadOtra', 'Otra medida de seguridad']];
var SES_BLOQUE_CAMPOS_ = [['act', 'actividad'], ['dur', 'duración'], ['resp', 'responsable'], ['obj', 'objetivo'], ['mat', 'material'], ['desc', 'descripción']];
function sesTxt_(v) { return v == null ? '' : String(v); }
// Cambios entre dos versiones de los datos de una sesión: asistencia y cuota de cada integrante, campos de la cabecera y bloques del programa
function sesCambios_(a, b) {
  var A = a || {}, B = b || {}, out = [], ks = {}, as0 = A.asistencia || {}, as1 = B.asistencia || {}, cu0 = A.cuota || {}, cu1 = B.cuota || {};
  Object.keys(as0).concat(Object.keys(as1)).forEach(function (em) { if (ks['a' + em]) return; ks['a' + em] = 1; if ((as0[em] || '') !== (as1[em] || '')) out.push({ k: 'a', em: em, de: as0[em] || '', a: as1[em] || '' }); });
  Object.keys(cu0).concat(Object.keys(cu1)).forEach(function (em) { if (ks['c' + em]) return; ks['c' + em] = 1; if (sesCuotaTxt_(cu0[em]) !== sesCuotaTxt_(cu1[em])) out.push({ k: 'c', em: em, de: cu0[em] || null, a: cu1[em] || null }); });
  SES_CAMPOS_.forEach(function (f) { if (sesTxt_(A[f[0]]) !== sesTxt_(B[f[0]])) out.push({ k: 'f', f: f[0], n: f[1], de: sesTxt_(A[f[0]]), a: sesTxt_(B[f[0]]) }); });
  var P0 = A.prog || {}, P1 = B.prog || {};
  SES_PROG_CAMPOS_.forEach(function (f) { if (sesTxt_(P0[f[0]]) !== sesTxt_(P1[f[0]])) out.push({ k: 'f', f: 'prog.' + f[0], n: f[1], de: sesTxt_(P0[f[0]]), a: sesTxt_(P1[f[0]]) }); });
  var c0 = (P0.contribuye || []).slice().sort().join(','), c1 = (P1.contribuye || []).slice().sort().join(',');
  if (c0 !== c1) out.push({ k: 'f', f: 'prog.contribuye', n: 'Contribuye a la progresión', de: c0, a: c1 });
  var s0 = (P0.seguridad || []).length, s1 = (P1.seguridad || []).length;
  if (JSON.stringify((P0.seguridad || []).slice().sort()) !== JSON.stringify((P1.seguridad || []).slice().sort())) out.push({ k: 'f', f: 'prog.seguridad', n: 'Medidas de seguridad', de: s0 + ' marcadas', a: s1 + ' marcadas' });
  var bl0 = P0.bloques || [], bl1 = P1.bloques || [], m0 = {}, m1 = {};
  bl0.forEach(function (x) { m0[x.id] = x; }); bl1.forEach(function (x) { m1[x.id] = x; });
  bl1.forEach(function (x) {
    var o = m0[x.id];
    if (!o) { out.push({ k: 'b', op: 'add', act: x.act || '' }); return; }
    SES_BLOQUE_CAMPOS_.forEach(function (f) { if (sesTxt_(o[f[0]]) !== sesTxt_(x[f[0]])) out.push({ k: 'b', op: 'mod', act: x.act || o.act || '', f: f[0], n: f[1], de: sesTxt_(o[f[0]]), a: sesTxt_(x[f[0]]) }); });
  });
  bl0.forEach(function (x) { if (!m1[x.id]) out.push({ k: 'b', op: 'del', act: x.act || '' }); });
  var o0 = bl0.filter(function (x) { return !!m1[x.id]; }).map(function (x) { return x.id; }).join(), o1 = bl1.filter(function (x) { return !!m0[x.id]; }).map(function (x) { return x.id; }).join();
  if (o0 !== o1) out.push({ k: 'b', op: 'orden' });
  return out;
}
function sesionPut_(ex, r, me, now, sec) {
  var asis = (ex && ex.asis) || { estado: 'borrador' }, hist = JSON.parse(JSON.stringify((ex && ex.hist) || [])), d = r.data || {};
  if (r.deleted && asis.estado !== 'borrador') throw new Error('Un programa en validación o validado no se puede eliminar: reábrelo primero con "Corregir"');
  if (ex && ex.data && asis.estado !== 'borrador' && sesCambios_(ex.data, d).length)
    throw new Error('El programa, la asistencia y la cuota están ' + (asis.estado === 'enviada' ? 'en validación' : 'validados') + ' y no se pueden cambiar. ' + (asis.estado === 'enviada' ? 'Pide cambios o retira el envío.' : 'Usa "Corregir" para reabrirlos y avisar a los demás scouters.'));
  if (asis.estado === 'borrador' && asis.reabierta && asis.base) {   // una corrección en curso: todo lo que cambia queda en la bitácora
    var i = -1; hist.forEach(function (h, k) { if (h.tipo === 'reabrir') i = k; });
    if (i >= 0) {
      var cc = sesCambios_(asis.base, d);
      if (JSON.stringify(cc) !== JSON.stringify(hist[i].cambios || [])) { hist[i].cambios = cc; hist[i].editores = hist[i].editores || {}; hist[i].editores[me.email] = me.nombre; hist[i].mod = now; hist[i].vistos = {}; }
    }
  }
  var rec = { id: r.id, type: 'sesion', sec: sec, status: 'open', data: d, updated: now, by: me.nombre, byEmail: me.email, asis: asis, hist: hist };
  if (ex && ex.eval) rec.eval = ex.eval;   // la evaluación es un bloque aparte: guardar el programa no la toca
  return rec;
}
// Hoy (AAAA-MM-DD) en la zona del dispositivo (demo)
function sesHoy_(now) { var d = new Date(now); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
// Evaluación del programa (la hacen los scouters después de la actividad, con el programa ya validado). Es un bloque aparte: no pasa por los candados de la validación.
// ev = { items: { <id del bloque | 'total'>: { r: 'si' | 'parcial' | 'no' | 'noreal', n: comentario, rep: reprogramar } }, obs }
// Valor: Sí = 1, Parcial = 0.5, No = 0; "No se realizó" no cuenta. Total = promedio; es aprobatoria con más del 60 %.
var SES_EVAL_V_ = { si: 1, parcial: 0.5, no: 0 };
function sesEvalIds_(d) { var b = (d && d.prog && d.prog.bloques) || []; return b.length ? b.map(function (x) { return x.id; }) : ['total']; }
function sesEvalNorm_(ex, ev, cerrar, me, now) {
  var ids = sesEvalIds_(ex.data), items = {}, inn = (ev && ev.items) || {}, sum = 0, n = 0, falta = 0;
  ids.forEach(function (id) {
    var x = inn[id] || {}, r = (x.r === 'si' || x.r === 'parcial' || x.r === 'no' || x.r === 'noreal') ? x.r : '';
    if (!r) { falta++; return; }
    items[id] = { r: r, n: String(x.n || '').slice(0, 500) };
    if (r === 'noreal') items[id].rep = x.rep !== false; else { sum += SES_EVAL_V_[r]; n++; }
  });
  if (cerrar && falta) throw new Error('Falta evaluar ' + falta + ' actividad' + (falta === 1 ? '' : 'es') + ' antes de cerrar la evaluación');
  var pct = n ? Math.round(sum * 100 / n) : null;
  return { items: items, obs: String((ev && ev.obs) || '').slice(0, 1000), estado: cerrar ? 'cerrada' : 'borrador', pct: pct, aprueba: pct == null ? null : pct > 60, n: n, noreal: ids.length - falta - n, by: me.nombre, byEmail: me.email, at: now };
}
// Acciones sobre el registro: enviar, retirar, aprobar, cambios (pedir cambios), reabrir (corregir), visto (enterado), evaluar y cerrar (la evaluación). Modifica ex.
// Los jóvenes del Clan arman sus propios programas: pueden enviar y retirar; los validan los scouters de la sección (mayoría, sin contar a quien envía).
function sesAplicar_(ex, me, accion, motivo, scouters, now, ev) {
  if (!ex || ex.type !== 'sesion') throw new Error('No se encontró el programa');
  var esScouter = me.rol === 'scouter';
  if (!esScouter && ['enviar', 'retirar', 'visto'].indexOf(accion) < 0) throw new Error('Esto lo hacen los scouters de la sección');
  var asis = ex.asis || { estado: 'borrador' }, est = asis.estado, txt = String(motivo || '').trim(); ex.asis = asis; ex.hist = ex.hist || [];
  function log(tipo, extra) { var h = { at: now, by: me.nombre, email: me.email, tipo: tipo, texto: txt, vistos: {} }; if (extra) for (var k in extra) h[k] = extra[k]; ex.hist.push(h); return h; }
  function limpiar() { delete asis.req; delete asis.votos; delete asis.need; delete asis.n; delete asis.cEnv; }
  function validar(por) { asis.estado = 'validada'; asis.validadaAt = now; asis.reabierta = false; delete asis.base; delete asis.pedido; limpiar(); log('validacion', { texto: por }); }
  if (accion === 'visto') { ex.hist.forEach(function (h) { if (h.email !== me.email) h.vistos[me.email] = now; }); return ex; }
  if (accion === 'enviar') {
    if (est !== 'borrador') throw new Error('El programa ya fue enviado o está validado');
    if (!/^\d{2}:\d{2}$/.test(String((ex.data && ex.data.hora) || ''))) throw new Error('Falta la hora de inicio del programa: captúrala antes de enviarlo a validar');
    if (!Object.keys((ex.data && ex.data.asistencia) || {}).length) throw new Error('Marca la asistencia de al menos un integrante antes de enviar el programa a validar');
    if (!esScouter && !scouters.length) throw new Error('La sección no tiene scouters que validen el programa');
    asis.estado = 'enviada'; asis.envio = { nombre: me.nombre, email: me.email, at: now }; asis.votos = {}; delete asis.pedido;
    asis.req = scouters.filter(function (s) { return s.email !== me.email; }).map(function (s) { return { email: s.email, nombre: s.nombre }; });
    asis.n = scouters.length; asis.cEnv = esScouter ? 1 : 0;   // un joven que envía no cuenta como validador
    asis.need = Math.min(Math.floor(scouters.length / 2) + 1, asis.req.length + asis.cEnv);   // mayoría de los scouters, contando a quien envía si es scouter
    log('envio');
    if (asis.need <= asis.cEnv) validar('Validado al enviarlo: eres el único scouter de la sección');
  } else if (accion === 'retirar') {
    if (est !== 'enviada' || asis.envio.email !== me.email) throw new Error('Solo quien envió el programa puede retirar el envío');
    ex.hist.forEach(function (h) { if (h.tipo === 'envio' && h.email === me.email) asis.req.forEach(function (q) { h.vistos[q.email] = now; }); });   // el aviso del envío ya no tiene objeto
    asis.estado = 'borrador'; delete asis.envio; limpiar(); log('retiro');
  } else if (accion === 'aprobar') {
    if (est !== 'enviada') throw new Error('El programa no está en validación');
    if (asis.envio.email === me.email) throw new Error('Quien envía el programa no lo valida: lo revisan los otros scouters de la sección');
    if (!asis.req.some(function (q) { return q.email === me.email; })) throw new Error('Solo los scouters de la sección validan');
    asis.votos[me.email] = { nombre: me.nombre, at: now };
    var cEnv = asis.cEnv == null ? 1 : asis.cEnv, nombres = (cEnv ? [asis.envio.nombre] : []).concat(Object.keys(asis.votos).map(function (e) { return asis.votos[e].nombre; }));
    if (nombres.length >= asis.need) validar('Validado por ' + nombres.join(', ') + (asis.n > 2 ? ' (' + nombres.length + ' de ' + asis.n + ' scouters)' : ''));
  } else if (accion === 'cambios') {
    if (est !== 'enviada') throw new Error('El programa no está en validación');
    if (asis.envio.email === me.email) throw new Error('Quien envía el programa no pide cambios a su propio envío: puede retirarlo');
    if (!txt) throw new Error('Escribe qué cambios pides');
    asis.estado = 'borrador'; asis.pedido = { by: me.nombre, email: me.email, comment: txt, at: now }; delete asis.envio; limpiar(); log('cambios');
  } else if (accion === 'reabrir') {
    if (est !== 'validada') throw new Error('Solo se puede corregir un programa validado');
    if (ex.eval && ex.eval.estado === 'cerrada') throw new Error('Un programa ya evaluado no se puede corregir');
    if (!txt) throw new Error('Escribe el motivo de la corrección');
    delete ex.eval;   // una evaluación a medias ya no corresponde al programa corregido
    asis.estado = 'borrador'; asis.reabierta = true; asis.base = JSON.parse(JSON.stringify(ex.data || {}));
    log('reabrir', { cambios: [], editores: {} });
  } else if (accion === 'evaluar' || accion === 'cerrar') {
    if (est !== 'validada') throw new Error('Solo se evalúa un programa ya validado');
    if (ex.eval && ex.eval.estado === 'cerrada') throw new Error('La evaluación ya está cerrada y no se puede cambiar');
    if (String((ex.data || {}).fecha || '9999') > sesHoy_(now)) throw new Error('Un programa se evalúa después de realizarse: su fecha aún no llega');
    ex.eval = sesEvalNorm_(ex, ev, accion === 'cerrar', me, now);
    if (accion === 'cerrar') log('evaluacion', { texto: ex.eval.pct == null ? 'Evaluación cerrada: no se realizó ninguna actividad' : 'Evaluación cerrada: ' + ex.eval.pct + ' % (' + (ex.eval.aprueba ? 'aprobatoria' : 'no aprobatoria') + ')' });
  } else throw new Error('Acción no válida');
  ex.hist.forEach(function (h) { if (h.email !== me.email) h.vistos[me.email] = now; });   // actuar sobre el programa es enterarse de lo anterior
  ex.updated = now; ex.by = me.nombre; ex.byEmail = me.email;
  return ex;
}
// El programa que ve el joven: solo el eje temático (las actividades y el horario son sorpresa para que ningún sábado se pierda por saber qué toca)
function sesProgJoven_(d) {
  var p = d.prog; if (!p) return null;
  return { eje: p.eje || '' };
}
// Lo que recibe un joven de una sesión: fecha, hora de inicio, tipo, lugar y eje temático; sin actividades, notas ni la asistencia o cuota de los demás
function sesionParaJoven_(r, email) {
  var d = r.data || {}, em = String(email || '').toLowerCase(), ok = !!(r.asis && r.asis.estado === 'validada');   // el joven ve su asistencia y cuota solo cuando ya fueron validadas
  return { id: r.id, type: 'sesion', sec: r.sec, updated: r.updated, data: { fecha: d.fecha, hora: d.hora, tipo: d.tipo, lugar: d.lugar, prog: sesProgJoven_(d),
    mine: ok ? { a: (d.asistencia || {})[em] || '', c: (d.cuota || {})[em] || null } : { a: '', c: null } } };
}
// Columnas del calendario a las que va una actividad del administrador: secciones (Manada, Tropa, Comunidad, Clan) y/o 'Grupo' (Scouters y Dirigentes). Vacío = las de Provincia o las anteriores a esta función (solo Scouters y Dirigentes)
function calSecsEv_(s) { var ok = ['Manada', 'Tropa', 'Comunidad', 'Clan', 'Grupo'], out = []; (Array.isArray(s) ? s : []).forEach(function (x) { if (ok.indexOf(x) > -1 && out.indexOf(x) < 0) out.push(x); }); return out; }
// Calendario: lo que se publica de cada programa para los scouters de las otras secciones (solo fecha, hora, tipo, lugar, eje y estado)
function calEvento_(sec, r) {
  var d = r.data || {};
  if (r.type === 'evento') return { sec: 'Grupo', id: r.id, fecha: d.fecha || '', hora: d.hora || '', tipo: 'Reunión', lugar: d.lugar || '', eje: '', titulo: d.titulo || '', notas: d.notas || '', cat: d.cat || '', secs: calSecsEv_(d.secs), estado: 'validada', upd: r.updated || 0, del: !!r.deleted };
  return { sec: sec, id: r.id, fecha: d.fecha || '', hora: d.hora || '', tipo: d.tipo || 'Reunión', lugar: d.lugar || '', eje: (d.prog && d.prog.eje) || '', estado: (r.asis && r.asis.estado) || 'borrador' };
}
// Calendario del ciclo de una sección para los scouters de las otras: el del ciclo aprobado (con los ajustes de 'calciclo_') y las propuestas del ciclo en trabajo
function calCiclos_(sec, recs) {
  var out = [];
  function add(it, est, cid) { if (!it || !/^\d{4}-\d{2}-\d{2}$/.test(it.f || '')) return; out.push({ sec: sec, id: 'cal|' + cid + '|' + (it.id || it.f), k: 'ciclo', fecha: it.f, ff: it.ff || '', hora: '', tipo: it.tipo || '', titulo: it.txt || '', lugar: '', eje: '', estado: est, cid: cid }); }
  recs.forEach(function (r) {
    if (r.deleted) return;
    if (r.type === 'cicloOficial' && r.data && r.data.versiones && r.data.versiones.length) {
      var suf = String(r.id).slice(12), cc = null; recs.forEach(function (x) { if (x.type === 'calciclo' && !x.deleted && x.id === 'calciclo' + suf) cc = x; });
      var L = r.data.versiones[r.data.versiones.length - 1];
      if (cc && !(Number(cc.updated) > Number(L.at))) cc = null;   // los ajustes solo valen si son posteriores a la última versión aprobada
      ((cc && cc.data && cc.data.items) || L.cal || []).forEach(function (it) { add(it, 'aprobado', suf); });
    } else if (r.type === 'cicloSeccion' && r.status !== 'approved' && r.data && r.data.calendario) {
      r.data.calendario.forEach(function (it) { add(it, r.status === 'sent' ? 'enviado' : 'borrador', String(r.id).slice(12)); });
    }
  });
  return out;
}
// Las actividades de Scouters y Dirigentes se guardan igual en las 4 secciones: se deja una sola copia (la más reciente) y se descartan las eliminadas
function calUnicos_(ev) {
  var m = {}, out = [];
  ev.forEach(function (e) {
    if (e.sec !== 'Grupo') { out.push(e); return; }
    var o = m[e.id];
    if (!o) { m[e.id] = e; out.push(e); } else if ((e.upd || 0) > (o.upd || 0)) { out[out.indexOf(o)] = e; m[e.id] = e; }
  });
  return out.filter(function (e) { return !e.del; });
}
  // Lo que recibe el joven de sus insignias: solo las suyas, de informes aprobados (no ve los informes)
  function misInsignias_(recs, email, sec) {
    var em = String(email || '').toLowerCase(), l = [];
    recs.forEach(function (r) { if (r.type === 'informe' && r.status === 'approved') ((r.data && r.data.insignias) || []).forEach(function (x) { if (String(x.em || '').toLowerCase() === em) l.push({ ins: x.ins, fecha: x.fecha || '' }); }); });
    return { id: 'misInsignias', type: 'misInsignias', sec: sec, data: l };
  }
  async function secGet(sec) {
    if (isDemo()) {
      const u = session && session.user || {}, recs = demoSecRead(sec).filter(r => !r.deleted && r.type !== 'lock');
      if (u.rol === 'scout') {
        const clan = sec === 'Clan' && u.seccion === 'Clan';   // el Clan arma sus propios programas: ve las sesiones completas y la lista de integrantes
        const out = recs.filter(r => r.type === 'cicloOficial' || r.type === 'calciclo' || (r.type === 'sesion' && (clan || (r.asis && r.asis.estado === 'validada')))).map(r => r.type === 'calciclo' ? r : r.type === 'sesion' ? (clan ? r : sesionParaJoven_(r, u.email)) : ({ id: r.id, type: r.type, sec: r.sec, status: r.status, updated: r.updated, data: { periodo: r.data.periodo || null, versiones: r.data.versiones.slice(-1) } }));
        if (clan) out.push({ id: 'miembros', type: 'miembros', sec, data: (CONFIG.DEMO_USERS || []).filter(x => x.rol === 'scout' && x.seccion === 'Clan').map(x => ({ email: x.email, nombre: x.nombre })) });
        out.push(misInsignias_(recs, u.email, sec));
        return out;
      }
      return recs;
    }
    const url = getEndpointForSection(sec);
    if (!url) throw new Error('Sin servidor configurado para ' + sec);
    return (await call('secGet', { sec }, url)).records || [];
  }
  // Calendario de las 4 secciones para scouters: los programas con su fecha, hora, tipo, lugar, eje y estado. En producción el script de la sección propia consulta a los otros 3
  async function calPublico() {
    const u = session && session.user || {};
    if (u.rol !== 'scouter') throw new Error('Solo los scouters ven el calendario de todas las secciones');
    if (isDemo()) {
      const eventos = [];
      ['Manada', 'Tropa', 'Comunidad', 'Clan'].forEach(sec => { const recs = demoSecRead(sec); recs.filter(r => r.data && r.data.fecha && ((!r.deleted && r.type === 'sesion') || r.type === 'evento')).forEach(r => eventos.push(calEvento_(sec, r))); calCiclos_(sec, recs).forEach(e => eventos.push(e)); });
      return { eventos: calUnicos_(eventos), fallas: [] };
    }
    // Lectura directa: se le pide a CADA script el calendario de su sección con el token del scouter (los 4 comparten la firma del token).
    // Así no depende de que un script llame a otro (CAL_KEY, permiso de conexión externa, caché). 'motivos' dice por qué falló cada sección.
    const secs = getActiveEndpoints().filter(e => e.sec !== 'default');
    if (!secs.length) throw new Error('Sin servidor configurado');
    const res = await Promise.allSettled(secs.map(e => call('calPublico', { sec: e.sec, directo: 1 }, e.url)));
    const eventos = [], fallas = [], motivos = {};
    res.forEach((r, i) => { if (r.status === 'fulfilled') eventos.push(...(r.value.eventos || [])); else { fallas.push(secs[i].sec); motivos[secs[i].sec] = String(r.reason && r.reason.message || r.reason || 'sin respuesta'); } });
    if (fallas.length === secs.length) throw new Error(fallas.map(s => s + ': ' + motivos[s]).join(' · '));
    return { eventos: calUnicos_(eventos), fallas, motivos };
  }
  // Actividades de "Scouters y Dirigentes": solo un administrador; se guardan en las 4 secciones (op 'put' o 'del'). Devuelve {fallas:[secciones donde no se pudo guardar]}
  async function grupoEvento(op, record) {
    const u = session && session.user || {};
    if (u.rol !== 'scouter' || !(demoAsig(u.asignados).includes('*') || u.email === 'mic2.uruapan@scouts.org.mx' || u.email === 'admin.me.gp2.uruapan@gmail.com')) throw new Error('Solo los administradores pueden agregar actividades de Scouters y Dirigentes');
    const d = record.data || {};
    if (!/^evt_[A-Za-z0-9_-]{4,40}$/.test(String(record.id || ''))) throw new Error('Registro no válido');
    if (op === 'put') {
      if (!String(d.titulo || '').trim()) throw new Error('Escribe el nombre de la actividad');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.fecha || ''))) throw new Error('Elige la fecha');
      if (d.hora && !/^\d{2}:\d{2}$/.test(String(d.hora))) throw new Error('Hora no válida');
      if (d.cat !== 'prov' && !calSecsEv_(d.secs).length) throw new Error('Marca al menos una sección o Scouters y Dirigentes');
    }
    const secs = ['Manada', 'Tropa', 'Comunidad', 'Clan'], fallas = [];
    for (const sec of secs) {
      try {
        if (isDemo()) {
          const recs = demoSecRead(sec), i = recs.findIndex(x => x.id === record.id), ex = i >= 0 ? recs[i] : null;
          if (op === 'del' && !ex) continue;
          const rec = { id: record.id, type: 'evento', sec, updated: Date.now(), by: u.nombre || 'demo', data: op === 'del' ? ex.data : { titulo: String(d.titulo).trim().slice(0, 80), fecha: d.fecha, hora: d.hora || '', lugar: String(d.lugar || '').slice(0, 80), notas: String(d.notas || '').slice(0, 200), cat: d.cat === 'prov' ? 'prov' : '', secs: d.cat === 'prov' ? [] : calSecsEv_(d.secs) } };
          if (op === 'del') rec.deleted = true;
          if (i >= 0) recs[i] = rec; else recs.push(rec);
          localStorage.setItem(demoSecKey(sec), JSON.stringify(recs));
        } else {
          const url = getEndpointForSection(sec);
          if (!url) throw new Error('Sin servidor configurado para ' + sec);
          await call('grupoEvento', { sec, op, record: { id: record.id, data: d } }, url);
        }
      } catch (e) { fallas.push(sec); }
    }
    if (fallas.length === secs.length) throw new Error('No se pudo guardar la actividad. Revisa tu conexión e intenta de nuevo.');
    return { fallas };
  }
  // Listado de membresía (CUM, vencimiento, nacimiento, teléfonos de adultos): solo un administrador; se guarda como registro 'membresia' en las 4 secciones (lo leen los scouters con secGet)
  async function membresiaPut(data) {
    const u = session && session.user || {};
    if (u.rol !== 'scouter' || !(demoAsig(u.asignados).includes('*') || u.email === 'mic2.uruapan@scouts.org.mx' || u.email === 'admin.me.gp2.uruapan@gmail.com')) throw new Error('Solo los administradores pueden cargar el listado de membresía');
    const src = (data && data.personas) || [];
    if (!src.length || src.length > 600) throw new Error('El listado está vacío o es demasiado grande');
    const secs = ['Manada', 'Tropa', 'Comunidad', 'Clan'], fallas = [];
    for (const sec of secs) {
      try {
        if (isDemo()) {
          const recs = demoSecRead(sec), i = recs.findIndex(x => x.id === 'membresia'), rec = { id: 'membresia', type: 'membresia', sec, updated: Date.now(), by: u.nombre || 'demo', data: { version: 1, generado: data.generado || '', personas: src } };
          if (i >= 0) recs[i] = rec; else recs.push(rec);
          localStorage.setItem(demoSecKey(sec), JSON.stringify(recs));
        } else {
          const url = getEndpointForSection(sec);
          if (!url) throw new Error('Sin servidor configurado para ' + sec);
          await call('membresiaPut', { sec, data: { generado: data.generado || '', personas: src } }, url);
        }
      } catch (e) { fallas.push(sec); }
    }
    if (fallas.length === secs.length) throw new Error('No se pudo guardar el listado. Revisa tu conexión e intenta de nuevo.');
    return { fallas };
  }
  // ---- Inventario y Finanzas del Grupo: libros de movimientos en el Drive de la cuenta de administración (5.º Apps Script, CONFIG.GRUPO_URL) ----
  // Cada movimiento lo captura un administrador (queda 'pending') y lo valida OTRO ('approved') o lo devuelve ('rejected'); con un solo administrador se aprueba al capturar.
  const esAdminU = u => !!u && u.rol === 'scouter' && (demoAsig(u.asignados).includes('*') || u.email === 'mic2.uruapan@scouts.org.mx' || u.email === 'admin.me.gp2.uruapan@gmail.com');
  const demoGrupoKey = doc => 'bs_demo_grupo_' + doc;
  const demoGrupoRead = doc => { try { return JSON.parse(localStorage.getItem(demoGrupoKey(doc)) || '[]'); } catch (e) { return []; } };
  const demoAdmins = () => Math.max(1, (CONFIG.DEMO_USERS || []).filter(esAdminU).length);
  const grupoUrl = () => { const u = String(CONFIG.GRUPO_URL || '').trim(); if (!u) throw new Error('Falta la dirección del script del Grupo (GRUPO_URL en js/config.js)'); return u; };
  async function grupoGet(doc) {
    const u = session && session.user || {};
    if (!esAdminU(u) && u.rol !== 'scouter') throw new Error('Solo los scouters pueden consultar Inventario y Finanzas');   // los administradores capturan; los demás scouters solo consultan
    if (isDemo()) return { movs: demoGrupoRead(doc), admins: demoAdmins(), me: u.email };
    const j = await call('grupoGet', { doc }, grupoUrl());
    return { movs: j.movs || [], admins: j.admins || 1, me: j.me || u.email };
  }
  // op 'put' {mov} · 'del' {id} · 'review' {id, aprobar, nota}. Devuelve {mov?}
  async function grupoMov(doc, op, p) {
    const u = session && session.user || {};
    if (!esAdminU(u)) throw new Error('Solo los administradores pueden usar Inventario y Finanzas');
    if (!isDemo()) { const j = await call('grupoMov', { doc, op, byName: u.nombre || '', ...p }, grupoUrl()); return { mov: j.mov || null, n: j.n || 0 }; }
    const movs = demoGrupoRead(doc), id = String((p.mov && p.mov.id) || p.id || ''), i = movs.findIndex(x => x.id === id), ex = i >= 0 ? movs[i] : null, now = Date.now();
    if (op === 'putLote') {   // varios movimientos de una vez (carga inicial), con las mismas reglas que uno por uno
      if (!/^[A-Za-z0-9_-]{3,40}$/.test(String(p.lote || '')) || !(p.movs || []).length || p.movs.length > 500) throw new Error('Lote no válido');
      if (movs.some(x => x.lote === p.lote)) throw new Error('Ese lote ya fue cargado');
      p.movs.forEach(m => {
        if (!/^mv_[A-Za-z0-9_-]{4,40}$/.test(String(m.id || '')) || movs.some(x => x.id === m.id) || !m.tipo || !/^\d{4}-\d{2}-\d{2}$/.test(String(m.fecha || ''))) throw new Error('Movimiento no válido o repetido en el lote');
        const o = { ...JSON.parse(JSON.stringify(m)), lote: p.lote, status: doc === 'equipo' || demoAdmins() <= 1 ? 'approved' : 'pending', ts: now, by: u.nombre || u.email, byEmail: u.email };
        if (o.status === 'approved') o.rev = { by: o.by, byEmail: u.email, ts: now, auto: true };
        movs.push(o);
      });
      localStorage.setItem(demoGrupoKey(doc), JSON.stringify(movs));
      return { mov: null, n: p.movs.length };
    }
    if (op === 'reviewLote') {
      let n = 0, propios = 0;
      movs.forEach(x => {
        if (x.lote !== p.lote || x.status !== 'pending') return;
        if (x.byEmail === u.email) { propios++; return; }
        x.status = p.aprobar === true ? 'approved' : 'rejected'; x.rev = { by: u.nombre || u.email, byEmail: u.email, ts: now, nota: String(p.nota || '').slice(0, 200) }; n++;
      });
      if (!n) throw new Error(propios ? 'Lo debe validar otro administrador' : 'No hay movimientos pendientes en ese lote');
      localStorage.setItem(demoGrupoKey(doc), JSON.stringify(movs));
      return { mov: null, n };
    }
    if (!/^mv_[A-Za-z0-9_-]{4,40}$/.test(id)) throw new Error('Movimiento no válido');
    let out = null;
    if (op === 'put') {
      if (ex) throw new Error('Ese movimiento ya existe');
      if (!p.mov || !p.mov.tipo || !/^\d{4}-\d{2}-\d{2}$/.test(String(p.mov.fecha || ''))) throw new Error('Movimiento no válido');
      out = { ...JSON.parse(JSON.stringify(p.mov)), status: doc === 'equipo' || demoAdmins() <= 1 ? 'approved' : 'pending', ts: now, by: u.nombre || u.email, byEmail: u.email };
      if (out.status === 'approved') out.rev = { by: out.by, byEmail: u.email, ts: now, auto: true };
      movs.push(out);
    } else {
      if (!ex) throw new Error('El movimiento no existe');
      if (ex.status !== 'pending') throw new Error('Ese movimiento ya fue ' + (ex.status === 'approved' ? 'aprobado' : 'devuelto'));
      if (op === 'del') { if (ex.byEmail !== u.email) throw new Error('Solo quien lo capturó puede retirarlo'); movs.splice(i, 1); }
      else if (op === 'review') {
        if (ex.byEmail === u.email) throw new Error('Lo debe validar otro administrador');
        ex.status = p.aprobar === true ? 'approved' : 'rejected'; ex.rev = { by: u.nombre || u.email, byEmail: u.email, ts: now, nota: String(p.nota || '').slice(0, 200) }; out = ex;
      } else throw new Error('Operación no válida');
    }
    localStorage.setItem(demoGrupoKey(doc), JSON.stringify(movs));
    return { mov: out };
  }
  // Devuelve {record}, {conflict:true, record} si otro scouter lo cambió antes, o {locked:true, by} si otro scouter lo está editando ahora
  async function secPut(sec, record, cid) {
    if (isDemo()) {   // mismas reglas que el servidor
      const recs = demoSecRead(sec), i = recs.findIndex(x => x.id === record.id), ex = i >= 0 && !recs[i].deleted ? recs[i] : null, now = Date.now(), u = session && session.user || {};
      if (!secEscribeSes(u, sec) || (u.rol === 'scout' && record.type !== 'sesion')) throw new Error('Sin permiso para editar esta sección');
      if (String(record.id).indexOf('cicloOficial') === 0 || String(record.id).indexOf('lock_') === 0 || (record.type === 'sesion') !== (String(record.id).indexOf('ses_') === 0)
        || (record.type === 'cicloSeccion' && !/^cicloSeccion(_[A-Za-z0-9-]{1,24})?$/.test(record.id))
        || (record.type === 'informe') !== /^informe_\d{4}-(0[1-9]|1[0-2])$/.test(record.id)
        || (record.type === 'calciclo') !== /^calciclo_[A-Za-z0-9-]{1,24}$/.test(record.id)) throw new Error('Registro no válido');
      if (record.deleted && ex && record.type === 'cicloSeccion' && (ex.status !== 'draft' || ex.version)) throw new Error('Solo se puede eliminar un ciclo en borrador que nunca se aprobó');
      if (record.deleted && ex && record.type === 'informe' && ex.status !== 'draft') throw new Error('Solo se puede eliminar un informe en borrador');
      const lk = recs.find(x => x.id === 'lock_' + record.id);
      if (lockVivo(lk, now) && !(lk.byEmail === u.email && lk.cid === cid)) return { locked: true, by: lk.by };
      if (ex && Number(record.baseUpdated || 0) !== Number(ex.updated || 0)) return { conflict: true, record: ex };
      const yo = { nombre: u.nombre || 'demo', email: u.email || '', rol: u.rol };
      const rec = record.type === 'sesion' ? sesionPut_(ex, record, yo, now, sec) : mesaPut_(recs, ex, record, yo, demoScouters(sec), now, sec);
      if (record.deleted) rec.deleted = true;
      if (i >= 0) recs[i] = rec; else recs.push(rec);
      localStorage.setItem(demoSecKey(sec), JSON.stringify(recs));
      return { record: rec };
    }
    const url = getEndpointForSection(sec);
    if (!url) throw new Error('Sin servidor configurado para ' + sec);
    const j = await call('secPut', { sec, record, cid }, url);
    return j.locked ? { locked: true, by: j.by } : j.conflict ? { conflict: true, record: j.record } : { record: j.record };
  }
  // Un scouter que no envió el ciclo lo aprueba (vote 'approve') o pide cambios (vote 'changes' + comment). Devuelve {record} o {conflict:true, record}
  async function secReview(sec, o) {
    if (isDemo()) {
      const recs = demoSecRead(sec), ex = recs.find(x => x.id === (o.id || 'cicloSeccion')), u = session && session.user || {};
      if (!secEscribe(u, sec)) throw new Error('Solo los scouters de la sección pueden revisar el ciclo');
      if (ex && Number(o.baseUpdated || 0) !== Number(ex.updated || 0)) return { conflict: true, record: ex };
      mesaRevisar_(recs, ex, { nombre: u.nombre || 'demo', email: u.email || '' }, o.vote, o.comment, Date.now());
      localStorage.setItem(demoSecKey(sec), JSON.stringify(recs));
      return { record: ex };
    }
    const url = getEndpointForSection(sec);
    if (!url) throw new Error('Sin servidor configurado para ' + sec);
    const j = await call('secReview', { sec, id: o.id || 'cicloSeccion', vote: o.vote, comment: o.comment || '', baseUpdated: o.baseUpdated }, url);
    return j.conflict ? { conflict: true, record: j.record } : { record: j.record };
  }
  // Asistencia y cuota de una sesión: accion = enviar | retirar | aprobar | cambios | reabrir | visto (con motivo cuando hace falta). Devuelve {record} o {conflict:true, record}
  async function sesAccion(sec, o) {
    if (isDemo()) {
      const recs = demoSecRead(sec), ex = recs.find(x => x.id === o.id && !x.deleted), u = session && session.user || {};
      if (!secEscribeSes(u, sec)) throw new Error('Solo los scouters de la sección pueden hacer esto');
      if (ex && o.accion !== 'visto' && Number(o.baseUpdated || 0) !== Number(ex.updated || 0)) return { conflict: true, record: ex };
      sesAplicar_(ex, { nombre: u.nombre || 'demo', email: u.email || '', rol: u.rol }, o.accion, o.motivo, demoScouters(sec), Date.now(), o.eval);
      localStorage.setItem(demoSecKey(sec), JSON.stringify(recs));
      return { record: ex };
    }
    const url = getEndpointForSection(sec);
    if (!url) throw new Error('Sin servidor configurado para ' + sec);
    const j = await call('sesAccion', { sec, id: o.id, accion: o.accion, motivo: o.motivo || '', eval: o.eval || null, baseUpdated: o.baseUpdated }, url);
    return j.conflict ? { conflict: true, record: j.record } : { record: j.record };
  }
  // Bloqueo de edición: el primer scouter que entra lo toma; los demás ven el apartado bloqueado. Se renueva cada 20 s y vence a los 60 s.
  // Devuelve {held:false} si lo tienes tú, o {held:true, by, until} si lo tiene otro. release:true lo libera (solo si es tuyo).
  async function secLock(sec, id, cid, release) {
    if (isDemo()) {
      const recs = demoSecRead(sec), lid = 'lock_' + id, i = recs.findIndex(x => x.id === lid), ex = i >= 0 ? recs[i] : null, now = Date.now(), u = session && session.user || {};
      if (!secEscribe(u, sec)) throw new Error('Sin permiso para editar esta sección');
      const vivo = lockVivo(ex, now), mio = vivo && ex.byEmail === u.email && ex.cid === cid;
      if (release) { if (mio) { recs[i] = { ...ex, until: 0 }; localStorage.setItem(demoSecKey(sec), JSON.stringify(recs)); } return { held: false }; }
      if (vivo && !mio) return { held: true, by: ex.by, until: ex.until };
      const rec = { id: lid, type: 'lock', sec, by: u.nombre || 'demo', byEmail: u.email || '', cid, until: now + LOCK_TTL, updated: now };
      if (i >= 0) recs[i] = rec; else recs.push(rec);
      localStorage.setItem(demoSecKey(sec), JSON.stringify(recs));
      return { held: false, until: rec.until };
    }
    const url = getEndpointForSection(sec);
    if (!url) throw new Error('Sin servidor configurado para ' + sec);
    const j = await call('secLock', { sec, id, cid, release: !!release }, url);
    return j.held ? { held: true, by: j.by, until: j.until } : { held: false, until: j.until };
  }

  async function updateScoutRecord(email, record, seccion = null) {
    if (isDemo()) {
      record.updated = Date.now();
      await DB.put('records', { ...record, key: email + '|' + record.id, owner: email, dirty: false });
      return { ok: true };
    }
    const targetUrl = getEndpointForSection(seccion);
    if (targetUrl) {
      try {
        const j = await call('updateScoutRecord', { email, record }, targetUrl);
        if (j && j.ok) return j;
      } catch (e) {}
    }
    const endpoints = getActiveEndpoints();
    for (const ep of endpoints) {
      try {
        const j = await call('updateScoutRecord', { email, record }, ep.url);
        if (j && j.ok) return j;
      } catch (e) {}
    }
    throw new Error('No se pudo guardar la validación en el servidor');
  }

  async function deleteScoutRecord(email, id, seccion = null) {
    if (isDemo()) {
      await DB.delete('records', email + '|' + id);
      return { ok: true };
    }
    const targetUrl = getEndpointForSection(seccion);
    if (targetUrl) {
      try {
        const j = await call('deleteScoutRecord', { email, id }, targetUrl);
        if (j && j.ok) return j;
      } catch (e) {}
    }
    const endpoints = getActiveEndpoints();
    for (const ep of endpoints) {
      try {
        const j = await call('deleteScoutRecord', { email, id }, ep.url);
        if (j && j.ok) return j;
      } catch (e) {}
    }
    throw new Error('No se pudo eliminar el registro en el servidor');
  }

  async function addUser(userData) {
    if (isDemo()) {
      const u = {
        email: userData.email.trim().toLowerCase(),
        nombre: userData.nombre.trim(),
        fecha_nac: userData.fecha_nac || '',
        ingreso: userData.ingreso || '',
        vence: userData.vence || '',
        cum: userData.cum ? userData.cum.trim().toUpperCase() : '',
        rol: userData.rol || 'scout',
        seccion: userData.seccion || '',
        asignados: userData.asignados || ''
      };
      const lista = (CONFIG.DEMO_USERS = CONFIG.DEMO_USERS || []), i = lista.findIndex(x => x.email === u.email || x.email === String(userData.old_email || '').toLowerCase());
      if (i >= 0) {   // igual que el servidor: si ya existe se actualiza y solo cambia lo que viene en la petición
        const x = lista[i], p = userData;
        x.email = u.email; x.nombre = u.nombre; x.rol = u.rol; x.seccion = u.seccion;
        if (p.fecha_nac) x.fecha_nac = u.fecha_nac;
        if (p.cum) x.cum = u.cum;
        if (p.asignados) x.asignados = u.asignados;
        if (p.ingreso !== undefined) x.ingreso = u.ingreso;
        if (p.vence !== undefined) x.vence = u.vence;
        return { ok: true, user: x };
      }
      lista.push(u);
      return { ok: true, user: u };
    }
    const endpoints = getActiveEndpoints();
    // Replicar en todos los endpoints configurados para mantener sincronizadas las hojas
    const results = await Promise.allSettled(
      endpoints.map(ep => call('addUser', userData, ep.url))
    );
    const success = results.find(r => r.status === 'fulfilled' && r.value && r.value.ok);
    if (!success) {
      const err = results.find(r => r.status === 'rejected' && r.reason);
      throw new Error((err && err.reason && err.reason.message) || 'Error al registrar el usuario');
    }
    return success.value;
  }

  async function deleteUser(query) {
    if (isDemo()) {
      CONFIG.DEMO_USERS = (CONFIG.DEMO_USERS || []).filter(u => u.email !== query.email && u.nombre !== query.nombre);
      return { ok: true };
    }
    const endpoints = getActiveEndpoints();
    await Promise.allSettled(
      endpoints.map(ep => call('deleteUser', query, ep.url))
    );
    return { ok: true };
  }

  async function setUserStatus(query, status) {
    if (isDemo()) {
      const u = (CONFIG.DEMO_USERS || []).find(x => x.email === query.email || x.nombre === query.nombre);
      if (u) u.rol = status;
      return { ok: true };
    }
    const endpoints = getActiveEndpoints();
    await Promise.allSettled(
      endpoints.map(ep => call('setUserStatus', { ...query, status }, ep.url))
    );
    return { ok: true };
  }

  return { isDemo, load, login, logout, setPassword, pendingUser, cancelSetup, sync, saveRecord, localRecords, putPhoto, getPhoto, uploadPdf, scouts, scoutRecords, secGet, calPublico, grupoEvento, membresiaPut, grupoGet, grupoMov, secPut, secReview, sesAccion, secLock, secEscribe, secEscribeSes, updateScoutRecord, deleteScoutRecord, resetPass, copyRecord, addUser, deleteUser, setUserStatus, get session() { return session; } };
})();
