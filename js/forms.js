// Definición de los 4 formatos + renderizado de campos
const SECCIONES = ['Manada', 'Tropa', 'Comunidad', 'Clan'];
const EJES = [
  { n: 1, name: 'Medio ambiente y sustentabilidad', color: '#7ab648' },
  { n: 2, name: 'Habilidades para la vida',          color: '#f58220' },
  { n: 3, name: 'Paz y participación comunitaria',   color: '#e5197d' },
  { n: 4, name: 'Salud y bienestar',                 color: '#2a9fd6' }
];
const ODS = [
  ['Fin de la pobreza', '#E5243B'], ['Hambre cero', '#DDA63A'], ['Salud y bienestar', '#4C9F38'],
  ['Educación de calidad', '#C5192D'], ['Igualdad de género', '#FF3A21'], ['Agua limpia y saneamiento', '#26BDE2'],
  ['Energía asequible y no contaminante', '#FCC30B'], ['Trabajo decente y crecimiento económico', '#A21942'],
  ['Industria, innovación e infraestructura', '#FD6925'], ['Reducción de las desigualdades', '#DD1367'],
  ['Ciudades y comunidades sostenibles', '#FD9D24'], ['Producción y consumo responsables', '#BF8B2E'],
  ['Acción por el clima', '#3F7E44'], ['Vida submarina', '#0A97D9'], ['Vida de ecosistemas terrestres', '#56C02B'],
  ['Paz, justicia e instituciones sólidas', '#00689D'], ['Alianzas para lograr los objetivos', '#19486A']
];
const ORGANOS = ['Consejo de Roca', 'Consejo de Patrulla', 'Asamblea de Tropa', 'Corte de Honor', 'Consejo de Equipo',
  'Congreso de Comunidad', 'Comité de Comunidad', 'Parlamento'];

// Datos propios de cada sección: nombre oficial y órganos de decisión que le corresponden.
const SECCION_INFO = {
  Manada:    { nombre: 'Manada Roca de la Paz',        organos: ['Consejo de Roca'] },
  Tropa:     { nombre: 'Tropa Leones',                 organos: ['Consejo de Patrulla', 'Corte de Honor', 'Asamblea de Tropa'] },
  Comunidad: { nombre: 'Comunidad Tanapeni Jurendan',  organos: ['Consejo de Equipo', 'Comité de Comunidad', 'Congreso de Comunidad'] },
  Clan:      { nombre: 'Barón de Humbolt',             organos: ['Parlamento'] }
};
// Etiqueta del campo "nombre de patrulla / equipo" (solo Tropa y Comunidad)
const EQUIPO_LABEL = { Tropa: 'Nombre de la patrulla', Comunidad: 'Nombre del equipo' };
// Calendario del ciclo del joven: renglones que se muestran siempre y tipos de actividad fuera del local entre los que elige
const CICLO_FILAS = 16;
const CICLO_ACT_TIPOS = ['Campamento', 'Excursión', 'Actividad económica', 'Salida al cine', 'Junta por patrullas/equipos', 'Servicio', 'Otra'];
const ORGANOS_CON_EQUIPO = ['Consejo de Patrulla', 'Consejo de Equipo'];
const organosDe = sec => (SECCION_INFO[sec] || {}).organos || ORGANOS;
const organoUnico = sec => { const o = organosDe(sec); return o.length === 1 ? o[0] : ''; };
// ¿hay una sola opción de órgano ya elegida? (Manada y Clan) -> el campo queda fijo
const organoFijo = d => !!d.organo && SECCION_INFO[d.seccion] && SECCION_INFO[d.seccion].organos.length === 1;

// Objetivos de las 4 rutas del Clan (r0 Salud, r1 Habilidades, r2 Paz, r3 Medio ambiente): [id del eje en el catálogo, título, color, objetivos]
const CLAN_RUTAS = [
  ['salud', 'SALUD Y BIENESTAR', '#2a9fd6', [
    'Soy capaz de identificar mis áreas de oportunidad y gestionar acciones que promuevan mi bienestar integral, incluyendo el manejo del estrés y el fomento de relaciones interpersonales positivas.',
    'Soy capaz de desarrollar un plan integral de bienestar que incluye una alimentación balanceada, actividad física regular y manejo del estrés, incorporando buenas prácticas sostenibles.',
    'Lidereo o coordino acciones de promoción del autocuidado y el bienestar integral en mi comunidad, fomentando el equilibrio entre la salud física, emocional y espiritual.']],
  ['habilidades', 'HABILIDADES PARA LA VIDA', '#f58220', [
    'Lidero proyectos con impacto significativo en mi comunidad, impulsando la participación activa de otras personas y guiando el proceso con una visión estratégica. Además, fomento el desarrollo de habilidades de liderazgo con quienes me rodean.',
    'Lidero proyectos comunitarios complejos de manera autónoma, abarcando todas las fases del proceso, desde la planificación hasta la evaluación, asegurando resultados efectivos y sostenibles.',
    'Lidero con responsabilidad, resiliencia y adaptabilidad en contextos complejos, tomando decisiones y afrontando situaciones desafiantes de manera autónoma y efectiva.']],
  ['paz', 'PAZ Y PARTICIPACIÓN COMUNITARIA', '#e5197d', [
    'Demuestro liderazgo al promover valores de respeto e inclusión hacia la diversidad cultural, social y de género, actuando como ejemplo en mis grupos y comunidades.',
    'Lidero iniciativas que fomentan el diálogo, la inclusión y la resolución pacífica de conflictos, impulsando cambios positivos en mi entorno Scout o comunitario.',
    'Lidero la creación de espacios cooperativos e inclusivos, diseñando e implementando proyectos que promuevan el respeto mutuo dentro y fuera del grupo scout.',
    'Lidero y promuevo valores democráticos a través de la participación activa y el respeto mutuo, tanto dentro como fuera del grupo scout.']],
  ['ambiente', 'MEDIO AMBIENTE Y SUSTENTABILIDAD', '#7ab648', [
    'Analizo e identifico problemas ambientales locales o regionales, comprendo causas y consecuencias, comunico mis hallazgos y propongo alternativas.',
    'Lidero la promoción de hábitos sostenibles en comunidades, integrando acciones colaborativas con actores externos para sensibilizar sobre el impacto ambiental.',
    'Diseño, gestiono y lidero iniciativas ambientales de gran impacto, estableciendo alianzas estratégicas con organizaciones, instituciones y comunidades externas.']]
];

