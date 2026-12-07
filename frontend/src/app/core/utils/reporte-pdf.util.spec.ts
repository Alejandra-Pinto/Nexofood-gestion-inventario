/**
 * Pruebas: generación de PDFs (HU-6.6)
 * Los PDFs se arman a mano (sin librería), así que se verifica la estructura del archivo:
 * offsets del xref, longitudes de stream, codificación de tildes y escapes.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ReporteProductosMasVendidos,
  ReporteVentas,
  ResumenPeriodo,
} from '../models/reportes.model';
import {
  descargarReporteProductosPdf,
  descargarReporteResumenPdf,
  descargarReporteVentasPdf,
} from './reporte-pdf.util';

let capturados: Blob[] = [];
const urlOriginal = { crear: URL.createObjectURL, revocar: URL.revokeObjectURL, click: HTMLAnchorElement.prototype.click };

beforeEach(() => {
  capturados = [];
  (URL as any).createObjectURL = (b: Blob) => (capturados.push(b), 'blob:prueba');
  (URL as any).revokeObjectURL = () => {};
  HTMLAnchorElement.prototype.click = () => {};
});

afterEach(() => {
  (URL as any).createObjectURL = urlOriginal.crear;
  (URL as any).revokeObjectURL = urlOriginal.revocar;
  HTMLAnchorElement.prototype.click = urlOriginal.click;
});

/** El PDF como cadena "binaria": cada carácter es exactamente un byte */
async function pdfComoBytes(): Promise<{ bytes: Uint8Array; texto: string }> {
  expect(capturados.length).toBe(1);
  const bytes = new Uint8Array(await capturados[0].arrayBuffer());
  let texto = '';
  for (const b of bytes) texto += String.fromCharCode(b);
  return { bytes, texto };
}

const dia = (n: number, ventas: number) => ({
  fecha: `2026-11-${String(n).padStart(2, '0')}`,
  pedidos: ventas,
  ventas,
  total_vendido: ventas * 20000,
  anulados: 0,
});

const resumen = (cambios: Partial<ResumenPeriodo> = {}): ResumenPeriodo => ({
  desde: '2026-11-01',
  hasta: '2026-11-03',
  sin_operaciones: false,
  pedidos: { total: 8, en_curso: 0 },
  ventas: { cantidad: 8, total: 160000, ticket_promedio: 20000 },
  anulados: { cantidad: 0, total: 0 },
  otros_ingresos: { cantidad: 0, total: 0 },
  por_dia: [dia(1, 3), dia(2, 0), dia(3, 5)],
  ...cambios,
});

const productos = (nombres: string[], unidades = [6, 2]): ReporteProductosMasVendidos => ({
  desde: '2026-11-01',
  hasta: '2026-11-30',
  sin_ventas: false,
  total_unidades: unidades.reduce((a, b) => a + b, 0),
  total_recaudado: 96000,
  productos: nombres.map((nombre, i) => ({
    posicion: i + 1,
    id_item: 10 + i,
    nombre,
    unidades_vendidas: unidades[i],
    total_recaudado: unidades[i] * 12000,
  })),
});

const ventas = (): ReporteVentas => ({
  desde: '2026-11-01',
  hasta: '2026-11-30',
  sin_ventas: false,
  resumen: { ventas: 2, total_vendido: 54000, ticket_promedio: 27000 },
  por_medio_pago: [
    { medio_pago: 'EFECTIVO', ventas: 1, total: 18000 },
    { medio_pago: 'NEQUI', ventas: 1, total: 12000 },
    { medio_pago: 'TARJETA', ventas: 1, total: 12000 },
    { medio_pago: 'TRANSFERENCIA', ventas: 1, total: 12000 },
  ],
  ventas: [
    { id_pedido: 3, fecha_hora: '2026-11-04T20:00:00.000Z', numero_mesa: 4, mesero: 'María', medio_pago: 'EFECTIVO', total: 36000 },
    { id_pedido: 2, fecha_hora: '2026-11-04T18:00:00.000Z', numero_mesa: null, mesero: 'José', medio_pago: 'NEQUI', total: 18000 },
  ],
});

