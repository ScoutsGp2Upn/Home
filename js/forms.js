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

const FORMS = {
  caminata: {
    label: 'Hoja Caminata', sub: 'Bitácora de senderos del ciclo', color: '#0f766e',
    pdf: 'pdfs/P3.3.1_Hoja_Caminata_v1.1.pdf',
    hint: 'Llena de 4 a 6 senderos durante el ciclo (4 meses). Usa “Añadir sendero” cuando necesites otra hoja.',
    fields: [{
      k: 'senderos', t: 'list', item: 'Sendero', add: '+ Añadir sendero (nueva hoja)', min: 1,
      cols: [
        { k: 'sendero', t: 'text', label: 'Sendero (nombre)' },
        { k: 'camino', t: 'textarea', label: 'Camino que elegí', rows: 3 },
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
      { k: 'seccion', t: 'select', label: 'Sección', opts: SECCIONES },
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
      { k: 'grupo', t: 'text', label: 'Grupo' },
      { k: 'provincia', t: 'text', label: 'Provincia' },
      { k: 'seccion', t: 'select', label: 'Sección', opts: SECCIONES },
      { k: 'fecha', t: 'date', label: 'Fecha' },
      { k: 'lugar', t: 'text', label: 'Lugar' },
      { k: 'organo', t: 'select', label: 'Órgano de la sección', opts: ORGANOS },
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
    defaults: u => ({ grupo: CONFIG.GRUPO, provincia: CONFIG.PROVINCIA, seccion: u.seccion || '', asistentes: [{}] })
  },

  ciclo: {
    label: 'Ciclo de Programa', sub: 'Planeación del ciclo (4 meses)', color: '#b45309',
    pdf: 'pdfs/P9.5_Plantilla_Formato_CiclodePrograma_2026V2.pdf',
    hint: 'Marca “Fuera del local” en cada actividad que no se realice en el local: el sistema cuenta automáticamente los totales del ciclo.',
    footer: 'ciclo',
    fields: [
      { k: 'grupo', t: 'text', label: 'Grupo' },
      { k: 'periodo', t: 'text', label: 'Periodo (ej. Mayo – Agosto 2026)' },
      { k: 'duracion', t: 'text', label: 'Duración del ciclo (ej. 4 meses)' },
      { k: 'seccion', t: 'select', label: 'Sección', opts: SECCIONES },
      { k: 'nombreSeccion', t: 'text', label: 'Nombre de la sección' },
      { k: 'responsable', t: 'text', label: 'Responsable de la sección' },
      { k: 'provincia', t: 'textarea', label: 'Actividades de provincia a las que asisten', rows: 3 },
      { k: 'nacionales', t: 'textarea', label: 'Actividades nacionales a las que asisten', rows: 3 },
      { k: 'eje', t: 'eje', label: 'Eje temático en el que hace énfasis' },
      { k: 'proyectos', t: 'list', item: 'Proyecto', add: '+ Añadir proyecto', min: 0, label: 'Proyectos activos',
        cols: [{ k: 'lider', t: 'text', label: 'Quien lidera' }, { k: 'proyecto', t: 'text', label: 'Nombre del proyecto' }, { k: 'asesor', t: 'text', label: 'Asesor(a)' }] },
      { k: 'actividades', t: 'list', item: 'Actividad', add: '+ Añadir actividad', min: 0, label: 'Calendario general',
        cols: [{ k: 'fecha', t: 'date', label: 'Fecha' }, { k: 'actividad', t: 'text', label: 'Actividad' },
               { k: 'responsable', t: 'text', label: 'Responsable' }, { k: 'fuera', t: 'check', label: 'Fuera del local' }] },
      { k: 'insignias', t: 'list', item: 'Insignia', add: '+ Añadir insignia', min: 0, label: 'Insignias pendientes de entregar',
        cols: [{ k: 'nombre', t: 'text', label: 'A quién se le va a entregar' }, { k: 'insignia', t: 'text', label: 'Insignia a entregar' }, { k: 'fecha', t: 'date', label: 'Fecha propuesta' }] },
      { k: 'anexos', t: 'text', label: 'Link a anexos (convocatorias o información adicional; puede quedar en blanco)' }
    ],
    defaults: u => ({ grupo: CONFIG.GRUPO, seccion: u.seccion || '', nombreSeccion: u.seccion || '', duracion: '4 meses', actividades: [{}] })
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
    hint: 'Marca la dentellada que vas a trabajar y cuéntalo con ayuda de papá, mamá o el Viejo Lobo.',
    fields: [
      { k: 'nombre', t: 'text', label: 'Nombre del Lobato / Lobezna' },
      { k: 'cum', t: 'text', label: 'CUM / Registro Scout' },
      { k: 'seisena', t: 'select', label: 'Seisena', opts: ['Amarilla', 'Blanca', 'Café', 'Gris', 'Roja', 'Negra'] },
      { k: 'inicio', t: 'date', label: 'Fecha de inicio del reto' },
      { k: 'fin', t: 'date', label: 'Fecha de término' },
      { k: 'huella', t: 'select', label: 'Estado de las huellas (progreso)', opts: ['Huella 1: Quiero aprender / Lo estoy aprendiendo', 'Huella 2: ¡Ya lo aprendí!'] },
      { t: 'title', label: 'BALOO — Habilidades para la Vida' },
      { k: 'd0', t: 'check', label: 'Sé qué cosas me gustan y en qué soy buena o bueno.' },
      { k: 'd1', t: 'check', label: 'Puedo tomar decisiones por mí siendo responsable.' },
      { k: 'd2', t: 'check', label: 'Aprendo a guiar un grupo de amigas y amigos y me esfuerzo por hacerlo cada vez mejor.' },
      { t: 'title', label: 'RAKSHA — Salud y Bienestar' },
      { k: 'd3', t: 'check', label: 'Sé qué acciones debo realizar y qué alimentos debo comer para mantenerme saludable.' },
      { k: 'd4', t: 'check', label: 'Sé que moverme, jugar y hacer ejercicio me ayuda a estar sana/sano, fuerte y sentirme bien.' },
      { k: 'd5', t: 'check', label: 'Sé cómo me siento y lo digo; también estoy aprendiendo a hacer cosas que me ayudan a estar tranquila/tranquilo y contenta/contento.' },
      { t: 'title', label: 'BAGHEERA — Medio Ambiente y Sustentabilidad' },
      { k: 'd6', t: 'check', label: 'Sé que la naturaleza es muy importante porque me da lo que necesito para vivir, y por eso debo cuidarla.' },
      { k: 'd7', t: 'check', label: 'Reconozco las cosas valiosas de la naturaleza (animales, plantas y lugares) y debemos cuidarlos.' },
      { k: 'd8', t: 'check', label: 'Sé qué hacer para cuidar la naturaleza y cómo tratar bien el lugar donde vivimos.' },
      { t: 'title', label: 'HERMANO GRIS — Paz y Participación Comunitaria' },
      { k: 'd9', t: 'check', label: 'Sé que es importante llevarme bien con los demás y siempre trato de ser una persona amable.' },
      { k: 'd10', t: 'check', label: 'Aprendo a trabajar con mis amigas y amigos y a ayudar para que todo salga bien.' },
      { k: 'd11', t: 'check', label: 'Aprendo a conocer y respetar a las personas y las tradiciones de mi comunidad.' },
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
    hint: 'Elige el territorio que vas a explorar y registra tu plan de ruta, tus acciones y tus evidencias.',
    fields: [
      { k: 'nombre', t: 'text', label: 'Nombre del / de la Scout' },
      { k: 'cum', t: 'text', label: 'CUM / Registro Scout' },
      { k: 'patrulla', t: 'text', label: 'Patrulla' },
      { k: 'cargo', t: 'select', label: 'Cargo en patrulla (si aplica)', opts: ['Guía', 'Subguía', 'Otro'] },
      { k: 'cargoOtro', t: 'text', label: 'Otro cargo (si elegiste “Otro”)' },
      { k: 'inicio', t: 'date', label: 'Fecha de inicio de la exploración' },
      { k: 'fin', t: 'date', label: 'Fecha de término' },
      { k: 'territorio', t: 'select', label: 'Territorio / ruta de exploración', opts: [
        'Ajolote de Xochimilco — Salud y Bienestar', 'Jaguar — Habilidades para la Vida',
        'Mapache de Cozumel — Medio Ambiente y Sustentabilidad', 'Águila Solitaria — Paz y Participación Comunitaria'] },
      { k: 'exploracion', t: 'text', label: 'Nombre o descripción de la exploración (meta elegida en ExplorApp / Carnet)' },
      { t: 'title', label: 'PLAN DE RUTA, ACCIONES Y EVIDENCIAS' },
      { k: 'acc1', t: 'text', label: 'Acción práctica 1' }, { k: 'acc2', t: 'text', label: 'Acción práctica 2' }, { k: 'acc3', t: 'text', label: 'Acción práctica 3' },
      { k: 'resultados', t: 'textarea', label: 'Resultados y evidencias (qué lograste, qué aprendiste). Puedes añadir fotos abajo.', rows: 6 },
      { t: 'title', label: 'Autoevaluación del Scout' },
      { k: 'ev1', t: 'check', label: 'Cumplí mi meta al 100%' },
      { k: 'ev2', t: 'check', label: 'Necesito reforzar algunos puntos' },
      { k: 'ev3', t: 'check', label: 'Validado en ExplorApp' }
    ],
    defaults: u => ({ nombre: u.nombre || '' })
  },

  // ---------- Clan: Auto diagnóstico de competencias ----------
  diag: {
    label: 'Diagnóstico de competencias', sub: 'Auto diagnóstico del Rover', color: '#b91c1c',
    pdf: 'pdfs/P1.4_MatrizDiagnosticoInicialCR_v1.3.pdf',
    hint: 'Se recomienda realizarlo en etapa de enlace al Clan, nuevo ingreso o cambio de grupo, con tu Consejero o de forma individual. Elige el nivel en cada comportamiento.',
    fields: [
      { k: 'rover', t: 'text', label: 'Rover' }, { k: 'promotor', t: 'text', label: 'Consejero o Promotor' },
      { k: 'clan', t: 'text', label: 'Clan' }, { k: 'provincia', t: 'text', label: 'Provincia' },
      { k: 'grupo', t: 'text', label: 'Grupo' }, { k: 'fecha', t: 'date', label: 'Fecha' },
      { t: 'title', label: 'RUTA: SALUD Y BIENESTAR' },
      ...[
        'Soy capaz de identificar mis áreas de oportunidad y gestionar acciones que promuevan mi bienestar integral, incluyendo el manejo del estrés y el fomento de relaciones interpersonales positivas.',
        'Soy capaz de desarrollar un plan integral de bienestar que incluye una alimentación balanceada, actividad física regular y manejo del estrés, incorporando buenas prácticas sostenibles.',
        'Lidereo o coordino acciones de promoción del autocuidado y el bienestar integral en mi comunidad, fomentando el equilibrio entre la salud física, emocional y espiritual.'
      ].map((t, i) => ({ k: 'r0_' + i, t: 'select', label: t, opts: ['Identifico', 'Conozco', 'Aplico', 'Comparto'] })),
      { k: 'r0_prev', t: 'check', label: 'Entregado previamente' }, { k: 'r0_des', t: 'check', label: 'Desarrollar etapa de progresión' }, { k: 'r0_ent', t: 'check', label: 'Entregar' },
      { t: 'title', label: 'RUTA: HABILIDADES PARA LA VIDA' },
      ...[
        'Lidero proyectos con impacto significativo en mi comunidad, impulsando la participación activa de otras personas y guiando el proceso con una visión estratégica. Además, fomento el desarrollo de habilidades de liderazgo con quienes me rodean.',
        'Lidero proyectos comunitarios complejos de manera autónoma, abarcando todas las fases del proceso, desde la planificación hasta la evaluación, asegurando resultados efectivos y sostenibles.',
        'Lidero con responsabilidad, resiliencia y adaptabilidad en contextos complejos, tomando decisiones y afrontando situaciones desafiantes de manera autónoma y efectiva.'
      ].map((t, i) => ({ k: 'r1_' + i, t: 'select', label: t, opts: ['Identifico', 'Conozco', 'Aplico', 'Comparto'] })),
      { k: 'r1_prev', t: 'check', label: 'Entregado previamente' }, { k: 'r1_des', t: 'check', label: 'Desarrollar etapa de progresión' }, { k: 'r1_ent', t: 'check', label: 'Entregar' },
      { k: 'com1', t: 'textarea', label: 'Comentarios (rutas Salud y Habilidades)', rows: 3 },
      { t: 'title', label: 'RUTA: PAZ Y PARTICIPACIÓN COMUNITARIA' },
      ...[
        'Demuestro liderazgo al promover valores de respeto e inclusión hacia la diversidad cultural, social y de género, actuando como ejemplo en mis grupos y comunidades.',
        'Lidero iniciativas que fomentan el diálogo, la inclusión y la resolución pacífica de conflictos, impulsando cambios positivos en mi entorno Scout o comunitario.',
        'Lidero la creación de espacios cooperativos e inclusivos, diseñando e implementando proyectos que promuevan el respeto mutuo dentro y fuera del grupo scout.',
        'Lidero y promuevo valores democráticos a través de la participación activa y el respeto mutuo, tanto dentro como fuera del grupo scout.'
      ].map((t, i) => ({ k: 'r2_' + i, t: 'select', label: t, opts: ['Identifico', 'Conozco', 'Aplico', 'Comparto'] })),
      { k: 'r2_prev', t: 'check', label: 'Entregado previamente' }, { k: 'r2_des', t: 'check', label: 'Desarrollar etapa de progresión' }, { k: 'r2_ent', t: 'check', label: 'Entregar' },
      { t: 'title', label: 'RUTA: MEDIO AMBIENTE Y SUSTENTABILIDAD' },
      ...[
        'Analizo e identifico problemas ambientales locales o regionales, comprendo causas y consecuencias, comunico mis hallazgos y propongo alternativas.',
        'Lidero la promoción de hábitos sostenibles en comunidades, integrando acciones colaborativas con actores externos para sensibilizar sobre el impacto ambiental.',
        'Diseño, gestiono y lidero iniciativas ambientales de gran impacto, estableciendo alianzas estratégicas con organizaciones, instituciones y comunidades externas.'
      ].map((t, i) => ({ k: 'r3_' + i, t: 'select', label: t, opts: ['Identifico', 'Conozco', 'Aplico', 'Comparto'] })),
      { k: 'r3_prev', t: 'check', label: 'Entregado previamente' }, { k: 'r3_des', t: 'check', label: 'Desarrollar etapa de progresión' }, { k: 'r3_ent', t: 'check', label: 'Entregar' },
      { k: 'com2', t: 'textarea', label: 'Comentarios (rutas Paz y Medio ambiente)', rows: 3 }
    ],
    defaults: u => ({ rover: u.nombre || '', clan: 'Clan', grupo: CONFIG.GRUPO, provincia: CONFIG.PROVINCIA })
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
      { k: 'grupo', t: 'text', label: 'Grupo' }, { k: 'seccion', t: 'select', label: 'Sección', opts: SECCIONES },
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

// Formatos disponibles por sección (el orden es el de las columnas)
const FORM_SETS = {
  Manada:    ['progM', 'especialidad', 'proyecto', 'acta', 'ciclo'],
  Tropa:     ['progT', 'especialidad', 'proyecto', 'acta', 'ciclo'],
  Comunidad: ['caminata', 'especialidad', 'proyecto', 'acta', 'ciclo'],
  Clan:      ['diag', 'especialidad', 'evento', 'programa', 'proyecto', 'acta', 'ciclo']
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
function cicloTotals(d) {
  const acts = (d.actividades || []).filter(a => a && (a.actividad || a.fecha));
  const fuera = acts.filter(a => a.fuera).length;
  return { local: acts.length - fuera, fuera, total: acts.length };
}

// ---------- renderizado ----------
function renderField(f, data, path, ro) {
  const dis = ro ? ' disabled' : '';
  const val = path ? getPath(data, path) : undefined;
  const lab = f.label ? `<label class="lbl">${esc(f.label)}</label>` : '';
  switch (f.t) {
    case 'title': return `<h3 class="sec-title">${esc(f.label)}</h3>`;
    case 'text': case 'date': case 'time':
      return `<div class="fld">${lab}<input type="${f.t}" data-path="${path}" value="${esc(val)}"${dis}></div>`;
    case 'textarea':
      return `<div class="fld">${lab}<textarea rows="${f.rows || 3}" data-path="${path}"${dis}>${esc(val)}</textarea></div>`;
    case 'select':
      return `<div class="fld">${lab}<select data-path="${path}"${dis}><option value="">— selecciona —</option>${f.opts.map(o => `<option${o === val ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`;
    case 'check':
      return `<label class="chk"><input type="checkbox" data-path="${path}"${val ? ' checked' : ''}${dis}> ${esc(f.label)}</label>`;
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
      const cards = arr.map((_, i) => `
        <div class="card-item${f.compact ? ' compact' : ''}">
          <div class="card-head"><b>${esc(f.item)} ${i + 1}</b>${ro || arr.length <= (f.min || 0) ? '' : `<button type="button" class="link-del" data-del="${path}" data-i="${i}">Quitar</button>`}</div>
          <div class="grid">${f.cols.map(c => renderField(c, data, `${path}.${i}.${c.k}`, ro)).join('')}</div>
        </div>`).join('');
      return `<div class="fld list">${f.label ? `<h3 class="sec-title">${esc(f.label)}</h3>` : ''}${cards}${ro ? '' : `<button type="button" class="btn ghost" data-add="${path}">${esc(f.add)}</button>`}</div>`;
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