// Territorios de exploración de Tropa [eje del catálogo, nombre]; el orden es el del formato oficial (lo usa el PDF)
const TERRITORIOS_T = [
  ['salud', 'Tortuga Lora — Salud y Bienestar'], ['habilidades', 'Venado cola blanca — Habilidades para la Vida'],
  ['ambiente', 'Ocelote — Medio Ambiente y Sustentabilidad'], ['paz', 'Quetzal — Paz y Participación Comunitaria']
];
// Nivel de Aventuras en la Naturaleza (AVENA): por ahora se escribe; cuando exista el módulo de Aventuras se importará aquí.
// En Manada, Comunidad y Clan solo se guarda (el formato oficial no lo trae); en Tropa también se imprime.
const AVENA_FIELD = { k: 'avena', t: 'text', label: 'Nivel de avance en Aventuras en la Naturaleza (AVENA)' };
const FORMS = {
  caminata: {
    label: 'Hoja Caminata', sub: 'Bitácora de senderos del ciclo', color: '#0f766e',
    pdf: 'pdfs/P3.3.1_Hoja_Caminata_v1.1.pdf',
    hint: 'Llena de 4 a 6 senderos durante el ciclo (4 meses). El sendero es fijo: es el eje en el que haces énfasis en tu ciclo (sin importar los caminos que elijas), y en “Camino que elegí” solo aparecen los caminos de tu ciclo. Usa “Añadir sendero” cuando necesites otra hoja.',
    fields: [{ t: 'cicloinfo' }, AVENA_FIELD, {
      k: 'senderos', t: 'list', item: 'Sendero', add: '+ Añadir sendero (nueva hoja)', min: 1,
      cols: [
        { k: 'sendero', t: 'text', label: 'Sendero (eje de énfasis de mi ciclo)', fixed: d => !!cicloCubre(d) },
        { k: 'camino', t: 'select', label: 'Camino que elegí', showIf: d => !!cicloCubre(d), opts: caminosPlaneados },
        { k: 'camino', t: 'textarea', label: 'Camino que elegí', rows: 3, showIf: d => !cicloCubre(d) },
        { k: 'inspira', t: 'textarea', label: '¿Qué me inspira a tomar este camino?', rows: 3 },
        { k: 'inicio', t: 'date', label: 'Fecha en la que inicié' },
        { k: 'fin', t: 'date', label: 'Fecha en la que terminé' },
        { k: 'acciones', t: 'textarea', label: 'Acciones a realizar', rows: 6 },
        { k: 'siento', t: 'textarea', label: '¿Cómo me siento al terminar esta aventura?', rows: 5 },
        { k: 'retador', t: 'textarea', label: '¿Qué fue lo más retador?', rows: 4 },
        { k: 'mejorar', t: 'textarea', label: '¿Qué podría mejorar?', rows: 3 }
      ]
    }],
    defaults: () => ({ senderos: [{}] }),
    photoRefs: d => (d.senderos || []).map((s, i) => 'Sendero ' + (i + 1) + (s.sendero ? ': ' + s.sendero : ''))
  },

  especialidad: {
    label: 'Especialidad', sub: 'Ficha de especialidad scout', color: '#7c3aed',
    pdf: 'pdfs/P5.1_PlantillaEspecialidad_v2.0.pdf',
    hint: 'Completa la ficha con el acompañamiento de tu asesora o asesor. Las respuestas grandes se construyen en conjunto.',
    fields: [
      { k: 'nombre', t: 'text', label: 'Nombre de mi especialidad' },
      { k: 'seccion', t: 'select', label: 'Sección', opts: SECCIONES, fixed: true },
      { k: 'eje', t: 'eje', label: 'Eje temático de la especialidad' },
      { k: 'tema', t: 'textarea', label: 'Tema relacionado / especialidad', rows: 2 },
      { t: 'title', label: '1. CONOZCO — Lo que tengo que aprender sobre la especialidad' },
      { k: 'conozco', t: 'textarea', label: 'Conozco (con tu asesor/a)', rows: 5 },
      { k: 'masAprender', t: 'textarea', label: '¿Qué más puedo aprender?', rows: 2 },
      { t: 'title', label: '2. APLICO — Lo que hago para demostrar los conocimientos' },
      { k: 'aplico', t: 'textarea', label: 'Aplico (con tu asesor/a)', rows: 5 },
      { k: 'masHacer', t: 'textarea', label: '¿Qué más puedo hacer?', rows: 2 },
      { t: 'title', label: '3. COMPARTO — La forma en que comparto mis nuevas habilidades' },
      { k: 'comparto', t: 'textarea', label: 'Comparto (con tu asesor/a)', rows: 5 },
      { k: 'otras', t: 'textarea', label: '¿De qué otras formas puedo compartir?', rows: 2 },
      { t: 'title', label: 'REFLEXIONO' },
      { k: 'reflexiono', t: 'textarea', label: '¿Qué cosas nuevas aprendí? ¿Cómo me siento? ¿Cómo me sentí con quienes me ayudaron? ¿Qué problemas me encontré y cómo los resolví? ¿Qué consejo le daría a quienes quisieran lograr esta especialidad?', rows: 6 },
      { k: 'ods', t: 'ods', label: 'ODS a los que abona' },
      { k: 'seguridad', t: 'textarea', label: 'Medidas de seguridad', rows: 4 },
      { k: 'elaboro', t: 'text', label: 'Elaboró (nombre y contacto de quien asesoró)' }
    ],
    defaults: u => ({ seccion: u.seccion || '' })
  },

  acta: {
    label: 'Acta de Consejo', sub: 'Acuerdos del consejo de nivel', color: '#0369a1',
    pdf: 'pdfs/P6.4_PlantillaActadeConsejodeNivel_v2.0.pdf',
    hint: 'La lista de asistencia admite hasta 10 nombres en la hoja 1 y más en el anexo. Las firmas se recaban en el PDF impreso.',
    fields: [
      { k: 'grupo', t: 'text', label: 'Grupo', fixed: true },
      { k: 'provincia', t: 'text', label: 'Provincia', fixed: true },
      { k: 'seccion', t: 'select', label: 'Sección', opts: SECCIONES, fixed: true },
      { k: 'fecha', t: 'date', label: 'Fecha' },
      { k: 'lugar', t: 'text', label: 'Lugar' },
      { k: 'organo', t: 'select', label: 'Órgano de la sección', opts: d => organosDe(d.seccion), fixed: organoFijo },
      { k: 'equipo', t: 'text', showIf: d => ORGANOS_CON_EQUIPO.includes(d.organo),
        label: d => (EQUIPO_LABEL[d.seccion] || 'Nombre de la patrulla / equipo') },
      { k: 'modalidad', t: 'select', label: 'Modalidad', opts: ['Reunión presencial', 'Reunión en línea'] },
      { k: 'asistentes', t: 'list', item: 'Asistente', add: '+ Añadir asistente', min: 0, compact: true,
        label: 'Lista de asistencia',
        cols: [{ k: 'nombre', t: 'text', label: 'Nombre' }, { k: 'cum', t: 'text', label: 'CUM' }] },
      { k: 'orden', t: 'textarea', label: 'Orden del día / puntos a tratar o revisar', rows: 8 },
      { k: 'acuerdos', t: 'textarea', label: 'Acuerdos (numéralos: AC-001-26, AC-002-26…)', rows: 10 },
      { k: 'horaInicio', t: 'time', label: 'Hora de inicio' },
      { k: 'horaFin', t: 'time', label: 'Hora de término' },
      { k: 'elaboro', t: 'text', label: 'Elaboró' },
      { k: 'presidio', t: 'text', label: 'Presidió' },
      { k: 'scouter', t: 'text', label: 'Nombre de la o el scouter responsable' },
      { k: 'scouters', t: 'textarea', label: 'Nombre(s) de scouter(s) asistentes', rows: 3 }
    ],
    defaults: u => ({ grupo: CONFIG.GRUPO, provincia: CONFIG.PROVINCIA, seccion: u.seccion || '', organo: organoUnico(u.seccion), asistentes: [{}] })
  },

  ciclo: {
    label: 'Ciclo de Programa', sub: 'Planeación del ciclo (4 meses)', color: '#b45309',
    pdf: 'pdfs/P9.5_Plantilla_Formato_CiclodePrograma_2026V2.pdf',
    hint: 'Elige las actividades que te gustaría hacer fuera del local scout, con la fecha que propongas. Las reuniones de los demás sábados se toman como actividad ordinaria en el local.',
    footer: 'ciclo',
    fields: [
      { k: 'grupo', t: 'text', label: 'Grupo', fixed: true },
      { k: 'cuat', t: 'cuat', label: 'Ciclo de programa (4 meses)' },   // año + cuatrimestre: Ene–Abr, May–Ago o Sep–Dic; de aquí salen pIni, pFin, el periodo y el nombre del registro
      { k: 'periodo', t: 'text', label: 'Periodo (texto anterior)', showIf: d => !d.pIni && !!d.periodo },   // se imprime en el PDF; con pIni/pFin se calcula solo
      { k: 'duracion', t: 'text', label: 'Duración del ciclo (texto anterior)', showIf: d => !d.pIni && !!d.duracion },
      { k: 'seccion', t: 'select', label: 'Sección', opts: SECCIONES, fixed: true },
      { k: 'nombreSeccion', t: 'text', label: 'Nombre de la sección', fixed: true },
      { k: 'equipo', t: 'text', showIf: d => !!EQUIPO_LABEL[d.seccion],
        label: d => EQUIPO_LABEL[d.seccion] + ' que propone este ciclo' },
      { k: 'responsable', t: 'text', label: 'Responsable de la sección' },
      { k: 'provincia', t: 'textarea', label: 'Actividades de provincia a las que asisten', rows: 3 },
      { k: 'nacionales', t: 'textarea', label: 'Actividades nacionales a las que asisten', rows: 3 },
      { k: 'eje', t: 'eje', label: 'Eje temático en el que hace énfasis', showIf: () => false },   // lo llena el plan al elegir el eje
      { k: 'plan', t: 'plan' },
      { k: 'proyectos', t: 'list', item: 'Proyecto', add: '+ Añadir proyecto', min: 0, label: 'Proyectos activos',
        cols: [{ k: 'lider', t: 'text', label: 'Quien lidera' }, { k: 'proyecto', t: 'text', label: 'Nombre del proyecto' }, { k: 'asesor', t: 'text', label: 'Asesor(a)' }] },
      { k: 'actividades', t: 'list', item: 'Actividad', add: '+ Añadir otra actividad', min: 0, filas: CICLO_FILAS, label: 'Calendario general',
        hint: 'Elige qué actividades quieres realizar fuera del local scout y una fecha que propongas (sábado, domingo u otro día). Un campamento es de mínimo un sábado a domingo. Llena solo las que quieras: los demás sábados del ciclo se toman como actividad ordinaria en el local.',
        cols: [{ k: 'fecha', t: 'date', label: 'Fecha propuesta', limits: cicloLimites },
               { k: 'tipo', t: 'select', label: 'Actividad', opts: CICLO_ACT_TIPOS },
               { k: 'fechaFin', t: 'date', label: 'Termina el (campamento: mínimo hasta el domingo)', limits: cicloLimites, rowIf: r => r.tipo === 'Campamento' },
               { k: 'actividad', t: 'text', label: 'Descríbela un poco más (si hace falta)' },
               { k: 'fuera', t: 'check', label: 'Fuera del local (registro anterior)', rowIf: r => !!r.fuera && !r.tipo }] },
      { k: 'insignias', t: 'list', item: 'Insignia', add: '+ Añadir insignia', min: 0, label: 'Insignias pendientes de entregar',
        cols: [{ k: 'nombre', t: 'text', label: 'A quién se le va a entregar' }, { k: 'insignia', t: 'text', label: 'Insignia a entregar' }, { k: 'fecha', t: 'date', label: 'Fecha propuesta' }] },
      { k: 'anexos', t: 'text', label: 'Link a anexos (convocatorias o información adicional; puede quedar en blanco)' }
    ],
    defaults: u => ({ grupo: CONFIG.GRUPO, seccion: u.seccion || '', nombreSeccion: (SECCION_INFO[u.seccion] || {}).nombre || u.seccion || '', actividades: [{}], calV2: true })
  },

  // ---------- Proyecto Scout (todas las secciones) ----------
  proyecto: {
    label: 'Proyecto Scout', sub: 'Ficha de proyecto (4 páginas)', color: '#0e7490',
    pdf: 'pdfs/P6.2_PlantillaProyecto_V1.0.pdf',
    hint: 'Planea, ejecuta y evalúa tu proyecto con tu asesor/a. Puedes ir llenándolo poco a poco: tu avance se guarda solo.',
    fields: [
      { t: 'title', label: 'PLANEACIÓN' },
      { k: 'nombre', t: 'text', label: 'Nombre del proyecto / título' },
      { k: 'fechaInicio', t: 'date', label: 'Fecha de inicio de mi proyecto' },
      { k: 'fechaFin', t: 'date', label: 'Fecha proyectada de término' },
      { k: 'lider', t: 'text', label: 'Nombre de quien lidera y coordina el proyecto' },
      { k: 'asesor', t: 'text', label: 'Nombre de quien me asesora' },
      { k: 'tipo', t: 'select', label: '¿Qué tipo de proyecto es?', opts: ['Personal', 'Social'] },
      { k: 'objetivo', t: 'textarea', label: 'Objetivo general', rows: 3 },
      { k: 'particulares', t: 'textarea', label: 'Objetivos particulares', rows: 5 },
      { t: 'title', label: 'Recursos humanos (por función)' },
      { k: 'logistica', t: 'text', label: 'Logística' }, { k: 'finanzas', t: 'text', label: 'Finanzas' },
      { k: 'relaciones', t: 'text', label: 'Relaciones humanas e institucionales' }, { k: 'comunicacion', t: 'text', label: 'Comunicación' },
      { k: 'recFin', t: 'textarea', label: 'Recursos financieros', rows: 2 },
      { k: 'recMat', t: 'textarea', label: 'Recursos materiales / técnicos', rows: 4 },
      { k: 'eje', t: 'eje', label: 'Eje temático en el que hace énfasis' },
      { k: 'ods', t: 'ods', label: 'ODS que se atienden en mi proyecto' },
      { k: 'necesidad', t: 'textarea', label: '¿Qué necesidad/problemática estoy atendiendo específicamente?', rows: 3 },
      { k: 'afecta', t: 'textarea', label: '¿A quién/quiénes/qué le afecta esta problemática?', rows: 3 },
      { k: 'alcance', t: 'text', label: '¿Cuál es el alcance de mi proyecto?' },
      { k: 'seguridad', t: 'textarea', label: 'Medidas de seguridad', rows: 3 },
      { k: 'palabras', t: 'text', label: 'Palabras clave' },
      { t: 'title', label: 'ETAPAS DEL PROYECTO' },
      { k: 'etapas', t: 'list', item: 'Etapa', add: '+ Añadir etapa', min: 0,
        cols: [{ k: 'etapa', t: 'text', label: 'Etapa' }, { k: 'objetivo', t: 'text', label: 'Objetivo' }, { k: 'responsable', t: 'text', label: 'Responsable' }, { k: 'periodo', t: 'text', label: 'Periodo' }] },
      { t: 'title', label: 'ACTIVIDADES DEL PROYECTO' },
      { k: 'actividades', t: 'list', item: 'Actividad', add: '+ Añadir actividad', min: 0,
        cols: [{ k: 'actividad', t: 'text', label: 'Actividad' }, { k: 'responsable', t: 'text', label: 'Responsable' }, { k: 'duracion', t: 'text', label: 'Duración' }, { k: 'fecha', t: 'date', label: 'Fecha de realización' }] },
      { t: 'title', label: 'EJECUCIÓN — Reuniones de seguimiento' },
      { k: 'reuniones', t: 'list', item: 'Reunión', add: '+ Añadir reunión', min: 0,
        cols: [{ k: 'fecha', t: 'date', label: 'Fecha' }, { k: 'asistencia', t: 'text', label: 'Asistencia' }, { k: 'acuerdos', t: 'text', label: 'Acuerdos' }] },
      { t: 'title', label: 'Seguimiento financiero' },
      { k: 'finanzas2', t: 'list', item: 'Rubro', add: '+ Añadir rubro', min: 0,
        cols: [{ k: 'rubro', t: 'text', label: 'Rubro / actividad' }, { k: 'requerida', t: 'text', label: 'Cantidad de recursos requerida' }, { k: 'origen', t: 'text', label: 'Origen de los recursos' },
               { k: 'obtenida', t: 'text', label: 'Cantidad obtenida' }, { k: 'utilizada', t: 'text', label: 'Cantidad utilizada' }, { k: 'restante', t: 'text', label: 'Restante' }] },
      { t: 'title', label: 'REVISIÓN — Autoevaluación de acciones' },
      { k: 'link', t: 'text', label: 'Link a carpeta de evidencias (fotografías, documentos, videos…)' },
      { k: 'senti', t: 'textarea', label: '¿Cómo me sentí durante el proceso? ¿Cómo me siento ahora que ya terminó?', rows: 3 },
      { k: 'mejoraria', t: 'textarea', label: '¿Qué mejoraría?', rows: 3 },
      { k: 'funciono', t: 'textarea', label: '¿Qué funcionó y qué no funcionó?', rows: 3 },
      { k: 'continuidad', t: 'text', label: '¿Quién dará continuidad al impacto que quería tener con mi proyecto?' },
      { t: 'title', label: 'Evaluación de acciones (equipo de trabajo, quien asesoró y alguien beneficiado)' },
      { t: 'title', label: '¿Qué funcionó?' },
      { k: 'f1', t: 'textarea', label: 'Equipo de trabajo', rows: 2 }, { k: 'f2', t: 'textarea', label: 'Asesor(a)', rows: 2 }, { k: 'f3', t: 'textarea', label: 'Personas beneficiadas', rows: 2 },
      { t: 'title', label: '¿Qué no funcionó?' },
      { k: 'n1', t: 'textarea', label: 'Equipo de trabajo', rows: 2 }, { k: 'n2', t: 'textarea', label: 'Asesor(a)', rows: 2 }, { k: 'n3', t: 'textarea', label: 'Personas beneficiadas', rows: 2 },
      { t: 'title', label: '¿Qué mejoraría?' },
      { k: 'm1', t: 'textarea', label: 'Equipo de trabajo', rows: 2 }, { k: 'm2', t: 'textarea', label: 'Asesor(a)', rows: 2 }, { k: 'm3', t: 'textarea', label: 'Personas beneficiadas', rows: 2 },
      { t: 'title', label: '¡CELEBRA!' },
      { k: 'celebra', t: 'text', label: 'Lugar y fecha de celebración' }
    ],
    defaults: u => ({ etapas: [{}], actividades: [{}] })
  },

  // ---------- Progresión Manada ----------
  progM: {
    label: 'Mi progresión (Manada)', sub: 'Registro de dentelladas', color: '#ca8a04',
    pdf: 'pdfs/Formato_Progresion_Manada_PJOS.pdf',
    hint: 'Aquí aparecen las dentelladas que elegiste en tu ciclo. Márcalas cuando las logres y cuéntalo con ayuda de papá, mamá o el Viejo Lobo.',
    fields: [
      { t: 'cicloinfo' },
      { k: 'nombre', t: 'text', label: 'Nombre del Lobato / Lobezna' },
      { k: 'cum', t: 'text', label: 'CUM / Registro Scout' },
      { k: 'seisena', t: 'select', label: 'Seisena', opts: ['Amarilla', 'Blanca', 'Café', 'Gris', 'Roja', 'Negra'] },
      { k: 'inicio', t: 'date', label: 'Fecha de inicio del reto' },
      { k: 'fin', t: 'date', label: 'Fecha de término' },
      { k: 'huella', t: 'select', label: 'Estado de las huellas (progreso)', opts: ['Huella 1: Quiero aprender / Lo estoy aprendiendo', 'Huella 2: ¡Ya lo aprendí!'] },
      AVENA_FIELD,
      // d0..d11: 3 dentelladas por eje; solo se muestran las que el joven eligió en su ciclo
      ...[
        ['habilidades', 'BALOO — Habilidades para la Vida', ['Sé qué cosas me gustan y en qué soy buena o bueno.', 'Puedo tomar decisiones por mí siendo responsable.', 'Aprendo a guiar un grupo de amigas y amigos y me esfuerzo por hacerlo cada vez mejor.']],
        ['salud', 'RAKSHA — Salud y Bienestar', ['Sé qué acciones debo realizar y qué alimentos debo comer para mantenerme saludable.', 'Sé que moverme, jugar y hacer ejercicio me ayuda a estar sana/sano, fuerte y sentirme bien.', 'Sé cómo me siento y lo digo; también estoy aprendiendo a hacer cosas que me ayudan a estar tranquila/tranquilo y contenta/contento.']],
        ['ambiente', 'BAGHEERA — Medio Ambiente y Sustentabilidad', ['Sé que la naturaleza es muy importante porque me da lo que necesito para vivir, y por eso debo cuidarla.', 'Reconozco las cosas valiosas de la naturaleza (animales, plantas y lugares) y debemos cuidarlos.', 'Sé qué hacer para cuidar la naturaleza y cómo tratar bien el lugar donde vivimos.']],
        ['paz', 'HERMANO GRIS — Paz y Participación Comunitaria', ['Sé que es importante llevarme bien con los demás y siempre trato de ser una persona amable.', 'Aprendo a trabajar con mis amigas y amigos y a ayudar para que todo salga bien.', 'Aprendo a conocer y respetar a las personas y las tradiciones de mi comunidad.']]
      ].flatMap(([eje, titulo, textos], g) => [
        { t: 'title', label: titulo, showIf: d => enCiclo(d, eje) },
        ...textos.map((label, j) => ({ k: 'd' + (g * 3 + j), t: 'check', label, showIf: d => enCiclo(d, eje, j + 1), star: d => !!cicloCubre(d) }))
      ]),
      { t: 'title', label: 'ACUERDO DE CACERÍA Y EVIDENCIAS' },
      { k: 'acc1', t: 'text', label: '1. ¿Qué acciones concretas haré en mi casa, escuela o Manada? — Acción 1' },
      { k: 'acc2', t: 'text', label: 'Acción 2' },
      { k: 'evidencia', t: 'textarea', label: '2. Descripción de mi evidencia (¿qué hice, aprendí o compartí?). Puedes añadir una foto abajo.', rows: 5 }
    ],
    defaults: u => ({ nombre: u.nombre || '' })
  },

  // ---------- Progresión Tropa ----------
  progT: {
    label: 'Mi progresión (Tropa)', sub: 'Bitácora de ruta / exploración', color: '#15803d',
    pdf: 'pdfs/Formato_Progresion_Tropa_PJOS.pdf',
    hint: 'Elige el territorio que vas a explorar (solo aparecen los de tu ciclo) y registra tu plan de ruta, tus acciones y tus evidencias.',
    fields: [
      { t: 'cicloinfo' },
      { k: 'nombre', t: 'text', label: 'Nombre del / de la Scout' },
      { k: 'cum', t: 'text', label: 'CUM / Registro Scout' },
      { k: 'patrulla', t: 'text', label: 'Patrulla' },
      { k: 'cargo', t: 'select', label: 'Rol en patrulla (si aplica)', opts: ['Guía', 'Subguía', 'Otro'] },
      { k: 'cargoOtro', t: 'text', label: 'Otro rol (si elegiste “Otro”)' },
      { k: 'inicio', t: 'date', label: 'Fecha de inicio de la exploración' },
      { k: 'fin', t: 'date', label: 'Fecha de término' },
      { k: 'territorio', t: 'select', label: 'Territorio / ruta de exploración',
        opts: d => TERRITORIOS_T.filter(([eje, nombre]) => enCiclo(d, eje) || d.territorio === nombre).map(x => x[1]) },
      { k: 'avena', t: 'text', label: 'Nivel de avance en Aventuras en la Naturaleza (AVENA)' },
      { t: 'title', label: 'PLAN DE RUTA, ACCIONES Y EVIDENCIAS' },
      { t: 'avance', k: 'avance', showIf: d => !!cicloCubre(d) },
      { k: 'acc1', t: 'text', label: 'Acción 1: ¿Qué voy a investigar o preparar?', showIf: d => !cicloCubre(d) },
      { k: 'acc2', t: 'text', label: 'Acción 2: ¿Cómo lo pondré en práctica?', showIf: d => !cicloCubre(d) },
      { k: 'acc3', t: 'text', label: 'Acción 3: ¿Cómo lo compartiré en Patrulla/Tropa?', showIf: d => !cicloCubre(d) },
      { k: 'resultados', t: 'textarea', label: 'Resultados y evidencias (qué lograste, qué aprendiste). Puedes añadir fotos abajo.', rows: 6 },
      { t: 'title', label: 'Autoevaluación del Scout' },
      { k: 'ev1', t: 'check', label: 'Cumplí mi meta al 100%' },
      { k: 'ev2', t: 'check', label: 'Necesito reforzar algunos puntos' },
      { k: 'ev3', t: 'check', label: 'Validado en ExplorApp' }
    ],
    defaults: u => ({ nombre: u.nombre || '' })
  },

  // ---------- Clan: Progresión personal (antes "Diagnóstico de competencias") ----------
  // Solo aparecen las rutas y objetivos que el rover eligió en su ciclo. Cada objetivo se responde con 4 preguntas abiertas
  // (Identifico, Conozco, Aplico, Comparto); el nivel más alto respondido se guarda en r{ruta}_{n} para el PDF oficial.
  diag: {
    label: 'Mi progresión personal', sub: 'Avance por ruta y objetivo', color: '#b91c1c',
    pdf: 'pdfs/P1.4_MatrizDiagnosticoInicialCR_v1.3.pdf',
    hint: 'Aquí aparecen las rutas y los objetivos que elegiste en tu ciclo. En cada uno cuenta con tus palabras qué identificas, qué conoces, cómo lo aplicas en tu vida y de qué forma lo compartes.',
    fields: [
      { t: 'cicloinfo' },
      { k: 'rover', t: 'text', label: 'Rover' }, { k: 'promotor', t: 'text', label: 'Consejero o Promotor' },
      { k: 'clan', t: 'text', label: 'Clan (nombre del Clan)' }, { k: 'provincia', t: 'text', label: 'Provincia', fixed: true },
      { k: 'grupo', t: 'text', label: 'Grupo', fixed: true }, { k: 'fecha', t: 'date', label: 'Fecha' },
      AVENA_FIELD,
      ...CLAN_RUTAS.flatMap(([eje, titulo, color, textos], r) => [
        { t: 'title', label: 'RUTA: ' + titulo, showIf: d => enCiclo(d, eje) },
        ...textos.map((label, i) => ({ k: 'r' + r + '_' + i, t: 'nivel4', label, color, showIf: d => enCiclo(d, eje, i + 1) })),
        { k: 'r' + r + '_prev', t: 'check', label: 'Entregado previamente', showIf: d => enCiclo(d, eje) },
        { k: 'r' + r + '_des', t: 'check', label: 'Desarrollar etapa de progresión', showIf: d => enCiclo(d, eje) },
        { k: 'r' + r + '_ent', t: 'check', label: 'Entregar', showIf: d => enCiclo(d, eje) },
        ...(r === 1 ? [{ k: 'com1', t: 'textarea', label: 'Comentarios (rutas Salud y Habilidades)', rows: 3 }] : []),
        ...(r === 3 ? [{ k: 'com2', t: 'textarea', label: 'Comentarios (rutas Paz y Medio ambiente)', rows: 3 }] : [])
      ])
    ],
    defaults: u => ({ rover: u.nombre || '', clan: '', grupo: CONFIG.GRUPO, provincia: CONFIG.PROVINCIA })
  },


  // ---------- Clan: Evento Scout ----------
  evento: {
    label: 'Evento Scout', sub: 'Ficha de evento (2 páginas)', color: '#9d174d',
    pdf: 'pdfs/P6.1_PlantillaEvento_v1.0.pdf',
    hint: 'Planea tu evento, regístralo y evalúalo al terminar.',
    fields: [
      { t: 'title', label: 'PLANEACIÓN' },
      { k: 'nombre', t: 'text', label: 'Nombre del evento' },
      { k: 'fecha', t: 'date', label: 'Fecha' }, { k: 'lugar', t: 'text', label: 'Lugar' },
      { k: 'horaInicio', t: 'time', label: 'Hora de inicio' }, { k: 'horaFin', t: 'time', label: 'Hora de término' },
      { k: 'tipo', t: 'text', label: '¿Qué tipo de evento es? (campamento, reunión, taller, servicio…)' },
      { k: 'responsable', t: 'text', label: 'Responsable / coordinador(a) general del evento' },
      { k: 'equipo', t: 'textarea', label: 'Equipo de apoyo', rows: 2 },
      { k: 'objetivo', t: 'textarea', label: 'Objetivo general', rows: 3 },
      { k: 'eje', t: 'eje', label: 'Eje temático en el que hace énfasis' },
      { t: 'title', label: 'Sección(es) a la que está dirigido' },
      { k: 'dMan', t: 'check', label: 'Manada' }, { k: 'dTro', t: 'check', label: 'Tropa' }, { k: 'dCom', t: 'check', label: 'Comunidad' },
      { k: 'dCla', t: 'check', label: 'Clan' }, { k: 'dPub', t: 'check', label: 'Público general' },
      { k: 'maxPart', t: 'text', label: 'Cantidad máxima esperada de participantes' },
      { k: 'recHum', t: 'textarea', label: 'Recursos humanos necesarios (staff logístico y operativo)', rows: 4 },
      { k: 'recMat', t: 'textarea', label: 'Recursos materiales / técnicos', rows: 4 },
      { k: 'espacios', t: 'textarea', label: 'Espacios requeridos (aulas, auditorio, espacio abierto…)', rows: 3 },
      { k: 'ods', t: 'ods', label: 'ODS que se atienden en el evento' },
      { k: 'seguridad', t: 'textarea', label: 'Medidas de seguridad', rows: 4 },
      { k: 'palabras', t: 'textarea', label: 'Palabras clave', rows: 2 },
      { k: 'linkProg', t: 'text', label: 'Link al programa detallado del evento' },
      { k: 'programa', t: 'list', item: 'Momento', add: '+ Añadir momento', min: 0, label: 'Programa general del evento',
        cols: [{ k: 'hora', t: 'text', label: 'Hora' }, { k: 'actividad', t: 'text', label: 'Actividad' }, { k: 'responsable', t: 'text', label: 'Responsable' }] },
      { t: 'title', label: 'EJECUCIÓN' },
      { k: 'linkPart', t: 'text', label: 'Link a documento de registro de participantes' },
      { k: 'fin', t: 'list', item: 'Concepto', add: '+ Añadir concepto', min: 0, label: 'Seguimiento financiero',
        cols: [{ k: 'concepto', t: 'text', label: 'Concepto' }, { k: 'requeridos', t: 'text', label: 'Recursos requeridos' }, { k: 'origen', t: 'text', label: 'Origen de los recursos' }, { k: 'utilizada', t: 'text', label: 'Cantidad utilizada' }] },
      { k: 'linkEv', t: 'text', label: 'Link a carpeta de evidencias del evento (fotografía, video, documentación…)' },
      { t: 'title', label: 'REVISIÓN' },
      { k: 'funciono', t: 'textarea', label: '¿Qué funcionó?', rows: 3 },
      { k: 'noFunciono', t: 'textarea', label: '¿Qué no funcionó?', rows: 3 },
      { k: 'mejorar', t: 'textarea', label: '¿Qué se puede mejorar?', rows: 3 },
      { k: 'comentarios', t: 'textarea', label: 'Comentarios adicionales', rows: 3 }
    ],
    defaults: u => ({ programa: ['Inauguración', 'Apertura de actividad', 'Desarrollo de la actividad', 'Cierre de la actividad', 'Clausura'].map(a => ({ actividad: a })), fin: [{}] })
  },

  // ---------- Clan: Programa de actividades ----------
  programa: {
    label: 'Programa de actividades', sub: 'Programa minuto a minuto', color: '#0f766e',
    pdf: 'pdfs/P6.3_PlantillaPrograma_v2.0.pdf',
    hint: 'Registra el programa minuto a minuto y marca “funcionó” al evaluarlo.',
    fields: [
      { k: 'grupo', t: 'text', label: 'Grupo', fixed: true }, { k: 'seccion', t: 'select', label: 'Sección', opts: SECCIONES, fixed: true },
      { k: 'nombreSeccion', t: 'text', label: 'Nombre de la sección' },
      { k: 'scouter', t: 'text', label: 'Scouter responsable de la sección' }, { k: 'lugar', t: 'text', label: 'Lugar' },
      { k: 'seguridad', t: 'textarea', label: 'Medidas de seguridad', rows: 3 },
      { k: 'objetivo', t: 'textarea', label: 'Objetivo general del programa', rows: 3 },
      { k: 'materiales', t: 'textarea', label: 'Materiales', rows: 3 },
      { k: 'eje', t: 'eje', label: 'Eje temático en el que hace énfasis' },
      { k: 'horaInicio', t: 'time', label: 'Hora de inicio' }, { k: 'horaFin', t: 'time', label: 'Hora de cierre' },
      { k: 'fecha', t: 'date', label: 'Fecha' }, { k: 'duracion', t: 'text', label: 'Duración total' },
      { t: 'title', label: 'Este programa contribuye para el desarrollo de la progresión personal' },
      { k: 'cEtapas', t: 'check', label: 'Etapas de progresión' }, { k: 'cEsp', t: 'check', label: 'Especialidades' },
      { k: 'cAventuras', t: 'check', label: 'Aventuras en la naturaleza' }, { k: 'cMundo', t: 'check', label: 'Mundo mejor' },
      { k: 'filas', t: 'list', item: 'Momento', add: '+ Añadir momento', min: 0, label: 'Programa general',
        cols: [{ k: 'tiempo', t: 'text', label: 'Tiempo' }, { k: 'actividad', t: 'text', label: 'Actividad' }, { k: 'responsable', t: 'text', label: 'Responsable' }, { k: 'funciono', t: 'check', label: 'Funcionó' }] },
      { k: 'anexos', t: 'text', label: 'Anexos / FAES (link a la nube o drive con tus materiales)' }
    ],
    defaults: u => ({ grupo: CONFIG.GRUPO, seccion: u.seccion || '', nombreSeccion: u.seccion || '', filas: [{}] })
  }
};

