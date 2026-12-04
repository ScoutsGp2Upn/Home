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

  // Devuelve {needsPassword:true} si debe crear contraseña; si no, deja la sesión iniciada.
  async function login(email, secret) {
    email = email.trim().toLowerCase();
    const endpoints = getActiveEndpoints();
    if (endpoints.length === 0) {
      const u = (CONFIG.DEMO_USERS || []).find(x => x.email === email);
      const pw = demoPass()[email];
      const user = u && { email: u.email, nombre: u.nombre, rol: u.rol, seccion: u.seccion };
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
    return true;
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
      return (CONFIG.DEMO_USERS || []).map(u => ({ email: u.email, nombre: u.nombre, rol: u.rol, seccion: u.seccion }));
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
        cum: userData.cum ? userData.cum.trim().toUpperCase() : '',
        rol: userData.rol || 'scout',
        seccion: userData.seccion || '',
        asignados: userData.asignados || ''
      };
      (CONFIG.DEMO_USERS = CONFIG.DEMO_USERS || []).push(u);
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

  return { isDemo, load, login, logout, setPassword, pendingUser, cancelSetup, sync, saveRecord, localRecords, putPhoto, getPhoto, uploadPdf, scouts, scoutRecords, updateScoutRecord, deleteScoutRecord, resetPass, copyRecord, addUser, deleteUser, setUserStatus, get session() { return session; } };
})();
