/** Pedidos vencidos: sin pagar ni anular y creados antes de hoy (hora de Colombia) */

/** Hora a la que el backend anula los pedidos vencidos (CIERRE_AUTOMATICO_HORA, por defecto 12) */
export const HORA_CIERRE_AUTOMATICO_TEXTO = '12:00 m.';

/** Fecha AAAA-MM-DD de un instante en hora de Colombia */
export function fechaColombia(instante: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(instante);
}

/** True si el pedido se creó en un día anterior al de hoy (hora de Colombia) */
export function esDeDiaAnterior(fechaPedido: string | Date, ahora: Date = new Date()): boolean {
  return fechaColombia(new Date(fechaPedido)) < fechaColombia(ahora);
}