// Nombres anteriores del territorio de Tropa (eran aventuras, no ejes) -> nombre oficial del eje
const TERR_VIEJO = {
  'Ajolote de Xochimilco — Salud y Bienestar': 'Tortuga Lora — Salud y Bienestar',
  'Jaguar — Habilidades para la Vida': 'Venado cola blanca — Habilidades para la Vida',
  'Mapache de Cozumel — Medio Ambiente y Sustentabilidad': 'Ocelote — Medio Ambiente y Sustentabilidad',
  'Águila Solitaria — Paz y Participación Comunitaria': 'Quetzal — Paz y Participación Comunitaria'
};

// Formatos disponibles por sección (el orden es el de las columnas)
const FORM_SETS = {
  Manada:    ['progM', 'especialidad', 'proyecto', 'acta', 'ciclo'],
  Tropa:     ['progT', 'especialidad', 'proyecto', 'acta', 'ciclo'],
  Comunidad: ['caminata', 'especialidad', 'proyecto', 'acta', 'ciclo'],
  Clan:      ['diag', 'especialidad', 'evento', 'proyecto', 'acta', 'ciclo']   // los programas sabatinos del Clan se arman en el Programa Semanal
};
// tipos de una sección + cualquier otro tipo que ya tenga registros (p. ej. si cambió de sección)
function formsFor(seccion, recs) {
  const base = FORM_SETS[seccion] || Object.keys(FORMS);
  const extra = [...new Set((recs || []).map(r => r.type))].filter(t => FORMS[t] && !base.includes(t));
  return [...base, ...extra];
}

