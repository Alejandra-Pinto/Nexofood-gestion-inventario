import {
  esDeDiaAnterior,
  fechaColombia,
  horaCierreAutomatico,
  horaColombia,
  inicioDelDiaColombia,
  tocaCierreAutomatico,
} from './pedidos-vencidos';

describe('pedidos vencidos', () => {
  // 20/11/2026 9:00 a. m. en Colombia = 14:00 UTC
  const ahora = new Date('2026-11-20T14:00:00Z');

  it('calcula la fecha y la hora en Colombia', () => {
    expect(fechaColombia(ahora)).toBe('2026-11-20');
    expect(horaColombia(ahora)).toBe(9);
    // 20/11 a las 2:00 UTC todavía es 19/11 a las 9:00 p. m. en Colombia
    expect(fechaColombia(new Date('2026-11-20T02:00:00Z'))).toBe('2026-11-19');
  });

  it('el día empieza a las 00:00 de Colombia (05:00 UTC)', () => {
    expect(inicioDelDiaColombia(ahora).toISOString()).toBe('2026-11-20T05:00:00.000Z');
  });

  it('un pedido de anoche es de un día anterior; uno de esta mañana no', () => {
    expect(esDeDiaAnterior('2026-11-20T03:30:00Z', ahora)).toBe(true); // 19/11 10:30 p. m.
    expect(esDeDiaAnterior('2026-11-20T05:00:00Z', ahora)).toBe(false); // 20/11 00:00
    expect(esDeDiaAnterior('2026-11-20T13:00:00Z', ahora)).toBe(false); // 20/11 8:00 a. m.
  });

  it('lee la hora de cierre de la variable de entorno o usa las 12', () => {
    expect(horaCierreAutomatico(undefined)).toBe(12);
    expect(horaCierreAutomatico('')).toBe(12);
    expect(horaCierreAutomatico('abc')).toBe(12);
    expect(horaCierreAutomatico('24')).toBe(12);
    expect(horaCierreAutomatico('15')).toBe(15);
    expect(horaCierreAutomatico('0')).toBe(0);
  });

  it('solo toca el cierre automático desde la hora configurada', () => {
    expect(tocaCierreAutomatico(ahora, 12)).toBe(false); // 9 a. m.
    expect(tocaCierreAutomatico(new Date('2026-11-20T17:00:00Z'), 12)).toBe(true); // 12 m.
    expect(tocaCierreAutomatico(ahora, 6)).toBe(true);
  });
});
