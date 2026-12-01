/**
 * Componente: GraficoVentasDia
 * ------------------------------------------------------------------
 * Gráfico de barras del total vendido por día (CSS puro, sin librerías).
 * - Escala con guías horizontales (0, mitad y techo "redondo").
 * - Un solo color; el día de mayor venta se resalta y se explica en la leyenda.
 * - El detalle del día se lee en una línea fija: al pasar el cursor o tocar una
 *   barra muestra ese día; sin selección muestra el día destacado.
 * Es decorativo para lectores de pantalla: los mismos datos están en la
 * tabla "Detalle por día" de la pantalla que lo usa.
 */
import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';

export interface DiaGrafico {
  fecha: string; // AAAA-MM-DD
  total_vendido: number;
  ventas: number;
}

/** Máximo de etiquetas de día en el eje: con períodos largos se muestra una cada N días */
const MAX_ETIQUETAS = 16;

/** Primer número "redondo" (1, 2, 2,5, 5, 10 × 10ⁿ) que no es menor que n */
export function techoRedondo(n: number): number {
  if (n <= 0) return 0;
  const base = 10 ** Math.floor(Math.log10(n));
  const f = n / base;
  return base * (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10);
}

/** Pesos en formato corto para el eje: $0, $500, $50 mil, $1,5 M */
export function pesosCortos(n: number): string {
  const num = (v: number, dec: number) => v.toLocaleString('es-CO', { maximumFractionDigits: dec });
  if (n >= 1_000_000) return `$${num(n / 1_000_000, 1)} M`;
  if (n >= 1_000) return `$${num(n / 1_000, 1)} mil`;
  return `$${num(n, 0)}`;
}

@Component({
  selector: 'app-grafico-ventas-dia',
  imports: [CurrencyPipe, DatePipe],
  templateUrl: './grafico-ventas-dia.html',
  styleUrl: './grafico-ventas-dia.scss',
})
export class GraficoVentasDia {
  readonly dias = input.required<DiaGrafico[]>();
  /** Fecha del día destacado (el de mayor venta) */
  readonly destacada = input<string | null>(null);

  /** Día elegido con el cursor o con el dedo (null = se muestra el destacado) */
  protected readonly elegida = signal<string | null>(null);

  protected readonly maximo = computed(() => Math.max(0, ...this.dias().map((d) => d.total_vendido)));
  /** Altura del 100 % del gráfico: el máximo redondeado hacia arriba */
  protected readonly techo = computed(() => techoRedondo(this.maximo()));

  protected readonly guias = computed(() => {
    const t = this.techo();
    if (t === 0) return [];
    return [1, 0.5, 0].map((p) => ({ pos: p * 100, texto: pesosCortos(t * p) }));
  });

  /** Mes del período para el subtítulo: "noviembre 2026" o "01/11 al 15/12" si cruza meses */
  protected readonly periodo = computed(() => {
    const d = this.dias();
    if (d.length === 0) return null;
    const primero = d[0].fecha;
    const ultimo = d[d.length - 1].fecha;
    return primero.slice(0, 7) === ultimo.slice(0, 7)
      ? { mes: primero + 'T12:00:00' }
      : { desde: primero + 'T12:00:00', hasta: ultimo + 'T12:00:00' };
  });

  protected readonly barras = computed(() => {
    const dias = this.dias();
    const techo = this.techo();
    const paso = Math.max(1, Math.ceil(dias.length / MAX_ETIQUETAS));
    return dias.map((d, i) => ({
      fecha: d.fecha,
      dia: d.fecha.slice(8),
      total: d.total_vendido,
      ventas: d.ventas,
      // un día con venta nunca queda en 0 % de alto: se vería como si no hubiese habido nada
      alto: d.total_vendido > 0 && techo > 0 ? Math.max(4, (d.total_vendido / techo) * 100) : 0,
      etiqueta: i % paso === 0 || i === dias.length - 1,
    }));
  });

  /** Día que se describe en la línea de detalle */
  protected readonly activa = computed(() => {
    const fecha = this.elegida() ?? this.destacada();
    return this.barras().find((b) => b.fecha === fecha) ?? null;
  });

  protected elegir(fecha: string | null): void {
    this.elegida.set(fecha);
  }
}