// ---------- utilidades ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function getPath(o, p) { return p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o); }
function setPath(o, p, v) {
  const ks = p.split('.');
  ks.slice(0, -1).reduce((a, k, i) => (a[k] ??= (/^\d+$/.test(ks[i + 1]) ? [] : {})), o)[ks[ks.length - 1]] = v;
}
function newData(type, user) { return FORMS[type].defaults(user || {}); }
// Calendario del ciclo del joven: renglones de "actividad fuera del local" (tipo + fecha propuesta). Elegir un tipo ya implica que es fuera del local.
function cicloLimites(d) {   // las fechas se proponen dentro del periodo del ciclo
  const a = mesNum(d.pIni), b = mesNum(d.pFin); if (!a || !b) return {};
  const p2 = n => String(n).padStart(2, '0');
  return { min: `${a.y}-${p2(a.m)}-01`, max: `${b.y}-${p2(b.m)}-${p2(new Date(b.y, b.m, 0).getDate())}` };
}
const cicloFuera = a => !!(a && (a.tipo || a.fuera));
const cicloLleno = a => !!(a && (a.tipo || a.actividad || a.fecha));
// Texto de la actividad para el PDF y las vistas: "Campamento – con las patrullas"
const cicloActTxt = a => [a.tipo, a.actividad].filter(Boolean).join(' – ');
function cicloTotals(d) {
  const acts = (d.actividades || []).filter(cicloLleno);
  const fuera = acts.filter(cicloFuera).length;
  // Con el calendario nuevo (tipo + fecha) se asumen CICLO_FILAS actividades en el ciclo: las que no se llenan son actividad ordinaria en el local
  const nuevo = !!d.calV2 || acts.some(a => a.tipo), total = nuevo ? Math.max(CICLO_FILAS, acts.length) : acts.length;
  return { local: total - fuera, fuera, total };
}
// ---------- Calendario del ciclo de la sección ----------
// Los jóvenes proponen actividades con fecha (data.actividades). El scouter arma el calendario de la sección en cicloSeccion.data.calendario = [{id, f, ff, tipo, txt, v}]
// (f = fecha, ff = fecha en que termina un campamento, v = votos). Al aprobarse el ciclo viaja en la versión (cal) y, después, los cambios de fecha viven en 'calciclo_<cid>'.
// Los sábados sin actividad propuesta son "Actividad ordinaria" en el local (no se guardan: se calculan).
const CAL_ORD = 'Actividad ordinaria';
const calIsoOk = f => /^\d{4}-\d{2}-\d{2}$/.test(String(f || ''));
const calSumaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const calNuevoId = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
// Días que cubre una actividad (un campamento ocupa de su fecha a su fecha final)
function calDiasDe(it) {
  if (!it || !calIsoOk(it.f)) return [];
  const out = [it.f]; let f = it.f;
  if (calIsoOk(it.ff) && it.ff > it.f) while (f < it.ff && out.length < 15) { f = calSumaDias(f, 1); out.push(f); }
  return out;
}
// Lo que propuso un joven en su ciclo: renglones con fecha y tipo (los renglones antiguos marcados «Fuera del local» cuentan como «Otra»).
// Un campamento dura mínimo de sábado a domingo: sin fecha final se asume el día siguiente.
function cicloPropuestas(d) {
  return ((d && d.actividades) || []).filter(a => a && calIsoOk(a.fecha) && (a.tipo || a.fuera)).map(a => {
    const tipo = a.tipo || 'Otra';
    return { f: a.fecha, ff: tipo === 'Campamento' ? (calIsoOk(a.fechaFin) && a.fechaFin > a.fecha ? a.fechaFin : calSumaDias(a.fecha, 1)) : '', tipo, txt: String(a.actividad || '').trim() };
  });
}
// Suma las propuestas de todos los jóvenes: cada joven cuenta una vez por fecha+tipo. gente = [{q: nombre, props: [...]}]; devuelve [{f, ff, tipo, txt, v, quien}] por fecha
function calAgrupar(gente) {
  const m = new Map();
  (gente || []).forEach(g => { const vistos = new Set();
    (g.props || []).forEach(p => { const k = p.f + '|' + p.ff + '|' + p.tipo; if (vistos.has(k)) return; vistos.add(k);
      let o = m.get(k); if (!o) m.set(k, o = { f: p.f, ff: p.ff, tipo: p.tipo, txts: [], v: 0, quien: [] });
      o.v++; o.quien.push(g.q); if (p.txt) o.txts.push(p.txt); }); });
  return [...m.values()].map(o => ({ f: o.f, ff: o.ff, tipo: o.tipo, txt: o.txts[0] || '', v: o.v, quien: o.quien }))
    .sort((a, b) => a.f.localeCompare(b.f) || b.v - a.v || a.tipo.localeCompare(b.tipo));
}
const calChocan = (a, b) => { const A = calDiasDe(a); return calDiasDe(b).some(f => A.includes(f)); };
// Agrega al calendario lo más votado: de mayor a menor votación, sin encimar lo que ya está (el scouter ajusta después)
function calSembrar(cal, props) {
  const out = [...(cal || [])];
  [...(props || [])].sort((a, b) => b.v - a.v || a.f.localeCompare(b.f)).forEach(p => { if (!out.some(x => calChocan(x, p))) out.push({ id: calNuevoId(), f: p.f, ff: p.ff || '', tipo: p.tipo, txt: p.txt || '', v: p.v }); });
  return calOrdenar(out);
}
const calOrdenar = l => [...(l || [])].sort((a, b) => String(a.f).localeCompare(String(b.f)) || String(a.tipo).localeCompare(String(b.tipo)));
// Sábados de un periodo { ini:'2027-01', fin:'2027-04' }
function calSabados(per) {
  const a = mesNum(per && per.ini), b = mesNum(per && per.fin); if (!a || !b) return [];
  const out = [], fin = new Date(b.y, b.m, 0); let d = new Date(a.y, a.m - 1, 1);
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7));
  for (; d <= fin; d.setDate(d.getDate() + 7)) out.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'));
  return out;
}
// Sábados del periodo en que no hay actividad en el calendario: son «Actividad ordinaria» en el local
const calOrdinarias = (items, per) => { const ocup = new Set((items || []).flatMap(calDiasDe)); return calSabados(per).filter(f => !ocup.has(f)); };
const calEsFuera = tipo => !!tipo && tipo !== CAL_ORD;
// Tipo de programa semanal que corresponde a una actividad del calendario
const CAL_A_SES = { 'Campamento': 'Campamento', 'Servicio': 'Servicio', 'Excursión': 'Salida', 'Salida al cine': 'Salida', 'Actividad económica': 'Otro', 'Junta por patrullas/equipos': 'Otro', 'Otra': 'Otro' };
// Calendario vigente de una sección a partir de sus registros (secGet): los ajustes 'calciclo_<cid>' mandan; si no hay, el de la última versión aprobada del ciclo oficial.
// Devuelve [{cid, per, items, aprobado}] de los ciclos oficiales.
function calVigentes(recs) {
  return (recs || []).filter(r => r.type === 'cicloOficial' && !r.deleted && ((r.data || {}).versiones || []).length).map(of => {
    const vs = of.data.versiones, L = vs[vs.length - 1], suf = String(of.id).slice(12), cc0 = (recs || []).find(x => x.type === 'calciclo' && !x.deleted && x.id === 'calciclo' + suf), cc = cc0 && Number(cc0.updated) > Number(L.at) ? cc0 : null;   // los ajustes solo valen si son posteriores a la última versión aprobada
    return { cid: suf.replace(/^_/, ''), suf, per: L.periodo || of.data.periodo || null, items: calOrdenar(((cc && cc.data && cc.data.items) || L.cal || []).filter(x => calIsoOk(x.f))), ajustado: !!cc, cc: cc || null, v: L.v };
  });
}
// Lo que otras secciones y la provincia tienen cada día: eventos de calPublico -> { 'AAAA-MM-DD': { otras:[{sec,tipo,titulo,estado,prog}], prov:[...], grupo:[...] } }
function calCruce(eventos, propia) {
  const m = {}, dia = f => (m[f] ||= { otras: [], prov: [], grupo: [] });
  (eventos || []).forEach(e => {
    if (!calIsoOk(e.fecha)) return;
    if (e.sec === 'Grupo' || e.sec === 'Provincia') { dia(e.fecha)[e.sec === 'Provincia' || e.cat === 'prov' ? 'prov' : 'grupo'].push({ titulo: e.titulo || '', lugar: e.lugar || '' }); return; }
    if (e.sec === propia) return;   // lo de la propia sección ya se ve en su calendario
    calDiasDe({ f: e.fecha, ff: e.ff }).forEach(f => dia(f).otras.push({ sec: e.sec, tipo: e.tipo || '', titulo: e.titulo || '', estado: e.estado || '', prog: e.k !== 'ciclo' }));
  });
  return m;
}


