/**
 * Mensajes de error compartidos de cara al usuario.
 * ------------------------------------------------------------------
 * Un solo lugar para los textos de red y de sesión: ninguna pantalla debe
 * mostrar términos técnicos (backend, CORS, servidor corriendo, etc.).
 */
import { HttpErrorResponse } from '@angular/common/http';

export const MSJ_SIN_CONEXION =
  'No se pudo conectar con el servidor. Revise su conexión a internet e intente de nuevo.';
export const MSJ_ERROR_SERVIDOR =
  'El servidor tuvo un problema al procesar la solicitud. Intente de nuevo en unos minutos.';
export const MSJ_SESION_EXPIRADA = 'Sesión expirada. Vuelva a iniciar sesión.';
export const MSJ_RESPUESTA_LENTA =
  'El servidor está tardando más de lo normal en responder. Un momento, por favor…';

/**
 * Texto de error que envía la API (NestJS devuelve `message` como string o como lista).
 * Devuelve undefined si la respuesta no trae un mensaje utilizable.
 */
export function textoDelServidor(e: HttpErrorResponse): string | undefined {
  const m = e.error?.message;
  const texto = Array.isArray(m) ? m.join('. ') : m;
  return typeof texto === 'string' && texto.trim() ? texto : undefined;
}
