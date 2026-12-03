/** Pedidos vencidos: pedidos sin pagar ni anular que quedaron abiertos de un día anterior */

/** Colombia no tiene horario de verano: siempre UTC-5 */
const ZONA_HORARIA = 'America/Bogota';
const DESFASE_COLOMBIA = '-05:00';

/** Motivo que queda guardado cuando el sistema anula un pedido vencido */
export const MOTIVO_CIERRE_AUTOMATICO =
  'Cierre automático: el pedido quedó abierto de un día anterior sin cobrarse ni anularse';

/** Hora por defecto (Colombia) desde la que se anulan los pedidos vencidos */
export const HORA_CIERRE_POR_DEFECTO = 12;

/** Cada cuánto se revisan los pedidos vencidos (15 minutos) */
export const INTERVALO_CIERRE_MS = 15 * 60 * 1000;

/** Fecha AAAA-MM-DD de un instante en hora de Colombia */
export function fechaColombia(instante: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_HORARIA }).format(instante);
}

/** Hora (0-23) de un instante en hora de Colombia */
export function horaColombia(instante: Date): number {
  const hora = new Intl.DateTimeFormat('en-US', { timeZone: ZONA_HORARIA, hour: 'numeric', hourCycle: 'h23' }).format(instante);
  return Number(hora);
}

/** Inicio del día (00:00 en Colombia) del instante dado */
export function inicioDelDiaColombia(instante: Date): Date {
  return new Date(`${fechaColombia(instante)}T00:00:00${DESFASE_COLOMBIA}`);
}

/** True si el pedido se creó antes de hoy (hora de Colombia) */
export function esDeDiaAnterior(fechaPedido: Date | string, ahora: Date): boolean {
  return new Date(fechaPedido).getTime() < inicioDelDiaColombia(ahora).getTime();
}

/** Hora de cierre configurada en CIERRE_AUTOMATICO_HORA (0-23); si no es válida usa la de por defecto */
export function horaCierreAutomatico(valor: string | undefined = process.env.CIERRE_AUTOMATICO_HORA): number {
  const n = Number(valor);
  return valor !== undefined && valor.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 23
    ? n
    : HORA_CIERRE_POR_DEFECTO;
}

/** True si ya pasó la hora de cierre automático del día */
export function tocaCierreAutomatico(ahora: Date, horaCierre: number = horaCierreAutomatico()): boolean {
  return horaColombia(ahora) >= horaCierre;
}
