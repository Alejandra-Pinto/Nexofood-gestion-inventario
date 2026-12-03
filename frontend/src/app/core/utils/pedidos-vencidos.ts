/** Pedidos vencidos: sin pagar ni anular y creados antes de hoy (hora de Colombia) */

/**
 * Hora en texto, como se dice en Colombia: 0 → "12:00 a. m.", 6 → "6:00 a. m.",
 * 12 → "12:00 m." (mediodía), 15 → "3:00 p. m.".
 */
export function textoHora(hora: number): string {
  if (hora === 12) return '12:00 m.';
  if (hora === 0) return '12:00 a. m.';
  return hora < 12 ? `${hora}:00 a. m.` : `${hora - 12}:00 p. m.`;
}

/** Fecha AAAA-MM-DD de un instante en hora de Colombia */
export function fechaColombia(instante: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(instante);
}

/** True si el pedido se creó en un día anterior al de hoy (hora de Colombia) */
export function esDeDiaAnterior(fechaPedido: string | Date, ahora: Date = new Date()): boolean {
  return fechaColombia(new Date(fechaPedido)) < fechaColombia(ahora);
}
