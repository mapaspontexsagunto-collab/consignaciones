// =====================================================================
// CONFIGURACION COMUN a las dos páginas (gestion.html y tecnicos.html)
// =====================================================================
window.CONFIG = {
  SUPABASE_URL: 'https://oblslokypnbltqkftcra.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_G5NMHO7F37c6WW3IU21GDg_ALC3jPVR',

  // Si las dos páginas están en la misma carpeta se deduce sola.
  URL_TECNICOS: '',

  // Cuenta COMPARTIDA de técnicos (debe existir en Supabase > Authentication > Users).
  // Los técnicos solo escriben su contraseña (el "código de acceso").
  EMAIL_TECNICOS: 'mantenimientosagunto@gmail.com'
};
