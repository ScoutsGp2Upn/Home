// Catálogo de insignias entregables a jóvenes (para el Informe mensual y la entrega de insignias).
// Fuente: registros auxiliares oficiales P7.1-P7.4 (Docs Scouts\Registro insignias) y la lista del usuario (2026-12-10).
// Campos: id, s (GENERAL | Manada | Tropa | Comunidad | Clan), c (categoría), n (nombre), eje, nivel (1-4, solo especialidades),
//         tipo (aventuras), tramite:true = no se entrega en el grupo: se tramita y, si la aprueban, la envían (Obsidiana y Jade).
// No incluye insignias de scouters/directivos ni accesorios (eso es del inventario), ni Iniciativas Mundiales ni Punta de Flecha.
const INS_NIVELES = { 1: 'amarilla', 2: 'verde', 3: 'azul', 4: 'roja' };
const INS_CATS = ['Vida en la sección', 'Liderazgo', 'Progresión personal', 'Aventuras en la naturaleza', 'Especialidades', 'Enlace', 'Final'];
const INS_SECCIONES = ['Manada', 'Tropa', 'Comunidad', 'Clan'];
const INSIGNIAS = (function () {
  const L = [];
  const slug = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const add = (s, c, n, extra) => { L.push(Object.assign({ id: slug(s) + '/' + slug(c) + '/' + slug(n), s: s, c: c, n: n }, extra || {})); };

  // Generales: se pueden entregar en las 4 secciones
  add('GENERAL', 'Vida en la sección', 'Compromiso Scout (flor de lis)');
  add('GENERAL', 'Vida en la sección', 'Cinta de provincia');
  add('GENERAL', 'Vida en la sección', 'Escudo de grupo');
  add('GENERAL', 'Vida en la sección', 'Pañoleta');

  // Progresión personal: [nombre, eje]. Ejes: salud, habilidades, paz, ambiente
  const PROG = {
    Manada: [['Raksha', 'salud'], ['Baloo', 'habilidades'], ['Hermano Gris', 'paz'], ['Bagheera', 'ambiente']],
    Tropa: [['Tortuga Lora', 'salud'], ['Venado Cola Blanca', 'habilidades'], ['Quetzal', 'paz'], ['Ocelote', 'ambiente']],
    Comunidad: [['Cenit', 'salud'], ['Cúspide', 'habilidades'], ['Cumbre', 'paz'], ['Cima', 'ambiente']],
    Clan: [['Horquilla Kikápu', 'salud'], ['Horquilla Otomí', 'habilidades'], ['Horquilla Wixárika', 'paz'], ['Horquilla Maya', 'ambiente']]
  };
  // Aventuras en la naturaleza: [nombre, tipo]
  const AVEN = {
    Manada: [['Mohwa', 'Técnica Inicial'], ['Dhak', 'No dejar Rastro'], ['Tregua del Agua', 'Protección y Cuidado'], ['Flor Roja', 'Técnica Avanzada']],
    Tropa: [['Ajolote de Xochimilco', 'Técnica Inicial'], ['Jaguar', 'No dejar Rastro'], ['Águila Solitaria', 'Protección y Cuidado'], ['Mapache de Cozumel', 'Técnica Avanzada']],
    Comunidad: [['Terranova', 'Técnica Inicial'], ['Kon-Tiki', 'No dejar Rastro'], ['Discovery', 'Protección y Cuidado'], ['7 Cumbres', 'Técnica Avanzada']],
    Clan: [['Tierra', 'Técnica Inicial'], ['Viento', 'No dejar Rastro'], ['Agua', 'Protección y Cuidado'], ['Fuego', 'Técnica Avanzada']]
  };
  // Especialidades de Manada (nombre del tema) y de Tropa (animal); [tema, animal Tropa, eje]
  const ESP12 = [
    ['Salud', 'Abeja Melipona', 'salud'], ['Deportes y Cultura Física', 'Pulpo Maya', 'salud'], ['A Salvo del Peligro', 'Coralillo de Balsas', 'salud'],
    ['Liderazgo', 'Lobo Gris', 'habilidades'], ['Artes', 'Mariposa Monarca', 'habilidades'], ['Emprendimiento', 'Hormiga Chicatana', 'habilidades'], ['Tecnología e Innovación', 'Halcón Pecho Canela', 'habilidades'],
    ['Naturaleza y Biodiversidad', 'Makech', 'ambiente'], ['Protección del Planeta', 'Vaquita Marina', 'ambiente'],
    ['Paz y Acción Humanitaria', 'Perrito de la Pradera', 'paz'], ['Cultura y Patrimonio', 'Teporingo', 'paz'], ['Diversidad e Inclusión', 'Colibrí Coqueta de Guerrero', 'paz']
  ];
  // Comunidad y Clan: 4 especialidades con el nombre del eje
  const ESP4 = [['Salud y Bienestar', 'salud'], ['Habilidades para la Vida', 'habilidades'], ['Medio Ambiente y Sustentabilidad', 'ambiente'], ['Paz y Acción Comunitaria', 'paz']];
  const esp = (s, nombre, eje) => { for (let v = 1; v <= 4; v++) add(s, 'Especialidades', nombre + ' · nivel ' + v + ' (' + INS_NIVELES[v] + ')', { eje: eje, nivel: v, esp: nombre }); };

  INS_SECCIONES.forEach(s => {
    PROG[s].forEach(p => add(s, 'Progresión personal', p[0], { eje: p[1] }));
    AVEN[s].forEach(a => add(s, 'Aventuras en la naturaleza', a[0], { tipo: a[1] }));
  });
  ESP12.forEach(e => esp('Manada', e[0], e[2]));
  ESP12.forEach(e => esp('Tropa', e[1] + ' (' + e[0] + ')', e[2]));
  ESP4.forEach(e => esp('Comunidad', e[0], e[1]));
  ESP4.forEach(e => esp('Clan', e[0], e[1]));

  // Manada
  add('Manada', 'Vida en la sección', 'Bienvenido a la Manada · Huella de Lobo "Mi primer rastro"');
  add('Manada', 'Vida en la sección', 'Con mi primera especialidad · Cabeza de Kha');
  add('Manada', 'Vida en la sección', 'Insignia de sección Manada');
  add('Manada', 'Liderazgo', 'Cinta de Subseisenero (1 barra)');
  add('Manada', 'Liderazgo', 'Cinta de Seisenero (2 barras)');
  add('Manada', 'Enlace', 'Distintivo de enlace Manada–Tropa');
  // Tropa
  add('Tropa', 'Vida en la sección', 'Bienvenido a la Sección · Insignia de sección Tropa');
  add('Tropa', 'Liderazgo', 'Cinta de Subguía de patrulla (1 barra)');
  add('Tropa', 'Liderazgo', 'Cinta de Guía de patrulla (2 barras)');
  add('Tropa', 'Liderazgo', 'Cordón de liderazgo');
  add('Tropa', 'Enlace', 'Distintivo de enlace Tropa–Comunidad');
  // Comunidad
  add('Comunidad', 'Vida en la sección', 'Bienvenido a la Sección · Insignia de sección Comunidad');
  add('Comunidad', 'Liderazgo', 'Cinta de Subcoordinador de equipo (1 barra)');
  add('Comunidad', 'Liderazgo', 'Cinta de Coordinador de equipo (2 barras)');
  add('Comunidad', 'Liderazgo', 'Cordón de liderazgo');
  add('Comunidad', 'Enlace', 'Distintivo de enlace Comunidad–Clan');
  // Clan
  add('Clan', 'Vida en la sección', 'Insignia de sección Clan (Rover / Horqueta)');
  add('Clan', 'Liderazgo', 'Charreteras de Promotor Rover');
  add('Clan', 'Liderazgo', 'Cordón de servicio');
  add('Clan', 'Enlace', 'Distintivo de enlace Clan–Vida (Partida Rover)');
  // Finales (tabla Obsidiana / Jade al final de cada formato P7.x): se tramitan, no se entregan en el grupo
  INS_SECCIONES.forEach(s => { add(s, 'Final', 'Obsidiana', { tramite: true }); add(s, 'Final', 'Jade', { tramite: true }); });
  return L;
})();
// Insignias que se pueden entregar en una sección: las generales y las propias
function insigniasDe(sec) { return INSIGNIAS.filter(i => i.s === 'GENERAL' || i.s === sec); }
