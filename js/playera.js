// Playera de insignias: dos vistas (Frente y Lateral = manga izquierda) con las posiciones del uniforme de cada sección.
// Las insignias ganadas se iluminan y el resto se atenúa. Solo cuentan las insignias de informes mensuales APROBADOS.
// Frente: a la derecha de quien la usa siempre van la cinta de provincia y el escudo de grupo (en el dibujo, a la izquierda); sobre el corazón, el distintivo de patrulla/equipo (cintas de guía y subguía; no es el compromiso).
// Solo se dibujan insignias que se entregan en el grupo (las del catálogo); el resto de lo que aparece en los PDF de la sección no se muestra.
// Lateral: enlace y distintivos arriba, especialidades en arco, 4 etapas de progresión al centro con la insignia final, y las 4 aventuras abajo.
// Los emblemas son genéricos (color del eje + inicial); la fase 2 los cambiará por las imágenes reales de los P7.x.
const PLY_COL = { Manada: '#f5c400', Tropa: '#1f9d55', Comunidad: '#1e88d4', Clan: '#c8202f' };
const PLY_EJE = { salud: '#e11d48', habilidades: '#f59e0b', paz: '#3b82f6', ambiente: '#16a34a' };
const PLY_NIV = { 1: '#f5c400', 2: '#22a559', 3: '#2563eb', 4: '#dc2626' };
const PLY_CY = 200;   // centro del arco de la manga

// id de insignia -> fecha, para un joven: del registro 'misInsignias' (lo que recibe el joven) o de los informes aprobados (lo que ve el scouter)
function plyGanadas(recs, email) {
  const g = {}, em = String(email || '').toLowerCase();
  (recs || []).forEach(r => {
    if (r.type === 'misInsignias') (r.data || []).forEach(x => { g[x.ins] = x.fecha || ''; });
    else if (r.type === 'informe' && r.status === 'approved') ((r.data && r.data.insignias) || []).forEach(x => { if (String(x.em || '').toLowerCase() === em) g[x.ins] = x.fecha || ''; });
  });
  return g;
}

