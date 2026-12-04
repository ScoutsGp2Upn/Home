// ============================================================
//  CONFIGURACIÓN — edita solo este archivo
// ============================================================
window.CONFIG = {
  // URLs de Apps Script por sección (cada sección es dueña de su propio Drive y almacenamiento de 15 GB).
  // Si dejas una sección vacía, se ignora hasta que la configures.
  API_URLS: {
    Comunidad: 'https://script.google.com/macros/s/AKfycbyIB6LR_IN6JBFBo_mGzUT24F7k3HGJAU4vcA-BUAYrO7ZrcE7vO1BaSj4yNZ8xoEU1/exec',
    Tropa:     'https://script.google.com/macros/s/AKfycbxGPijXCMYHG18i9udJQ0ipcu7bE26zfZKO7H0JFKauJsGjbRTyUGXBcu0GmNUo3mLjSw/exec',
    Manada:    'https://script.google.com/macros/s/AKfycbwWdqrRFn9LmlICG0naQNxuv-BGBVoZXH-yQZNymOPyvCFUAgggM6XeBADkJJxqw5mVzA/exec',
    Clan:      'https://script.google.com/macros/s/AKfycbwfIy76T9fZPNUQotB6ZLn_rO8k_AvGT0K9Z9Edu8JTn-tJr1J4J6wJ3oZ21rQHkuq6eA/exec'
  },

  // Fallback opcional si se usa un backend único centralizado
  API_URL: '',

  // Valores que se rellenan automáticamente en los formatos
  GRUPO: 'Grupo 2 Paricutín',
  PROVINCIA: 'Michoacán',

  // Usuarios de PRUEBA (solo se usan si no hay API_URL configurada). Bórralos al publicar.
  DEMO_USERS: [],

  // Calendario Oficial del Grupo 2 Paricutín 2026 (tomado de Calendario.xlsx)
  CALENDAR_DATA: [
    { mes: 'Mayo', dia: 'Viernes', fecha: '1', manada: '', tropa: 'Campamento Tiamba', comunidad: 'Campamento (Paracho o Patzingo)', clan: '', dirigentes: '', obs: '' },
    { mes: 'Mayo', dia: 'Sábado', fecha: '2', manada: 'Local', tropa: 'Campamento Tiamba', comunidad: 'Campamento (Paracho o Patzingo)', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Mayo', dia: 'Sábado', fecha: '9', manada: 'Local', tropa: 'Local', comunidad: 'Local', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Mayo', dia: 'Sábado', fecha: '16', manada: 'Excursión Presa Caltzoncin', tropa: 'Actividad Económica, centro', comunidad: 'Local', clan: 'Salida a los Filtros de Morelia', dirigentes: '', obs: '' },
    { mes: 'Mayo', dia: 'Sábado', fecha: '23', manada: 'Local', tropa: 'Local', comunidad: 'Desfile Nacional Scout CDMX', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Mayo', dia: 'Domingo', fecha: '24', manada: '', tropa: 'Balseada San Juan', comunidad: 'Paseo en CDMX', clan: '', dirigentes: '', obs: '' },
    { mes: 'Mayo', dia: 'Jueves', fecha: '28', manada: '', tropa: '', comunidad: '', clan: '', dirigentes: 'Consejo de Grupo (virtual)', obs: '' },
    { mes: 'Mayo', dia: 'Sábado', fecha: '30', manada: 'Local', tropa: 'Local', comunidad: 'Local', clan: 'Campamento Patzingo', dirigentes: '', obs: '' },
    { mes: 'Mayo', dia: 'Domingo', fecha: '31', manada: 'Servicio Maraton 21K', tropa: 'Servicio Maraton 21K', comunidad: 'Servicio Maraton 21K', clan: 'Campamento Patzingo', dirigentes: 'Servicio Maraton 21K', obs: '' },

    { mes: 'Junio', dia: 'Sábado', fecha: '6', manada: 'Local', tropa: 'Local, junta de padres', comunidad: 'Local, junta de padres', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Junio', dia: 'Sábado', fecha: '13', manada: 'Campamento', tropa: 'Local', comunidad: 'Actividad económica, preparación bolis', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Junio', dia: 'Domingo', fecha: '14', manada: 'Campamento', tropa: '', comunidad: '', clan: '', dirigentes: '', obs: '' },
    { mes: 'Junio', dia: 'Sábado', fecha: '20', manada: 'Local', tropa: 'Local', comunidad: 'Rally de ciudad con clan', clan: 'Rally de ciudad con comunidad', dirigentes: '', obs: '' },
    { mes: 'Junio', dia: 'Domingo', fecha: '21', manada: 'Servicio de Aztecavo', tropa: 'Servicio de Aztecavo', comunidad: 'Servicio de Aztecavo', clan: 'Servicio de Aztecavo', dirigentes: 'Servicio de Aztecavo', obs: '' },
    { mes: 'Junio', dia: 'Sábado', fecha: '27', manada: 'Local', tropa: 'Local', comunidad: 'Parque Nacional', clan: 'Parque Nacional', dirigentes: 'Consejo de grupo 19:00', obs: '' },
    { mes: 'Junio', dia: 'Domingo', fecha: '28', manada: '', tropa: 'Villa Paraiso, con el gpo 4', comunidad: '', clan: '', dirigentes: '', obs: '' },

    { mes: 'Julio', dia: 'Sábado', fecha: '4', manada: 'Actividad Económica', tropa: 'Actividad económica, centro', comunidad: 'PSC Actividad con Clan', clan: 'PSC Actividad con Comunidad', dirigentes: '', obs: '' },
    { mes: 'Julio', dia: 'Viernes', fecha: '10', manada: '', tropa: '', comunidad: '', clan: '', dirigentes: 'Café scout', obs: '' },
    { mes: 'Julio', dia: 'Sábado', fecha: '11', manada: 'Local', tropa: 'Local', comunidad: 'Local', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Julio', dia: 'Sábado', fecha: '18', manada: 'Local', tropa: 'Local', comunidad: 'Local', clan: 'Local', dirigentes: 'Capacitación PJOS, 19:00h', obs: '' },
    { mes: 'Julio', dia: 'Sábado', fecha: '25', manada: 'Campamento de Grupo', tropa: 'Campamento de Grupo', comunidad: 'Campamento de Grupo', clan: 'Campamento de Grupo', dirigentes: 'Campamento de Grupo', obs: '' },
    { mes: 'Julio', dia: 'Domingo', fecha: '26', manada: 'Reforestación', tropa: 'Reforestación', comunidad: 'Reforestación', clan: 'Reforestación', dirigentes: 'Reforestación', obs: '' },

    { mes: 'Agosto', dia: 'Sábado', fecha: '1', manada: 'Local', tropa: 'Local', comunidad: 'Local', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Agosto', dia: 'Domingo', fecha: '2', manada: '', tropa: '', comunidad: '', clan: '', dirigentes: 'Consejo de grupo, 9:00h', obs: '' },
    { mes: 'Agosto', dia: 'Sábado', fecha: '8', manada: 'Local', tropa: 'Cine', comunidad: 'Local', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Agosto', dia: 'Sábado', fecha: '15', manada: 'Propuesta actividad grupal', tropa: 'Local', comunidad: 'Local', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Agosto', dia: 'Domingo', fecha: '16', manada: 'Reforestación COFOM', tropa: 'Reforestación COFOM', comunidad: 'Reforestación COFOM', clan: 'Reforestación COFOM', dirigentes: 'Reforestación COFOM', obs: '' },
    { mes: 'Agosto', dia: 'Martes', fecha: '18', manada: '', tropa: '', comunidad: '', clan: '', dirigentes: 'Sesión informativa CIM', obs: '' },
    { mes: 'Agosto', dia: 'Sábado', fecha: '22', manada: 'Km de peso', tropa: 'Km de peso', comunidad: 'Km de peso', clan: 'Km de peso', dirigentes: '', obs: '' },
    { mes: 'Agosto', dia: 'Domingo', fecha: '23', manada: '', tropa: '', comunidad: '', clan: '', dirigentes: 'Consejo de grupo, 16:00', obs: '' },
    { mes: 'Agosto', dia: 'Sábado', fecha: '29', manada: 'Suspensión', tropa: 'Suspensión', comunidad: 'Suspensión', clan: 'Suspensión', dirigentes: 'CIM, ciudad', obs: '' },
    { mes: 'Agosto', dia: 'Domingo', fecha: '30', manada: '', tropa: '', comunidad: '', clan: '', dirigentes: 'CIM, ciudad', obs: '' },

    { mes: 'Septiembre', dia: 'Sábado', fecha: '5', manada: 'Local', tropa: 'Local', comunidad: 'Local', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Septiembre', dia: 'Domingo', fecha: '6', manada: 'Carrera Cruz Roja', tropa: 'Carrera Cruz Roja', comunidad: 'Carrera Cruz Roja', clan: 'Carrera Cruz Roja', dirigentes: 'Carrera Cruz Roja', obs: 'Fuego de la independencia' },
    { mes: 'Septiembre', dia: 'Sábado', fecha: '12', manada: 'Traslado del fuego al local', tropa: 'Traslado del fuego al local', comunidad: 'Traslado del fuego al local', clan: 'Traslado del fuego al local', dirigentes: 'Junta de padres, evaluación de JG', obs: '' },
    { mes: 'Septiembre', dia: 'Domingo', fecha: '13', manada: 'Convivencia Guerreros', tropa: 'Convivencia Guerreros', comunidad: 'Convivencia Guerreros', clan: 'Convivencia Guerreros', dirigentes: 'Convivencia Guerreros', obs: '' },
    { mes: 'Septiembre', dia: 'Sábado', fecha: '19', manada: 'Local', tropa: 'Servicio Asilo', comunidad: 'Jicalan cerro', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Septiembre', dia: 'Domingo', fecha: '20', manada: '', tropa: '', comunidad: '', clan: '', dirigentes: 'Consejo de grupo', obs: '' },
    { mes: 'Septiembre', dia: 'Sábado', fecha: '26', manada: 'Suspensión', tropa: 'Suspensión', comunidad: 'Suspensión', clan: 'Suspensión', dirigentes: 'CIM, ciudad', obs: '' },
    { mes: 'Septiembre', dia: 'Domingo', fecha: '27', manada: '', tropa: '', comunidad: '', clan: '', dirigentes: 'CIM, ciudad', obs: '' },

    { mes: 'Octubre', dia: 'Sábado', fecha: '3', manada: 'Día de la manada (4)', tropa: 'Local', comunidad: 'Local', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Octubre', dia: 'Sábado', fecha: '10', manada: 'Local', tropa: 'Local', comunidad: 'Local', clan: 'Día del rover (12)', dirigentes: '', obs: '' },
    { mes: 'Octubre', dia: 'Sábado', fecha: '17', manada: 'Local', tropa: 'Local', comunidad: 'Local', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Octubre', dia: 'Sábado', fecha: '24', manada: 'Suspensión', tropa: 'Suspensión', comunidad: 'Suspensión', clan: 'Suspensión', dirigentes: 'CIM, campamento', obs: '' },
    { mes: 'Octubre', dia: 'Domingo', fecha: '25', manada: '', tropa: '', comunidad: '', clan: '', dirigentes: 'CIM, campamento', obs: '' },
    { mes: 'Octubre', dia: 'Sábado', fecha: '31', manada: 'Local', tropa: 'Local', comunidad: 'Local', clan: 'Local', dirigentes: '', obs: '' },

    { mes: 'Noviembre', dia: 'Sábado', fecha: '7', manada: 'Local', tropa: 'Local', comunidad: 'Local', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Noviembre', dia: 'Sábado', fecha: '14', manada: 'EEAS, Puebla', tropa: 'EEAS, Puebla', comunidad: 'EEAS, Puebla', clan: 'EEAS, Puebla', dirigentes: '', obs: '14 al 16 de Noviembre' },
    { mes: 'Noviembre', dia: 'Sábado', fecha: '21', manada: 'Local', tropa: 'Local', comunidad: 'Local', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Noviembre', dia: 'Sábado', fecha: '28', manada: 'Local', tropa: 'Local', comunidad: 'Local', clan: 'Local', dirigentes: '', obs: '' },

    { mes: 'Diciembre', dia: 'Sábado', fecha: '5', manada: 'Local', tropa: 'Local', comunidad: 'Local', clan: 'Local', dirigentes: '', obs: '' },
    { mes: 'Diciembre', dia: 'Sábado', fecha: '12', manada: 'Posada y asamblea', tropa: 'Posada y asamblea', comunidad: 'Posada y asamblea', clan: 'Posada y asamblea', dirigentes: 'Posada y asamblea', obs: '' },
    { mes: 'Diciembre', dia: 'Sábado', fecha: '19', manada: 'Suspensión', tropa: 'Suspensión', comunidad: 'Suspensión', clan: 'Suspensión', dirigentes: '', obs: 'Vacaciones fin de año' },
    { mes: 'Diciembre', dia: 'Sábado', fecha: '26', manada: 'Suspensión', tropa: 'Suspensión', comunidad: 'Suspensión', clan: 'Suspensión', dirigentes: '', obs: 'Vacaciones fin de año' }
  ]
};