// ---------- plan del ciclo (el joven elige del catálogo) ----------
// unidad: lo que se elige ('act' = actividades; 'inter' = competencias intermedias / caminos).
// eje + otros = total. Son topes: no deja elegir de más.
const PLAN_REGLA = {
  Manada:    { unidad: 'act',   eje: 9, otros: 3, txt: '12 actividades: 9 del eje y 3 de otros ejes.' },
  Tropa:     { unidad: 'act',   eje: 9, otros: 3, txt: '12 actividades: 9 del eje y 3 de otros ejes.' },
  Comunidad: { unidad: 'inter', eje: 3, otros: 1, txt: '4 caminos: 3 del eje y 1 de otro eje.' },
  Clan:      { unidad: 'act',   eje: 6, otros: 2, txt: '8 actividades: 6 del eje y 2 de otros ejes.' }
};
const EJE_N = { ambiente: 1, habilidades: 2, paz: 3, salud: 4 };   // id del catálogo -> n de EJES
const PLAN_UI = { open: {} };                                      // ejes desplegados en la pantalla (no se guarda)
// Elementos elegibles de una sección: [{key, eje, ...}]. p = plan del joven (trae sus ideas propias en p.custom).
function planItems(sec, p) {
  const C = CATALOGO[sec], R = PLAN_REGLA[sec], cus = (p && p.custom) || [];
  if (R.unidad === 'act') return [
    ...C.actividades.map(a => ({ key: a.id, eje: a.eje, n: a.inter, nombre: a.nombre, desc: a.desc, plano: a.plano })),
    ...cus.map(c => ({ key: c.id, eje: c.eje, n: c.n, nombre: c.nombre, desc: 'Idea propia', plano: null, custom: true }))];
  return C.ejes.flatMap(e => e.inter.map(i => ({ key: e.id + '-' + i.n, eje: e.id, n: i.n, nombre: C.vocab.intermedia + ' ' + i.n, desc: i.txt, saberes: i.saberes,
    ideas: [...C.actividades.filter(a => a.eje === e.id && a.inter === i.n).map(a => a.nombre), ...cus.filter(c => c.eje === e.id && c.n === i.n).map(c => c.nombre + ' (idea propia)')] })));
}
// Lo que el joven planeó en su ciclo, visto desde su progresión: { ejeId: Set(n) }.
// La progresión guarda una copia del plan en d.cicloRef = { sec, title, plan }. Sin copia (registros anteriores) devuelve null y se muestra todo.
function cicloCubre(d) {
  const ref = d && d.cicloRef;
  if (!ref || !ref.plan || !PLAN_REGLA[ref.sec] || typeof CATALOGO === 'undefined') return null;
  const its = planItems(ref.sec, ref.plan), cov = {};
  (ref.plan.sel || []).forEach(k => { const it = its.find(i => i.key === k); if (it) (cov[it.eje] ||= new Set()).add(it.n); });
  return cov;
}
// Sendero de la Hoja Caminata = eje de énfasis del ciclo (fijo, aunque los caminos sean de otros ejes)
function senderosPlaneados(d) {
  const cov = cicloCubre(d);
  if (!cov) return [];
  const C = CATALOGO[d.cicloRef.sec], enf = d.cicloRef.plan && d.cicloRef.plan.eje;
  const eje = C.ejes.find(e => e.id === enf) || C.ejes.find(e => cov[e.id]);
  return eje ? [`${eje.simbolo} — ${eje.nombre}`] : [];
}
const senderoPorDefecto = d => (senderosPlaneados(d)[0] || '');

