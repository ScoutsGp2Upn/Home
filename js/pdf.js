// Generación de PDFs: rellena los formatos originales + hoja(s) de fotos
const PDFGen = (() => {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const PAGE_H = 792;

  // ---------- utilidades ----------
  function clean(s) {
    return String(s ?? '')
      .replace(/\r/g, '')
      .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...').replace(/\t/g, ' ')
      .replace(/[^\n\x20-\x7E\u00A0-\u00FF]/g, '?');
  }
  const fmtDate = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}/${m[2]}/${m[1]}` : clean(s); };

  function wrap(text, font, size, width) {
    const out = [];
    clean(text).split('\n').forEach(par => {
      if (!par.trim()) { out.push(''); return; }
      let line = '';
      par.split(' ').forEach(w => {
        // palabra más larga que el ancho: cortar
        while (font.widthOfTextAtSize(w, size) > width) {
          let i = w.length; while (i > 1 && font.widthOfTextAtSize(w.slice(0, i), size) > width) i--;
          if (line) { out.push(line); line = ''; }
          out.push(w.slice(0, i)); w = w.slice(i);
        }
        const t = line ? line + ' ' + w : w;
        if (font.widthOfTextAtSize(t, size) <= width) line = t; else { out.push(line); line = w; }
      });
      out.push(line);
    });
    return out;
  }

  // Elige el tamaño más grande que cabe. Devuelve {size, lines, over}
  function fit(text, font, w, h, max, min) {
    for (let s = max; s >= min; s -= 0.5) {
      const lines = wrap(text, font, s, w);
      if (lines.length * s * 1.18 <= h) return { size: s, lines, over: false };
    }
    const lines = wrap(text, font, min, w);
    const n = Math.max(1, Math.floor(h / (min * 1.18)));
    const cut = lines.slice(0, n);
    cut[n - 1] = (cut[n - 1] || '').replace(/\s*$/, '') + ' ...';
    return { size: min, lines: cut, over: true };
  }

  async function loadTpl(url) {
    let r;
    try { r = await fetch(url); } catch (e) { r = null; }
    if (!r || !r.ok) throw new Error('No se pudo cargar el formato original (' + url + '). Abre el sistema desde su dirección web, no desde un archivo local.');
    return PDFDocument.load(await r.arrayBuffer(), { ignoreEncryption: true });
  }

  // ---------- rellenar campos de formulario ----------
  function makeCtx(doc, font) { return { doc, font, form: doc.getForm(), over: [] }; }

  function txt(C, name, value, label) {
    let f; try { f = C.form.getTextField(name); } catch (e) { return; }
    const v = clean(value).trim();
    if (!v) return;
    const rr = f.acroField.getWidgets()[0].getRectangle();
    const r = { width: Math.abs(rr.width), height: Math.abs(rr.height) };
    const multi = r.height > 26;
    const text = multi ? v : v.replace(/\n/g, ' ');
    const w = r.width - 8, h = r.height - 4;
    let res;
    if (multi) res = fit(text, C.font, w, h, 12, 8);
    else {
      let s = Math.min(11, r.height - 3); while (s > 6 && C.font.widthOfTextAtSize(text, s) > w) s -= 0.5;
      res = { size: s, over: C.font.widthOfTextAtSize(text, s) > w, lines: [text] };
    }
    if (multi) f.enableMultiline(); else f.disableMultiline();
    f.setFontSize(res.size);
    let shown = text;
    if (res.over) {
      shown = multi ? res.lines.join('\n') : text;
      if (!multi) { while (shown.length > 3 && C.font.widthOfTextAtSize(shown + '...', res.size) > w) shown = shown.slice(0, -1); shown += '...'; }
      C.over.push({ label: label || name, text: v });
    }
    f.setText(shown);
  }

  function drop(C, name, value) {
    let f; try { f = C.form.getDropdown(name); } catch (e) { return; }
    const opts = f.getOptions();
    const hit = opts.find(o => clean(o).toLowerCase() === clean(value).toLowerCase());
    if (hit && hit !== opts[0]) { f.select(hit); return; }
    // sin valor: dejar vacío en lugar de "selecciona"
    f.addOptions(' '); f.select(' ');
  }

  function radio(C, name, n) {
    if (!n) return;
    try { const g = C.form.getRadioGroup(name); g.select(g.getOptions()[n - 1]); } catch (e) { /* sin radio */ }
  }

  function check(C, name) { try { C.form.getCheckBox(name).check(); } catch (e) { /* ignorar */ } }

  function finish(C) {
    C.form.updateFieldAppearances(C.font);
    C.form.flatten();
    // pdf-lib deja referencias vacías de los radios en /Annots: se limpian
    C.doc.getPages().forEach(pg => {
      const an = pg.node.Annots(); if (!an) return;
      for (let i = an.size() - 1; i >= 0; i--) if (C.doc.context.lookup(an.get(i)) === undefined) an.remove(i);
    });
  }

  // ---------- páginas de continuación (texto largo) ----------
  function addTextPages(doc, font, bold, title, blocks) {
    if (!blocks.length) return;
    let page, y;
    const newPage = () => {
      page = doc.addPage([612, 792]);
      page.drawText(clean(title), { x: 40, y: 792 - 50, size: 13, font: bold, color: rgb(.23, .11, .54) });
      y = 792 - 80;
    };
    newPage();
    blocks.forEach(b => {
      if (y < 100) newPage();
      page.drawText(clean(b.label), { x: 40, y, size: 10.5, font: bold }); y -= 16;
      wrap(b.text, font, 10, 532).forEach(l => {
        if (y < 50) { newPage(); }
        page.drawText(l, { x: 40, y, size: 10, font }); y -= 13;
      });
      y -= 12;
    });
  }

  // tabla simple de continuación (filas con N columnas)
  function addTablePages(doc, font, bold, title, headers, rows, widths) {
    if (!rows.length) return;
    let page, y;
    const newPage = () => {
      page = doc.addPage([612, 792]);
      page.drawText(clean(title), { x: 40, y: 792 - 50, size: 13, font: bold, color: rgb(.23, .11, .54) });
      y = 792 - 85; let x = 40;
      headers.forEach((h, i) => { page.drawText(clean(h), { x: x + 2, y, size: 9, font: bold }); x += widths[i]; });
      y -= 6; page.drawLine({ start: { x: 40, y }, end: { x: 572, y }, thickness: .7 }); y -= 16;
    };
    newPage();
    rows.forEach(r => {
      if (y < 60) newPage();
      let x = 40;
      r.forEach((c, i) => {
        let s = clean(c).replace(/\n/g, ' '), size = 9;
        while (s.length > 1 && font.widthOfTextAtSize(s, size) > widths[i] - 6) s = s.slice(0, -1);
        page.drawText(s, { x: x + 2, y, size, font }); x += widths[i];
      });
      page.drawLine({ start: { x: 40, y: y - 5 }, end: { x: 572, y: y - 5 }, thickness: .3, color: rgb(.8, .8, .8) });
      y -= 20;
    });
  }

  // ---------- hoja(s) de fotos ----------
  async function addPhotoPages(doc, font, bold, rec, owner, getPhoto) {
    const photos = rec.photos || [];
    if (!photos.length) return;
    const W = 612, H = 792, M = 40, cw = (W - 2 * M - 20) / 2, ch = (H - 130 - 20) / 2;
    for (let i = 0; i < photos.length; i += 4) {
      const page = doc.addPage([W, H]);
      page.drawText('ANEXO DE FOTOGRAFIAS', { x: M, y: H - 50, size: 14, font: bold, color: rgb(.23, .11, .54) });
      page.drawText(clean(`${FORMS[rec.type].label} - ${rec.title || ''}`), { x: M, y: H - 68, size: 10, font });
      page.drawText(clean(owner.nombre || ''), { x: M, y: H - 82, size: 9, font, color: rgb(.4, .4, .4) });
      for (let j = 0; j < 4 && i + j < photos.length; j++) {
        const p = photos[i + j];
        const cx = M + (j % 2) * (cw + 20);
        const cyTop = H - 100 - Math.floor(j / 2) * (ch + 20);
        const url = await getPhoto(p.id);
        let ih = 0;
        if (url) {
          try {
            const bytes = Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0));
            const img = await doc.embedJpg(bytes);
            const sc = Math.min(cw / img.width, (ch - 46) / img.height);
            const iw = img.width * sc; ih = img.height * sc;
            page.drawImage(img, { x: cx + (cw - iw) / 2, y: cyTop - ih, width: iw, height: ih });
          } catch (e) { page.drawText('(foto no disponible)', { x: cx, y: cyTop - 20, size: 9, font }); }
        } else page.drawText('(foto no disponible)', { x: cx, y: cyTop - 20, size: 9, font });
        let ty = cyTop - (ih || 20) - 14;
        if (p.ref) { page.drawText(clean(p.ref).slice(0, 70), { x: cx, y: ty, size: 8.5, font: bold }); ty -= 11; }
        wrap(p.caption || '', font, 9, cw).slice(0, 3).forEach(l => { page.drawText(l, { x: cx, y: ty, size: 9, font }); ty -= 11; });
      }
    }
  }

  // ======================= FORMATOS =======================

  // --- Hoja Caminata (PDF sin campos: se escribe por coordenadas; 2 senderos por hoja) ---
  const CAM_BOXES = { // y en coordenadas "desde arriba" y alto disponible
    camino: [78, 42, 12], inspira: [146, 27, 10.5], acciones: [270, 163, 11],
    siento: [470, 114, 11], retador: [618, 70, 11], mejorar: [728, 46, 10.5]
  };
  async function pdfCaminata(rec, user, getPhoto) {
    const out = await PDFDocument.create();
    const font = await out.embedFont(StandardFonts.Helvetica);
    const bold = await out.embedFont(StandardFonts.HelveticaBold);
    const items = (rec.data.senderos || []).filter(s => s && Object.values(s).some(v => String(v || '').trim()));
    const list = items.length ? items : [{}];
    const over = [];
    for (let p = 0; p < list.length; p += 2) {
      const tpl = await loadTpl(FORMS.caminata.pdf);
      const [page] = await out.copyPages(tpl, [0]);
      out.addPage(page);
      [0, 1].forEach(h => {
        const s = list[p + h]; if (!s) return;
        const dx = h * 306, n = p + h + 1;
        // nombre del sendero junto a "Sendero:"
        let sz = 16, nm = clean(s.sendero || '');
        while (sz > 8 && bold.widthOfTextAtSize(nm, sz) > 180) sz -= 1;
        page.drawText(nm, { x: dx + 100, y: PAGE_H - 34, size: sz, font: bold });
        const draw = (key, label) => {
          const [top, hh, max] = CAM_BOXES[key];
          const t = clean(s[key]).trim(); if (!t) return;
          const r = fit(t, font, 272, hh, max, 8);
          r.lines.forEach((l, i) => page.drawText(l, { x: dx + 16, y: PAGE_H - top - r.size * 0.9 - i * r.size * 1.18, size: r.size, font }));
          if (r.over) over.push({ label: `Sendero ${n} - ${label}`, text: t });
        };
        draw('camino', 'Camino que elegi'); draw('inspira', 'Que me inspira');
        draw('acciones', 'Acciones a realizar'); draw('siento', 'Como me siento');
        draw('retador', 'Lo mas retador'); draw('mejorar', 'Que podria mejorar');
        if (s.inicio) page.drawText(fmtDate(s.inicio), { x: dx + 16, y: PAGE_H - 206, size: 11, font });
        if (s.fin) page.drawText(fmtDate(s.fin), { x: dx + 16, y: PAGE_H - 240, size: 11, font });
      });
    }
    addTextPages(out, font, bold, 'CAMINATA - continuacion de respuestas', over);
    await addPhotoPages(out, font, bold, rec, user, getPhoto);
    return out;
  }

  // --- Especialidad ---
  async function pdfEspecialidad(rec, user, getPhoto) {
    const d = rec.data, doc = await loadTpl(FORMS.especialidad.pdf);
    const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const C = makeCtx(doc, font);
    txt(C, 'Texto143', d.nombre, 'Nombre de la especialidad');
    drop(C, 'Dropdown154', d.seccion);
    radio(C, 'Group176', d.eje);
    txt(C, 'Texto146', d.tema, 'Tema relacionado');
    txt(C, 'Texto145', d.conozco, 'Conozco');
    txt(C, 'Texto147', d.masAprender, 'Que mas puedo aprender');
    txt(C, 'Texto148', d.aplico, 'Aplico');
    txt(C, 'Texto149', d.masHacer, 'Que mas puedo hacer');
    txt(C, 'Texto150', d.comparto, 'Comparto');
    txt(C, 'Texto151', d.otras, 'De que otras formas puedo compartir');
    txt(C, 'Texto152', d.seguridad, 'Medidas de seguridad');
    txt(C, 'Texto153', d.elaboro, 'Elaboro');
    (d.ods || []).forEach(n => check(C, 'Check Box' + (158 + n)));
    // "Reflexiono" se conserva en el formulario web pero no se imprime en hoja extra
    finish(C);
    addTextPages(doc, font, bold, 'ESPECIALIDAD - ' + (d.nombre || ''), C.over);
    await addPhotoPages(doc, font, bold, rec, user, getPhoto);
    return doc;
  }

  // --- Acta de consejo ---
  async function pdfActa(rec, user, getPhoto) {
    const d = rec.data, doc = await loadTpl(FORMS.acta.pdf);
    const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const C = makeCtx(doc, font);
    txt(C, 'Texto84', d.grupo, 'Grupo'); txt(C, 'Texto210', d.provincia, 'Provincia');
    drop(C, 'Dropdown91', d.seccion);
    txt(C, 'Texto85', fmtDate(d.fecha), 'Fecha'); txt(C, 'Texto86', d.lugar, 'Lugar');
    drop(C, 'Dropdown211', d.organo);
    radio(C, 'Group212', d.modalidad === 'Reunión presencial' ? 1 : d.modalidad === 'Reunión en línea' ? 2 : 0);
    txt(C, 'Texto90', d.orden, 'Orden del dia');
    const asis = (d.asistentes || []).filter(a => a && (a.nombre || a.cum));
    asis.slice(0, 10).forEach((a, i) => { txt(C, 'NOMBRERow' + (i + 1), a.nombre); txt(C, 'CUMRow' + (i + 1), a.cum); });
    txt(C, 'Texto93', d.acuerdos, 'Acuerdos');
    txt(C, 'Texto94', d.horaInicio); txt(C, 'Texto95', d.horaFin);
    txt(C, 'Texto96', d.elaboro); txt(C, 'Texto97', d.presidio);
    txt(C, 'Texto98', d.scouter, 'Scouter responsable'); txt(C, 'Texto99', d.scouters, 'Scouters asistentes');
    finish(C);
    // anexo de asistentes (hoja 3): filas 11..34, escritas por coordenadas
    const p3 = doc.getPage(2), rest = asis.slice(10);
    rest.slice(0, 24).forEach((a, i) => {
      const yTop = 122 + i * 19.45;
      const put = (t, x, w) => { let s = 8.5, v = clean(t); while (s > 5 && font.widthOfTextAtSize(v, s) > w) s -= .5; p3.drawText(v, { x, y: PAGE_H - yTop - 13, size: s, font }); };
      put(a.cum, 38, 108); put(a.nombre, 156, 258);
    });
    addTablePages(doc, font, bold, 'ACTA - asistentes (continuacion)', ['Nombre', 'CUM', 'Firma'],
      rest.slice(24).map(a => [a.nombre, a.cum, '']), [250, 120, 162]);
    addTextPages(doc, font, bold, 'ACTA - continuacion de respuestas', C.over);
    await addPhotoPages(doc, font, bold, rec, user, getPhoto);
    return doc;
  }

  // --- Ciclo de programa ---
  async function pdfCiclo(rec, user, getPhoto) {
    const d = rec.data, doc = await loadTpl(FORMS.ciclo.pdf);
    const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const C = makeCtx(doc, font);
    txt(C, 'Texto20', d.grupo, 'Grupo'); txt(C, 'Fecha27_af_date', d.periodo, 'Periodo'); txt(C, 'Fecha28_af_date', d.duracion, 'Duracion');
    drop(C, 'Dropdown33', d.seccion);
    txt(C, 'Texto22', d.nombreSeccion, 'Nombre de la seccion'); txt(C, 'Texto23', d.responsable, 'Responsable');
    const t = cicloTotals(d);
    txt(C, 'Texto34', String(t.local)); txt(C, 'Texto35', String(t.fuera));
    txt(C, 'Texto24', d.provincia, 'Actividades de provincia'); txt(C, 'Texto25', d.nacionales, 'Actividades nacionales');
    radio(C, 'Group39', d.eje);
    txt(C, 'Texto26', d.anexos, 'Link a anexos');
    const proy = (d.proyectos || []).filter(r => r && (r.lider || r.proyecto || r.asesor));
    proy.slice(0, 5).forEach((r, i) => {
      txt(C, `NOMBRE DE QUIEN LIDERARow${i + 1}`, r.lider); txt(C, `NOMBRE DEL PROYECTORow${i + 1}`, r.proyecto); txt(C, `ASESORARow${i + 1}`, r.asesor);
    });
    const acts = (d.actividades || []).filter(a => a && (a.actividad || a.fecha || a.responsable))
      .sort((a, b) => String(a.fecha || '9').localeCompare(String(b.fecha || '9')));
    acts.slice(0, 12).forEach((a, i) => {
      txt(C, `FECHARow${i + 1}`, fmtDate(a.fecha)); txt(C, `ACTIVIDADRow${i + 1}`, a.actividad); txt(C, `RESPONSABLERow${i + 1}`, a.responsable);
    });
    const ins = (d.insignias || []).filter(r => r && (r.nombre || r.insignia || r.fecha));
    ins.slice(0, 5).forEach((r, i) => {
      txt(C, `NOMBRE DE A QUIÉN SE LE VA A ENTREGARRow${i + 1}`, r.nombre); txt(C, `INSIGNIA A ENTREGARRow${i + 1}`, r.insignia); txt(C, `FECHA PROPUESTARow${i + 1}`, fmtDate(r.fecha));
    });
    finish(C);
    addTablePages(doc, font, bold, 'CICLO - calendario (continuacion)', ['Fecha', 'Actividad', 'Responsable', 'Lugar'],
      acts.slice(12).map(a => [fmtDate(a.fecha), a.actividad, a.responsable, a.fuera ? 'Fuera' : 'Local']), [75, 245, 140, 72]);
    addTablePages(doc, font, bold, 'CICLO - proyectos (continuacion)', ['Lidera', 'Proyecto', 'Asesor(a)'],
      proy.slice(5).map(r => [r.lider, r.proyecto, r.asesor]), [170, 200, 162]);
    addTablePages(doc, font, bold, 'CICLO - insignias (continuacion)', ['A quien', 'Insignia', 'Fecha propuesta'],
      ins.slice(5).map(r => [r.nombre, r.insignia, fmtDate(r.fecha)]), [200, 200, 132]);
    addTextPages(doc, font, bold, 'CICLO - continuacion de respuestas', C.over);
    await addPhotoPages(doc, font, bold, rec, user, getPhoto);
    return doc;
  }

  // ---------- utilidades para PDFs sin campos (se escribe por coordenadas "desde arriba") ----------
  function markX(page, cx, cyTop, s = 3.3) {
    const y = page.getHeight() - cyTop;
    [[-s, -s, s, s], [-s, s, s, -s]].forEach(([a, b, c, e]) =>
      page.drawLine({ start: { x: cx + a, y: y + b }, end: { x: cx + c, y: y + e }, thickness: 1.5, color: rgb(0, 0, 0) }));
  }
  function cover(page, x, yTop, w, h) {
    page.drawRectangle({ x, y: page.getHeight() - yTop - h, width: w, height: h, color: rgb(1, 1, 1) });
  }
  // una línea de texto que se reduce hasta caber; si no cabe se corta y se manda a la hoja de continuación
  function putLine(page, font, text, x, yBase, w, max, min, over, label) {
    const t = clean(text).replace(/\n/g, ' ').trim(); if (!t) return;
    let s = max; while (s > min && font.widthOfTextAtSize(t, s) > w) s -= .5;
    let shown = t;
    if (font.widthOfTextAtSize(t, s) > w) {
      while (shown.length > 3 && font.widthOfTextAtSize(shown + '...', s) > w) shown = shown.slice(0, -1);
      shown += '...'; if (over) over.push({ label, text: t });
    }
    page.drawText(shown, { x, y: page.getHeight() - yBase, size: s, font });
  }
  function putBox(page, font, text, x, yTop, w, h, max, min, over, label) {
    const t = clean(text).trim(); if (!t) return;
    const r = fit(t, font, w, h, max, min);
    r.lines.forEach((l, i) => page.drawText(l, { x, y: page.getHeight() - yTop - r.size * 0.95 - i * r.size * 1.18, size: r.size, font }));
    if (r.over && over) over.push({ label, text: t });
  }
  const dateBlank = (page, font, iso, x, yTop, over) => {   // reemplaza "____ / ____ / 202__"
    if (!iso) return;
    cover(page, x - 2, yTop - 1, 86, 12);
    page.drawText(fmtDate(iso), { x, y: page.getHeight() - yTop - 8.5, size: 10, font });
  };

  // --- Progresión Manada ---
  async function pdfProgM(rec, user, getPhoto) {
    const d = rec.data, doc = await loadTpl(FORMS.progM.pdf), pg = doc.getPage(0), over = [];
    const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    putLine(pg, font, d.nombre, 52, 176, 300, 11, 7, over, 'Nombre');
    putLine(pg, font, d.cum, 361, 176, 185, 11, 7, over, 'CUM');
    ['Amarilla', 'Blanca', 'Café', 'Gris', 'Roja', 'Negra'].forEach((s, i) => { if (d.seisena === s) markX(pg, [54, 105, 149, 185, 219, 255][i], 209.5); });
    dateBlank(pg, font, d.inicio, 361, 205); dateBlank(pg, font, d.fin, 361, 245);
    const hu = FORMS.progM.fields.find(f => f.k === 'huella').opts.indexOf(d.huella);
    if (hu === 0) markX(pg, 54, 249); if (hu === 1) markX(pg, 267, 249);
    [302, 317, 332, 353, 368, 383, 416, 443, 459, 479, 495, 510].forEach((y, i) => { if (d['d' + i]) markX(pg, 204.7, y + 6.5); });
    putLine(pg, font, d.acc1, 100, 578.5, 400, 9.5, 6.5, over, 'Accion 1');
    putLine(pg, font, d.acc2, 100, 596.5, 400, 9.5, 6.5, over, 'Accion 2');
    putBox(pg, font, d.evidencia, 54, 625, 502, 52, 10, 7, over, 'Descripcion de mi evidencia');
    addTextPages(doc, font, bold, 'PROGRESION MANADA - continuacion de respuestas', over);
    await addPhotoPages(doc, font, bold, rec, user, getPhoto);
    return doc;
  }

  // --- Progresión Tropa ---
  async function pdfProgT(rec, user, getPhoto) {
    const d = rec.data, doc = await loadTpl(FORMS.progT.pdf), pg = doc.getPage(0), over = [];
    const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    putLine(pg, font, d.nombre, 51, 190, 300, 11, 7, over, 'Nombre');
    putLine(pg, font, d.cum, 361, 190, 185, 11, 7, over, 'CUM');
    putLine(pg, font, d.patrulla, 51, 232, 300, 11, 7, over, 'Patrulla');
    const ci = ['Guía', 'Subguía', 'Otro'].indexOf(d.cargo);
    if (ci >= 0) markX(pg, [363, 397, 445][ci], 225.5);
    if (ci === 2) putLine(pg, font, d.cargoOtro, 476, 229, 50, 8, 6, over, 'Otro cargo');
    dateBlank(pg, font, d.inicio, 51, 261); dateBlank(pg, font, d.fin, 361, 261);
    const ti = TERRITORIOS_T.map(x => x[1]).indexOf(TERR_VIEJO[d.territorio] || d.territorio);
    if (ti >= 0) markX(pg, [53, 316, 53, 316][ti], [333.5, 333.5, 370, 370][ti]);
    putLine(pg, font, d.avena, 51, 426.5, 466, 9.5, 6.5, over, 'Nivel de avance en Aventuras en la Naturaleza');
    // con ciclo: las 3 líneas llevan las actividades que planeó (con su avance) y la lista completa va en la hoja de continuación
    const av = avanceLista(d), lin = a => a.nombre + (a.e ? ' (' + a.e + ')' : '');
    putLine(pg, font, av.length ? (av[0] && lin(av[0])) : d.acc1, 233, 509, 287, 9.5, 6.5, over, 'Accion 1');
    putLine(pg, font, av.length ? (av[1] && lin(av[1])) : d.acc2, 219, 526, 301, 9.5, 6.5, over, 'Accion 2');
    putLine(pg, font, av.length ? (av[2] && lin(av[2])) : d.acc3, 259, 543.5, 261, 9.5, 6.5, over, 'Accion 3');
    if (av.length > 3 || av.some(a => a.n)) over.push({ label: 'Actividades de mi ciclo y su avance', text: av.map((a, i) => (i + 1) + '. ' + a.nombre + ' - ' + (a.e || 'sin registrar') + (a.n ? ': ' + a.n : '')).join('\n') });
    putBox(pg, font, d.resultados, 52, 570, 504, 62, 10, 7, over, 'Resultados y evidencias');
    if (d.ev1) markX(pg, 166, 644); if (d.ev2) markX(pg, 276, 644); if (d.ev3) markX(pg, 419.5, 644);
    addTextPages(doc, font, bold, 'PROGRESION TROPA - continuacion de respuestas', over);
    await addPhotoPages(doc, font, bold, rec, user, getPhoto);
    return doc;
  }

  // --- Clan: Auto diagnóstico (PDF sin campos, horizontal) ---
  const DIAG_RUTAS = [{ pg: 0, y0: 123, y1: 244, n: 3 }, { pg: 0, y0: 248, y1: 369, n: 3 }, { pg: 1, y0: 119, y1: 247, n: 4 }, { pg: 1, y0: 253, y1: 375, n: 3 }];
  const DIAG_LVL = ['Identifico', 'Conozco', 'Aplico', 'Comparto'], DIAG_X = [640, 659, 677, 696], DIAG_X2 = [721, 754, 787];
  async function pdfDiag(rec, user, getPhoto) {
    const d = rec.data, doc = await loadTpl(FORMS.diag.pdf), over = [];
    const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    [0, 1].forEach(i => {
      const pg = doc.getPage(i), o = i;      // la segunda hoja está 1 pt más abajo
      putLine(pg, font, d.rover, 128, 59.5 + o, 245, 9.5, 6.5, over, 'Rover');
      putLine(pg, font, d.promotor, 128, 75.5 + o, 245, 9.5, 6.5, over, 'Consejero o Promotor');
      putLine(pg, font, d.clan, 438, 59.5 + o, 195, 9.5, 6.5, over, 'Clan');
      putLine(pg, font, d.provincia, 438, 75.5 + o, 195, 9.5, 6.5, over, 'Provincia');
      putLine(pg, font, d.grupo, 689, 59.5 + o, 115, 9.5, 6.5, over, 'Grupo');
      putLine(pg, font, fmtDate(d.fecha), 689, 75.5 + o, 115, 9.5, 6.5, over, 'Fecha');
    });
    DIAG_RUTAS.forEach((r, ri) => {
      const pg = doc.getPage(r.pg), rh = (r.y1 - r.y0) / r.n;
      for (let i = 0; i < r.n; i++) {
        const l = DIAG_LVL.indexOf(d[`r${ri}_${i}`]);
        if (l >= 0) markX(pg, DIAG_X[l], r.y0 + rh * (i + .5), 3.6);
      }
      ['prev', 'des', 'ent'].forEach((k, j) => { if (d[`r${ri}_${k}`]) markX(pg, DIAG_X2[j], (r.y0 + r.y1) / 2, 4); });
    });
    putBox(doc.getPage(0), font, d.com1, 128, 537, 670, 30, 10, 7, over, 'Comentarios (hoja 1)');
    putBox(doc.getPage(1), font, d.com2, 128, 540, 670, 30, 10, 7, over, 'Comentarios (hoja 2)');
    addTextPages(doc, font, bold, 'DIAGNOSTICO - continuacion de respuestas', over);
    await addPhotoPages(doc, font, bold, rec, user, getPhoto);
    return doc;
  }

  // --- Proyecto Scout (campos) ---
  async function pdfProyecto(rec, user, getPhoto) {
    const d = rec.data, doc = await loadTpl(FORMS.proyecto.pdf);
    const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const C = makeCtx(doc, font), M = PDFMAP;
    txt(C, 'Texto48', d.nombre, 'Nombre del proyecto'); txt(C, 'Fecha36_af_date', fmtDate(d.fechaInicio)); txt(C, 'Fecha37_af_date', fmtDate(d.fechaFin));
    txt(C, 'Texto40', d.lider, 'Quien lidera'); txt(C, 'Texto41', d.asesor, 'Quien asesora');
    radio(C, 'Group56', d.tipo === 'Personal' ? 1 : d.tipo === 'Social' ? 2 : 0);
    txt(C, 'Texto49', d.objetivo, 'Objetivo general'); txt(C, 'Texto50', d.particulares, 'Objetivos particulares');
    txt(C, 'Texto42', d.logistica, 'Logistica'); txt(C, 'Texto43', d.finanzas, 'Finanzas');
    txt(C, 'Texto44', d.relaciones, 'Relaciones humanas'); txt(C, 'Texto45', d.comunicacion, 'Comunicacion');
    txt(C, 'Texto46', d.recFin, 'Recursos financieros'); txt(C, 'Texto47', d.recMat, 'Recursos materiales');
    radio(C, 'Group38', d.eje);
    (d.ods || []).forEach(n => check(C, 'Check Box' + (56 + n)));
    txt(C, 'Texto51', d.necesidad, 'Necesidad/problematica'); txt(C, 'Texto52', d.afecta, 'A quien afecta');
    txt(C, 'Texto53', d.alcance, 'Alcance'); txt(C, 'Texto54', d.seguridad, 'Medidas de seguridad'); txt(C, 'Texto55', d.palabras, 'Palabras clave');
    const has = o => o && Object.values(o).some(v => String(v || '').trim());
    const et = (d.etapas || []).filter(has), ac = (d.actividades || []).filter(has), re = (d.reuniones || []).filter(has), fi = (d.finanzas2 || []).filter(has);
    et.slice(0, M.PROY_ETAPAS.length).forEach((r, i) => [r.etapa, r.objetivo, r.responsable, r.periodo].forEach((v, j) => txt(C, M.PROY_ETAPAS[i][j], v)));
    ac.slice(0, M.PROY_ACT.length).forEach((r, i) => [r.actividad, r.responsable, r.duracion, fmtDate(r.fecha)].forEach((v, j) => txt(C, M.PROY_ACT[i][j], v)));
    re.slice(0, M.PROY_REUN.length).forEach((r, i) => [fmtDate(r.fecha), r.asistencia, r.acuerdos].forEach((v, j) => txt(C, M.PROY_REUN[i][j], v)));
    fi.slice(0, M.PROY_FIN.length).forEach((r, i) => [r.rubro, r.requerida, r.origen, r.obtenida, r.utilizada, r.restante].forEach((v, j) => txt(C, M.PROY_FIN[i][j], v)));
    txt(C, 'Texto74', d.link, 'Link a carpeta de evidencias'); txt(C, 'Texto75', d.senti, 'Como me senti'); txt(C, 'Texto76', d.mejoraria, 'Que mejoraria');
    txt(C, 'Texto77', d.funciono, 'Que funciono y que no'); txt(C, 'Texto78', d.continuidad, 'Quien dara continuidad');
    [['Texto79', '95', '99', 'f'], ['Texto80', '96', '100', 'n'], ['Texto81', '97', '98', 'm']].forEach(([a, b, c, k]) => {
      const t = { f: 'Que funciono', n: 'Que no funciono', m: 'Que mejoraria' }[k];
      txt(C, a, d[k + '1'], t + ' - Equipo de trabajo'); txt(C, b, d[k + '2'], t + ' - Asesor(a)'); txt(C, c, d[k + '3'], t + ' - Personas beneficiadas');
    });
    txt(C, 'Texto82', d.celebra, 'Lugar y fecha de celebracion');
    finish(C);
    addTablePages(doc, font, bold, 'PROYECTO - etapas (continuacion)', ['Etapa', 'Objetivo', 'Responsable', 'Periodo'], et.slice(M.PROY_ETAPAS.length).map(r => [r.etapa, r.objetivo, r.responsable, r.periodo]), [133, 133, 133, 133]);
    addTablePages(doc, font, bold, 'PROYECTO - actividades (continuacion)', ['Actividad', 'Responsable', 'Duracion', 'Fecha'], ac.slice(M.PROY_ACT.length).map(r => [r.actividad, r.responsable, r.duracion, fmtDate(r.fecha)]), [180, 150, 100, 102]);
    addTablePages(doc, font, bold, 'PROYECTO - reuniones (continuacion)', ['Fecha', 'Asistencia', 'Acuerdos'], re.slice(M.PROY_REUN.length).map(r => [fmtDate(r.fecha), r.asistencia, r.acuerdos]), [90, 200, 242]);
    addTablePages(doc, font, bold, 'PROYECTO - seguimiento financiero (continuacion)', ['Rubro', 'Requerida', 'Origen', 'Obtenida', 'Utilizada', 'Restante'], fi.slice(M.PROY_FIN.length).map(r => [r.rubro, r.requerida, r.origen, r.obtenida, r.utilizada, r.restante]), [120, 80, 100, 80, 80, 72]);
    addTextPages(doc, font, bold, 'PROYECTO - continuacion de respuestas', C.over);
    await addPhotoPages(doc, font, bold, rec, user, getPhoto);
    return doc;
  }

  // --- Clan: Evento Scout (campos) ---
  async function pdfEvento(rec, user, getPhoto) {
    const d = rec.data, doc = await loadTpl(FORMS.evento.pdf);
    const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const C = makeCtx(doc, font), M = PDFMAP;
    txt(C, 'Texto123', d.nombre, 'Nombre del evento'); txt(C, 'Fecha114_af_date', fmtDate(d.fecha)); txt(C, 'Texto115', d.lugar, 'Lugar');
    txt(C, 'Texto116', d.horaInicio); txt(C, 'Texto117', d.horaFin); txt(C, 'Texto118', d.tipo, 'Tipo de evento');
    txt(C, 'Texto124', d.responsable, 'Responsable'); txt(C, 'Texto125', d.equipo, 'Equipo de apoyo'); txt(C, 'Texto126', d.objetivo, 'Objetivo general');
    radio(C, 'Group153', d.eje);
    [['dMan', 131], ['dCla', 132], ['dTro', 133], ['dPub', 134], ['dCom', 135]].forEach(([k, n]) => { if (d[k]) check(C, 'Check Box' + n); });
    txt(C, 'Texto119', d.maxPart, 'Cantidad maxima de participantes'); txt(C, 'Texto120', d.recHum, 'Recursos humanos');
    txt(C, 'Texto121', d.recMat, 'Recursos materiales'); txt(C, 'Texto122', d.espacios, 'Espacios requeridos');
    (d.ods || []).forEach(n => check(C, 'Check Box' + (135 + n)));
    txt(C, 'Texto127', d.seguridad, 'Medidas de seguridad'); txt(C, 'Texto128', d.palabras, 'Palabras clave'); txt(C, 'Texto129', d.linkProg, 'Link al programa detallado');
    const has = o => o && Object.values(o).some(v => String(v || '').trim());
    const pr = (d.programa || []).filter(has), fi = (d.fin || []).filter(has);
    // el PDF trae los 5 momentos impresos como texto fijo: solo se escribe la actividad si el joven la cambió
    const base = ['inauguracion', 'apertura de actividad', 'desarrollo de la actividad', 'cierre de la actividad', 'clausura'];
    const nrm = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const all = d.programa || [];
    M.EV_PROG.forEach((names, i) => {
      const r = all[i]; if (!r) return;
      txt(C, names[0], r.hora); txt(C, names[2], r.responsable);
      const a = nrm(r.actividad);
      if (a && a !== base[i]) {
        try {
          const rc = C.form.getTextField(names[1]).acroField.getWidgets()[0].getRectangle();
          doc.getPage(0).drawRectangle({ x: rc.x, y: rc.y, width: rc.width, height: rc.height, color: rgb(1, 1, 1) });
        } catch (e) {}
        txt(C, names[1], r.actividad);
      }
    });
    txt(C, 'Texto154', d.linkPart, 'Link registro de participantes');
    fi.slice(0, M.EV_FIN.length).forEach((r, i) => [r.concepto, r.requeridos, r.origen, r.utilizada].forEach((v, j) => txt(C, M.EV_FIN[i][j], v)));
    txt(C, 'Texto155', d.linkEv, 'Link a evidencias'); txt(C, 'Texto156', d.funciono, 'Que funciono'); txt(C, 'Texto157', d.noFunciono, 'Que no funciono');
    txt(C, 'Texto158', d.mejorar, 'Que se puede mejorar'); txt(C, 'Texto159', d.comentarios, 'Comentarios adicionales');
    finish(C);
    addTablePages(doc, font, bold, 'EVENTO - programa (continuacion)', ['Hora', 'Actividad', 'Responsable'], pr.slice(M.EV_PROG.length).map(r => [r.hora, r.actividad, r.responsable]), [100, 252, 180]);
    addTablePages(doc, font, bold, 'EVENTO - seguimiento financiero (continuacion)', ['Concepto', 'Requeridos', 'Origen', 'Utilizada'], fi.slice(M.EV_FIN.length).map(r => [r.concepto, r.requeridos, r.origen, r.utilizada]), [160, 120, 140, 112]);
    addTextPages(doc, font, bold, 'EVENTO - continuacion de respuestas', C.over);
    await addPhotoPages(doc, font, bold, rec, user, getPhoto);
    return doc;
  }

  // --- Clan: Programa de actividades (campos) ---
  async function pdfPrograma(rec, user, getPhoto) {
    const d = rec.data, doc = await loadTpl(FORMS.programa.pdf);
    const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const C = makeCtx(doc, font), M = PDFMAP;
    txt(C, 'Texto178', d.grupo, 'Grupo'); txt(C, 'Texto179', d.seccion, 'Seccion'); txt(C, 'Texto180', d.nombreSeccion, 'Nombre de la seccion');
    txt(C, 'Texto181', d.scouter, 'Scouter responsable'); txt(C, 'Texto182', d.lugar, 'Lugar');
    txt(C, 'Texto183', d.seguridad, 'Medidas de seguridad'); txt(C, 'Texto185', d.objetivo, 'Objetivo general'); txt(C, 'Texto184', d.materiales, 'Materiales');
    radio(C, 'Group193', d.eje);
    txt(C, 'Texto189', d.horaInicio); txt(C, 'Texto190', d.horaFin); txt(C, 'Fecha188_af_date', fmtDate(d.fecha)); txt(C, 'Texto191', d.duracion, 'Duracion total');
    if (d.cEtapas) check(C, 'Check Box194'); if (d.cEsp) check(C, 'Check Box195'); if (d.cAventuras) check(C, 'Check Box196'); if (d.cMundo) check(C, 'Check Box197');
    const has = o => o && Object.values(o).some(v => v === true || String(v || '').trim());
    const fl = (d.filas || []).filter(has);
    fl.slice(0, M.PRG.length).forEach((r, i) => {
      [r.tiempo, r.actividad, r.responsable].forEach((v, j) => txt(C, M.PRG[i][j], v));
      if (r.funciono) check(C, 'Check Box' + (198 + i));
    });
    txt(C, 'Texto192', d.anexos, 'Anexos / FAES');
    finish(C);
    addTablePages(doc, font, bold, 'PROGRAMA - continuacion', ['Tiempo', 'Actividad', 'Responsable', 'Funciono'], fl.slice(M.PRG.length).map(r => [r.tiempo, r.actividad, r.responsable, r.funciono ? 'Si' : '']), [80, 250, 140, 62]);
    addTextPages(doc, font, bold, 'PROGRAMA - continuacion de respuestas', C.over);
    await addPhotoPages(doc, font, bold, rec, user, getPhoto);
    return doc;
  }

  // --- Programa práctico (tabla horizontal, minuto a minuto, para usarla durante la actividad; no es un formato oficial) ---
  // info = { titulo, grupo, seccion, color, fecha, hora, lugar, tipo, tema, responsable, eje, objetivo, materiales, cierre, duracion,
  //          filas: [{ hora, dur (minutos), eje, obj, resp, act, desc, mat }] }
  async function pdfPractico(info) {
    const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const W = 792, H = 612, M = 30, SZ = 8, LH = 10;
    const cols = [['HORA', 50], ['DURACIÓN', 50], ['EJE TEMÁTICO', 72], ['OBJETIVO', 104], ['RESPONSABLE', 74], ['ACTIVIDAD', 222], ['MATERIAL', 96], ['EVALUACIÓN', 64]];
    const m = /^#?([0-9a-f]{6})$/i.exec(info.color || ''), col = m ? rgb(parseInt(m[1].slice(0, 2), 16) / 255, parseInt(m[1].slice(2, 4), 16) / 255, parseInt(m[1].slice(4, 6), 16) / 255) : rgb(.23, .11, .54);
    const pages = []; let page, y;
    const hm = min => { min = Number(min) || 0; return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0'); };
    const tabHead = () => {
      let x = M; page.drawRectangle({ x: M, y: y - 16, width: W - 2 * M, height: 16, color: col });
      cols.forEach(([h, w]) => { page.drawText(h, { x: x + 3, y: y - 11, size: 7.5, font: bold, color: rgb(1, 1, 1) }); x += w; });
      y -= 16;
    };
    const newPage = first => {
      page = doc.addPage([W, H]); pages.push(page); y = H - M;
      if (first) {
        page.drawText(clean(info.titulo), { x: M, y: y - 14, size: 16, font: bold, color: col });
        page.drawText(clean(`${info.grupo || ''} - ${info.seccion || ''}`), { x: W - M - 250, y: y - 12, size: 9, font, color: rgb(.35, .35, .35) });
        y -= 26;
        const line = t => { page.drawText(clean(t), { x: M, y: y - 9, size: 9, font }); y -= 13; };
        const kv = (items) => { let x = M; items.forEach(([k, v]) => { if (!v) return; page.drawText(clean(k), { x, y: y - 9, size: 9, font: bold }); const kw = bold.widthOfTextAtSize(clean(k), 9) + 4; page.drawText(clean(v), { x: x + kw, y: y - 9, size: 9, font }); x += kw + font.widthOfTextAtSize(clean(v), 9) + 22; }); y -= 14; };
        kv([['Fecha:', fmtDate(info.fecha)], ['Hora:', info.hora], ['Lugar:', info.lugar], ['Actividad:', info.tipo], ['Duración total:', info.duracion]]);
        kv([['Scouter responsable:', info.responsable], ['Eje temático:', info.eje]]);
        if (info.tema) kv([['Tema:', info.tema]]);
        if (info.objetivo) wrap('Objetivo general: ' + info.objetivo, font, 9, W - 2 * M).slice(0, 3).forEach(l => line(l));
        y -= 6;
      } else {
        page.drawText(clean(`${info.titulo} (continuación)`), { x: M, y: y - 11, size: 10, font: bold, color: col }); y -= 20;
      }
      tabHead();
    };
    newPage(true);
    (info.filas || []).forEach(r => {
      const wd = cols.map(c => c[1] - 8);
      const L = [
        [clean(r.hora || '')], [r.dur ? hm(r.dur) : ''], wrap(r.eje || '', font, SZ, wd[2]), wrap(r.obj || '', font, SZ, wd[3]), wrap(r.resp || '', font, SZ, wd[4]),
        [...wrap(r.act || '', bold, SZ, wd[5]).map(t => ({ t, b: true })), ...(r.desc ? wrap(r.desc, font, SZ, wd[5]).map(t => ({ t })) : [])],
        wrap(r.mat || '', font, SZ, wd[6]), ['']];
      const maxL = Math.floor((H - 2 * M - 70) / LH);
      const n = Math.min(maxL, Math.max(1, ...L.map(a => a.length)));
      const h = n * LH + 8;
      if (y - h < M + 40) newPage(false);
      let x = M;
      cols.forEach(([, w], i) => {
        L[i].slice(0, n).forEach((ln, k) => {
          const o = typeof ln === 'string' ? { t: ln } : ln;
          if (o.t) page.drawText(o.t, { x: x + 4, y: y - 10 - k * LH, size: SZ, font: o.b ? bold : font });
        });
        page.drawLine({ start: { x, y }, end: { x, y: y - h }, thickness: .4, color: rgb(.75, .75, .75) }); x += w;
      });
      page.drawLine({ start: { x, y }, end: { x, y: y - h }, thickness: .4, color: rgb(.75, .75, .75) });
      page.drawLine({ start: { x: M, y: y - h }, end: { x: W - M, y: y - h }, thickness: .4, color: rgb(.75, .75, .75) });
      y -= h;
    });
    if (y < M + 70) newPage(false);
    y -= 8;
    page.drawText(clean(`Hora de cierre: ${info.cierre || '______'}`), { x: M, y: y - 9, size: 9, font: bold });
    page.drawText('Evaluación total: ________', { x: W - M - 150, y: y - 9, size: 9, font: bold }); y -= 18;
    if (info.materiales) {
      page.drawText('Materiales:', { x: M, y: y - 9, size: 9, font: bold }); y -= 13;
      wrap(info.materiales, font, 9, W - 2 * M).forEach(l => { if (y < M + 20) newPage(false); page.drawText(l, { x: M, y: y - 9, size: 9, font }); y -= 12; });
    }
    pages.forEach((pg, i) => pg.drawText(clean(`Página ${i + 1} de ${pages.length}  -  Descubriendo mi sección`), { x: W / 2 - 80, y: 14, size: 7.5, font, color: rgb(.5, .5, .5) }));
    return doc;
  }

  // ---------- informe mensual ----------
  // info = { titulo, grupo, seccion, color, mes, mesSig, estado, elabora, obs, aprobo[], snap, caja:{ing:[{c,m}], egr:[{c,m}]}, cuotas:{egr:[{c,m}]}, insignias:[{n, insN, c, fecha}] }
  // snap = { actividades[], prom, porRealizar[], mem:{total, registrados, sinReg, ingresos[], bajas[], enlaces[], jovenes[]}, caja:{ant, ing, egr, saldo}, ins:{total, porCat} }
  async function pdfInforme(info) {
    const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const W = 612, H = 792, M = 36, CW = W - 2 * M, SZ = 9, LH = 11.5, sn = info.snap || {}, mem = sn.mem || {}, cj = sn.caja || {};
    const m = /^#?([0-9a-f]{6})$/i.exec(info.color || ''), col = m ? rgb(parseInt(m[1].slice(0, 2), 16) / 255, parseInt(m[1].slice(2, 4), 16) / 255, parseInt(m[1].slice(4, 6), 16) / 255) : rgb(.23, .11, .54);
    const gris = rgb(.75, .75, .75), money = n => '$' + (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const pages = []; let page, y;
    const newPage = first => {
      page = doc.addPage([W, H]); pages.push(page); y = H - M;
      if (first) {
        page.drawText(clean(info.titulo), { x: M, y: y - 16, size: 18, font: bold, color: col });
        page.drawText(clean(`${info.seccion} - ${info.mes}`), { x: W - M - bold.widthOfTextAtSize(clean(`${info.seccion} - ${info.mes}`), 12), y: y - 14, size: 12, font: bold, color: col });
        y -= 24; page.drawText(clean(`${info.grupo || ''}${info.estado ? '  |  ' + info.estado : ''}`), { x: M, y: y - 8, size: 8.5, font, color: rgb(.35, .35, .35) }); y -= 18;
      } else { page.drawText(clean(`${info.titulo} - ${info.seccion} - ${info.mes} (continuación)`), { x: M, y: y - 10, size: 9, font: bold, color: col }); y -= 20; }
    };
    const need = h => { if (y - h < M + 24) newPage(false); };
    const h2 = t => { need(40); y -= 6; page.drawRectangle({ x: M, y: y - 15, width: CW, height: 15, color: col }); page.drawText(clean(t), { x: M + 5, y: y - 11, size: 9.5, font: bold, color: rgb(1, 1, 1) }); y -= 21; };
    const para = (t, o = {}) => { wrap(t, o.b ? bold : font, o.size || SZ, CW - 4).forEach(l => { need(LH); page.drawText(l, { x: M + 2, y: y - 9, size: o.size || SZ, font: o.b ? bold : font }); y -= LH; }); };
    const table = (cols, rows) => {
      const tw = cols.reduce((a, c) => a + c[1], 0), sc = CW / tw, cs = cols.map(c => [c[0], c[1] * sc]);
      const head = () => { need(30); let x = M; page.drawRectangle({ x: M, y: y - 14, width: CW, height: 14, color: rgb(.93, .94, .96) }); cs.forEach(([h, w]) => { page.drawText(clean(h), { x: x + 3, y: y - 10, size: 8, font: bold }); x += w; }); y -= 14; };
      head();
      rows.forEach(r => {
        const L = r.map((t, i) => wrap(String(t == null ? '' : t), font, SZ - .5, cs[i][1] - 7)), n = Math.max(1, ...L.map(a => a.length)), h = n * 10 + 5;
        if (y - h < M + 24) { newPage(false); head(); }
        let x = M; cs.forEach(([, w], i) => { L[i].forEach((ln, k) => { if (ln) page.drawText(ln, { x: x + 3, y: y - 9 - k * 10, size: SZ - .5, font }); }); x += w; });
        page.drawLine({ start: { x: M, y: y - h }, end: { x: W - M, y: y - h }, thickness: .4, color: gris }); y -= h;
      });
      y -= 4;
    };
    const fc = f => { const t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || ''); return t ? `${t[3]}/${t[2]}/${t[1]}` : clean(f); };
    newPage(true);
    h2('1. ACTIVIDADES REALIZADAS');
    if ((sn.actividades || []).length) {
      table([['Fecha', 52], ['Tipo', 58], ['Asistencia', 68], ['Evaluación', 78], ['Descripción', 274]], sn.actividades.map(a => [fc(a.fecha), a.tipo, a.tot ? `${a.pres} de ${a.tot} (${a.pct}%)` : '-', a.evTxt || '', a.desc + (a.lugar ? ' - ' + a.lugar : '')]));
      para(`Asistencia promedio: ${sn.prom == null ? '-' : sn.prom + '%'}${sn.promPers != null ? ` (${sn.promPers} de ${sn.promTot} personas por actividad)` : ''}   |   Actividades: ${sn.actividades.length}`, { b: true });
      if (sn.evLinea) para(sn.evLinea, { b: true });
    } else para('No hubo actividades validadas en el mes.');
    if (sn.cicloLinea) { y -= 2; para(sn.cicloLinea, { b: true }); }
    h2(`2. ACTIVIDADES POR REALIZAR (${info.mesSig || ''})`);
    if ((sn.porRealizar || []).length) table([['Fecha', 70], ['Tipo', 65], ['Descripción', 400]], sn.porRealizar.map(a => [fc(a.fecha) + (a.hora ? ' ' + a.hora : ''), a.tipo, (a.desc || 'Programa por definir') + (a.lugar ? ' - ' + a.lugar : '')]));
    else para('Aún no hay programas del mes siguiente.');
    h2('3. MEMBRESÍA');
    para(`Jóvenes vigentes: ${mem.total || 0}   |   Registrados: ${mem.registrados || 0}   |   Sin registro vigente: ${mem.sinReg || 0}   |   Ingresos: ${(mem.ingresos || []).length}   |   Bajas: ${(mem.bajas || []).length}   |   Enlaces: ${(mem.enlaces || []).length}`, { b: true });
    if ((mem.ingresos || []).length) para('Ingresos: ' + mem.ingresos.map(x => `${x.n} (${fc(x.fecha)})`).join(', '));
    if ((mem.bajas || []).length) para('Bajas: ' + mem.bajas.join(', '));
    if ((mem.enlaces || []).length) para('Enlaces: ' + mem.enlaces.map(x => `${x.n} (${x.edad} años)`).join(', '));
    if ((mem.jovenes || []).length) { y -= 3; table([['Nombre', 250], ['Nacimiento', 80], ['Edad', 45], ['Vence membresía', 90]], mem.jovenes.map(j => [j.n + (j.enlace ? ' (enlace)' : ''), fc(j.nac), j.edad, fc(j.ven)])); }
    h2('4. FINANZAS');
    para('Dos cuentas separadas: no se mezclan entre sí.', { size: 8 });
    const cu = sn.cuotas || { ant: 0, ing: 0, ingDet: [], egr: 0, saldo: 0 }, icu = info.cuotas || { egr: [] };
    para('CUOTAS DE LOS JÓVENES', { b: true });
    para(`Saldo anterior: ${money(cu.ant)}`, { b: true });
    if ((cu.ingDet || []).length) table([['Ingresos (de las sesiones validadas)', 400], ['Monto', 115]], cu.ingDet.map(x => [x.c, money(x.m)]));
    if ((icu.egr || []).length) table([['Egresos', 400], ['Monto', 115]], icu.egr.map(x => [x.c, money(x.m)]));
    para(`Ingresos: ${money(cu.ing)}   |   Egresos: ${money(cu.egr)}   |   Saldo actual: ${money(cu.saldo)}`, { b: true });
    y -= 4; para('FINANZAS DE LA SECCIÓN', { b: true });
    para(`Saldo anterior: ${money(cj.ant)}`, { b: true });
    if ((info.caja.ing || []).length) table([['Ingresos', 400], ['Monto', 115]], info.caja.ing.map(x => [x.c, money(x.m)]));
    if ((info.caja.egr || []).length) table([['Egresos', 400], ['Monto', 115]], info.caja.egr.map(x => [x.c, money(x.m)]));
    para(`Ingresos: ${money(cj.ing)}   |   Egresos: ${money(cj.egr)}   |   Saldo actual: ${money(cj.saldo)}`, { b: true });
    h2('5. PROGRESIONES E INSIGNIAS ENTREGADAS');
    if ((info.insignias || []).length) {
      table([['Nombre', 190], ['Fecha', 65], ['Insignia', 260]], info.insignias.map(x => [x.n, fc(x.fecha), `${x.insN} (${x.c || ''})`]));
      para('Total: ' + (sn.ins ? sn.ins.total : info.insignias.length) + (sn.ins && Object.keys(sn.ins.porCat || {}).length ? '   |   ' + Object.keys(sn.ins.porCat).map(c => `${c}: ${sn.ins.porCat[c]}`).join('   |   ') : ''), { b: true });
    } else para('No se registraron insignias este mes.');
    h2('6. OBSERVACIONES');
    para(info.obs || 'Sin observaciones.');
    need(90); y -= 34;
    const firma = (x, t, n) => { page.drawLine({ start: { x, y }, end: { x: x + 200, y }, thickness: .6 }); page.drawText(clean(t), { x, y: y - 11, size: 8.5, font: bold }); if (n) page.drawText(clean(n), { x, y: y + 4, size: 8.5, font }); };
    firma(M, 'Elaboró (Jefe de sección)', info.elabora); firma(W - M - 200, 'Vo.Bo. Jefe de Grupo', '');
    if ((info.aprobo || []).length) { y -= 26; page.drawText(clean('Validado por los scouters de la sección: ' + info.aprobo.join(', ')), { x: M, y, size: 7.5, font, color: rgb(.4, .4, .4) }); }
    pages.forEach((pg, i) => pg.drawText(clean(`Página ${i + 1} de ${pages.length}  -  Descubriendo mi sección`), { x: W / 2 - 80, y: 16, size: 7.5, font, color: rgb(.5, .5, .5) }));
    return doc;
  }

  // ---------- informe anual (para padres de familia: sin nombres) ----------
  // info = { titulo, grupo, alcance, color, A, mesesTxt[] }; A = ver infAnualCalc (informe.js)
  async function pdfInformeAnual(info) {
    const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const W = 612, H = 792, M = 36, CW = W - 2 * M, SZ = 9.5, LH = 12.5, A = info.A;
    const mc = /^#?([0-9a-f]{6})$/i.exec(info.color || ''), col = mc ? rgb(parseInt(mc[1].slice(0, 2), 16) / 255, parseInt(mc[1].slice(2, 4), 16) / 255, parseInt(mc[1].slice(4, 6), 16) / 255) : rgb(.23, .11, .54);
    const gris = rgb(.75, .75, .75), money = n => '$' + (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const pages = []; let page, y;
    const newPage = first => {
      page = doc.addPage([W, H]); pages.push(page); y = H - M;
      if (first) {
        page.drawText(clean(info.titulo), { x: M, y: y - 18, size: 20, font: bold, color: col }); y -= 28;
        page.drawText(clean(info.alcance), { x: M, y: y - 12, size: 13, font: bold }); y -= 18;
        page.drawText(clean(info.grupo || ''), { x: M, y: y - 8, size: 9, font, color: rgb(.35, .35, .35) }); y -= 20;
      } else { page.drawText(clean(`${info.titulo} - ${info.alcance} (continuación)`), { x: M, y: y - 10, size: 9, font: bold, color: col }); y -= 22; }
    };
    const need = h => { if (y - h < M + 24) newPage(false); };
    const h2 = t => { need(44); y -= 6; page.drawRectangle({ x: M, y: y - 16, width: CW, height: 16, color: col }); page.drawText(clean(t), { x: M + 5, y: y - 12, size: 10, font: bold, color: rgb(1, 1, 1) }); y -= 24; };
    const para = (t, o = {}) => { wrap(t, o.b ? bold : font, o.size || SZ, CW - 4).forEach(l => { need(LH); page.drawText(l, { x: M + 2, y: y - 10, size: o.size || SZ, font: o.b ? bold : font, color: o.c }); y -= LH; }); };
    const table = (cols, rows) => {
      const tw = cols.reduce((a, c) => a + c[1], 0), sc = CW / tw, cs = cols.map(c => [c[0], c[1] * sc]);
      const head = () => { need(30); let x = M; page.drawRectangle({ x: M, y: y - 14, width: CW, height: 14, color: rgb(.93, .94, .96) }); cs.forEach(([h, w]) => { page.drawText(clean(h), { x: x + 3, y: y - 10, size: 8, font: bold }); x += w; }); y -= 14; };
      head();
      rows.forEach(r => {
        const L = r.map((t, i) => wrap(String(t == null ? '' : t), font, SZ - .5, cs[i][1] - 7)), n = Math.max(1, ...L.map(a => a.length)), h = n * 10.5 + 5;
        if (y - h < M + 24) { newPage(false); head(); }
        let x = M; cs.forEach(([, w], i) => { L[i].forEach((ln, k) => { if (ln) page.drawText(ln, { x: x + 3, y: y - 9 - k * 10.5, size: SZ - .5, font }); }); x += w; });
        page.drawLine({ start: { x: M, y: y - h }, end: { x: W - M, y: y - h }, thickness: .4, color: gris }); y -= h;
      });
      y -= 4;
    };
    newPage(true);
    para(`Resumen del año ${A.anio} elaborado con los informes mensuales aprobados por los scouters (${A.informes.aprobados} de ${A.informes.esperados} esperados). No incluye nombres de jóvenes.`, { size: 9, c: rgb(.3, .3, .3) });
    if (!A.informes.aprobados) { y -= 6; para('Todavía no hay informes mensuales aprobados en este año.', { b: true }); }
    else {
      h2('1. ASISTENCIA');
      para(`Asistencia promedio del año: ${A.asis.pct == null ? '-' : A.asis.pct + '%'}${A.asis.pers != null ? ` (en promedio ${A.asis.pers} de ${A.asis.tot} personas por actividad)` : ''}.`, { b: true });
      // gráfica de barras: asistencia promedio por mes
      const gh = 130, gw = CW - 40, gx = M + 34, bw = gw / 12, top = A.meses.filter(m => m.n).sort((a, b) => b.pct - a.pct).slice(0, 3).map(m => m.m);
      need(gh + 50); y -= 8;
      const base = y - gh;
      [0, 50, 100].forEach(v => { const yy = base + gh * v / 100; page.drawLine({ start: { x: gx, y: yy }, end: { x: gx + gw, y: yy }, thickness: .4, color: gris }); page.drawText(`${v}%`, { x: gx - 26, y: yy - 3, size: 7.5, font }); });
      A.meses.forEach((m, i) => {
        const x = gx + i * bw + bw * .15, w = bw * .7, ab = info.mesesTxt[i].slice(0, 3);
        page.drawText(ab, { x: x + w / 2 - font.widthOfTextAtSize(ab, 8) / 2, y: base - 11, size: 8, font });
        if (!m.n) { const t = m.hay ? '0' : '-'; page.drawText(t, { x: x + w / 2 - 2, y: base + 3, size: 8, font, color: rgb(.6, .6, .6) }); return; }
        const h = Math.max(2, gh * m.pct / 100);
        page.drawRectangle({ x, y: base, width: w, height: h, color: col, opacity: top.includes(m.m) ? 1 : .4 });
        const t = `${m.pct}%`; page.drawText(t, { x: x + w / 2 - bold.widthOfTextAtSize(t, 8) / 2, y: base + h + 3, size: 8, font: bold });
        if (m.pers != null) { const t2 = `${m.pers} pers.`; page.drawText(t2, { x: x + w / 2 - font.widthOfTextAtSize(t2, 6.5) / 2, y: base - 21, size: 6.5, font, color: rgb(.35, .35, .35) }); }
      });
      y = base - 30;
      const mej = A.meses.filter(m => m.n).sort((a, b) => b.pct - a.pct).slice(0, 3);
      if (mej.length) para('Meses con más asistencia: ' + mej.map(m => `${info.mesesTxt[m.m - 1]} (${m.pct}%)`).join(', ') + '.', { b: true });
      h2('2. ACTIVIDADES');
      para(`Actividades realizadas: ${A.acts.total}.   Locales (reuniones de sábado): ${A.acts.local}.   Fuera de la sede (salidas y campamentos): ${A.acts.fuera}.${A.acts.otras ? `   Servicio y otras: ${A.acts.otras}.` : ''}`, { b: true });
      h2('3. CICLOS DE PROGRAMA');
      if (A.ciclos.lista.length) {
        para(`Ciclos aprobados: ${A.ciclos.total}.   Cumplidos: ${A.ciclos.cumplidos}.${A.ciclos.noCumplidos ? `   No cumplidos: ${A.ciclos.noCumplidos}.` : ''}${A.ciclos.pendientes ? `   En curso o sin cierre: ${A.ciclos.pendientes}.` : ''}`, { b: true });
        table(A.esGrupo ? [['Sección', 90], ['Ciclo', 140], ['Resultado', 285]] : [['Ciclo', 170], ['Resultado', 345]], A.ciclos.lista.map(c => { const r = c.estado.charAt(0).toUpperCase() + c.estado.slice(1) + (c.pct != null ? ` (${c.pct}% de las actividades del ciclo)` : ''); return A.esGrupo ? [c.sec, c.per, r] : [c.per, r]; }));
      } else para('No hay ciclos oficiales aprobados en este año.');
      h2('4. INSIGNIAS ENTREGADAS');
      para(`Total: ${A.ins.total}` + (Object.keys(A.ins.porCat).length ? '.   ' + Object.keys(A.ins.porCat).map(c => `${c}: ${A.ins.porCat[c]}`).join('   |   ') : '.'), { b: true });
      h2('5. DINERO');
      para(`Dinero recabado en el año: ${money(A.cuotas.ing + A.caja.ing)}.`, { b: true });
      table([['Cuenta', 200], ['Recabado', 105], ['Gastado', 105], ['Saldo al cierre', 105]], [['Cuotas de los jóvenes', money(A.cuotas.ing), money(A.cuotas.egr), money(A.cuotas.saldo)], [A.esGrupo ? 'Finanzas de las secciones' : 'Finanzas de la sección', money(A.caja.ing), money(A.caja.egr), money(A.caja.saldo)]]);
      para('Son dos cuentas separadas. El saldo al cierre es el del último informe aprobado del año.', { size: 8.5, c: rgb(.35, .35, .35) });
      if (A.esGrupo) {
        h2('6. POR SECCIÓN');
        table([['Sección', 80], ['Informes', 55], ['Actividades', 62], ['Asistencia', 62], ['Ciclos cumplidos', 78], ['Insignias', 55], ['Saldo cuotas', 60], ['Saldo finanzas', 63]], A.secs.map(x => { const ca = x.acts.filter(a => a.tot), p = ca.length ? Math.round(ca.reduce((a, z) => a + z.pct, 0) / ca.length) : null;
          return [x.sec, x.mm.length, x.acts.length, p == null ? '-' : p + '%', `${x.ciclos.filter(c => c.estado === 'cumplido').length} de ${x.ciclos.length}`, x.ins.total, money(x.cuotas.saldo), money(x.caja.saldo)]; }));
      }
    }
    need(60); y -= 30;
    page.drawLine({ start: { x: M, y }, end: { x: M + 200, y }, thickness: .6 }); page.drawText('Vo.Bo. Jefe de Grupo', { x: M, y: y - 11, size: 8.5, font: bold });
    pages.forEach((pg, i) => pg.drawText(clean(`Página ${i + 1} de ${pages.length}  -  Descubriendo mi sección`), { x: W / 2 - 80, y: 16, size: 7.5, font, color: rgb(.5, .5, .5) }));
    return doc;
  }

  const MAP = { caminata: pdfCaminata, especialidad: pdfEspecialidad, acta: pdfActa, ciclo: pdfCiclo,
    proyecto: pdfProyecto, progM: pdfProgM, progT: pdfProgT, diag: pdfDiag, evento: pdfEvento, programa: pdfPrograma };
  // ---------- Aviso de salida (formato de la ASMAC, redibujado) ----------
  // info = { tipo, otra, nombre, lugar, cuentas:{Lobatos,Scouts,Caminantes,Rovers}, totM, totA, sal:{lugar,fecha,hora}, reg:{...}, transp:{auto,pub,otro,otroTxt},
  //          rLocal:{n,cargo,tel}, rAct:{n,cargo,tel}, croquis (dataURL jpeg), fecha, adultos:[{n,cum}], jovenes:[{n,cum}] }
  // progBytes: PDF del programa (P6.3) que se anexa al final
  async function pdfAviso(info, progBytes) {
    const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const W = 612, H = 792, M = 36, CW = W - 2 * M, GR = rgb(.9, .91, .94), NG = rgb(0, 0, 0);
    let page = doc.addPage([W, H]), y = 30;
    const put = (t, x, yTop, w, o = {}) => {   // texto de una línea; se achica para caber en w y, si aún no cabe, se corta
      const f = o.b ? bold : font; let s = o.s || 9, v = clean(t).replace(/\n/g, ' ');
      while (s > 5.5 && f.widthOfTextAtSize(v, s) > w) s -= .5;
      while (v.length > 1 && f.widthOfTextAtSize(v, s) > w) v = v.slice(0, -1);
      let px = x; if (o.c) px = x + (w - f.widthOfTextAtSize(v, s)) / 2;
      page.drawText(v, { x: px, y: H - yTop - s, size: s, font: f });
    };
    const box = (x, yTop, w, h, fill) => page.drawRectangle({ x, y: H - yTop - h, width: w, height: h, borderColor: NG, borderWidth: .6, color: fill });
    const bar = (t, yTop) => { box(M, yTop, CW, 14, GR); put(t, M, yTop + 3, CW, { b: 1, s: 9, c: 1 }); };
    const fld = (lbl, val, x, yTop, w) => {
      const l = clean(lbl) + ' ', lw = bold.widthOfTextAtSize(l, 8.5);
      page.drawText(l, { x, y: H - yTop - 9, size: 8.5, font: bold });
      page.drawLine({ start: { x: x + lw, y: H - yTop - 11.5 }, end: { x: x + w, y: H - yTop - 11.5 }, thickness: .4 });
      put(val, x + lw + 2, yTop + 1, w - lw - 3, { s: 9 });
    };
    const cb = (on, lbl, x, yTop) => { page.drawRectangle({ x, y: H - yTop - 9, width: 9, height: 9, borderColor: NG, borderWidth: .7 }); if (on) put('X', x + 1.6, yTop, 9, { b: 1, s: 9 }); page.drawText(clean(lbl), { x: x + 13, y: H - yTop - 8.5, size: 8.5, font }); return x + 13 + font.widthOfTextAtSize(clean(lbl), 8.5) + 14; };
    const inf = info || {};
    // Encabezado
    put('ASOCIACION DE SCOUTS DE MEXICO, A.C.', M, y, CW, { b: 1, s: 13, c: 1 }); y += 17;
    put('PROVINCIA ' + clean(inf.provincia || 'MICHOACAN').toUpperCase() + '      GRUPO: ' + clean(inf.grupo || '2 URUAPAN'), M, y, CW, { b: 1, s: 10, c: 1 }); y += 17;
    put('AVISO DE SALIDA', M, y, CW, { b: 1, s: 17, c: 1 }); y += 28;
    // Actividad
    bar('ACTIVIDAD', y); y += 14; box(M, y, CW, 62);
    const tp = inf.tipo || '';
    let x = M + 8; x = cb(tp === 'Excursión', 'Excursión', x, y + 6); x = cb(tp === 'Campamento', 'Campamento', x, y + 6); x = cb(tp === 'Otra', 'Otra:', x, y + 6);
    page.drawLine({ start: { x, y: H - y - 15 }, end: { x: W - M - 8, y: H - y - 15 }, thickness: .4 }); if (tp === 'Otra') put(inf.otra, x + 2, y + 5, W - M - 10 - x, { s: 9 });
    fld('Nombre:', inf.nombre, M + 8, y + 24, CW - 16); fld('Lugar:', inf.lugar, M + 8, y + 43, CW - 16); y += 70;
    // Participantes
    bar('PARTICIPANTES', y); y += 14; box(M, y, CW, 44);
    const cu = inf.cuentas || {}, cw = (CW - 16) / 4;
    ['Lobatos', 'Scouts', 'Caminantes', 'Rovers'].forEach((k, i) => fld(k + ':', cu[k] != null ? String(cu[k]) : '', M + 8 + i * cw, y + 6, cw - 8));
    fld('TOTAL Muchachos:', String(inf.totM != null ? inf.totM : ''), M + 8, y + 25, 180); fld('Scouters/Dirigentes:', String(inf.totA != null ? inf.totA : ''), M + 200, y + 25, 190);
    put('(Ver Lista anexa)', M + 400, y + 27, CW - 408, { s: 8 }); y += 52;
    // Traslado
    bar('TRASLADO', y); y += 14; box(M, y, CW, 62);
    page.drawLine({ start: { x: M + CW / 2, y: H - y }, end: { x: M + CW / 2, y: H - y - 62 }, thickness: .6 });
    [['SALIDA', inf.sal || {}, M], ['REGRESO', inf.reg || {}, M + CW / 2]].forEach(([t, o, xx]) => {
      put(t, xx + 8, y + 4, 100, { b: 1, s: 9 });
      fld('Lugar:', o.lugar, xx + 8, y + 17, CW / 2 - 16); fld('Fecha:', fmtDate(o.fecha), xx + 8, y + 31, 120); fld('Hora:', o.hora, xx + 140, y + 31, CW / 2 - 148);
    }); y += 70;
    // Transporte
    bar('TRANSPORTE', y); y += 14; box(M, y, CW, 24);
    const tr = inf.transp || {}; x = M + 8; x = cb(tr.auto, 'Automóvil', x, y + 8); x = cb(tr.pub, 'S. Público', x, y + 8); x = cb(tr.otro, 'Otro:', x, y + 8);
    page.drawLine({ start: { x, y: H - y - 17 }, end: { x: W - M - 8, y: H - y - 17 }, thickness: .4 }); if (tr.otro) put(tr.otroTxt, x + 2, y + 7, W - M - 10 - x, { s: 9 }); y += 32;
    // Responsables
    bar('RESPONSABLE', y); y += 14; box(M, y, CW, 50);
    [['En el Local', inf.rLocal || {}, 5], ['Actividad', inf.rAct || {}, 27]].forEach(([t, o, dy]) => {
      put(t + ':', M + 8, y + dy + 1, 70, { b: 1, s: 8.5 }); fld('Nombre:', o.n, M + 80, y + dy, 190); fld('Cargo:', o.cargo, M + 278, y + dy, 120); fld('Tel.:', o.tel, M + 406, y + dy, CW - 414);
    }); y += 58;
    // Croquis (ocupa lo que queda de la hoja)
    bar('CROQUIS', y); y += 14; const ch = H - 52 - y; box(M, y, CW, ch);
    if (inf.croquis) {
      try {
        const bin = atob(String(inf.croquis).split(',')[1] || ''), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const img = await doc.embedJpg(bytes), k = Math.min((CW - 8) / img.width, (ch - 8) / img.height), iw = img.width * k, ih = img.height * k;
        page.drawImage(img, { x: M + (CW - iw) / 2, y: H - y - 4 - ih - (ch - 8 - ih) / 2, width: iw, height: ih });
      } catch (e) { put('(No se pudo incluir el croquis)', M + 8, y + 8, CW - 16, { s: 9 }); }
    }
    put('NOTA: Esta forma deberá ser acompañada por la Lista de participantes y una copia del Programa de la actividad.', M, H - 40, CW, { b: 1, s: 8 });
    // Lista de participantes
    page = doc.addPage([W, H]); y = 30;
    put('AVISO DE SALIDA', M, y, CW, { b: 1, s: 15, c: 1 }); y += 20; put('LISTA DE PARTICIPANTES', M, y, CW, { b: 1, s: 12, c: 1 }); y += 22;
    const tot = (inf.adultos || []).length + (inf.jovenes || []).length;
    fld('TOTAL DE PARTICIPANTES:', String(tot), M, y, 230); fld('FECHA DE SALIDA:', fmtDate((inf.sal || {}).fecha || inf.fecha), M + 250, y, CW - 250); y += 24;
    const nw = 150, cmw = CW / 2 - nw - 24;
    const tabla = (titulo, hdr, items, minFilas, rhMax, numerar) => {
      const filas = Math.max(minFilas, Math.ceil(items.length / 2)), avail = (H - 40 - y - 25) / filas;
      const rh = Math.min(rhMax, avail); box(M, y, CW, 14, GR); put(titulo, M, y + 3, CW, { b: 1, s: 8.5, c: 1 }); y += 14;
      for (let c = 0; c < 2; c++) { put(hdr, M + c * CW / 2 + 20, y + 1, nw, { b: 1, s: 7.5 }); put('CUM', M + c * CW / 2 + 22 + nw, y + 1, 60, { b: 1, s: 7.5 }); }
      y += 11;
      for (let c = 0; c < 2; c++) {
        const x0 = M + c * CW / 2; page.drawLine({ start: { x: x0, y: H - y - 0 }, end: { x: x0, y: H - y - rh * filas }, thickness: .5 });
        for (let i = 0; i < filas; i++) {
          const n = c * filas + i, yy = y + i * rh, it = items[n];
          page.drawRectangle({ x: x0, y: H - yy - rh, width: CW / 2, height: rh, borderColor: NG, borderWidth: .4 });
          page.drawLine({ start: { x: x0 + 18 + nw, y: H - yy }, end: { x: x0 + 18 + nw, y: H - yy - rh }, thickness: .4 });
          if (numerar) put(String(n + 1), x0 + 2, yy + (rh - 8) / 2, 14, { s: 7.5 });
          if (it) { put(it.n, x0 + 20, yy + (rh - 8.5) / 2, nw - 4, { s: 8.5 }); put(it.cum, x0 + 22 + nw, yy + (rh - 8.5) / 2, cmw - 2, { s: 8 }); }
        }
      }
      y += rh * filas + 6;
    };
    tabla('SCOUTERS / DIRIGENTES / ADULTOS', 'SCOUTER / DIRIGENTE', inf.adultos || [], 4, 17, false);
    tabla('MUCHACHOS', 'NOMBRE SCOUT', inf.jovenes || [], 25, 17, true);
    // Programa de la actividad (P6.3)
    if (progBytes) {
      const pd = await PDFDocument.load(progBytes, { ignoreEncryption: true }), pgs = await doc.copyPages(pd, pd.getPageIndices());
      pgs.forEach(p => doc.addPage(p));
    }
    return doc;
  }



  // ---------- Documento de tablas del grupo (Inventario y Finanzas) ----------
  // info = { titulo, grupo, fecha, intro (texto), secciones:[{ h (encabezado), texto?, cols:[[título, ancho]], filas:[[...]], right:[índices alineados a la derecha], pie? (texto en negritas) }] }
  async function pdfTablas(info) {
    const doc = await PDFDocument.create(), font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const W = 612, H = 792, M = 36, CW = W - 2 * M, SZ = 9, LH = 12, col = rgb(.23, .11, .54), gris = rgb(.75, .75, .75);
    const pages = []; let page, y;
    const newPage = first => {
      page = doc.addPage([W, H]); pages.push(page); y = H - M;
      if (first) {
        page.drawText(clean(info.titulo), { x: M, y: y - 18, size: 20, font: bold, color: col }); y -= 28;
        page.drawText(clean(info.grupo || ''), { x: M, y: y - 11, size: 11, font: bold }); y -= 16;
        page.drawText(clean(info.fecha || ''), { x: M, y: y - 9, size: 9, font, color: rgb(.35, .35, .35) }); y -= 14;
      } else { page.drawText(clean(info.titulo + ' (continuación)'), { x: M, y: y - 10, size: 9, font: bold, color: col }); y -= 22; }
    };
    const need = h => { if (y - h < M + 24) newPage(false); };
    const h2 = t => { need(44); y -= 6; page.drawRectangle({ x: M, y: y - 16, width: CW, height: 16, color: col }); page.drawText(clean(t), { x: M + 5, y: y - 12, size: 10, font: bold, color: rgb(1, 1, 1) }); y -= 24; };
    const para = (t, o = {}) => { wrap(t, o.b ? bold : font, o.size || SZ, CW - 4).forEach(l => { need(LH); page.drawText(l, { x: M + 2, y: y - 10, size: o.size || SZ, font: o.b ? bold : font, color: o.c }); y -= LH; }); };
    const table = (cols, rows, right) => {
      const tw = cols.reduce((a, c) => a + c[1], 0), sc = CW / tw, cs = cols.map(c => [c[0], c[1] * sc]);
      const cell = (txt, x, w, yy, f, size, r) => { const t = clean(txt), tx = r ? x + w - 4 - f.widthOfTextAtSize(t, size) : x + 3; page.drawText(t, { x: tx, y: yy, size, font: f }); };
      const head = () => { need(30); let x = M; page.drawRectangle({ x: M, y: y - 14, width: CW, height: 14, color: rgb(.93, .94, .96) }); cs.forEach(([h, w], i) => { cell(h, x, w, y - 10, bold, 8, (right || []).includes(i)); x += w; }); y -= 14; };
      head();
      rows.forEach(r => {
        const L = r.map((t, i) => wrap(String(t == null ? '' : t), font, SZ - .5, cs[i][1] - 7)), n = Math.max(1, ...L.map(a => a.length)), h = n * 10.5 + 5;
        if (y - h < M + 24) { newPage(false); head(); }
        let x = M; cs.forEach(([, w], i) => { L[i].forEach((ln, k) => { if (ln) cell(ln, x, w, y - 9 - k * 10.5, font, SZ - .5, (right || []).includes(i)); }); x += w; });
        page.drawLine({ start: { x: M, y: y - h }, end: { x: W - M, y: y - h }, thickness: .4, color: gris }); y -= h;
      });
      y -= 4;
    };
    newPage(true);
    if (info.intro) para(info.intro, { size: 9, c: rgb(.3, .3, .3) });
    (info.secciones || []).forEach(s => {
      h2(s.h);
      if (s.texto) para(s.texto, { size: 9, c: rgb(.3, .3, .3) });
      if ((s.filas || []).length) table(s.cols, s.filas, s.right);
      if (s.pie) para(s.pie, { b: true });
    });
    pages.forEach((pg, i) => pg.drawText(clean(`Página ${i + 1} de ${pages.length}  -  Descubriendo mi sección`), { x: W / 2 - 80, y: 16, size: 7.5, font, color: rgb(.5, .5, .5) }));
    return doc;
  }

  // ---------- Inventario del grupo (existencias y valor) ----------
  // info = { titulo, grupo, fecha, conteo (texto), stats:[[etiqueta, valor]], porAdquirir:[[artículo, existencia, comprometidas, faltan, costo]], total (texto del costo),
  //          grupos:[{ g, filas:[[artículo, existencia, comprometidas, precio, valor]], valor }] }
  function pdfInventario(info) {
    const sec = [{ h: 'RESUMEN', cols: [['Concepto', 300], ['Valor', 215]], filas: (info.stats || []).map(s => [s[0], s[1]]) }];
    if ((info.porAdquirir || []).length) sec.push({ h: 'POR ADQUIRIR (agotados o con insignias comprometidas)', cols: [['Artículo', 270], ['Existencia', 60], ['Compromet.', 60], ['Faltan', 50], ['Costo aprox.', 75]], filas: info.porAdquirir, right: [1, 2, 3, 4], pie: 'Costo aproximado de reponer lo que falta: ' + (info.total || '$0.00') });
    (info.grupos || []).forEach(g => sec.push({ h: `${g.g.toUpperCase()}  -  valor ${g.valor}`, cols: [['Artículo', 270], ['Existencia', 60], ['Compromet.', 60], ['Precio', 50], ['Valor', 75]], filas: g.filas, right: [1, 2, 3, 4] }));
    return pdfTablas({ titulo: info.titulo, grupo: info.grupo, fecha: info.fecha, intro: info.conteo, secciones: sec });
  }
  // Devuelve bytes del PDF. owner = {nombre,email}; getPhoto(id) -> dataUrl
  async function build(rec, owner, getPhoto) {
    const doc = await MAP[rec.type](rec, owner, getPhoto);
    return doc.save();
  }
  async function buildPractico(info) { return (await pdfPractico(info)).save(); }
  async function buildInforme(info) { return (await pdfInforme(info)).save(); }
  async function buildInformeAnual(info) { return (await pdfInformeAnual(info)).save(); }

  async function buildAviso(info, progBytes) { return (await pdfAviso(info, progBytes)).save(); }
  async function buildInventario(info) { return (await pdfInventario(info)).save(); }
  async function buildTablas(info) { return (await pdfTablas(info)).save(); }

  return { build, buildPractico, buildInforme, buildInformeAnual, buildAviso, buildInventario, buildTablas };
})();