describe('reporte-pdf.util · estructura del archivo', () => {
  async function generar() {
    expect(descargarReporteProductosPdf(productos(['Choripán Clásico', 'Café ñandú']))).toBe(true);
    return pdfComoBytes();
  }

  it('es un PDF bien formado y declara WinAnsiEncoding en ambas fuentes', async () => {
    const { texto } = await generar();
    expect(texto.startsWith('%PDF-1.4')).toBe(true);
    expect(texto.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(texto.match(/\/Encoding \/WinAnsiEncoding/g)?.length).toBe(2);
  });

  it('cada offset del xref apunta exactamente al inicio de su objeto (los bytes cuentan, no los caracteres)', async () => {
    const { texto } = await generar();
    const startxref = Number(/startxref\n(\d+)\n%%EOF/.exec(texto)![1]);
    expect(texto.slice(startxref, startxref + 4)).toBe('xref');

    const entradas = [...texto.slice(startxref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    expect(entradas.length).toBeGreaterThan(4);
    entradas.forEach((offset, i) => {
      expect(texto.slice(offset, offset + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`);
    });
  });

  it('el /Length de cada stream coincide con sus bytes reales (también con tildes)', async () => {
    const { texto } = await generar();
    const streams = [...texto.matchAll(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/g)];
    expect(streams.length).toBeGreaterThan(0);
    for (const [, largo, contenido] of streams) expect(contenido.length).toBe(Number(largo));
  });

  it('no incluye secuencias UTF-8 de 2 bytes: las tildes son un solo byte Windows-1252', async () => {
    const { bytes, texto } = await generar();
    expect(texto).toContain('Choripán Clásico'); // á = 0xE1
    expect(texto).toContain('Café ñandú'); // é = 0xE9, ñ = 0xF1, ú = 0xFA
    for (let i = 0; i < bytes.length - 1; i++) {
      // 0xC3 seguido de 0x80–0xBF sería una tilde en UTF-8 (lo que mostraba "Ã¡" en el visor)
      expect(bytes[i] === 0xc3 && bytes[i + 1] >= 0x80 && bytes[i + 1] <= 0xbf).toBe(false);
    }
  });
});

describe('reporte-pdf.util · codificación del texto', () => {
  it('tipografía habitual en nombres: "—" y "·" se mapean a Windows-1252', async () => {
    descargarReporteProductosPdf(productos(['Arepa — Grande · Queso']));
    const { texto } = await pdfComoBytes();
    expect(texto).toContain('Arepa \x97 Grande \xB7 Queso'); // 0x97 = raya larga, 0xB7 = punto medio
  });

  it('un carácter inexistente en Windows-1252 (emoji, CJK) se sustituye por "?" sin romper el PDF', async () => {
    descargarReporteProductosPdf(productos(['Pizza 🍕 日本']));
    const { texto } = await pdfComoBytes();
    expect(texto).toContain('Pizza ? ??');
    expect(/startxref\n\d+\n%%EOF/.test(texto)).toBe(true);
  });

  it('los espacios especiales (p. ej. U+202F que devuelve toLocaleString) pasan a espacio normal', async () => {
    descargarReporteProductosPdf(productos(['Combo\u202Fgrande\u00A0XL']), 'a\u2009b');
    const { texto } = await pdfComoBytes();
    expect(texto).toContain('Combo grande\xA0XL'); // U+00A0 sí existe en Windows-1252
    expect(texto).toContain('Período: a b');
  });

  it('un acento descompuesto (e + ´, típico de macOS) se normaliza a un solo carácter', async () => {
    descargarReporteProductosPdf(productos(['Cafe\u0301']));
    const { texto } = await pdfComoBytes();
    expect(texto).toContain('Café');
  });

  it('paréntesis y barras invertidas se escapan y el literal sigue balanceado', async () => {
    descargarReporteProductosPdf(productos(['Combo (grande) \\ especial']));
    const { texto } = await pdfComoBytes();
    expect(texto).toContain('(Combo \\(grande\\) \\\\ especial)');
  });
});

describe('reporte-pdf.util · contenido', () => {
  it('Resumen: incluye ticket promedio y el gráfico "Ventas por día" con una barra por día con venta', async () => {
    expect(descargarReporteResumenPdf(resumen(), '2026-11-01 al 2026-11-03')).toBe(true);
    const { texto } = await pdfComoBytes();

    expect(texto).toContain('Ticket Promedio: $20.000');
    expect(texto).toContain('VENTAS POR DÍA');
    // barras: 2 días con venta (el día 2 está en cero y no dibuja barra pero conserva su hueco)
    const barras = [...texto.matchAll(/^[\d.]+ 592 [\d.]+ [\d.]+ re f$/gm)];
    expect(barras.length).toBe(2);
  });

  it('Resumen: la barra del día de mayor venta alcanza el alto máximo y las demás son proporcionales', async () => {
    descargarReporteResumenPdf(resumen());
    const { texto } = await pdfComoBytes();
    const altos = [...texto.matchAll(/^[\d.]+ 592 [\d.]+ ([\d.]+) re f$/gm)].map((m) => Number(m[1]));
    expect(altos).toEqual([26.4, 44]); // 3/5 · 44 y 5/5 · 44
  });

  it('Resumen sin ventas: no dibuja gráfico (evita un bloque vacío)', async () => {
    descargarReporteResumenPdf(
      resumen({ ventas: { cantidad: 0, total: 0, ticket_promedio: 0 }, por_dia: [dia(1, 0), dia(2, 0)] }),
    );
    const { texto } = await pdfComoBytes();
    expect(texto).not.toContain('VENTAS POR DÍA');
  });

  it('Resumen sin operaciones: no genera archivo', () => {
    expect(descargarReporteResumenPdf(resumen({ sin_operaciones: true }))).toBe(false);
    expect(capturados.length).toBe(0);
  });

  it('Ventas: incluye el ticket promedio y la línea de medios de pago completa (sin cortar)', async () => {
    expect(descargarReporteVentasPdf(ventas())).toBe(true);
    const { texto } = await pdfComoBytes();
    expect(texto).toContain('Ticket Promedio: $27.000');
    expect(texto).toContain('Transferencia: $12.000 \\(1\\)'); // los paréntesis van escapados en el literal PDF
    expect(texto).not.toContain('...');
  });

  it('Productos: muestra el porcentaje de participación de cada producto', async () => {
    descargarReporteProductosPdf(productos(['Choripán', 'Gaseosa'], [6, 2]));
    const { texto } = await pdfComoBytes();
    expect(texto).toContain('(75%)');
    expect(texto).toContain('(25%)');
    expect(texto).toContain('PARTICIPACI\xD3N'); // Ó = 0xD3
  });

  it('Productos: con total de unidades en 0 no divide por cero', async () => {
    descargarReporteProductosPdf({ ...productos(['Choripán'], [0]), total_unidades: 0 });
    const { texto } = await pdfComoBytes();
    expect(texto).toContain('(0%)');
    expect(texto).not.toMatch(/NaN|Infinity/);
  });

  it('Productos: con muchos registros pagina y el pie numera "Página N de M"', async () => {
    const nombres = Array.from({ length: 80 }, (_, i) => `Producto ${i + 1}`);
    descargarReporteProductosPdf(productos(nombres, nombres.map(() => 1)));
    const { texto } = await pdfComoBytes();
    expect(texto).toContain('P\xE1gina 1 de 2');
    expect(texto).toContain('P\xE1gina 2 de 2');
  });
});