// Actividades que el joven eligió en su ciclo (la previsión) junto con su avance real (data.avance[key] = {e: estado, n: nota})
const AVANCE_ESTADOS = ['Logrado', 'En proceso', 'No lo logré'];
function avanceLista(d) {
  const ref = d.cicloRef;
  if (!ref || !ref.plan || !CATALOGO[ref.sec]) return [];
  const its = planItems(ref.sec, ref.plan), av = d.avance || {};
  return (ref.plan.sel || []).map(k => its.find(i => i.key === k)).filter(Boolean)
    .map(i => ({ key: i.key, eje: i.eje, nombre: i.nombre, desc: i.desc, propia: !!i.custom, e: (av[i.key] || {}).e || '', n: (av[i.key] || {}).n || '' }));
}

// Caminos (competencias intermedias) que el joven planeó, como texto para elegir en la Hoja Caminata
function caminosPlaneados(d) {
  const cov = cicloCubre(d);
  if (!cov) return [];
  const C = CATALOGO[d.cicloRef.sec];
  return C.ejes.filter(e => cov[e.id]).flatMap(e => [...cov[e.id]].sort((a, b) => a - b).map(n => {
    const i = e.inter.find(x => x.n === n);
    return `${e.simbolo} · ${C.vocab.intermedia} ${n} — ${i ? i.txt : ''}`;
  }));
}

const enCiclo = (d, eje, n) => { const c = cicloCubre(d); return !c || !!(c[eje] && (n == null || c[eje].has(n))); };
// Aviso al inicio de cada progresión: qué eligió el joven en su ciclo
function renderCicloInfo(d) {
  const ref = d.cicloRef, cov = cicloCubre(d);
  if (!cov) return '';
  const C = CATALOGO[ref.sec], lista = C.ejes.filter(e => cov[e.id]).map(e =>
    `<b style="color:${e.color}">${esc(e.simbolo)}</b>: ${[...cov[e.id]].sort((a, b) => a - b).map(n => C.vocab.intermedia + ' ' + n).join(', ')}`).join(' · ');
  return `<div class="hint" style="background:#ecfdf5;border-color:#86efac;color:#166534">📌 <b>Según tu ciclo “${esc(ref.title)}”</b> vas a trabajar: ${lista || 'aún no eliges actividades'}.<br><small>Aquí solo aparece lo que planeaste. Registra tu avance cuando lo logres; tu scouter lo validará.</small></div>`;
}
// Cuenta lo elegido: del eje, de otros, total y si el plan está completo
function planCuenta(d) {
  const sec = d.seccion, p = d.plan || {}, R = PLAN_REGLA[sec];
  if (!R || typeof CATALOGO === 'undefined' || !CATALOGO[sec]) return null;
  const items = planItems(sec, p), sel = (p.sel || []).filter(k => items.some(i => i.key === k));
  const delEje = sel.filter(k => items.find(i => i.key === k).eje === p.eje).length;
  const esp = p.esp || [];
  const espEje = esp.filter(n => { const e = CATALOGO[sec].ejes.find(x => x.id === p.eje); return e && e.especialidades.includes(n); }).length;
  return { R, sel, delEje, otros: sel.length - delEje, total: sel.length, max: R.eje + R.otros,
    esp: esp.length, espEje, aventura: p.aventura || '',
    ok: !!p.eje && delEje === R.eje && sel.length - delEje === R.otros && esp.length >= 2 && espEje >= 1 && !!p.aventura };
}

