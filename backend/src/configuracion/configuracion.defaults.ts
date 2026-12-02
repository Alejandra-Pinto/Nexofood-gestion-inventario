/**
 * Valores por defecto de la configuración del negocio.
 * Se usan si la tabla configuracion_negocio todavía no existe en la base de datos
 * (por ejemplo, si aún no se ejecutó database/014_configuracion_negocio.sql),
 * para que el sistema siga funcionando igual que antes (8 mesas).
 */
import type { DataSource, EntityManager } from 'typeorm';

export const MESAS_POR_DEFECTO = 8;
export const MAX_MESAS = 50;

export const CONFIGURACION_POR_DEFECTO = {
  id: 1,
  nombre_negocio: 'Chori Company',
  nit: null as string | null,
  direccion: null as string | null,
  telefono: null as string | null,
  numero_mesas: MESAS_POR_DEFECTO,
};

/**
 * Número de mesas configurado por el Administrador.
 * Si la tabla no existe o algo falla, devuelve 8 (comportamiento original).
 */
export async function numeroMesasConfigurado(db: DataSource | EntityManager): Promise<number> {
  try {
    const filas = await db.query('SELECT numero_mesas FROM configuracion_negocio WHERE id = 1');
    const n = Number(filas?.[0]?.numero_mesas);
    return Number.isInteger(n) && n >= 1 && n <= MAX_MESAS ? n : MESAS_POR_DEFECTO;
  } catch {
    return MESAS_POR_DEFECTO;
  }
}
