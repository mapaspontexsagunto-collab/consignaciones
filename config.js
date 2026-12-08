// =====================================================================
// CONFIGURACION COMUN a las dos páginas (gestion.html y tecnicos.html)
// Se edita una sola vez. Déjalo vacío para usar el MODO DEMO.
// =====================================================================
window.CONFIG = {
  // Supabase > Project Settings > API
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',

  // Dirección pública de la app de TÉCNICOS (la que llevan los QR), p. ej.
  // 'https://tuusuario.github.io/consignaciones/tecnicos.html'
  // Si aloja las dos páginas en la misma carpeta se deduce sola y puedes dejarlo vacío.
  URL_TECNICOS: '',

  // Correo de la cuenta COMPARTIDA de técnicos (ver schema.sql). Con esto los técnicos
  // solo escriben el código de acceso (la contraseña de esa cuenta).
  EMAIL_TECNICOS: ''
};