// ---- Periodos de ciclo (por mes): 'AAAA-MM' (lo que entrega <input type="month">) ----
const MESES_LARGO = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const MESES_ABR = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const mesNum = m => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '') ? { y: +m.slice(0, 4), m: +m.slice(5, 7) } : null;
const mesMas = (m, n) => { const o = mesNum(m); if (!o) return ''; const t = o.y * 12 + o.m - 1 + n; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
// Los ciclos son siempre de 4 meses y 3 por año en todas las secciones (calendario homologado): Ene–Abr, May–Ago y Sep–Dic
const CUATS = [[1, 'Enero – Abril'], [5, 'Mayo – Agosto'], [9, 'Septiembre – Diciembre']];
const periodoErr = (ini, fin) => !mesNum(ini) || !mesNum(fin) ? 'elige el ciclo (Enero–Abril, Mayo–Agosto o Septiembre–Diciembre)'
  : fin < ini ? 'el mes final no puede ser anterior al inicial'
  : (!CUATS.some(c => c[0] === mesNum(ini).m) || fin !== mesMas(ini, 3)) ? 'los ciclos son de 4 meses: Enero–Abril, Mayo–Agosto o Septiembre–Diciembre' : '';
// Primer mes del ciclo (cuatrimestre) al que pertenece un mes 'AAAA-MM'
const cuatIni = m => { const o = mesNum(m); return o ? o.y + '-' + String(o.m - (o.m - 1) % 4).padStart(2, '0') : ''; };
// El nombre del ciclo sale solo de su periodo (no se escribe): "Ciclo Ene–Abr 2027"
const tituloCiclo = d => periodoErr(d.pIni, d.pFin) ? 'Ciclo de Programa (falta elegir el periodo)' : 'Ciclo ' + periodoCorto(d.pIni, d.pFin);
const periodoMeses = (ini, fin) => { const a = mesNum(ini), b = mesNum(fin); return a && b ? (b.y - a.y) * 12 + b.m - a.m + 1 : 0; };
// "Enero – Abril 2027" (o "Noviembre 2026 – Febrero 2027" si cruza de año)
const periodoTxt = (ini, fin) => { const a = mesNum(ini), b = mesNum(fin); if (!a || !b) return ''; return a.y === b.y ? `${MESES_LARGO[a.m - 1]} – ${MESES_LARGO[b.m - 1]} ${b.y}` : `${MESES_LARGO[a.m - 1]} ${a.y} – ${MESES_LARGO[b.m - 1]} ${b.y}`; };
// "Ene–Abr 2027" para botones y etiquetas
const periodoCorto = (ini, fin) => { const a = mesNum(ini), b = mesNum(fin); if (!a || !b) return 'Sin periodo'; const n = m => MESES_LARGO[m - 1].slice(0, 3); return a.y === b.y ? `${n(a.m)}–${n(b.m)} ${b.y}` : `${n(a.m)} ${a.y}–${n(b.m)} ${b.y}`; };
// Identificador del ciclo de sección: AAAA-MES del mes inicial (p. ej. 2027-ENE)
const periodoCid = ini => { const a = mesNum(ini); return a ? a.y + '-' + MESES_ABR[a.m - 1] : ''; };
const periodosTraslapan = (a, b) => !!(a && b && a.ini && a.fin && b.ini && b.fin && a.ini <= b.fin && a.fin >= b.ini);
// Al capturar el mes de inicio/fin del ciclo se calculan el texto del periodo y la duración que imprime el PDF
function derivarPeriodo(d) {
  if (mesNum(d.pIni) && (!mesNum(d.pFin) || d.pFin < d.pIni)) d.pFin = mesMas(d.pIni, 3);   // propone 4 meses; se puede cambiar
  if (!periodoErr(d.pIni, d.pFin)) { const n = periodoMeses(d.pIni, d.pFin); d.periodo = periodoTxt(d.pIni, d.pFin); d.duracion = n + (n === 1 ? ' mes' : ' meses'); }
}

// Selector de mes y año (listas desplegables). Guarda 'AAAA-MM' en un campo oculto (con id o data-path), que es el que leen los demás módulos;
// al cambiar una lista, app.js actualiza el campo oculto y avisa con un evento 'change'.
function mesSelHtml(id, val, path, dis) {
  const o = mesNum(val), hoy = new Date().getFullYear(), y0 = Math.min(hoy - 1, o ? o.y : hoy), y1 = Math.max(hoy + 4, o ? o.y : hoy);
  const ms = MESES_LARGO.map((n, i) => `<option value="${i + 1}"${o && o.m === i + 1 ? ' selected' : ''}>${n}</option>`).join('');
  let ys = ''; for (let y = y0; y <= y1; y++) ys += `<option value="${y}"${o && o.y === y ? ' selected' : ''}>${y}</option>`;
  return `<span class="mes-sel" style="display:inline-flex;gap:6px;flex-wrap:wrap"><input type="hidden"${id ? ` id="${id}"` : ''}${path ? ` data-path="${path}"` : ''} value="${esc(o ? val : '')}">`
    + `<select data-mes="m" aria-label="Mes" style="width:auto;min-width:130px"${dis || ''}><option value="">Mes</option>${ms}</select><select data-mes="y" aria-label="Año" style="width:auto;min-width:90px"${dis || ''}><option value="">Año</option>${ys}</select></span>`;
}

// Selector de ciclo: año y cuatrimestre. Guarda el mes inicial 'AAAA-MM' (el final siempre es 3 meses después) en un campo oculto (con id o data-path).
function cuatSelHtml(id, val, path, dis) {
  const o = mesNum(val), ok = o && CUATS.some(c => c[0] === o.m), hoy = new Date().getFullYear(), y0 = Math.min(hoy - 1, o ? o.y : hoy), y1 = Math.max(hoy + 3, o ? o.y : hoy);
  let ys = ''; for (let y = y0; y <= y1; y++) ys += `<option value="${y}"${ok && o.y === y ? ' selected' : ''}>${y}</option>`;
  return `<span class="cuat-sel" style="display:inline-flex;gap:6px;flex-wrap:wrap"><input type="hidden"${id ? ` id="${id}"` : ''}${path ? ` data-path="${path}"` : ''} value="${esc(ok ? val : '')}">`
    + `<select data-cuat="c" aria-label="Ciclo" style="width:auto;min-width:200px"${dis || ''}><option value="">Elige el ciclo</option>${CUATS.map(c => `<option value="${c[0]}"${ok && o.m === c[0] ? ' selected' : ''}>${c[1]}</option>`).join('')}</select>`
    + `<select data-cuat="y" aria-label="Año" style="width:auto;min-width:90px"${dis || ''}><option value="">Año</option>${ys}</select></span>`;
}

// Lo que le falta al plan del ciclo para poder solicitar la validación (el scouter no puede completarlo por el joven)
function planFaltantes(d) {
  const cu = planCuenta(d);
  if (!cu) return ['tu sección (tu cuenta aún no tiene una asignada)'];
  const R = cu.R, uni = R.unidad === 'act' ? 'actividades' : 'caminos', f = [];
  if (!(d.plan || {}).eje) return ['el eje en el que harás énfasis'];
  if (cu.delEje !== R.eje) f.push(`${R.eje} ${uni} del eje elegido (llevas ${cu.delEje})`);
  if (cu.otros !== R.otros) f.push(`${R.otros} de otros ejes (llevas ${cu.otros})`);
  if (cu.esp < 2) f.push(`al menos 2 especialidades (llevas ${cu.esp})`); else if (cu.espEje < 1) f.push('al menos una especialidad del eje elegido');
  if (!cu.aventura) f.push('una aventura en la naturaleza');
  return f;
}
const faltantesEnvio = rec => (rec.type === 'ciclo' ? [...(periodoErr(rec.data.pIni, rec.data.pFin) ? ['el periodo de tu ciclo: ' + periodoErr(rec.data.pIni, rec.data.pFin)] : []), ...planFaltantes(rec.data)] : []);

function renderPlan(d, path, ro) {
  const sec = d.seccion, R = PLAN_REGLA[sec];
  if (!R || typeof CATALOGO === 'undefined' || !CATALOGO[sec]) return '<div class="fld plan"><p class="hint">Tu cuenta no tiene sección asignada: el plan del ciclo se habilita cuando la tenga.</p></div>';
  const C = CATALOGO[sec], V = C.vocab, p = d.plan || {}, cu = planCuenta(d), items = planItems(sec, p);
  const eje = C.ejes.find(e => e.id === p.eje);
  const uni = R.unidad === 'act' ? 'actividades' : V.intermedia.toLowerCase() + 's';
  const btn = (attr, v, label, on, color) => `<button type="button" class="btn ${on ? '' : 'sec'}" data-plan="${attr}" data-v="${esc(v)}" style="padding:6px 12px;min-height:0;font-size:13px;border-radius:999px;margin:3px 4px 3px 0;${on ? `background:${color};border-color:${color};color:#fff;` : ''}"${ro ? ' disabled' : ''}>${esc(label)}</button>`;
  const bar = (txt, ok) => `<span style="display:inline-block;margin:2px 6px 2px 0;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:${ok ? '#dcfce7' : '#f1f5f9'};color:${ok ? '#166534' : '#475569'}">${ok ? '✓ ' : ''}${esc(txt)}</span>`;

  let h = `<div class="fld plan"><h3 class="sec-title">Mi plan del ciclo</h3>
    <p class="hint" style="margin-top:0">Aquí planeas tu ciclo: eliges del catálogo lo que vas a trabajar y puedes añadir tus propias ideas. Cuando tu scouter lo valide, tus avances se registran en tu progresión y tus especialidades.<br><b>${esc(R.txt)}</b> Mínimo 2 especialidades y una aventura.</p>
    <label class="lbl">1. Eje en el que haré énfasis este ciclo</label>
    <div>${C.ejes.map(e => btn('eje', e.id, e.simbolo + ' · ' + e.nombre, p.eje === e.id, e.color)).join('')}</div>`;
  if (!eje) return h + '</div>';

  if (ro) {   // vista de solo lectura: solo lo elegido
    const chosen = cu.sel.map(k => items.find(i => i.key === k));
    h += `<label class="lbl" style="margin-top:12px">2. Lo que eligió (${cu.total}/${cu.max})</label>` + (chosen.length ? chosen.map(i => { const e = C.ejes.find(x => x.id === i.eje);
      return `<div style="border-left:4px solid ${e.color};background:var(--bg);border-radius:0 8px 8px 0;padding:6px 10px;margin:5px 0;font-size:13px"><b>${esc(i.nombre)}</b> <small style="color:var(--mut)">· ${esc(e.simbolo)}</small><br>${esc(i.desc)}</div>`; }).join('') : '<p style="color:var(--mut)">Aún no elige.</p>');
    h += `<label class="lbl" style="margin-top:12px">3. Especialidades que planea</label><p>${(p.esp || []).map(esc).join(' · ') || '<span style="color:var(--mut)">Sin elegir</span>'}</p>`;
    h += `<label class="lbl">4. Aventura en la naturaleza</label><p>${esc(p.aventura || '—')}</p>`;
    h += `<label class="lbl">5. Evento deseable</label><p>${esc(p.evento || '—')}</p></div>`;
    return h;
  }

  h += `<div style="margin:10px 0 4px">${bar(`Del eje ${cu.delEje}/${R.eje}`, cu.delEje === R.eje)}${bar(`De otros ejes ${cu.otros}/${R.otros}`, cu.otros === R.otros)}${bar(`Especialidades ${cu.esp} (mínimo 2)`, cu.esp >= 2 && cu.espEje >= 1)}${bar('Aventura', !!cu.aventura)}${cu.ok ? '<b style="color:#166534">Plan completo ✓</b>' : ''}</div>
    <label class="lbl" style="margin-top:12px">2. Elige tus ${esc(uni)} (${R.eje} de ${esc(eje.simbolo)} y ${R.otros} de otros ejes)</label>`;
  const orden = [eje, ...C.ejes.filter(e => e.id !== eje.id)];
  h += orden.map(e => {
    const list = items.filter(i => i.eje === e.id), nSel = list.filter(i => cu.sel.includes(i.key)).length;
    const abierto = PLAN_UI.open[e.id] ?? (e.id === eje.id);
    const esDelEje = e.id === eje.id, lleno = esDelEje ? cu.delEje >= R.eje : cu.otros >= R.otros;
    return `<div style="border:1px solid var(--bd);border-top:4px solid ${e.color};border-radius:10px;margin:8px 0;background:#fff">
      <button type="button" data-plan="tog" data-v="${e.id}" style="width:100%;text-align:left;background:none;border:0;padding:9px 12px;font-size:14px;font-weight:700;cursor:pointer;display:flex;justify-content:space-between;gap:8px">
        <span>${abierto ? '▾' : '▸'} ${esc(e.simbolo)} · ${esc(e.nombre)}${esDelEje ? ' (tu eje)' : ''}</span><span style="color:var(--mut);font-weight:600">${nSel} elegid${nSel === 1 ? 'a' : 'as'} · ${list.length}</span></button>
      ${abierto ? `<div style="padding:0 10px 8px">${list.map(i => {
        const on = cu.sel.includes(i.key), bloq = !on && lleno;
        const tarjeta = `<button type="button" data-plan="sel" data-v="${esc(i.key)}" style="display:block;flex:1;min-width:0;text-align:left;margin:5px 0;padding:8px 10px;border-radius:8px;cursor:${bloq ? 'not-allowed' : 'pointer'};opacity:${bloq ? .45 : 1};border:2px solid ${on ? e.color : 'var(--bd)'};background:${on ? e.color + '22' : '#fff'};font:inherit;color:inherit">
          <b>${on ? '☑' : '☐'} ${esc(i.nombre)}</b>${R.unidad === 'act' ? ` <small style="color:var(--mut)">· ${esc(V.intermedia)} ${i.n} · ${i.plano ? esc(CAT_PLANOS[i.plano]) : 'idea propia'}</small>` : ''}<br><span style="font-size:13px">${esc(i.desc)}</span>${i.saberes ? `<br><small style="color:var(--mut)">${esc(i.saberes)}</small>` : ''}${i.ideas && i.ideas.length ? `<br><small style="color:var(--mut)">Ideas: ${i.ideas.map(esc).join(' · ')}</small>` : ''}</button>`;
        return i.custom ? `<div style="display:flex;gap:6px;align-items:center">${tarjeta}<button type="button" class="link-del" data-plan="delc" data-v="${esc(i.key)}">Quitar</button></div>` : tarjeta;
      }).join('')}
        <div data-otro="${e.id}" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;padding-top:8px;border-top:1px dashed var(--bd)">
          <input type="text" class="otro-t" maxlength="120" placeholder="Añadir otro: escribe tu propia idea de ${R.unidad === 'act' ? 'actividad' : 'actividad para un camino'}" style="flex:1;min-width:190px">
          <select class="otro-n" style="width:auto" title="${esc(V.intermedia)} a la que ayuda">${e.inter.map(i => `<option value="${i.n}">${esc(V.intermedia)} ${i.n}</option>`).join('')}</select>
          <button type="button" class="btn sec" data-plan="add" data-v="${e.id}" style="padding:6px 12px;min-height:0;font-size:13px">＋ Añadir otro</button>
        </div></div>` : ''}</div>`;
  }).join('');

  h += `<label class="lbl" style="margin-top:14px">3. Especialidades que haré este ciclo (mínimo 2: una de tu eje y las demás de cualquier eje; puedes elegir más)</label><div>`;
  h += C.ejes.map(e => e.especialidades.map(n => btn('esp', n, n, (p.esp || []).includes(n), e.color)).join('')).join('');
  h += `</div>`;
  if (cu.esp && !cu.espEje) h += `<p style="color:#b45309;font-size:12px;margin:2px 0">Falta una especialidad de tu eje (${esc(eje.simbolo)}).</p>`;
  h += `<label class="lbl" style="margin-top:12px">4. Aventura en la naturaleza</label><p style="font-size:12px;color:var(--mut);margin:0 0 4px">Sugerida para tu eje: ${esc(eje.aventuraSugerida)}</p><div>`;
  h += C.aventuras.map(a => btn('adv', a.nombre, a.nombre + ' (' + a.tipo + ')', p.aventura === a.nombre, C.color)).join('');
  h += `</div><div class="fld"><label class="lbl">5. Evento deseable (alineado a tu eje; puede quedar en blanco)</label><textarea rows="1" class="ag" data-una="1" data-path="${path}.evento">${esc(p.evento)}</textarea></div></div>`;
  return h;
}

// Un clic dentro del plan. Devuelve un mensaje si no se pudo, o '' si se aplicó.
function planClick(d, attr, v, x) {
  const p = d.plan || (d.plan = {}), sec = d.seccion, R = PLAN_REGLA[sec];
  if (attr === 'tog') { PLAN_UI.open[v] = !(PLAN_UI.open[v] ?? (v === p.eje)); return ''; }
  if (attr === 'eje') { if (p.eje === v) return ''; p.eje = v; d.eje = EJE_N[v]; p.sel = []; p.esp = []; PLAN_UI.open = {}; return ''; }
  if (attr === 'adv') { p.aventura = p.aventura === v ? '' : v; return ''; }
  if (attr === 'esp') {   // mínimo 2, sin tope: lo que complete se refleja después en su progresión y su hoja de especialidades
    const a = p.esp || (p.esp = []);
    p.esp = a.includes(v) ? a.filter(x => x !== v) : [...a, v];
    return '';
  }
  if (attr === 'add') {   // idea propia del joven dentro de un eje
    const texto = ((x && x.texto) || '').trim();
    if (!texto) return 'Escribe primero tu idea.';
    const c = { id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), eje: v, n: (x && x.n) || 1, nombre: texto };
    (p.custom || (p.custom = [])).push(c);
    if (R.unidad === 'act') {   // la deja elegida si todavía cabe en su cupo
      const cu = planCuenta(d), esDelEje = v === p.eje;
      if (esDelEje ? cu.delEje < R.eje : cu.otros < R.otros) (p.sel || (p.sel = [])).push(c.id);
    }
    return '';
  }
  if (attr === 'delc') { p.custom = (p.custom || []).filter(c => c.id !== v); p.sel = (p.sel || []).filter(k => k !== v); return ''; }
  if (attr === 'sel') {
    const a = p.sel || (p.sel = []), it = planItems(sec, p).find(i => i.key === v);
    if (a.includes(v)) { p.sel = a.filter(x => x !== v); return ''; }
    const cu = planCuenta(d), esDelEje = it.eje === p.eje;
    if (esDelEje && cu.delEje >= R.eje) return `Ya elegiste los ${R.eje} de tu eje. Quita uno para cambiarlo.`;
    if (!esDelEje && cu.otros >= R.otros) return `Ya elegiste los ${R.otros} de otros ejes. Quita uno para cambiarlo.`;
    a.push(v); return '';
  }
  return '';
}

