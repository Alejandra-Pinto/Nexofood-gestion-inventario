/** Pruebas: Reportes · robustez de consultas, URL de pestaña, criterio impreso, KPIs y gráficos */
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../../environments/environment';
import {
  ReporteProductosMasVendidos,
  ReporteVentas,
  ResumenPeriodo,
} from '../../../core/models/reportes.model';
import { MSJ_ERROR_SERVIDOR } from '../../../core/utils/mensajes-error';
import { Reportes } from './reportes';

const base = `${environment.apiUrl}/queries-reports`;
const urlResumen = `${base}/resumen`;
const urlVentas = `${base}/ventas`;
const urlProductos = `${base}/productos-mas-vendidos`;

const resumen = (): ResumenPeriodo => ({
  desde: '2026-11-01',
  hasta: '2026-11-04',
  sin_operaciones: false,
  pedidos: { total: 4, en_curso: 1 },
  ventas: { cantidad: 2, total: 60000, ticket_promedio: 30000 },
  anulados: { cantidad: 1, total: 18000 },
  otros_ingresos: { cantidad: 0, total: 0 },
  por_dia: [
    { fecha: '2026-11-01', pedidos: 0, ventas: 0, total_vendido: 0, anulados: 0 },
    { fecha: '2026-11-02', pedidos: 3, ventas: 2, total_vendido: 60000, anulados: 1 },
    { fecha: '2026-11-03', pedidos: 0, ventas: 0, total_vendido: 0, anulados: 0 },
  ],
});

const ventas = (): ReporteVentas => ({
  desde: '2026-11-01',
  hasta: '2026-11-04',
  sin_ventas: false,
  resumen: { ventas: 2, total_vendido: 54000, ticket_promedio: 27000 },
  por_medio_pago: [{ medio_pago: 'EFECTIVO', ventas: 2, total: 54000 }],
  ventas: [
    { id_pedido: 3, fecha_hora: '2026-11-04T20:00:00.000Z', numero_mesa: 4, mesero: 'QA', medio_pago: 'EFECTIVO', total: 36000 },
    { id_pedido: 2, fecha_hora: '2026-11-04T18:00:00.000Z', numero_mesa: null, mesero: 'QA', medio_pago: 'EFECTIVO', total: 18000 },
  ],
});

const productos = (): ReporteProductosMasVendidos => ({
  desde: '2026-11-01',
  hasta: '2026-11-04',
  sin_ventas: false,
  total_unidades: 8,
  total_recaudado: 96000,
  productos: [
    { posicion: 1, id_item: 10, nombre: 'Choripán Clásico', unidades_vendidas: 6, total_recaudado: 72000 },
    { posicion: 2, id_item: 11, nombre: 'Gaseosa', unidades_vendidas: 2, total_recaudado: 24000 },
  ],
});

