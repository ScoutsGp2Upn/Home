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
    const ti = FORMS.progT.fields.find(f => f.k === 'territorio').opts.indexOf(d.territorio);
    if (ti >= 0) markX(pg, [53, 316, 53, 316][ti], [333.5, 333.5, 370, 370][ti]);
    putLine(pg, font, d.exploracion, 51, 426.5, 466, 9.5, 6.5, over, 'Nombre o descripcion de la exploracion');
    putLine(pg, font, d.acc1, 100, 509, 405, 9.5, 6.5, over, 'Accion 1');
    putLine(pg, font, d.acc2, 100, 526, 405, 9.5, 6.5, over, 'Accion 2');
    putLine(pg, font, d.acc3, 100, 543.5, 405, 9.5, 6.5, over, 'Accion 3');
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

  const MAP = { caminata: pdfCaminata, especialidad: pdfEspecialidad, acta: pdfActa, ciclo: pdfCiclo,
    proyecto: pdfProyecto, progM: pdfProgM, progT: pdfProgT, diag: pdfDiag, evento: pdfEvento, programa: pdfPrograma };

  // Devuelve bytes del PDF. owner = {nombre,email}; getPhoto(id) -> dataUrl
  async function build(rec, owner, getPhoto) {
    const doc = await MAP[rec.type](rec, owner, getPhoto);
    return doc.save();
  }

  return { build };
})();
