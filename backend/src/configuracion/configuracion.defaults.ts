/**
 * Valores por defecto de la configuración del negocio.
 * Se usan si la tabla configuracion_negocio todavía no existe en la base de datos
 * (por ejemplo, si aún no se ejecutó database/014_configuracion_negocio.sql),
 * para que el sistema siga funcionando igual que antes (8 mesas).
 */
import type { DataSource, EntityManager } from 'typeorm';
import { horaCierreAutomatico } from '../orders/pedidos-vencidos';

export const MESAS_POR_DEFECTO = 8;
export const MAX_MESAS = 50;

export const CONFIGURACION_POR_DEFECTO = {
  id: 1,
  nombre_negocio: 'Chori Company',
  nit: null as string | null,
  direccion: null as string | null,
  telefono: null as string | null,
  numero_mesas: MESAS_POR_DEFECTO,
  /** Hora del cierre automático (0-23). null = desactivado */
  hora_cierre_automatico: 12 as number | null,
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

/**
 * Hora (0-23, hora de Colombia) desde la que se anulan los pedidos vencidos.
 *  - La define el Administrador en Configuración (columna hora_cierre_automatico).
 *  - null = el Administrador desactivó el cierre automático.
 *  - Si la columna o la tabla aún no existen (falta el script 015), se usa
 *    CIERRE_AUTOMATICO_HORA o, si no está, las 12 m.
 */
export async function horaCierreConfigurada(db: DataSource | EntityManager): Promise<number | null> {
  try {
    const filas = await db.query('SELECT hora_cierre_automatico FROM configuracion_negocio WHERE id = 1');
    if (!filas?.length) return horaCierreAutomatico();
    const valor = filas[0].hora_cierre_automatico;
    if (valor === null) return null;
    const n = Number(valor);
    return Number.isInteger(n) && n >= 0 && n <= 23 ? n : horaCierreAutomatico();
  } catch {
    return horaCierreAutomatico();
  }
}