describe('Reportes · mejoras', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('usuario', JSON.stringify({ nombre: 'Ana QA', rol: 'Administrador', permisos: [] }));
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  const refrescar = async (fixture: { detectChanges(): void; whenStable(): Promise<unknown> }) => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  async function crear() {
    const fixture = TestBed.createComponent(Reportes);
    const inicial = http.expectOne((x) => x.url === urlResumen);
    return {
      fixture,
      inicial,
      cmp: fixture.componentInstance as any,
      html: fixture.nativeElement as HTMLElement,
    };
  }

  async function crearConResumen() {
    const c = await crear();
    c.inicial.flush(resumen());
    await refrescar(c.fixture);
    return c;
  }

  describe('consultas', () => {
    it('al cambiar de pestaña cancela la petición anterior para que no pise a la nueva', async () => {
      const { cmp, inicial, fixture, html } = await crear();

      cmp.cambiarPestana('ventas');
      expect(inicial.cancelled).toBe(true);

      http.expectOne((x) => x.url === urlVentas).flush(ventas());
      await refrescar(fixture);
      expect(html.querySelector('[data-testid="ticket-promedio-ventas"]')).not.toBeNull();
      expect(cmp.cargando()).toBe(false);
    });

    it('un cambio de período mientras carga cancela la consulta en vuelo', async () => {
      const { cmp, inicial } = await crear();
      cmp.onAplicarFiltro({ desde: '2026-10-01', hasta: '2026-10-31' });

      expect(inicial.cancelled).toBe(true);
      const nueva = http.expectOne((x) => x.url === urlResumen);
      expect(nueva.request.params.get('desde')).toBe('2026-10-01');
      nueva.flush(resumen());
    });

    it('mientras carga muestra un esqueleto accesible con el aviso para lectores de pantalla', async () => {
      const { html, fixture, inicial } = await crear();
      fixture.detectChanges();

      const carga = html.querySelector('.carga-reporte')!;
      expect(carga.getAttribute('role')).toBe('status');
      expect(carga.textContent).toContain('Generando reporte');
      expect(html.querySelectorAll('.esqueleto').length).toBeGreaterThan(0);
      inicial.flush(resumen());
    });

    it('un 5xx muestra un mensaje de producto, no el texto interno del servidor', async () => {
      const { inicial, fixture, html } = await crear();
      inicial.flush({ message: 'QueryFailedError: column x does not exist' }, { status: 500, statusText: 'Error' });
      await refrescar(fixture);

      expect(html.querySelector('.alerta-error')?.textContent).toContain(MSJ_ERROR_SERVIDOR);
      expect(html.textContent).not.toContain('QueryFailedError');
    });
  });

  describe('pestaña en la URL', () => {
    it('al cambiar de pestaña escribe ?tab= y al volver al resumen lo quita', async () => {
      const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      const { cmp, inicial } = await crear();
      inicial.flush(resumen());

      cmp.cambiarPestana('productos');
      expect(navegar.mock.calls.at(-1)![1]).toMatchObject({ queryParams: { tab: 'productos' }, replaceUrl: true });
      http.expectOne((x) => x.url === urlProductos).flush(productos());

      cmp.cambiarPestana('resumen');
      expect(navegar.mock.calls.at(-1)![1]).toMatchObject({ queryParams: { tab: null } });
      http.expectOne((x) => x.url === urlResumen).flush(resumen());
    });
  });

  describe('criterio impreso', () => {
    it('en Ventas incluye el nombre del ítem filtrado', async () => {
      const { cmp, inicial } = await crear();
      inicial.flush(resumen());
      cmp.cambiarPestana('ventas');
      http.expectOne((x) => x.url === urlVentas).flush(ventas());

      cmp.onAplicarFiltro({ desde: '2026-11-01', hasta: '2026-11-04', id_item: 10, nombre_item: 'Choripán Clásico' });
      http.expectOne((x) => x.url === urlVentas).flush(ventas());

      expect(cmp.criterioTexto()).toBe('2026-11-01 al 2026-11-04 · Ítem: Choripán Clásico');
    });

    it('sin el nombre disponible usa "#id"', async () => {
      const { cmp, inicial } = await crear();
      inicial.flush(resumen());
      cmp.cambiarPestana('ventas');
      http.expectOne((x) => x.url === urlVentas).flush(ventas());
      cmp.onAplicarFiltro({ desde: '2026-11-01', hasta: '2026-11-04', id_item: 10 });
      http.expectOne((x) => x.url === urlVentas).flush(ventas());

      expect(cmp.criterioTexto()).toContain('Ítem #10');
    });

    it('en Resumen y Financiero NO figura un ítem que esas pestañas ignoran', async () => {
      const { cmp, inicial } = await crear();
      inicial.flush(resumen());
      cmp.cambiarPestana('ventas');
      http.expectOne((x) => x.url === urlVentas).flush(ventas());
      cmp.onAplicarFiltro({ desde: '2026-11-01', hasta: '2026-11-04', id_item: 10, nombre_item: 'Choripán Clásico' });
      http.expectOne((x) => x.url === urlVentas).flush(ventas());

      cmp.cambiarPestana('resumen');
      http.expectOne((x) => x.url === urlResumen).flush(resumen());
      expect(cmp.criterioTexto()).not.toContain('Ítem');

      cmp.cambiarPestana('financiero');
      http.expectOne((x) => x.url === `${base}/financiero`).flush({ sin_movimientos: true });
      expect(cmp.criterioTexto()).not.toContain('Ítem');
    });

    it('el membrete imprime el usuario de la sesión, no uno fijo', async () => {
      const { html } = await crearConResumen();
      expect(html.querySelector('.membrete-meta')?.textContent).toContain('Usuario: Ana QA');
    });
  });

  describe('indicadores y gráficos', () => {
    it('Resumen muestra el ticket promedio y el gráfico con un día por barra', async () => {
      const { html } = await crearConResumen();

      expect(html.querySelector('[data-testid="ticket-promedio-resumen"]')?.textContent?.replace(/\D/g, '')).toBe('30000');
      expect(html.querySelectorAll('app-grafico-ventas-dia li.dia').length).toBe(3);
      expect(html.querySelectorAll('app-grafico-ventas-dia li.dia.mayor').length).toBe(1);
    });

    it('Ventas muestra el ticket promedio', async () => {
      const { cmp, inicial, fixture, html } = await crear();
      inicial.flush(resumen());
      cmp.cambiarPestana('ventas');
      http.expectOne((x) => x.url === urlVentas).flush(ventas());
      await refrescar(fixture);

      expect(html.querySelector('[data-testid="ticket-promedio-ventas"]')?.textContent?.replace(/\D/g, '')).toBe('27000');
    });

    it('Productos muestra la participación de cada producto sobre el total de unidades', async () => {
      const { cmp, inicial, fixture, html } = await crear();
      inicial.flush(resumen());
      cmp.cambiarPestana('productos');
      http.expectOne((x) => x.url === urlProductos).flush(productos());
      await refrescar(fixture);

      const celdas = Array.from(html.querySelectorAll('td.celda-participacion small')).map((s) => s.textContent?.trim());
      expect(celdas).toEqual(['75%', '25%']);
    });

    it('participacion() no divide por cero', async () => {
      const { cmp, inicial } = await crear();
      inicial.flush(resumen());
      expect(cmp.participacion(5, 0)).toBe(0);
    });
  });

  describe('accesibilidad', () => {
    it('la pestaña activa se marca con aria-current', async () => {
      const { html } = await crearConResumen();
      const activas = Array.from(html.querySelectorAll('nav.tabs [aria-current="page"]')).map((e) => e.textContent?.trim());
      expect(activas).toEqual(['Resumen del período']);
    });
  });
});
