import { esDeDiaAnterior, fechaColombia, textoHora } from './pedidos-vencidos';

describe('pedidos vencidos', () => {
  // 20/11/2026 9:00 a. m. en Colombia
  const ahora = new Date('2026-11-20T14:00:00Z');

  it('usa la fecha de Colombia, no la UTC', () => {
    expect(fechaColombia(new Date('2026-11-20T02:00:00Z'))).toBe('2026-11-19');
  });

  it('marca los pedidos de días anteriores y no los de hoy', () => {
    expect(esDeDiaAnterior('2026-11-20T03:30:00Z', ahora)).toBe(true); // 19/11 10:30 p. m.
    expect(esDeDiaAnterior('2026-11-18T18:00:00Z', ahora)).toBe(true);
    expect(esDeDiaAnterior('2026-11-20T05:00:00Z', ahora)).toBe(false); // 20/11 00:00
    expect(esDeDiaAnterior('2026-11-20T13:00:00Z', ahora)).toBe(false); // 20/11 8:00 a. m.
  });

  it('escribe la hora como se dice en Colombia', () => {
    expect(textoHora(12)).toBe('12:00 m.');
    expect(textoHora(0)).toBe('12:00 a. m.');
    expect(textoHora(6)).toBe('6:00 a. m.');
    expect(textoHora(15)).toBe('3:00 p. m.');
  });
});