// Todas las posiciones de la playera de una sección (solo generales y las de esa sección)
// Cada una: {k clave, v vista (f|l), x, y, forma, glifo, color, ins:[ids], nombre, cat}
function plyPosiciones(sec) {
  const L = insigniasDe(sec), P = [], gen = n => L.find(i => i.s === 'GENERAL' && i.n.indexOf(n) === 0);
  // ---- FRENTE ----
  const cinta = gen('Cinta de provincia'), esc = gen('Escudo de grupo'), comp = gen('Compromiso'), pan = gen('Pañoleta');
  if (cinta) P.push({ k: 'cinta', v: 'f', x: 107, y: 98, w: 60, h: 14, forma: 'r', glifo: 'MICHOACÁN', color: '#7c2d12', ins: [cinta.id], nombre: cinta.n + ' «Michoacán»', cat: cinta.c });
  if (esc) P.push({ k: 'escudo', v: 'f', x: 40, y: 94, r: 11, forma: 's', glifo: 'G', color: '#0f766e', ins: [esc.id], nombre: esc.n, cat: esc.c });
  if (comp) P.push({ k: 'compromiso', v: 'f', x: 193, y: 90, r: 11, forma: 'c', glifo: '⚜', color: '#6d28d9', ins: [comp.id], nombre: comp.n, cat: comp.c });
  if (pan) P.push({ k: 'panoleta', v: 'f', x: 150, y: 70, forma: 't', glifo: '', color: '#7c3aed', ins: [pan.id], nombre: pan.n, cat: pan.c });
  // distintivo de patrulla / de equipo (lleva flor de lis, pero NO es el compromiso): va al frente, sobre el corazón. Son las cintas de Guía y Subguía (y equivalentes)
  const cintas = L.filter(i => i.s !== 'GENERAL' && i.c === 'Liderazgo' && /^Cinta de/.test(i.n));
  cintas.forEach((i, n) => { const b = (i.n.match(/\((\d) barra/) || [])[1]; P.push({ k: 'dp' + n, v: 'f', x: 193 + (n - (cintas.length - 1) / 2) * 28, y: 140, w: 24, h: 24, forma: 'r', glifo: '⚜' + (b || ''), color: '#14532d', ins: [i.id], nombre: i.n, cat: i.c }); });
  // ---- LATERAL ----
  const enl = L.find(i => i.c === 'Enlace');
  if (enl) P.push({ k: 'enlace', v: 'l', x: 150, y: 30, w: 30, h: 36, forma: 'r', glifo: '⇄', color: '#334155', ins: [enl.id], nombre: enl.n, cat: enl.c });
  const dist = L.filter(i => i.s !== 'GENERAL' && (i.c === 'Vida en la sección' || (i.c === 'Liderazgo' && !/^Cinta de/.test(i.n))));
  dist.forEach((i, n) => P.push({ k: 'd' + n, v: 'l', x: 150 + (n - (dist.length - 1) / 2) * 33, y: 76, w: 27, h: 22, forma: 'r', glifo: i.c === 'Liderazgo' ? '≡' : '★', color: i.c === 'Liderazgo' ? '#475569' : '#0f766e', ins: [i.id], nombre: i.n, cat: i.c }));
  // especialidades: una posición por tema; la insignia de mayor nivel sustituye a la anterior (amarilla -> verde -> azul -> roja)
  const temas = []; L.filter(i => i.c === 'Especialidades').forEach(i => { let t = temas.find(x => x.esp === i.esp); if (!t) temas.push(t = { esp: i.esp, eje: i.eje, ins: [] }); t.ins[i.nivel - 1] = i.id; });
  const n = temas.length, span = Math.min(270, (n - 1) * (n > 6 ? 24 : 40)), a0 = 90 + span / 2;
  temas.forEach((t, k) => { const a = (a0 - (n > 1 ? span * k / (n - 1) : 0)) * Math.PI / 180;
    P.push({ k: 'e' + k, v: 'l', x: 150 + 98 * Math.cos(a), y: PLY_CY - 98 * Math.sin(a), r: 11, forma: 'h', glifo: t.esp.charAt(0), color: PLY_EJE[t.eje] || '#64748b', ins: t.ins, niveles: true, nombre: t.esp, cat: 'Especialidades' }); });
  L.filter(i => i.c === 'Progresión personal').forEach((i, k) => { const a = (45 + 90 * k) * Math.PI / 180;
    P.push({ k: 'p' + k, v: 'l', x: 150 + 52 * Math.cos(a), y: PLY_CY - 52 * Math.sin(a), r: 14, forma: 'o', glifo: i.n.replace(/^Horquilla /, '').charAt(0), color: PLY_EJE[i.eje] || '#64748b', ins: [i.id], nombre: i.n, cat: i.c }); });
  L.filter(i => i.c === 'Final').forEach((i, k) => P.push({ k: 'f' + k, v: 'l', x: 150, y: PLY_CY, r: 27, forma: k ? 'mdr' : 'mizq', glifo: k ? 'J' : 'O', color: k ? '#0f766e' : '#312e81', ins: [i.id], nombre: 'Insignia final ' + i.n, cat: i.c }));
  const av = L.filter(i => i.c === 'Aventuras en la naturaleza');
  av.forEach((i, k) => P.push({ k: 'a' + k, v: 'l', x: 150 + (k - (av.length - 1) / 2) * 40, y: 303, r: 15, forma: 'x', glifo: i.n.charAt(0), color: '#0e7490', ins: [i.id], nombre: i.n, cat: i.c }));
  return P;
}

// nivel ganado de una posición: 0 = no ganada; en especialidades 1-4 según la insignia más alta
function plyNivel(p, g) { let m = 0; p.ins.forEach((id, i) => { if (id && g[id] !== undefined) m = p.niveles ? i + 1 : 1; }); return m; }
function plyFecha(p, g) { let f = ''; p.ins.forEach(id => { if (id && g[id] !== undefined && String(g[id]) > f) f = g[id]; }); return f; }

function plyForma(p, on, borde) {
  const fill = on ? p.color : '#cbd5e1', st = on ? borde || '#fff' : '#94a3b8', sw = on ? 2.6 : 1;
  const x = p.x.toFixed(1), y = p.y.toFixed(1), a = `fill="${fill}" stroke="${st}" stroke-width="${sw}"`;
  if (p.forma === 'r') return `<rect x="${(p.x - p.w / 2).toFixed(1)}" y="${(p.y - p.h / 2).toFixed(1)}" width="${p.w}" height="${p.h}" rx="3" ${a}/>`;
  if (p.forma === 'c') return `<circle cx="${x}" cy="${y}" r="${p.r}" ${a}/>`;
  if (p.forma === 'o') return `<ellipse cx="${x}" cy="${y}" rx="${p.r}" ry="${p.r + 1}" ${a}/>`;
  if (p.forma === 's') return `<path d="M${(p.x - p.r).toFixed(1)} ${(p.y - p.r).toFixed(1)}h${2 * p.r}v${p.r}q0 ${p.r} ${-p.r} ${p.r + 4}q${-p.r} -4 ${-p.r} ${-p.r - 4}z" ${a}/>`;
  if (p.forma === 't') return `<path d="M${(p.x - 28).toFixed(1)} ${(p.y - 16).toFixed(1)}L${(p.x + 28).toFixed(1)} ${(p.y - 16).toFixed(1)}L${x} ${(p.y + 34).toFixed(1)}z" ${a}/>`;
  if (p.forma === 'mizq' || p.forma === 'mdr') return `<path d="M${x} ${(p.y - p.r).toFixed(1)}A${p.r} ${p.r} 0 0 ${p.forma === 'mdr' ? 1 : 0} ${x} ${(p.y + p.r).toFixed(1)}z" ${a}/>`;
  const pts = []; for (let i = 0; i < 6; i++) { const t = (Math.PI / 3) * i + (p.forma === 'h' ? Math.PI / 6 : 0); pts.push((p.x + p.r * 1.1 * Math.cos(t)).toFixed(1) + ',' + (p.y + p.r * 1.1 * Math.sin(t)).toFixed(1)); }
  return `<polygon points="${pts.join(' ')}" ${a}/>`;
}

function plyPos(p, g) {
  const nv = plyNivel(p, g), on = nv > 0;
  const gx = p.forma === 'mizq' ? p.x - 12 : p.forma === 'mdr' ? p.x + 12 : p.x, chica = p.forma === 'r' && p.h < 20;
  const gy = chica ? p.y + 2.5 : p.y + 4, fs = chica ? 7 : (p.r || 14) > 20 ? 14 : 11;
  return `<g data-ply="${esc(p.k)}" style="cursor:pointer" opacity="${on ? 1 : 0.5}"><title>${esc(p.nombre)}</title>${plyForma(p, on, p.niveles && on ? PLY_NIV[nv] : null)}${p.glifo ? `<text x="${gx.toFixed(1)}" y="${gy.toFixed(1)}" text-anchor="middle" font-size="${fs}" font-weight="700" fill="${on ? '#fff' : '#64748b'}" style="pointer-events:none">${esc(p.glifo)}</text>` : ''}</g>`;
}

function plyCamisa(col) {
  const os = col === '#f5c400' ? '#c99a00' : 'rgba(0,0,0,.25)';
  return `<path d="M96 40L60 56L18 108L44 130L66 106L66 316L234 316L234 106L256 130L282 108L240 56L204 40Q150 66 96 40Z" fill="${col}" stroke="${os}" stroke-width="2"/>
    <path d="M96 40Q150 70 204 40L190 34Q150 52 110 34Z" fill="${os}" opacity=".5"/><line x1="150" y1="104" x2="150" y2="316" stroke="${os}" stroke-width="1.5"/>
    <rect x="76" y="108" width="62" height="56" rx="4" fill="none" stroke="${os}" stroke-width="1.5"/><rect x="162" y="108" width="62" height="56" rx="4" fill="none" stroke="${os}" stroke-width="1.5"/>`;
}
function plyManga(col) {
  const os = col === '#f5c400' ? '#c99a00' : 'rgba(0,0,0,.25)';
  return `<path d="M30 322L30 170Q30 36 150 36Q270 36 270 170L270 322Z" fill="${col}" stroke="${os}" stroke-width="2"/><path d="M118 8L182 8L182 54L150 66L118 54Z" fill="${col}" stroke="${os}" stroke-width="2"/>`;
}

// SVG de una vista ('f' frente o 'l' lateral)
function plySvg(sec, vista, g) {
  const col = PLY_COL[sec] || '#64748b', P = plyPosiciones(sec).filter(p => p.v === vista);
  const rotulo = vista === 'f'
    ? '<text x="105" y="332" text-anchor="middle" font-size="9" fill="#475569">Lado derecho</text><text x="195" y="332" text-anchor="middle" font-size="9" fill="#475569">Lado izquierdo</text>'
    : '<text x="150" y="334" text-anchor="middle" font-size="9" fill="#475569">Manga izquierda</text>';
  return `<svg viewBox="0 0 300 340" style="width:100%;max-width:340px;height:auto;display:block;margin:0 auto" role="img" aria-label="${vista === 'f' ? 'Frente' : 'Manga izquierda'} de la playera">${vista === 'f' ? plyCamisa(col) : plyManga(col)}${P.map(p => plyPos(p, g)).join('')}${rotulo}</svg>`;
}

// Bloque completo (se pinta en el Inicio del joven y en sus registros para el scouter)
function playeraHtml(sec, g, titulo) {
  if (!sec || !INS_SECCIONES.includes(sec)) return '';
  const all = plyPosiciones(sec), hay = all.filter(p => plyNivel(p, g) > 0).length;
  return `<div class="panel" data-playera="${esc(sec)}">
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><b>👕 ${esc(titulo || 'Mi playera de insignias')}</b><span style="font-size:13px;color:var(--mut)">${hay} de ${all.length} posiciones con insignia</span></div>
    <div style="display:flex;gap:8px;margin:8px 0"><button class="btn ply-tab" data-ply-vista="f" style="min-height:34px;padding:4px 12px">Frente</button><button class="btn sec ply-tab" data-ply-vista="l" style="min-height:34px;padding:4px 12px">Lateral</button></div>
    <div data-ply-v="f">${plySvg(sec, 'f', g)}</div><div data-ply-v="l" style="display:none">${plySvg(sec, 'l', g)}</div>
    <div data-ply-info style="min-height:38px;margin-top:8px;padding:8px 10px;background:#f7f8fa;border:1px solid #e5e7eb;border-radius:8px;font-size:13px;color:var(--mut)">Toca una insignia para ver su nombre. Las iluminadas ya están ganadas; las atenuadas aún no.</div>
    <div style="font-size:11px;color:var(--mut);margin-top:6px">En el frente, a la derecha siempre van la cinta de provincia y el escudo de grupo. Solo cuentan las insignias de informes aprobados.</div>
  </div>`;
}
// Eventos del bloque: cambiar de vista y mostrar el detalle de una insignia
function playeraBind(box, sec, g) {
  if (!box) return;
  const P = plyPosiciones(sec), ver = v => {
    box.querySelectorAll('[data-ply-v]').forEach(d => { d.style.display = d.dataset.plyV === v ? '' : 'none'; });
    box.querySelectorAll('.ply-tab').forEach(b => b.classList.toggle('sec', b.dataset.plyVista !== v));
  };
  box.onclick = e => {
    const t = e.target.closest('[data-ply-vista]'); if (t) return ver(t.dataset.plyVista);
    const k = e.target.closest('[data-ply]'); if (!k) return;
    const p = P.find(x => x.k === k.dataset.ply), info = box.querySelector('[data-ply-info]');
    if (!p || !info) return;
    const nv = plyNivel(p, g), niv = p.niveles && nv ? ' · borde ' + ['', 'amarillo', 'verde', 'azul', 'rojo'][nv] : '';
    info.innerHTML = `<b style="color:#1f2328">${esc(p.nombre)}</b> <span>(${esc(p.cat)}${niv})</span><br>` + (nv ? '✅ Ganada' + (plyFecha(p, g) ? ' el ' + esc(plyFecha(p, g)) : '') : 'Aún no ganada');
  };
}
