import { ComponentRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { DiaGrafico, GraficoVentasDia, pesosCortos, techoRedondo } from './grafico-ventas-dia';

const dia = (n: number, total: number, ventas = total > 0 ? 1 : 0): DiaGrafico => ({
  fecha: `2026-11-${String(n).padStart(2, '0')}`,
  total_vendido: total,
  ventas,
});

describe('GraficoVentasDia', () => {
  function crear(dias: DiaGrafico[], destacada: string | null = null) {
    const fixture = TestBed.createComponent(GraficoVentasDia);
    const ref: ComponentRef<GraficoVentasDia> = fixture.componentRef;
    ref.setInput('dias', dias);
    ref.setInput('destacada', destacada);
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    return {
      html,
      barras: Array.from(html.querySelectorAll<HTMLElement>('li.dia')),
      altos: Array.from(html.querySelectorAll<HTMLElement>('.relleno')).map((e) => e.style.height),
      etiquetas: Array.from(html.querySelectorAll('.etiqueta')).map((e) => e.textContent?.trim()),
    };
  }

  it('dibuja una barra por día, incluidos los días en cero', () => {
    const { barras, altos } = crear([dia(1, 100000), dia(2, 0), dia(3, 50000)]);
    expect(barras.length).toBe(3);
    expect(altos).toEqual(['100%', '0%', '50%']);
  });

  it('un día con venta mínima no desaparece (alto mínimo 4 %)', () => {
    const { altos } = crear([dia(1, 1_000_000), dia(2, 10)]);
    expect(altos[1]).toBe('4%');
  });

  it('sin ventas en todo el período no divide por cero', () => {
    const { altos } = crear([dia(1, 0), dia(2, 0)]);
    expect(altos).toEqual(['0%', '0%']);
  });

  it('destaca solo el día indicado', () => {
    const { barras } = crear([dia(1, 10), dia(2, 90), dia(3, 30)], '2026-11-02');
    expect(barras.map((b) => b.classList.contains('mayor'))).toEqual([false, true, false]);
  });

  it('la escala usa un techo redondo y rotula 0, la mitad y el techo', () => {
    const { html, altos } = crear([dia(1, 20000), dia(2, 86000)]);
    const guias = Array.from(html.querySelectorAll('.eje li')).map((e) => e.textContent?.replace(/\s/g, ' ').trim());
    expect(guias).toEqual(['$100 mil', '$50 mil', '$0']);
    expect(altos).toEqual(['20%', '86%']);
  });

  it('techoRedondo y pesosCortos', () => {
    expect([0, 1, 86000, 120000, 230000, 1_300_000].map(techoRedondo)).toEqual([0, 1, 100000, 200000, 250000, 2_000_000]);
    expect(pesosCortos(0)).toBe('$0');
    expect(pesosCortos(500)).toBe('$500');
    expect(pesosCortos(50000)).toBe('$50 mil');
    expect(pesosCortos(1_500_000).replace(/\s/g, ' ')).toBe('$1,5 M');
  });

  it('sin ventas no dibuja guías', () => {
    expect(crear([dia(1, 0)]).html.querySelectorAll('.eje li').length).toBe(0);
  });

  it('explica el destacado con leyenda y lo describe en la línea de detalle', () => {
    const { html } = crear([dia(1, 10000), dia(2, 90000, 3)], '2026-11-02');
    expect(html.querySelector('.leyenda')?.textContent).toContain('Día de mayor venta');
    const detalle = html.querySelector('[data-testid="detalle-dia"]')!.textContent!;
    expect(detalle).toContain('02/11');
    expect(detalle.replace(/\D/g, '')).toContain('90000');
    expect(detalle).toContain('3 ventas');
  });

  it('al elegir una barra el detalle pasa a ese día y al salir vuelve al destacado', () => {
    const fixture = TestBed.createComponent(GraficoVentasDia);
    fixture.componentRef.setInput('dias', [dia(1, 10000, 1), dia(2, 90000, 3), dia(3, 0)]);
    fixture.componentRef.setInput('destacada', '2026-11-02');
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    const barras = html.querySelectorAll<HTMLElement>('li.dia');
    const detalle = () => html.querySelector('[data-testid="detalle-dia"]')!.textContent!;

    barras[2].dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();
    expect(detalle()).toContain('03/11');
    expect(detalle()).toContain('Sin ventas');

    barras[0].click();
    fixture.detectChanges();
    expect(detalle()).toContain('01/11');
    expect(detalle()).toContain('1 venta');
    expect(detalle()).not.toContain('1 ventas');

    html.querySelector('ul.barras')!.dispatchEvent(new Event('mouseleave'));
    fixture.detectChanges();
    expect(detalle()).toContain('02/11');
  });

  it('el subtítulo muestra el mes, o el rango si el período cruza meses', () => {
    expect(crear([dia(1, 5), dia(2, 5)]).html.querySelector('.periodo')?.textContent).toMatch(/2026/);
    const cruza = crear([{ fecha: '2026-10-30', total_vendido: 5, ventas: 1 }, dia(1, 5)]);
    expect(cruza.html.querySelector('.periodo')?.textContent?.trim()).toBe('30/10 al 01/11');
  });

  it('con pocos días rotula todos; con un mes completo, no más de ~16 etiquetas y siempre el último día', () => {
    const corto = crear([dia(1, 5), dia(2, 6), dia(3, 7)]);
    expect(corto.etiquetas).toEqual(['01', '02', '03']);

    const mes = crear(Array.from({ length: 30 }, (_, i) => dia(i + 1, 1000)));
    const visibles = mes.etiquetas.filter(Boolean);
    expect(visibles.length).toBeLessThanOrEqual(16);
    expect(visibles.at(-1)).toBe('30');
  });

  it('es decorativo para lectores de pantalla (los datos están en la tabla)', () => {
    const { html } = crear([dia(1, 1)]);
    // el contenedor oculta eje, guías y barras; la línea de detalle sí queda visible para lectores
    const plot = html.querySelector('.plot');
    expect(plot?.getAttribute('aria-hidden')).toBe('true');
    expect(plot?.contains(html.querySelector('ul.barras'))).toBe(true);
    expect(html.querySelector('.detalle')?.closest('[aria-hidden="true"]')).toBeNull();
  });
});
