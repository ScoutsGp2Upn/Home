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

  // Dirección (Web app /exec) del 5.º script, el del GRUPO (Inventario y Finanzas, solo administradores). Se despliega con admin.me.gp2.uruapan@gmail.com; ver backend/CodeGrupo.gs
  GRUPO_URL: 'https://script.google.com/macros/s/AKfycbwJBCx7_INqLNlLwN7aU1N5X_pgcn9nbUprEgBwAq2ESh4_RrA0qeaa-HFDAyuArzYQ/exec',

  // Fallback opcional si se usa un backend único centralizado
  API_URL: '',

  // Valores que se rellenan automáticamente en los formatos
  GRUPO: 'Grupo 2 Paricutín',
  PROVINCIA: 'Michoacán',

  // Usuarios de PRUEBA (solo se usan si no hay API_URL configurada). Bórralos al publicar.
  DEMO_USERS: []
};
