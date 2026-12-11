// Catálogo de las 4 secciones (PJOS 2026). Generado a partir de los borradores aprobados; esta es la fuente de datos.
// Planos de relación: CM / CD / CE / CT. Niveles de dominio: Identifico, Conozco, Aplico, Comparto.
const CAT_PLANOS = {"CM": "Conmigo mismo", "CD": "Con los demás", "CE": "Con el entorno", "CT": "Con lo trascendente"};
const CAT_NIVELES = ["Identifico", "Conozco", "Aplico", "Comparto"];
const CATALOGO = {
 "Manada": {
  "nombre": "Manada",
  "miembros": "Lobeznas y Lobatos",
  "edad": "6 a 10 años",
  "color": "#f6c418",
  "vocab": {
   "etapa": "Cazadero",
   "etapas": "Cazaderos",
   "competencia": "Presa",
   "intermedia": "Dentellada",
   "organo": "Consejo de Roca",
   "unidad": "Roca"
  },
  "regla": [
   "12 actividades significativas (deseable 9 del eje y 3 de otro u otros ejes).",
   "Mínimo 2 especialidades por ciclo (una del eje y las demás de cualquier otro; puede planear más y lo que complete se refleja en su progresión y su hoja de especialidades).",
   "1 aventura en la naturaleza (la del eje, o Técnica Inicial si aún no la tiene).",
   "1 evento deseable alineado al eje.",
   "Duración: 1 a 2 ciclos.",
   "Obsidiana: 3 cazaderos, 36 actividades, mín. 4 especialidades, Técnica Inicial + 1 aventura de otro eje, mín. 2 eventos, mín. 1 año 6 meses.",
   "Jade: 4 cazaderos, 48 actividades, mín. 6 especialidades, Técnica Inicial + 2 aventuras de otros ejes, mín. 3 eventos, mín. 2 años.",
   "No se incluyen Iniciativas Mundiales ni Punta de Flecha."
  ],
  "ejes": [
   {
    "id": "salud",
    "nombre": "Salud y Bienestar",
    "color": "#2a9fd6",
    "simbolo": "Raksha",
    "competencia": "reconocen hábitos positivos de autocuidado, alimentación y actividad física, y la importancia del bienestar personal y emocional.",
    "inter": [
     {
      "n": 1,
      "txt": "Sé qué acciones debo realizar y qué alimentos debo consumir para mantenerme saludable.",
      "saberes": ""
     },
     {
      "n": 2,
      "txt": "Sé que moverme, jugar y hacer ejercicio me ayuda a estar sano, fuerte y sentirme bien.",
      "saberes": ""
     },
     {
      "n": 3,
      "txt": "Sé cómo me siento y lo digo; también estoy aprendiendo a hacer cosas que me ayudan a estar tranquilo y contento.",
      "saberes": ""
     }
    ],
    "especialidades": [
     "Salud",
     "A Salvo del Peligro",
     "Deportes y Cultura Física"
    ],
    "aventuraSugerida": "Mohwa y/o Tregua del Agua"
   },
   {
    "id": "habilidades",
    "nombre": "Habilidades para la Vida",
    "color": "#f58220",
    "simbolo": "Baloo",
    "competencia": "identifican habilidades básicas de comunicación, liderazgo y resolución de problemas que fomentan su confianza y responsabilidad.",
    "inter": [
     {
      "n": 1,
      "txt": "Me doy cuenta de en qué soy buena o bueno y qué cosas me gustan hacer.",
      "saberes": ""
     },
     {
      "n": 2,
      "txt": "Puedo tomar decisiones por mí siendo responsable.",
      "saberes": ""
     },
     {
      "n": 3,
      "txt": "Aprendo a guiar a un grupo de amigos y me esfuerzo por hacerlo cada vez mejor.",
      "saberes": ""
     }
    ],
    "especialidades": [
     "Liderazgo",
     "Tecnología e Innovación",
     "Artes",
     "Emprendimiento"
    ],
    "aventuraSugerida": "Mohwa y/o Flor Roja"
   },
   {
    "id": "paz",
    "nombre": "Paz y Participación Comunitaria",
    "color": "#e5197d",
    "simbolo": "Hermano Gris",
    "competencia": "reconocen la diversidad cultural, el respeto y la colaboración.",
    "inter": [
     {
      "n": 1,
      "txt": "Sé que es importante llevarme bien con los demás y siempre trato de ser una persona amable.",
      "saberes": ""
     },
     {
      "n": 2,
      "txt": "Aprendo a trabajar con mis amigos y a ayudar para que todo salga bien.",
      "saberes": ""
     },
     {
      "n": 3,
      "txt": "Aprendo a conocer y respetar a las personas y las tradiciones de mi comunidad.",
      "saberes": ""
     }
    ],
    "especialidades": [
     "Paz y Acción Humanitaria",
     "Cultura y Patrimonio",
     "Diversidad e Inclusión"
    ],
    "aventuraSugerida": "Mohwa si aún no la tiene"
   },
   {
    "id": "ambiente",
    "nombre": "Medio Ambiente y Sustentabilidad",
    "color": "#7ab648",
    "simbolo": "Bagheera",
    "competencia": "cuidan la naturaleza y adaptan hábitos básicos para su cuidado.",
    "inter": [
     {
      "n": 1,
      "txt": "Sé que la naturaleza es muy importante porque me da lo que necesito para vivir, y por eso debo cuidarla.",
      "saberes": ""
     },
     {
      "n": 2,
      "txt": "Reconozco las cosas valiosas de la naturaleza, como los animales, las plantas y los lugares donde viven, porque todos forman parte del planeta y debemos cuidarlos.",
      "saberes": ""
     },
     {
      "n": 3,
      "txt": "Sé qué hacer para cuidar la naturaleza y cómo tratar bien el lugar donde vivimos.",
      "saberes": ""
     }
    ],
    "especialidades": [
     "Protección del Planeta",
     "Naturaleza y Biodiversidad"
    ],
    "aventuraSugerida": "Mohwa y/o Dhak"
   }
  ],
  "aventuras": [
   {
    "tipo": "Técnica Inicial",
    "nombre": "Mohwa"
   },
   {
    "tipo": "Técnica Avanzada",
    "nombre": "Flor Roja"
   },
   {
    "tipo": "Protección y Cuidado",
    "nombre": "Tregua del Agua"
   },
   {
    "tipo": "No dejar Rastro",
    "nombre": "Dhak"
   }
  ],
  "actividades": [
   {
    "id": "MAN-salud-01",
    "eje": "salud",
    "plano": "CM",
    "inter": 1,
    "nombre": "Mi plato de la selva",
    "desc": "Dibujar y armar un plato con alimentos de varios colores y contarle a la seisena por qué ayudan a crecer fuertes.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-salud-02",
    "eje": "salud",
    "plano": "CM",
    "inter": 1,
    "nombre": "Manos limpias, selva sana",
    "desc": "Aprender a lavarme manos y dientes con los pasos correctos y llevar un calendario de estrellitas durante dos semanas.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-salud-03",
    "eje": "salud",
    "plano": "CM",
    "inter": 2,
    "nombre": "Mi reto de movimiento",
    "desc": "Elegir un juego o ejercicio que me guste y hacerlo 10 minutos al día durante dos semanas, anotándolo en mi tablero.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-salud-04",
    "eje": "salud",
    "plano": "CM",
    "inter": 3,
    "nombre": "El termómetro de mis emociones",
    "desc": "Hacer un termómetro con caritas, señalar cómo me siento cada sábado y aprender tres formas de calmarme (respirar como globo, contar, abrazar un peluche).",
    "origen": "sugerida"
   },
   {
    "id": "MAN-salud-05",
    "eje": "salud",
    "plano": "CD",
    "inter": 2,
    "nombre": "Olimpiadas de la Selva",
    "desc": "Organizar con la Roca carreras, saltos y juegos de equilibrio donde todos participan y nadie se queda fuera.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-salud-06",
    "eje": "salud",
    "plano": "CD",
    "inter": 3,
    "nombre": "El rincón de la calma",
    "desc": "Construir con la seisena un rincón con cojines y frascos de la calma para quien se sienta enojado o triste.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-salud-07",
    "eje": "salud",
    "plano": "CE",
    "inter": 1,
    "nombre": "Detective del peligro",
    "desc": "Recorrer el local buscando riesgos (cables, escalones mojados, objetos filosos) y proponer cómo cuidarnos.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-salud-08",
    "eje": "salud",
    "plano": "CT",
    "inter": 3,
    "nombre": "Gracias por mi cuerpo",
    "desc": "En el círculo de cierre, dar gracias por algo que mi cuerpo me permite hacer (correr, abrazar, ver, cantar).",
    "origen": "sugerida"
   },
   {
    "id": "MAN-salud-09",
    "eje": "salud",
    "plano": "CE",
    "inter": 2,
    "nombre": "Mi botiquín explorador",
    "desc": "Conocer qué lleva un botiquín básico, armar uno pequeño para la excursión de la Roca y decir para qué sirve cada cosa.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-habilidades-01",
    "eje": "habilidades",
    "plano": "CM",
    "inter": 1,
    "nombre": "Mi cofre de talentos",
    "desc": "Armar una caja con dibujos de las cosas en que soy buena o bueno y mostrar uno a la seisena.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-habilidades-02",
    "eje": "habilidades",
    "plano": "CM",
    "inter": 2,
    "nombre": "Yo decido",
    "desc": "Durante una semana anotar tres decisiones mías (qué jugar, cómo ayudar en casa, qué llevar) y contar cómo me fue.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-habilidades-03",
    "eje": "habilidades",
    "plano": "CD",
    "inter": 1,
    "nombre": "Show de talentos",
    "desc": "Presentar a la Roca un talento: canto, truco, dibujo, chiste o baile.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-habilidades-04",
    "eje": "habilidades",
    "plano": "CD",
    "inter": 3,
    "nombre": "Guía por un día",
    "desc": "Dirigir un juego o una canción con mi seisena, con ayuda de un Lobo mayor.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-habilidades-05",
    "eje": "habilidades",
    "plano": "CE",
    "inter": 2,
    "nombre": "Mi mochila lista",
    "desc": "Preparar yo solo mi mochila de excursión con una lista y explicar por qué decidí llevar cada cosa.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-habilidades-06",
    "eje": "habilidades",
    "plano": "CE",
    "inter": 3,
    "nombre": "Inventor de la Roca",
    "desc": "Inventar con material reciclado un juguete o herramienta útil para el local y presentarlo.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-habilidades-07",
    "eje": "habilidades",
    "plano": "CT",
    "inter": 1,
    "nombre": "Mi mejor yo",
    "desc": "Contar qué me gustaría aprender este ciclo y a quién le pediré ayuda.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-habilidades-08",
    "eje": "habilidades",
    "plano": "CT",
    "inter": 2,
    "nombre": "Cumplo mi palabra",
    "desc": "Hacer una promesa pequeña para la semana (ordenar mi cuarto, ayudar a lavar los platos) y cumplirla; contarlo en el Consejo de Roca.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-habilidades-09",
    "eje": "habilidades",
    "plano": "CD",
    "inter": 2,
    "nombre": "Equipo de la selva",
    "desc": "Resolver con mi seisena un reto (armar un rompecabezas gigante o una torre) repartiendo las tareas según lo que cada quien hace mejor.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-paz-01",
    "eje": "paz",
    "plano": "CM",
    "inter": 1,
    "nombre": "Mis palabras amables",
    "desc": "Usar tres frases amables (por favor, gracias, ¿quieres jugar?) durante una semana y marcar con estrellitas cada vez.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-paz-02",
    "eje": "paz",
    "plano": "CM",
    "inter": 1,
    "nombre": "Cuando me enojo",
    "desc": "Aprender y practicar una forma tranquila de decir \"no me gustó eso\" sin gritar ni pegar.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-paz-03",
    "eje": "paz",
    "plano": "CD",
    "inter": 2,
    "nombre": "Juegos cooperativos",
    "desc": "Jugar juegos donde la seisena gana solo si todos ayudan (puente humano, paracaídas) y platicar qué hicimos para lograrlo.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-paz-04",
    "eje": "paz",
    "plano": "CD",
    "inter": 2,
    "nombre": "Los acuerdos de la seisena",
    "desc": "Hacer entre todos tres reglas para llevarnos bien, dibujarlas y firmarlas con la huella de la mano.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-paz-05",
    "eje": "paz",
    "plano": "CE",
    "inter": 3,
    "nombre": "Mi ciudad tiene historia",
    "desc": "Preguntar a un abuelo o vecino por una tradición de Uruapan (por ejemplo el Tianguis de Domingo de Ramos o el Día de Muertos) y contarla a la Roca.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-paz-06",
    "eje": "paz",
    "plano": "CE",
    "inter": 3,
    "nombre": "Visita al vecindario",
    "desc": "Visitar un lugar de la comunidad (bomberos, mercado, biblioteca) y darles las gracias con un dibujo.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-paz-07",
    "eje": "paz",
    "plano": "CT",
    "inter": 3,
    "nombre": "Cuento de otro lugar",
    "desc": "Conocer un cuento, canto o juego de otro pueblo o cultura y compartirlo en la Roca.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-paz-08",
    "eje": "paz",
    "plano": "CT",
    "inter": 1,
    "nombre": "Buena acción en secreto",
    "desc": "Hacer una buena acción sin que me vean y contar cómo me sentí.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-paz-09",
    "eje": "paz",
    "plano": "CD",
    "inter": 1,
    "nombre": "Mensajes de buena onda",
    "desc": "Escribir o dibujar notas de ánimo para una amiga, un amigo o un vecino y entregárselas.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-ambiente-01",
    "eje": "ambiente",
    "plano": "CM",
    "inter": 1,
    "nombre": "Gracias, naturaleza",
    "desc": "Dibujar todo lo que me da la naturaleza (agua, aire, comida, sombra) y explicarlo a mi seisena.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-ambiente-02",
    "eje": "ambiente",
    "plano": "CM",
    "inter": 3,
    "nombre": "Mi botella viajera",
    "desc": "Llevar una botella reutilizable y cerrar la llave mientras me lavo los dientes durante dos semanas, anotándolo.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-ambiente-03",
    "eje": "ambiente",
    "plano": "CD",
    "inter": 2,
    "nombre": "Detectives de la selva",
    "desc": "Salir con lupas al parque a buscar y contar animales, plantas e insectos, y armar un álbum de la seisena.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-ambiente-04",
    "eje": "ambiente",
    "plano": "CD",
    "inter": 3,
    "nombre": "Lonche cero basura",
    "desc": "La seisena lleva su refrigerio sin bolsas desechables y al final comparan cuánta basura generaron.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-ambiente-05",
    "eje": "ambiente",
    "plano": "CE",
    "inter": 2,
    "nombre": "Mi plantita",
    "desc": "Sembrar una semilla (frijol, girasol) en un vaso reciclado y cuidarla, anotando cómo crece.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-ambiente-06",
    "eje": "ambiente",
    "plano": "CE",
    "inter": 3,
    "nombre": "Limpieza de un rincón",
    "desc": "Limpiar con guantes un espacio pequeño del parque o del local, separando la basura.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-ambiente-07",
    "eje": "ambiente",
    "plano": "CT",
    "inter": 1,
    "nombre": "Escucho la selva",
    "desc": "Sentarme cinco minutos en silencio en un parque, escuchar los sonidos y después dibujarlos.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-ambiente-08",
    "eje": "ambiente",
    "plano": "CT",
    "inter": 2,
    "nombre": "¿Quién vive aquí?",
    "desc": "Visitar un parque o barranca cercana (como el Parque Nacional Barranca del Cupatitzio) y platicar qué animales y plantas viven ahí.",
    "origen": "sugerida"
   },
   {
    "id": "MAN-ambiente-09",
    "eje": "ambiente",
    "plano": "CT",
    "inter": 3,
    "nombre": "Canto a la Tierra",
    "desc": "Inventar con la seisena una canción o un poema sobre un animal o planta de mi región y cantarlo en la fogata de cierre.",
    "origen": "sugerida"
   }
  ]
 },
 "Tropa": {
  "nombre": "Tropa",
  "miembros": "Scouts",
  "edad": "10 a 14 años",
  "color": "#17833c",
  "vocab": {
   "etapa": "Rumbo",
   "etapas": "Rumbos",
   "competencia": "Territorio",
   "intermedia": "Exploración",
   "organo": "Consejo de Patrulla",
   "unidad": "Patrulla"
  },
  "regla": [
   "12 actividades significativas (deseable 9 del eje y 3 de otro u otros ejes).",
   "Mínimo 2 especialidades por ciclo (una del eje y las demás de cualquier otro; puede planear más y lo que complete se refleja en su progresión y su hoja de especialidades).",
   "1 aventura en la naturaleza (la del eje, o Técnica Inicial si aún no la tiene).",
   "1 evento deseable alineado al eje. Duración: 1 a 2 ciclos.",
   "Obsidiana: 3 rumbos, 36 actividades, mín. 6 especialidades, Técnica Inicial + 1 aventura de otro eje, mín. 2 eventos, mín. 1 año 6 meses.",
   "Jade: 4 rumbos, 48 actividades, mín. 8 especialidades, Técnica Inicial + 2 aventuras de otros ejes, mín. 3 eventos, mín. 2 años.",
   "No se incluyen Iniciativas Mundiales ni Punta de Flecha."
  ],
  "ejes": [
   {
    "id": "salud",
    "nombre": "Salud y Bienestar",
    "color": "#2a9fd6",
    "simbolo": "Tortuga Lora",
    "competencia": "integran hábitos de autocuidado físico y emocional en su vida diaria, promoviendo su bienestar integral.",
    "inter": [
     {
      "n": 1,
      "txt": "Practico hábitos para cuidar mi salud, como lavarme las manos, cepillarme los dientes y descansar bien. También sé que es importante comer frutas, verduras y beber agua para tener energía y estar saludable.",
      "saberes": ""
     },
     {
      "n": 2,
      "txt": "Participo en diversas actividades físicas que me ayudan a fortalecer mi salud y promover hábitos de vida activos.",
      "saberes": ""
     },
     {
      "n": 3,
      "txt": "Reconozco mis emociones y las expreso, utilizando estrategias básicas para controlarlas en mi vida diaria.",
      "saberes": ""
     }
    ],
    "especialidades": [
     "Abeja Melipona (Salud)",
     "Coralillo de Balsas (A Salvo del Peligro)",
     "Pulpo Maya (Deportes y Cultura Física)"
    ],
    "aventuraSugerida": "Águila Solitaria (Protección y Cuidado)"
   },
   {
    "id": "habilidades",
    "nombre": "Habilidades para la Vida",
    "color": "#f58220",
    "simbolo": "Venado cola blanca",
    "competencia": "desarrollan confianza y autonomía, aplicando liderazgo, trabajo en equipo y toma de decisiones responsables.",
    "inter": [
     {
      "n": 1,
      "txt": "Aprendo a reconocer mis habilidades y talentos, así como las áreas en las que puedo crecer, para seguir mejorando y alcanzar todo mi potencial.",
      "saberes": ""
     },
     {
      "n": 2,
      "txt": "Aprendo a tomar decisiones responsables, pensando en lo que puede pasar y buscando hacer lo mejor para mí y para quienes me rodean.",
      "saberes": ""
     },
     {
      "n": 3,
      "txt": "Reconozco que es muy importante gestionar mis emociones para liderar con responsabilidad, así como aprender a identificar, expresar y controlar mis sentimientos de manera adecuada.",
      "saberes": ""
     }
    ],
    "especialidades": [
     "Lobo Gris (Liderazgo)",
     "Halcón Pecho Canela (Tecnología e Innovación)",
     "Mariposa Monarca (Artes)",
     "Hormiga Chicatana (Emprendimiento)"
    ],
    "aventuraSugerida": "Ajolote de Xochimilco (inicial) o Mapache de Cozumel (avanzada)"
   },
   {
    "id": "paz",
    "nombre": "Paz y Participación Comunitaria",
    "color": "#e5197d",
    "simbolo": "Quetzal",
    "competencia": "promueven la cultura de paz mediante relaciones respetuosas, participación en procesos democráticos e iniciativas que beneficien a su comunidad.",
    "inter": [
     {
      "n": 1,
      "txt": "Respeto y valoro las ideas, opiniones y necesidades de las personas que me rodean, y así ayudo a crear un ambiente de convivencia y colaboración.",
      "saberes": ""
     },
     {
      "n": 2,
      "txt": "Desarrollo relaciones basadas en la empatía y la solidaridad en los lugares donde participo, creando un ambiente de apoyo y trabajo en equipo.",
      "saberes": ""
     },
     {
      "n": 3,
      "txt": "Participo activamente en reconocer y resolver de manera pacífica los pequeños conflictos en mi comunidad, promoviendo el diálogo y el respeto entre todos.",
      "saberes": ""
     }
    ],
    "especialidades": [
     "Perrito de la Pradera (Paz y Acción Humanitaria)",
     "Teporingo (Cultura y Patrimonio)",
     "Colibrí Coqueta de Guerrero (Diversidad e Inclusión)"
    ],
    "aventuraSugerida": "Ajolote de Xochimilco si aún no la tiene"
   },
   {
    "id": "ambiente",
    "nombre": "Medio Ambiente y Sustentabilidad",
    "color": "#7ab648",
    "simbolo": "Ocelote",
    "competencia": "adoptan prácticas sostenibles y lideran proyectos ambientales que contribuyen a la conservación de la biodiversidad y al cuidado del entorno natural.",
    "inter": [
     {
      "n": 1,
      "txt": "Reconozco que mi comunidad es diversa en cultura, personas y naturaleza. Aprendo por qué es importante cuidar y proteger esa diversidad para las generaciones de hoy y del futuro.",
      "saberes": ""
     },
     {
      "n": 2,
      "txt": "Adopto prácticas responsables con el ambiente, como reciclar, ahorrar agua y cuidar la naturaleza, para ayudar a que mi entorno sea más sostenible.",
      "saberes": ""
     },
     {
      "n": 3,
      "txt": "Desarrollo ideas y asumo un rol de liderazgo en el cuidado del medio ambiente, promoviendo el uso consciente de los recursos en mi comunidad y motivo a otros a hacer lo mismo.",
      "saberes": ""
     }
    ],
    "especialidades": [
     "Vaquita Marina (Protección del Planeta)",
     "Makech (Naturaleza y Biodiversidad)"
    ],
    "aventuraSugerida": "Jaguar (No dejar Rastro) o Ajolote de Xochimilco (inicial)"
   }
  ],
  "aventuras": [
   {
    "tipo": "Técnica Inicial",
    "nombre": "Ajolote de Xochimilco"
   },
   {
    "tipo": "Técnica Avanzada",
    "nombre": "Mapache de Cozumel"
   },
   {
    "tipo": "Protección y Cuidado",
    "nombre": "Águila Solitaria"
   },
   {
    "tipo": "No dejar Rastro",
    "nombre": "Jaguar"
   }
  ],
  "actividades": [
   {
    "id": "TRO-salud-01",
    "eje": "salud",
    "plano": "CM",
    "inter": 1,
    "nombre": "Chef de Patrulla",
    "desc": "Diseñar un menú balanceado y saludable (midiendo porciones de carbohidratos, proteínas y verduras) para un campamento completo de fin de semana, encargándote de la cocina un día completo.",
    "origen": "usuario"
   },
   {
    "id": "TRO-salud-02",
    "eje": "salud",
    "plano": "CM",
    "inter": 1,
    "nombre": "Bitácora de Hidratación y Descanso",
    "desc": "Mantener un registro durante dos semanas consecutivas donde asegures tomar al menos 2 litros de agua diarios y dormir entre 8 y 9 horas, evaluando cómo mejoró tu energía en los scouts y la escuela.",
    "origen": "usuario"
   },
   {
    "id": "TRO-salud-03",
    "eje": "salud",
    "plano": "CM",
    "inter": 1,
    "nombre": "Especialista en Higiene de Campamento",
    "desc": "Coordinar el área de intendencia o higiene en una actividad al aire libre, asegurando el correcto lavado de manos de la patrulla, el manejo de la basura y el cuidado del agua potable.",
    "origen": "usuario"
   },
   {
    "id": "TRO-salud-04",
    "eje": "salud",
    "plano": "CM",
    "inter": 2,
    "nombre": "Mi plan de acondicionamiento",
    "desc": "Diseñar una rutina sencilla de ejercicio o estiramientos para hacer en casa 3 veces por semana durante un mes, anotando tu progreso en resistencia o flexibilidad.",
    "origen": "usuario"
   },
   {
    "id": "TRO-salud-05",
    "eje": "salud",
    "plano": "CD",
    "inter": 3,
    "nombre": "Botiquín de Primeros Auxilios Emocionales",
    "desc": "Preparar una dinámica para tu junta de patrulla donde compartan técnicas sencillas de manejo del enojo o el estrés (como la respiración profunda o el semáforo del autocontrol).",
    "origen": "usuario"
   },
   {
    "id": "TRO-salud-06",
    "eje": "salud",
    "plano": "CD",
    "inter": 3,
    "nombre": "Guardián de la Seguridad Digital",
    "desc": "Crear una infografía, cartel o plática corta para tus amigos de la escuela o la Tropa sobre cómo navegar de forma segura en redes sociales y cómo evitar el ciberacoso.",
    "origen": "usuario"
   },
   {
    "id": "TRO-salud-07",
    "eje": "salud",
    "plano": "CD",
    "inter": 2,
    "nombre": "Rally de Primeros Auxilios",
    "desc": "Organizar o liderar una práctica de patrulla para aprender a atender heridas leves, quemaduras de primer grado y vendajes básicos que salven el día en una excursión.",
    "origen": "usuario"
   },
   {
    "id": "TRO-salud-08",
    "eje": "salud",
    "plano": "CD",
    "inter": 1,
    "nombre": "Campaña de prevención",
    "desc": "Investigar y exponer ante tu patrulla (usando dibujos o ejemplos claros) los riesgos del consumo de sustancias nocivas (tabaco, alcohol, etc.) para el crecimiento.",
    "origen": "usuario"
   },
   {
    "id": "TRO-salud-09",
    "eje": "salud",
    "plano": "CE",
    "inter": 2,
    "nombre": "Inspector de Riesgos",
    "desc": "Revisar el local de grupo o el terreno de campamento antes de una actividad para identificar zonas peligrosas (panales, ramas secas, hoyos) y proponer al Consejo de Tropa cómo prevenirlos.",
    "origen": "usuario"
   },
   {
    "id": "TRO-salud-10",
    "eje": "salud",
    "plano": "CT",
    "inter": 3,
    "nombre": "El rincón del silencio",
    "desc": "Organizar un espacio o momento de reflexión silenciosa al final de una caminata o campamento, donde cada quien analice cómo se siente mentalmente y agradezca por el esfuerzo de su cuerpo.",
    "origen": "usuario"
   },
   {
    "id": "TRO-habilidades-01",
    "eje": "habilidades",
    "plano": "CM",
    "inter": 2,
    "nombre": "El reto del presupuesto Scout",
    "desc": "Administrar un presupuesto real (de tu dinero personal o una parte de los fondos de la patrulla para una comida), cotizando opciones en el mercado y tomando decisiones para estirar el dinero con inteligencia.",
    "origen": "usuario"
   },
   {
    "id": "TRO-habilidades-02",
    "eje": "habilidades",
    "plano": "CM",
    "inter": 2,
    "nombre": "Planificador de mi tiempo",
    "desc": "Diseñar una agenda o calendario visual para tu cuarto durante un mes, donde logres equilibrar tus tareas escolares, tus deberes en casa, tus videojuegos o pasatiempos y los scouts sin que se te junte el trabajo.",
    "origen": "usuario"
   },
   {
    "id": "TRO-habilidades-03",
    "eje": "habilidades",
    "plano": "CM",
    "inter": 1,
    "nombre": "Taller de mi error favorito",
    "desc": "Compartir en la junta de patrulla una experiencia donde algo salió mal, explicando qué se aprendió de ese límite y cómo se corrigió.",
    "origen": "usuario"
   },
   {
    "id": "TRO-habilidades-04",
    "eje": "habilidades",
    "plano": "CM",
    "inter": 1,
    "nombre": "Buzón de consejos de Patrulla",
    "desc": "En el Consejo de Patrulla, cada miembro recibe una crítica constructiva y tres consejos de sus pares, aceptándola con madurez.",
    "origen": "usuario"
   },
   {
    "id": "TRO-habilidades-05",
    "eje": "habilidades",
    "plano": "CD",
    "inter": 2,
    "nombre": "Diseñador de la gran aventura",
    "desc": "Planear y dirigir por completo una actividad, juego o dinámica de integración para la patrulla o la Tropa, asegurando que todos participen de forma segura.",
    "origen": "usuario"
   },
   {
    "id": "TRO-habilidades-06",
    "eje": "habilidades",
    "plano": "CD",
    "inter": 3,
    "nombre": "Mediador de la Tropa",
    "desc": "Actuar como mediador pacífico en un malentendido real de la patrulla, escuchando ambas versiones sin tomar bandos.",
    "origen": "usuario"
   },
   {
    "id": "TRO-habilidades-07",
    "eje": "habilidades",
    "plano": "CD",
    "inter": 3,
    "nombre": "El guardián del nuevo",
    "desc": "Apadrinar a un scout de nuevo ingreso durante sus primeras 4 sesiones, enseñándole tradiciones, cantos y asegurando que se sienta integrado.",
    "origen": "usuario"
   },
   {
    "id": "TRO-habilidades-08",
    "eje": "habilidades",
    "plano": "CE",
    "inter": 2,
    "nombre": "Inventor del campamento sustentable",
    "desc": "Diseñar y construir con la patrulla un invento o rincón ecológico en campamento, con materiales reciclados o pionerismo (filtro de agua casero, compostaje portátil, lavamanos de campo).",
    "origen": "usuario"
   },
   {
    "id": "TRO-habilidades-09",
    "eje": "habilidades",
    "plano": "CE",
    "inter": 1,
    "nombre": "Tallerista ecológico",
    "desc": "Investigar una ecotécnica sencilla (bombas de semillas, huertos en botellas) y dar un taller práctico a la sección.",
    "origen": "usuario"
   },
   {
    "id": "TRO-habilidades-10",
    "eje": "habilidades",
    "plano": "CT",
    "inter": 3,
    "nombre": "El reto de la palabra de honor",
    "desc": "Identificar un mal hábito personal y comprometerse ante el guía de patrulla o el Scouter a un reto de autodisciplina de 15 días.",
    "origen": "usuario"
   },
   {
    "id": "TRO-paz-01",
    "eje": "paz",
    "plano": "CM",
    "inter": 1,
    "nombre": "Círculo de diálogo con mi Scouter",
    "desc": "Pedir una charla a solas con el Jefe de Tropa para recibir retroalimentación y escribir tres compromisos.",
    "origen": "usuario"
   },
   {
    "id": "TRO-paz-02",
    "eje": "paz",
    "plano": "CD",
    "inter": 3,
    "nombre": "El termómetro de la paz",
    "desc": "Diseñar y aplicar un código de convivencia de la patrulla, votado democráticamente, con cómo resolver desacuerdos sin gritos ni chismes.",
    "origen": "usuario"
   },
   {
    "id": "TRO-paz-03",
    "eje": "paz",
    "plano": "CD",
    "inter": 2,
    "nombre": "Defensor de la inclusión",
    "desc": "Organizar una dinámica de sensibilización donde se vivan retos de accesibilidad (rastreo con ojos vendados, comunicarse solo con señas).",
    "origen": "usuario"
   },
   {
    "id": "TRO-paz-04",
    "eje": "paz",
    "plano": "CD",
    "inter": 1,
    "nombre": "Mi rincón de historia local",
    "desc": "Investigar un mito, leyenda, personaje histórico o tradición de tu ciudad o estado, y narrarlo de forma creativa (en una fogata, una historieta o una representación) para que tu patrulla conozca y valore su identidad nacional.",
    "origen": "usuario"
   },
   {
    "id": "TRO-paz-05",
    "eje": "paz",
    "plano": "CE",
    "inter": 2,
    "nombre": "Reportero de tradiciones",
    "desc": "Visitar un mercado tradicional, un taller artesanal local o entrevistar a un adulto mayor de tu comunidad para conocer cómo ha cambiado el entorno con los años y presentar un reporte visual a tu sección.",
    "origen": "usuario"
   },
   {
    "id": "TRO-paz-06",
    "eje": "paz",
    "plano": "CE",
    "inter": 2,
    "nombre": "El puente de las generaciones",
    "desc": "Planear un proyecto comunitario sencillo en alianza con adultos (como proponer a los vecinos o al comité de la colonia pintar un juego tradicional en una plaza, o limpiar una banqueta) donde tú y tu patrulla pongan la energía y los adultos ayuden con la gestión y los materiales.",
    "origen": "usuario"
   },
   {
    "id": "TRO-paz-07",
    "eje": "paz",
    "plano": "CT",
    "inter": 1,
    "nombre": "Oración o reflexión por la paz",
    "desc": "Preparar y dirigir la oración de inicio/cierre de una actividad scout, o un momento de reflexión interreligiosa enfocado en pedir y trabajar por la paz en los países que sufren conflictos en la actualidad.",
    "origen": "usuario"
   },
   {
    "id": "TRO-paz-08",
    "eje": "paz",
    "plano": "CT",
    "inter": 2,
    "nombre": "Cadena de buenas acciones con propósito",
    "desc": "Liderar un reto de +30 días de buenas acciones en tu patrulla. Al final de cada semana, dedicar 10 minutos a reflexionar juntos sobre cómo esas pequeñas acciones transforman la energía de su entorno y cómo se conecta eso con la Promesa Scout y sus creencias espirituales.",
    "origen": "usuario"
   },
   {
    "id": "TRO-paz-09",
    "eje": "paz",
    "plano": "CD",
    "inter": 3,
    "nombre": "Mesa de acuerdos",
    "desc": "Simular en patrulla un conflicto real (por ejemplo, quién lleva qué a la excursión) y practicar los pasos para resolverlo: escuchar, decir lo que siento, proponer y acordar.",
    "origen": "sugerida"
   },
   {
    "id": "TRO-ambiente-01",
    "eje": "ambiente",
    "plano": "CM",
    "inter": 2,
    "nombre": "Auditoría plástica de 7 días",
    "desc": "Llevar un registro durante una semana de todos los plásticos de un solo uso que generas individualmente. Diseñar un plan personal para sustituir al menos 3 de ellos y cumplirlo mínimo por un mes.",
    "origen": "usuario"
   },
   {
    "id": "TRO-ambiente-02",
    "eje": "ambiente",
    "plano": "CM",
    "inter": 2,
    "nombre": "El reto del apagón",
    "desc": "Convertirte en el guardián de la energía en tu casa durante dos semanas, asegurándote de desconectar aparatos que no se usan, apagar luces y medir el tiempo que tardas en bañarte para reducir el consumo de agua y luz.",
    "origen": "usuario"
   },
   {
    "id": "TRO-ambiente-03",
    "eje": "ambiente",
    "plano": "CD",
    "inter": 3,
    "nombre": "Intendencia verde en campamento",
    "desc": "Organizar a tu patrulla en una actividad al aire libre para separar correctamente los residuos (orgánicos, inorgánicos reciclables y no reciclables) y dar un taller corto a la Tropa sobre cómo compactar botes y latas para ocupar menos espacio.",
    "origen": "usuario"
   },
   {
    "id": "TRO-ambiente-04",
    "eje": "ambiente",
    "plano": "CD",
    "inter": 2,
    "nombre": "Desafío \"Cero Basura\"",
    "desc": "Retar a tu patrulla a asistir a una excursión generando el mínimo absoluto de basura (llevando alimentos en tuppers, sin envolturas desechables y usando servilletas de tela), evaluando al final el peso de los residuos generados.",
    "origen": "usuario"
   },
   {
    "id": "TRO-ambiente-05",
    "eje": "ambiente",
    "plano": "CE",
    "inter": 1,
    "nombre": "Hotel de insectos o comedero de aves",
    "desc": "Investigar la fauna urbana o local de tu región y construir con tu patrulla un refugio para polinizadores (hotel de insectos) o comederos/bebederos para aves utilizando materiales naturales o reciclados, colocándolo en un parque o en el local de grupo.",
    "origen": "usuario"
   },
   {
    "id": "TRO-ambiente-06",
    "eje": "ambiente",
    "plano": "CE",
    "inter": 3,
    "nombre": "Diseñador del proyecto sustentable",
    "desc": "Identificar un problema ecológico en tu local de grupo o escuela (como fugas de agua, falta de áreas verdes o desperdicio de papel). Redactar los objetivos de un proyecto sustentable para solucionarlo, detallando qué se necesita y presentándolo a tu Tropa.",
    "origen": "usuario"
   },
   {
    "id": "TRO-ambiente-07",
    "eje": "ambiente",
    "plano": "CT",
    "inter": 1,
    "nombre": "Caminata de la contemplación",
    "desc": "Guiar a tu patrulla en una caminata corta de 15 minutos en total silencio por el bosque o un parque, enfocándose solo en escuchar los sonidos de la naturaleza y el viento. Al final, dirigir un momento de reflexión o agradecimiento espiritual por la perfección de la vida silvestre.",
    "origen": "usuario"
   },
   {
    "id": "TRO-ambiente-08",
    "eje": "ambiente",
    "plano": "CT",
    "inter": 2,
    "nombre": "Gratitud por el agua",
    "desc": "Visitar un manantial, río o fuente de la ciudad, investigar su historia y por qué es importante para la comunidad, y cerrar con un momento de agradecimiento y un compromiso para cuidarla.",
    "origen": "sugerida"
   },
   {
    "id": "TRO-ambiente-09",
    "eje": "ambiente",
    "plano": "CT",
    "inter": 3,
    "nombre": "Promesa verde de la Tropa",
    "desc": "Proponer ante la Tropa un compromiso ambiental colectivo para el ciclo, liderar su redacción y renovarlo en un fuego de consejo.",
    "origen": "sugerida"
   }
  ]
 },
 "Comunidad": {
  "nombre": "Comunidad",
  "miembros": "Caminantes",
  "edad": "14 a 17 años",
  "color": "#1f5a95",
  "vocab": {
   "etapa": "Sendero",
   "etapas": "Senderos",
   "competencia": "Desafío",
   "intermedia": "Camino",
   "organo": "Consejo de Equipo",
   "unidad": "Equipo"
  },
  "regla": [
   "3 caminos del eje y 1 camino de otro eje. Los caminos no son acumulativos entre senderos: al empezar otro sendero hay que elegir un camino de otro eje, aunque ya se haya hecho antes.",
   "Mínimo 2 especialidades por ciclo (una del eje y las demás de cualquier otro; puede planear más y lo que complete se refleja en su progresión y su hoja de especialidades).",
   "1 aventura en la naturaleza (deseable Técnica Inicial si aún no la tiene).",
   "1 evento deseable. Duración: 1 a 3 ciclos por sendero. Sin orden fijo. Bienvenida/enlace: máx. 2 ciclos.",
   "Everest Obsidiana: 3 senderos, mín. 3 especialidades de ejes distintos, Técnica Inicial + otra aventura, mín. 2 eventos, mín. 1 año 6 meses.",
   "Everest Jade: 4 senderos, mín. 4 especialidades de ejes distintos, Técnica Inicial + otras 2 aventuras, mín. 3 eventos, mín. 2 años.",
   "No se incluyen Iniciativas Mundiales ni Punta de Flecha."
  ],
  "ejes": [
   {
    "id": "salud",
    "nombre": "Salud y Bienestar",
    "color": "#2a9fd6",
    "simbolo": "Cenit",
    "competencia": "integran hábitos de vida saludables, desarrollan inteligencia socioemocional y logran un equilibrio integral en su bienestar físico, emocional y espiritual.",
    "inter": [
     {
      "n": 1,
      "txt": "Reconozco que mi bienestar emocional es importante. Está bien hablar de lo que siento, pedir ayuda cuando lo requiero y darme un momento para mí cuando me hace falta.",
      "saberes": "autocuidado, bienestar integral"
     },
     {
      "n": 2,
      "txt": "Aprendo a cuidarme mejor, trato de alimentarme bien, mantenerme activamente y darme tiempo para descansar o estar conmigo.",
      "saberes": "alimentación saludable, salud física"
     },
     {
      "n": 3,
      "txt": "Aprendo a manejar mis emociones y pensamientos. Busco formas saludables para expresar lo que siento y llevarme bien con las personas que me rodean.",
      "saberes": "cuidado integral, autoestima"
     },
     {
      "n": 4,
      "txt": "Identifico qué cosas me ayudan a sentirme en paz conmigo. Hago pequeñas acciones que me ayudan a comprenderme mejor y a encontrar mi equilibrio.",
      "saberes": "autoconocimiento, salud espiritual y emocional"
     }
    ],
    "especialidades": [
     "Salud y Bienestar"
    ],
    "aventuraSugerida": "Discovery (Protección y Cuidado)"
   },
   {
    "id": "habilidades",
    "nombre": "Habilidades para la Vida",
    "color": "#f58220",
    "simbolo": "Cúspide",
    "competencia": "dominan competencias blandas y técnicas, incluyendo liderazgo, trabajo en equipo, resolución de problemas, resiliencia y toma de decisiones éticas.",
    "inter": [
     {
      "n": 1,
      "txt": "Aprendo a ser líder, no para mandar, sino para escuchar, apoyar y tomar decisiones con mi equipo.",
      "saberes": "liderazgo transformador, agente de cambio"
     },
     {
      "n": 2,
      "txt": "Busco trabajar en equipo, escucho ideas diferentes y reconozco las mejores alternativas. Reconozco la responsabilidad de tomar decisiones y busco preguntar para lograr consenso.",
      "saberes": "trabajo en equipo, asertividad, escucha activa"
     },
     {
      "n": 3,
      "txt": "Resuelvo problemas hablando y escuchando a los demás. Ante los retos, personales o de la comunidad, los enfrento con buena actitud y buscando soluciones juntos.",
      "saberes": "resolución de conflictos, resiliencia, empatía"
     },
     {
      "n": 4,
      "txt": "Aprendo a tomar decisiones informadas y responsables, busco hacer lo correcto y sentirme bien con lo que elijo.",
      "saberes": "toma de decisiones, responsabilidad, creatividad"
     }
    ],
    "especialidades": [
     "Habilidades para la Vida"
    ],
    "aventuraSugerida": "Terranova (Técnica Inicial) o 7 Cumbres (Técnica Avanzada)"
   },
   {
    "id": "paz",
    "nombre": "Paz y Participación Comunitaria",
    "color": "#e5197d",
    "simbolo": "Cumbre",
    "competencia": "promueven una cultura de paz, inclusión y justicia social, asumiendo roles activos en la transformación de su comunidad.",
    "inter": [
     {
      "n": 1,
      "txt": "Reconozco que las personas somos diferentes, y que esas diferencias nos enriquecen como comunidad. Me gusta ser parte de un entorno donde se respeta, se escucha y se incluye a cada persona, sin importar sus características o circunstancias.",
      "saberes": "diversidad cultural, de género y social; diálogo intergeneracional e intercultural"
     },
     {
      "n": 2,
      "txt": "Participo en proyectos que benefician a mi comunidad. Trabajando en equipo, para lograr cambios reales y construir un lugar donde podamos vivir en paz. Disfruto colaborar con otras personas para promover el respeto, el diálogo y el bienestar común.",
      "saberes": "ciudadanía activa, valores democráticos"
     },
     {
      "n": 3,
      "txt": "Tomo acción y lidero iniciativas que ayuden a que mi comunidad sea más justa y equitativa. Creo que con pequeñas acciones y el compromiso de cada persona, es posible lograr grandes cambios que mejoren nuestro entorno.",
      "saberes": "cultura de paz, altruismo"
     }
    ],
    "especialidades": [
     "Paz y Participación Comunitaria"
    ],
    "aventuraSugerida": "Terranova (Técnica Inicial) si aún no la tiene"
   },
   {
    "id": "ambiente",
    "nombre": "Medio Ambiente y Sustentabilidad",
    "color": "#7ab648",
    "simbolo": "Cima",
    "competencia": "aplican prácticas sostenibles en su vida diaria y fomentan el respeto hacia la naturaleza y el medio ambiente.",
    "inter": [
     {
      "n": 1,
      "txt": "Reconozco los problemas ambientales que existen en el mundo y en mi comunidad, y asumo que es importante actuar y hacer algo para cuidar nuestro planeta.",
      "saberes": "conocimiento del entorno, hábitos sostenibles"
     },
     {
      "n": 2,
      "txt": "Cuido el planeta con acciones pequeñas y comparto con quienes me rodean lo valioso que es proteger la naturaleza y nuestros recursos para que podamos vivir mejor.",
      "saberes": "preservación de la biodiversidad, vida en la naturaleza"
     },
     {
      "n": 3,
      "txt": "Participo, diseño y pongo en marcha proyectos que ayudan a cuidar el medio ambiente, porque sé que podemos hacer la diferencia para proteger nuestro planeta.",
      "saberes": "no dejar rastro, desarrollo humano sustentable"
     }
    ],
    "especialidades": [
     "Medio Ambiente y Sustentabilidad"
    ],
    "aventuraSugerida": "Kon-Tiki (No dejar Rastro) + Terranova"
   }
  ],
  "aventuras": [
   {
    "tipo": "Técnica Inicial",
    "nombre": "Terranova"
   },
   {
    "tipo": "Técnica Avanzada",
    "nombre": "7 Cumbres"
   },
   {
    "tipo": "Protección y Cuidado",
    "nombre": "Discovery"
   },
   {
    "tipo": "No dejar Rastro",
    "nombre": "Kon-Tiki"
   }
  ],
  "actividades": [
   {
    "id": "COM-salud-01",
    "eje": "salud",
    "plano": "CM",
    "inter": 1,
    "nombre": "Mi diario emocional",
    "desc": "Escribir durante tres semanas, cada noche, cómo me sentí y qué lo provocó; al final identificar patrones y qué me ayudaría.",
    "origen": "sugerida"
   },
   {
    "id": "COM-salud-02",
    "eje": "salud",
    "plano": "CE",
    "inter": 1,
    "nombre": "Directorio de ayuda de mi ciudad",
    "desc": "Investigar centros de salud, atención psicológica gratuita y líneas de apoyo en Uruapan, armar un directorio y compartirlo con la Comunidad.",
    "origen": "sugerida"
   },
   {
    "id": "COM-salud-03",
    "eje": "salud",
    "plano": "CM",
    "inter": 2,
    "nombre": "Rutina de 30 días",
    "desc": "Diseñar una rutina de sueño, alimentación y actividad física, cumplirla un mes y registrar cómo cambió mi energía y mi ánimo.",
    "origen": "sugerida"
   },
   {
    "id": "COM-salud-04",
    "eje": "salud",
    "plano": "CD",
    "inter": 2,
    "nombre": "Reto de movimiento de la Comunidad",
    "desc": "Organizar una caminata, torneo o rally deportivo abierto a otras secciones o a jóvenes de la colonia.",
    "origen": "sugerida"
   },
   {
    "id": "COM-salud-05",
    "eje": "salud",
    "plano": "CM",
    "inter": 3,
    "nombre": "Caja de herramientas anti-estrés",
    "desc": "Probar cuatro técnicas (respiración, caminata, música, escribir) en una semana de exámenes y quedarme con las que me funcionan; compartirlas con mi equipo.",
    "origen": "sugerida"
   },
   {
    "id": "COM-salud-06",
    "eje": "salud",
    "plano": "CD",
    "inter": 3,
    "nombre": "Círculo de confianza del equipo",
    "desc": "Dirigir en el Consejo de Equipo una ronda donde cada quien dice cómo está y qué necesita, con reglas de escucha sin juicio.",
    "origen": "sugerida"
   },
   {
    "id": "COM-salud-07",
    "eje": "salud",
    "plano": "CT",
    "inter": 4,
    "nombre": "Tarde de silencio y gratitud",
    "desc": "Pasar una tarde en la naturaleza con silencio, escritura de gratitudes y una carta a mi yo del futuro.",
    "origen": "sugerida"
   },
   {
    "id": "COM-salud-08",
    "eje": "salud",
    "plano": "CT",
    "inter": 4,
    "nombre": "Mi mapa de lo que me da paz",
    "desc": "Identificar cinco lugares, personas o prácticas que me dan paz y diseñar cómo incluirlos cada semana.",
    "origen": "sugerida"
   },
   {
    "id": "COM-habilidades-01",
    "eje": "habilidades",
    "plano": "CE",
    "inter": 1,
    "nombre": "Proyecto exprés para el barrio",
    "desc": "Liderar un proyecto corto con mi equipo (por ejemplo, arreglar una banca o pintar un mural), repartiendo tareas y evaluando cómo lideré.",
    "origen": "sugerida"
   },
   {
    "id": "COM-habilidades-02",
    "eje": "habilidades",
    "plano": "CM",
    "inter": 1,
    "nombre": "Mi estilo de liderazgo",
    "desc": "Pedir retroalimentación a tres personas (un scout, un familiar, un amigo) y escribir mis fortalezas y lo que quiero mejorar como líder.",
    "origen": "sugerida"
   },
   {
    "id": "COM-habilidades-03",
    "eje": "habilidades",
    "plano": "CD",
    "inter": 2,
    "nombre": "Consenso en acción",
    "desc": "Facilitar en el Consejo de Equipo una decisión por consenso, usando turnos de palabra y comprobando que todos queden de acuerdo.",
    "origen": "sugerida"
   },
   {
    "id": "COM-habilidades-04",
    "eje": "habilidades",
    "plano": "CM",
    "inter": 2,
    "nombre": "Escucho antes de opinar",
    "desc": "Practicar escucha activa durante dos semanas (parafrasear, no interrumpir) y anotar qué cambió en mis conversaciones.",
    "origen": "sugerida"
   },
   {
    "id": "COM-habilidades-05",
    "eje": "habilidades",
    "plano": "CD",
    "inter": 3,
    "nombre": "Mediador de la Comunidad",
    "desc": "Mediar un conflicto real o simulado entre dos equipos, siguiendo pasos: escuchar, resumir, buscar acuerdos.",
    "origen": "sugerida"
   },
   {
    "id": "COM-habilidades-06",
    "eje": "habilidades",
    "plano": "CM",
    "inter": 3,
    "nombre": "Mi reto superado",
    "desc": "Elegir un reto personal (un examen, un miedo, un hábito), diseñar un plan, cumplirlo y contar qué aprendí de la resiliencia.",
    "origen": "sugerida"
   },
   {
    "id": "COM-habilidades-07",
    "eje": "habilidades",
    "plano": "CD",
    "inter": 4,
    "nombre": "Dilema ético",
    "desc": "Preparar tres dilemas reales y moderar una discusión en la Comunidad evaluando riesgos y beneficios de cada decisión.",
    "origen": "sugerida"
   },
   {
    "id": "COM-habilidades-08",
    "eje": "habilidades",
    "plano": "CT",
    "inter": 4,
    "nombre": "Decisión informada",
    "desc": "Tomar una decisión real (carrera, compra importante, actividad) investigando opciones, riesgos y beneficios, y consultándolo con alguien de confianza.",
    "origen": "sugerida"
   },
   {
    "id": "COM-paz-01",
    "eje": "paz",
    "plano": "CE",
    "inter": 1,
    "nombre": "Mapa de diversidad de mi ciudad",
    "desc": "Investigar qué grupos, culturas y pueblos conviven en Uruapan y entrevistar a una persona de uno de ellos.",
    "origen": "sugerida"
   },
   {
    "id": "COM-paz-02",
    "eje": "paz",
    "plano": "CD",
    "inter": 1,
    "nombre": "Taller de inclusión",
    "desc": "Diseñar y dar a otra sección un taller sobre lenguaje incluyente y accesibilidad, con dinámicas vivenciales.",
    "origen": "sugerida"
   },
   {
    "id": "COM-paz-03",
    "eje": "paz",
    "plano": "CM",
    "inter": 1,
    "nombre": "Revisando mis prejuicios",
    "desc": "Identificar tres ideas preconcebidas que tengo sobre algún grupo, investigar la realidad y escribir cómo cambió mi opinión.",
    "origen": "sugerida"
   },
   {
    "id": "COM-paz-04",
    "eje": "paz",
    "plano": "CE",
    "inter": 2,
    "nombre": "Proyecto vecinal",
    "desc": "Planear con mi equipo y vecinos un proyecto de un mes (limpieza, huerto, biblioteca comunitaria) y presentar resultados.",
    "origen": "sugerida"
   },
   {
    "id": "COM-paz-05",
    "eje": "paz",
    "plano": "CD",
    "inter": 2,
    "nombre": "Foro de diálogo juvenil",
    "desc": "Organizar un foro con jóvenes de otras organizaciones o escuelas sobre un tema de la ciudad, con moderador y conclusiones por escrito.",
    "origen": "sugerida"
   },
   {
    "id": "COM-paz-06",
    "eje": "paz",
    "plano": "CD",
    "inter": 3,
    "nombre": "Iniciativa por la equidad",
    "desc": "Diseñar y lanzar una campaña corta (igualdad de género, accesibilidad, no discriminación) con una meta medible.",
    "origen": "sugerida"
   },
   {
    "id": "COM-paz-07",
    "eje": "paz",
    "plano": "CT",
    "inter": 3,
    "nombre": "Mi compromiso con la justicia",
    "desc": "Investigar un derecho humano, elegir una acción personal sostenida durante un mes y reflexionar sobre qué la motiva.",
    "origen": "sugerida"
   },
   {
    "id": "COM-ambiente-01",
    "eje": "ambiente",
    "plano": "CE",
    "inter": 1,
    "nombre": "Diagnóstico ambiental de mi colonia",
    "desc": "Recorrer mi colonia identificando basura, fugas, falta de árboles y contaminación, y presentar un reporte con fotos y propuestas.",
    "origen": "sugerida"
   },
   {
    "id": "COM-ambiente-02",
    "eje": "ambiente",
    "plano": "CM",
    "inter": 1,
    "nombre": "Mi huella ambiental",
    "desc": "Calcular mi huella de carbono o agua, identificar los tres hábitos que más pesan y elegir cómo reducirlos.",
    "origen": "sugerida"
   },
   {
    "id": "COM-ambiente-03",
    "eje": "ambiente",
    "plano": "CM",
    "inter": 2,
    "nombre": "Semana sustentable",
    "desc": "Sustituir durante 30 días tres hábitos (plástico, transporte, consumo de energía) y registrar el resultado.",
    "origen": "sugerida"
   },
   {
    "id": "COM-ambiente-04",
    "eje": "ambiente",
    "plano": "CD",
    "inter": 2,
    "nombre": "Campaña de sensibilización",
    "desc": "Crear una campaña para la escuela o las redes sociales sobre el cuidado de un recurso (agua, aire, suelo) con mensajes y datos reales.",
    "origen": "sugerida"
   },
   {
    "id": "COM-ambiente-05",
    "eje": "ambiente",
    "plano": "CT",
    "inter": 2,
    "nombre": "Reflexión en la naturaleza",
    "desc": "Pasar una noche o una jornada acampando sin dejar rastro y escribir qué significa para mí ser parte de la naturaleza.",
    "origen": "sugerida"
   },
   {
    "id": "COM-ambiente-06",
    "eje": "ambiente",
    "plano": "CE",
    "inter": 3,
    "nombre": "Proyecto de reforestación o huerto",
    "desc": "Diseñar, ejecutar y dar seguimiento a la siembra de árboles o a un huerto, con plan de cuidado de al menos tres meses.",
    "origen": "sugerida"
   },
   {
    "id": "COM-ambiente-07",
    "eje": "ambiente",
    "plano": "CD",
    "inter": 3,
    "nombre": "Alianza verde",
    "desc": "Contactar una institución u organización ambiental de la región, proponer un proyecto conjunto y ejecutar una primera acción.",
    "origen": "sugerida"
   }
  ]
 },
 "Clan": {
  "nombre": "Clan",
  "miembros": "Rovers",
  "edad": "18 a 22 años",
  "color": "#de211f",
  "vocab": {
   "etapa": "Ruta",
   "etapas": "Rutas",
   "competencia": "Meta",
   "intermedia": "Objetivo",
   "organo": "Individual (Parlamento Rover aprueba)",
   "unidad": "Rover"
  },
  "regla": [
   "8 actividades significativas (deseable 6 del eje y 2 de otro u otros ejes). En Kikápu, mínimo dos relacionadas con saberes.",
   "Mínimo 2 especialidades por ciclo (hay 4 en total, con el nombre del eje; puede planear más y lo que complete se refleja en su progresión).",
   "1 aventura en la naturaleza (la del eje, o Técnica Inicial si aún no la tiene).",
   "1 evento deseable y el Viaje Rover (Gran Aventura en la Naturaleza o Intercultural).",
   "Duración: 1 a 2 ciclos por ruta.",
   "Obsidiana: 3 rutas, 24 actividades, mín. 3 especialidades, Técnica Inicial + 1 aventura de otro eje, mín. 2 eventos, Viaje Rover deseable, mín. 1 año 6 meses.",
   "Jade: 4 rutas, 36 actividades, mín. 3 especialidades (deseable 4), Técnica Inicial + 2 aventuras de otros ejes, mín. 3 eventos, 1 Gran Aventura, mín. 2 años.",
   "No se incluyen Iniciativas Mundiales ni Punta de Flecha."
  ],
  "ejes": [
   {
    "id": "salud",
    "nombre": "Salud y Bienestar",
    "color": "#2a9fd6",
    "simbolo": "Kikápu",
    "competencia": "integran hábitos sostenibles que favorecen su bienestar físico, emocional, social y espiritual, favoreciendo el equilibrio personal como base para desarrollar su liderazgo y compromiso con la acción comunitaria.",
    "inter": [
     {
      "n": 1,
      "txt": "Identifico y reflexiono sobre las áreas clave para mi bienestar físico y emocional.",
      "saberes": ""
     },
     {
      "n": 2,
      "txt": "Participo en actividades de activación física y deportivas, así como en acciones de cuidado socioemocional, promoviendo redes de apoyo entre quienes me rodean.",
      "saberes": ""
     },
     {
      "n": 3,
      "txt": "Practico y promuevo hábitos saludables y prácticas espirituales en mi entorno, buscando mantener un equilibrio que favorezca mi bienestar integral y el de quienes me rodean.",
      "saberes": ""
     }
    ],
    "especialidades": [
     "Salud y Bienestar"
    ],
    "aventuraSugerida": "Agua (Protección y Cuidado). Viaje Rover: Gran Aventura en la Naturaleza"
   },
   {
    "id": "habilidades",
    "nombre": "Habilidades para la Vida",
    "color": "#f58220",
    "simbolo": "Otomí",
    "competencia": "dominan competencias clave como liderazgo ético, resiliencia, gestión de proyectos y toma de decisiones.",
    "inter": [
     {
      "n": 1,
      "txt": "Ejerzo de manera responsable el liderazgo y la comunicación efectiva, busco delegar responsabilidades y contribuyo a la resolución de conflictos.",
      "saberes": ""
     },
     {
      "n": 2,
      "txt": "Gestiono proyectos dentro y fuera del movimiento, aplicando herramientas de planificación, ejecución y evaluación.",
      "saberes": ""
     },
     {
      "n": 3,
      "txt": "Demuestro ser resiliente al enfrentar desafíos complejos, adaptándome a los cambios y adversidades en los distintos entornos de mi vida.",
      "saberes": ""
     }
    ],
    "especialidades": [
     "Habilidades para la Vida"
    ],
    "aventuraSugerida": "Tierra (Técnica Inicial) o Fuego (Técnica Avanzada). Viaje Rover: Gran Aventura Intercultural"
   },
   {
    "id": "paz",
    "nombre": "Paz y Participación Comunitaria",
    "color": "#e5197d",
    "simbolo": "Wixárika",
    "competencia": "promueven la paz, la inclusión y la justicia social mediante proyectos comunitarios transformadores que impulsan valores democráticos, la equidad y la cohesión social.",
    "inter": [
     {
      "n": 1,
      "txt": "Reconozco y promuevo la diversidad cultural, social y de género, comprendiendo que esta diversidad contribuye a construir un mundo más justo para todas y todos.",
      "saberes": ""
     },
     {
      "n": 2,
      "txt": "Aplico habilidades de diálogo y escucha activa, así como técnicas de mediación y resolución de conflictos.",
      "saberes": ""
     },
     {
      "n": 3,
      "txt": "Participo en iniciativas que ayudan a que en mi comunidad haya más diálogo, respeto y buena convivencia.",
      "saberes": ""
     },
     {
      "n": 4,
      "txt": "Lidero proyectos en mi comunidad que fomentan la participación, el trabajo en equipo y el respeto hacia todas las personas.",
      "saberes": ""
     }
    ],
    "especialidades": [
     "Paz y Participación Comunitaria"
    ],
    "aventuraSugerida": "Tierra (Técnica Inicial) si aún no la tiene. Viaje Rover: Gran Aventura Intercultural"
   },
   {
    "id": "ambiente",
    "nombre": "Medio Ambiente y Sustentabilidad",
    "color": "#7ab648",
    "simbolo": "Maya",
    "competencia": "lideran iniciativas de sostenibilidad ambiental y conservación, fomentando prácticas responsables y colaborativas que movilizan a su comunidad hacia el respeto y cuidado del entorno natural.",
    "inter": [
     {
      "n": 1,
      "txt": "Analizo lo que sucede a mi alrededor para identificar los problemas ambientales más importantes en mi comunidad y buscar alternativas.",
      "saberes": ""
     },
     {
      "n": 2,
      "txt": "Adopto un estilo de vida sostenible, implemento cambios diarios que benefician al medio ambiente y comparto mis acciones con otros para motivarlos e inspirarlos.",
      "saberes": ""
     },
     {
      "n": 3,
      "txt": "Lidero actividades y campañas educativas sobre la importancia de la sostenibilidad, uniéndome con otros grupos e instituciones para colaborar y lograr un mayor impacto.",
      "saberes": ""
     }
    ],
    "especialidades": [
     "Medio Ambiente y Sustentabilidad"
    ],
    "aventuraSugerida": "Viento (No dejar Rastro) o Tierra (Técnica Inicial). Viaje Rover: Gran Aventura en la Naturaleza"
   }
  ],
  "aventuras": [
   {
    "tipo": "Técnica Inicial",
    "nombre": "Tierra"
   },
   {
    "tipo": "Técnica Avanzada",
    "nombre": "Fuego"
   },
   {
    "tipo": "Protección y Cuidado",
    "nombre": "Agua"
   },
   {
    "tipo": "No dejar Rastro",
    "nombre": "Viento"
   }
  ],
  "actividades": [
   {
    "id": "CLA-salud-01",
    "eje": "salud",
    "plano": "CM",
    "inter": 1,
    "nombre": "La rueda de mi bienestar",
    "desc": "Evaluar mis áreas física, emocional, social y espiritual del 1 al 10, elegir dos prioridades y escribir qué haré en el siguiente ciclo.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-salud-02",
    "eje": "salud",
    "plano": "CM",
    "inter": 2,
    "nombre": "Plan de salud a tres meses",
    "desc": "Diseñar y cumplir un plan de actividad física, sueño y alimentación, con registro semanal y revisión al final.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-salud-03",
    "eje": "salud",
    "plano": "CD",
    "inter": 2,
    "nombre": "Mi red de apoyo",
    "desc": "Mapear a las personas con quienes cuento, fortalecer esos vínculos (un encuentro o llamada con cada una) y ofrecerme como apoyo para alguien más.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-salud-04",
    "eje": "salud",
    "plano": "CE",
    "inter": 2,
    "nombre": "Jornada de activación en mi comunidad",
    "desc": "Organizar una sesión abierta de ejercicio o deporte para jóvenes de mi colonia o escuela.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-salud-05",
    "eje": "salud",
    "plano": "CE",
    "inter": 3,
    "nombre": "Campaña de salud mental",
    "desc": "Diseñar una campaña (talleres, cartel o redes) para quitar el estigma de hablar de salud mental, con datos locales y rutas de ayuda.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-salud-06",
    "eje": "salud",
    "plano": "CT",
    "inter": 3,
    "nombre": "Mi práctica de 30 días",
    "desc": "Probar durante un mes una práctica espiritual o contemplativa (meditación, oración, escritura) y escribir qué cambió.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-salud-07",
    "eje": "salud",
    "plano": "CT",
    "inter": 3,
    "nombre": "Caminata de reflexión",
    "desc": "Guiar a mi Clan en una caminata en silencio con preguntas para reflexionar sobre qué me da equilibrio.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-habilidades-01",
    "eje": "habilidades",
    "plano": "CD",
    "inter": 1,
    "nombre": "Dirigir delegando",
    "desc": "Coordinar un evento o proyecto repartiendo roles por escrito, dando seguimiento y evaluando cómo delegué.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-habilidades-02",
    "eje": "habilidades",
    "plano": "CM",
    "inter": 1,
    "nombre": "Retroalimentación 360",
    "desc": "Pedir a un consejero, un par y alguien más joven que valoren mi liderazgo y comunicación, y escribir qué voy a trabajar.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-habilidades-03",
    "eje": "habilidades",
    "plano": "CD",
    "inter": 1,
    "nombre": "Mediador en el Clan",
    "desc": "Facilitar una conversación entre dos personas en desacuerdo con pasos claros y acuerdos por escrito.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-habilidades-04",
    "eje": "habilidades",
    "plano": "CE",
    "inter": 2,
    "nombre": "Proyecto de punta a punta",
    "desc": "Planear, ejecutar y evaluar un proyecto con cronograma, presupuesto e indicadores, fuera del Movimiento (escuela, trabajo o comunidad).",
    "origen": "sugerida"
   },
   {
    "id": "CLA-habilidades-05",
    "eje": "habilidades",
    "plano": "CD",
    "inter": 2,
    "nombre": "Taller de gestión de proyectos",
    "desc": "Enseñar a la Comunidad a planear un proyecto (objetivo, tareas, riesgos, presupuesto).",
    "origen": "sugerida"
   },
   {
    "id": "CLA-habilidades-06",
    "eje": "habilidades",
    "plano": "CM",
    "inter": 3,
    "nombre": "Carta sobre mi resiliencia",
    "desc": "Documentar un reto difícil que superé, qué estrategias usé y qué aprendí, y compartirlo con alguien que lo necesite.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-habilidades-07",
    "eje": "habilidades",
    "plano": "CT",
    "inter": 3,
    "nombre": "Reviso mi Proyecto Personal de Vida",
    "desc": "Revisar mi PPV con mi consejero, ajustarlo a los cambios que viví y definir el siguiente paso.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-paz-01",
    "eje": "paz",
    "plano": "CE",
    "inter": 1,
    "nombre": "Convivencia intercultural",
    "desc": "Convivir y aprender con respeto de una comunidad originaria o migrante de la región (por ejemplo, un pueblo p'urhépecha) y presentar lo aprendido.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-paz-02",
    "eje": "paz",
    "plano": "CM",
    "inter": 1,
    "nombre": "Revisión de mis sesgos",
    "desc": "Identificar prejuicios propios sobre algún grupo, investigar la realidad y reflexionar cómo cambiar mi trato.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-paz-03",
    "eje": "paz",
    "plano": "CD",
    "inter": 2,
    "nombre": "Taller de escucha y mediación",
    "desc": "Preparar y facilitar un taller de escucha activa y mediación para jóvenes, con casos prácticos.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-paz-04",
    "eje": "paz",
    "plano": "CD",
    "inter": 3,
    "nombre": "Círculo de diálogo",
    "desc": "Convocar un círculo de diálogo sobre un tema que divide a mi escuela, colonia o comunidad, con reglas de respeto.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-paz-05",
    "eje": "paz",
    "plano": "CE",
    "inter": 3,
    "nombre": "Foro ciudadano",
    "desc": "Organizar un foro con autoridades o asociaciones para presentar propuestas de jóvenes y dar seguimiento.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-paz-06",
    "eje": "paz",
    "plano": "CE",
    "inter": 4,
    "nombre": "Proyecto comunitario participativo",
    "desc": "Liderar un proyecto de mi comunidad que involucre a los vecinos desde la consulta hasta la ejecución, con decisiones tomadas entre todos.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-paz-07",
    "eje": "paz",
    "plano": "CT",
    "inter": 4,
    "nombre": "Servicio sostenido",
    "desc": "Comprometerme con una causa (asilo, comedor, refugio) durante al menos tres meses y reflexionar qué me enseña sobre justicia.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-ambiente-01",
    "eje": "ambiente",
    "plano": "CE",
    "inter": 1,
    "nombre": "Análisis de un problema ambiental local",
    "desc": "Investigar con datos un problema de mi ciudad (agua, residuos, deforestación), sus causas y posibles alternativas, y presentarlo al Clan.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-ambiente-02",
    "eje": "ambiente",
    "plano": "CM",
    "inter": 2,
    "nombre": "Mi estilo de vida sostenible",
    "desc": "Cambiar durante un ciclo mis hábitos de consumo, movilidad y alimentación, y llevar un registro de resultados.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-ambiente-03",
    "eje": "ambiente",
    "plano": "CD",
    "inter": 2,
    "nombre": "Reto compartido",
    "desc": "Invitar a cinco personas a cumplir un reto ambiental de 30 días y acompañar su avance.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-ambiente-04",
    "eje": "ambiente",
    "plano": "CM",
    "inter": 2,
    "nombre": "Ecotécnia en casa",
    "desc": "Instalar en mi casa una ecotécnia (captación de lluvia, composta, calentador solar) y documentarla.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-ambiente-05",
    "eje": "ambiente",
    "plano": "CT",
    "inter": 2,
    "nombre": "Expedición de naturaleza",
    "desc": "Planear una salida de varios días sin dejar rastro y escribir una reflexión sobre mi relación con la naturaleza.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-ambiente-06",
    "eje": "ambiente",
    "plano": "CD",
    "inter": 3,
    "nombre": "Campaña educativa",
    "desc": "Diseñar y dar una campaña educativa sobre sostenibilidad en escuelas o colonias, con materiales propios.",
    "origen": "sugerida"
   },
   {
    "id": "CLA-ambiente-07",
    "eje": "ambiente",
    "plano": "CE",
    "inter": 3,
    "nombre": "Alianza de conservación",
    "desc": "Sumarme o crear una alianza con una organización de conservación y ejecutar una acción conjunta (reforestación, monitoreo, limpieza).",
    "origen": "sugerida"
   }
  ]
 }
};