// ---------- renderizado ----------
// Un registro "histórico" se creó cuando el joven estaba en otra sección (rec.sec distinta a la actual).
// Queda tal cual estaba. Los copiados por un scouter (copiedFrom) siempre cuentan como de la sección actual.
function esHistorico(rec, user) {
  return !!(rec && rec.sec && !rec.copiedFrom && user && user.seccion && rec.sec !== user.seccion);
}

// Datos fijos según la cuenta (grupo, provincia, sección, nombre oficial, órgano único).
// Corrige también registros ya creados en la sección actual. Devuelve true si cambió algo.
function applyFixed(rec, user) {
  if (esHistorico(rec, user)) return false;
  const d = rec.data || (rec.data = {}), info = SECCION_INFO[user && user.seccion];
  let changed = false;
  if (info && rec.sec !== user.seccion) { rec.sec = user.seccion; changed = true; }
  if (rec.type === 'progT' && TERR_VIEJO[d.territorio]) { d.territorio = TERR_VIEJO[d.territorio]; changed = true; }
  if (!['acta', 'ciclo', 'especialidad', 'programa', 'diag'].includes(rec.type)) return changed;
  const set = (k, v) => { if ((d[k] ?? '') !== v) { d[k] = v; changed = true; } };
  if (rec.type !== 'especialidad') set('grupo', CONFIG.GRUPO);
  if (info && rec.type !== 'diag') set('seccion', user.seccion);
  if (rec.type === 'diag') set('provincia', CONFIG.PROVINCIA);
  if (rec.type === 'acta') {
    set('provincia', CONFIG.PROVINCIA);
    if (info && !info.organos.includes(d.organo)) set('organo', organoUnico(user.seccion));
  }
  if (rec.type === 'ciclo' && info) set('nombreSeccion', info.nombre);
  return changed;
}

function renderField(f, data, path, ro) {
  if (f.showIf && !f.showIf(data)) return '';
  if (typeof f.label === 'function') f = { ...f, label: f.label(data) };
  const val = path ? getPath(data, path) : undefined;
  // "fixed": el campo se bloquea cuando ya tiene valor (o según una función)
  const locked = typeof f.fixed === 'function' ? !!f.fixed(data) : !!f.fixed && String(val ?? '').trim() !== '';
  const dis = (ro || locked) ? ' disabled' : '';
  const lab = f.label ? `<label class="lbl">${esc(f.label)}</label>` : '';
  switch (f.t) {
    case 'title': return `<h3 class="sec-title">${esc(f.label)}</h3>`;
    case 'month': return `<div class="fld">${lab}${mesSelHtml('', val, path, dis)}</div>`;
    case 'cuat': return `<div class="fld">${lab}${cuatSelHtml('', data.pIni, path, dis)}<small style="display:block;color:var(--mut);margin-top:4px">${periodoErr(data.pIni, data.pFin) ? (data.pIni ? '⚠ Este ciclo tenía otro periodo: elige uno de los 3 ciclos del año.' : 'El nombre del ciclo se toma de este periodo. Sin él no se puede solicitar la validación.') : `<b>${esc(periodoTxt(data.pIni, data.pFin))}</b> · 4 meses`}</small></div>`;
    case 'text':   // una línea que crece al escribir (se ve completo lo que se teclea, también en el celular)
      return `<div class="fld">${lab}<textarea rows="1" class="ag" data-una="1" data-path="${path}"${dis}>${esc(val)}</textarea></div>`;
    case 'date': case 'time': {
      const lim = f.limits ? f.limits(data) : {};
      return `<div class="fld">${lab}<input type="${f.t}" data-path="${path}" value="${esc(val)}"${lim.min ? ` min="${lim.min}"` : ''}${lim.max ? ` max="${lim.max}"` : ''}${dis}></div>`;
    }
    case 'textarea':
      return `<div class="fld">${lab}<textarea rows="${f.rows || 3}" data-path="${path}"${dis}>${esc(val)}</textarea></div>`;
    case 'select':
      const os = [...(typeof f.opts === 'function' ? f.opts(data) : f.opts)];
      if (val && !os.includes(val)) os.push(val);   // un valor guardado antes que ya no está en la lista se conserva
      return `<div class="fld">${lab}<select data-path="${path}"${dis}><option value="">— selecciona —</option>${os.map(o => `<option${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`;
    case 'check':
      return `<label class="chk"><input type="checkbox" data-path="${path}"${val ? ' checked' : ''}${dis}> ${esc(f.label)}${f.star && f.star(data) ? ' <span class="badge" style="background:#dcfce7;color:#166534">⭐ en mi ciclo</span>' : ''}</label>`;
    case 'plan': return renderPlan(data, path, ro);
    case 'cicloinfo': return renderCicloInfo(data);
    case 'avance': {   // lista de lo que planeó en su ciclo, para registrar cuánto avanzó en cada actividad
      const L = avanceLista(data), C = CATALOGO[data.cicloRef.sec];
      if (!L.length) return '';
      return `<div class="fld"><label class="lbl">Mis actividades del ciclo y su avance</label>
        <p style="font-size:12px;color:var(--mut);margin:0 0 6px">Tu ciclo es la previsión; aquí registras cuánto avanzaste. Puede que no logres todas: cuéntalo con honestidad.</p>
        ${L.map(a => { const e = C.ejes.find(x => x.id === a.eje) || {}, p = 'avance.' + a.key;
          return `<div style="border:1px solid var(--bd);border-left:4px solid ${e.color || 'var(--bd)'};border-radius:8px;padding:8px 10px;margin:6px 0;background:#fff">
            <div><b style="color:${e.color || 'inherit'}">${esc(e.simbolo || '')}</b> <b>${esc(a.nombre)}</b>${a.propia ? ' <span class="badge">idea propia</span>' : ''}</div>
            ${a.desc ? `<div style="font-size:12px;color:var(--mut);margin:2px 0 6px">${esc(a.desc)}</div>` : ''}
            <div style="display:grid;grid-template-columns:150px 1fr;gap:8px">
              <select data-path="${p}.e"${dis}><option value="">— avance —</option>${AVANCE_ESTADOS.map(o => `<option${o === a.e ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>
              <textarea rows="1" class="ag" data-una="1" data-path="${p}.n" placeholder="¿Qué hice, aprendí o qué me faltó?"${dis}>${esc(a.n)}</textarea></div></div>`; }).join('')}</div>`;
    }
    case 'nivel4': {   // una competencia con 4 respuestas abiertas (Identifico, Conozco, Aplico, Comparto)
      const q = [['i', 'Identifico', '¿Qué identifico de este ámbito?'], ['c', 'Conozco', '¿Qué conozco de este punto?'],
                 ['a', 'Aplico', '¿Cómo lo aplico en mi vida?'], ['p', 'Comparto', '¿De qué forma lo comparto o lo expreso?']];
      return `<div class="fld" style="border-left:4px solid ${f.color || 'var(--bd)'};padding-left:10px">${lab}${q.map(([s, n, ph]) => `
        <label class="lbl" style="margin-top:6px"><b>${n}.</b> ${esc(ph)}</label>
        <textarea rows="2" data-path="${path}_${s}"${dis}>${esc(getPath(data, path + '_' + s))}</textarea>`).join('')}
        <small class="nivel-imp" style="color:var(--mut)">${val ? `Nivel que se imprime: <b>${esc(val)}</b> (el más alto que has respondido)` : ''}</small></div>`;
    }
    case 'eje':
      return `<div class="fld">${lab}<div class="eje">${EJES.map(e =>
        `<button type="button" class="eje-btn${val === e.n ? ' on' : ''}" data-eje="${path}" data-n="${e.n}" style="--c:${e.color}"${dis}>${esc(e.name)}</button>`).join('')}</div></div>`;
    case 'ods': {
      const sel = Array.isArray(val) ? val : [];
      return `<div class="fld">${lab}<div class="ods">${ODS.map((o, i) =>
        `<button type="button" class="ods-btn${sel.includes(i + 1) ? ' on' : ''}" data-ods="${path}" data-n="${i + 1}" style="--c:${o[1]}"${dis}><b>${i + 1}</b><span>${esc(o[0])}</span></button>`).join('')}</div></div>`;
    }
    case 'list': {
      const arr = Array.isArray(val) ? val : [];
      const n = ro ? arr.length : Math.max(arr.length, f.filas || 0);   // 'filas': renglones que siempre se muestran (aunque aún estén vacíos) y no se pueden quitar; en solo lectura solo los que existen
      const cards = Array.from({ length: n }, (_, i) => `
        <div class="card-item${f.compact ? ' compact' : ''}">
          <div class="card-head"><b>${esc(f.item)} ${i + 1}</b>${ro || i < (f.filas || 0) || arr.length <= (f.min || 0) ? '' : `<button type="button" class="link-del" data-del="${path}" data-i="${i}">Quitar</button>`}</div>
          <div class="grid">${f.cols.map(c => c.rowIf && !c.rowIf(arr[i] || {}) ? '' : renderField(c, data, `${path}.${i}.${c.k}`, ro)).join('')}</div>
        </div>`).join('');
      return `<div class="fld list">${f.label ? `<h3 class="sec-title">${esc(f.label)}</h3>` : ''}${f.hint ? `<p class="hint" style="margin-top:0">${esc(f.hint)}</p>` : ''}${cards}${ro ? '' : `<button type="button" class="btn ghost" data-add="${path}">${esc(f.add)}</button>`}</div>`;
    }
  }
  return '';
}

function renderForm(type, data, ro) {
  const F = FORMS[type];
  let html = F.hint ? `<p class="hint">${esc(F.hint)}</p>` : '';
  html += F.fields.map(f => renderField(f, data, f.k, ro)).join('');
  if (F.footer === 'ciclo') html += `<div class="totals" id="totals"></div>`;
  return html;
}
