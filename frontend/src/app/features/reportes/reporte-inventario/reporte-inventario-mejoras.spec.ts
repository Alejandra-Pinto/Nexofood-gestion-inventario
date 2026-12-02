/** Pruebas: ReporteInventario · orden, búsqueda sin tildes, contador, carga y membrete */
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../../environments/environment';
import { ItemReporteInventario, ReporteInventarioResultado } from '../../../core/models/reporte.model';
import { ReporteInventario } from './reporte-inventario';

const url = `${environment.apiUrl}/queries-reports/reportes/inventario`;

const item = (cambios: Partial<ItemReporteInventario>): ItemReporteInventario => ({
  id_item: 1,
  nombre: 'X',
  tipo_item: 'PRODUCTO',
  id_categoria: 1,
  categoria: 'Cat',
  cantidad_stock: 10,
  stock_minimo: 5,
  precio_venta: 1000,
  estado_activo: true,
  estado_stock: 'NORMAL',
  ...cambios,
});

const datos: ReporteInventarioResultado = {
  resumen: { total_items: 3, total_productos: 2, total_insumos: 1, items_bajo_stock: 1, items_agotados: 1 },
  items: [
    item({ id_item: 1, nombre: 'Choripán Pampero', categoria: 'Choripanes', cantidad_stock: 15, precio_venta: 18000 }),
    item({ id_item: 2, nombre: 'Pan Artesanal', tipo_item: 'INSUMO', categoria: 'Panadería', cantidad_stock: 3, precio_venta: 0, estado_stock: 'BAJO' }),
    item({ id_item: 3, nombre: 'Gaseosa Cola', categoria: 'Bebidas', cantidad_stock: 0, precio_venta: 5000, estado_stock: 'AGOTADO' }),
  ],
  fecha_generacion: '2026-11-06T03:00:00.000Z',
};

describe('ReporteInventario · mejoras', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('usuario', JSON.stringify({ nombre: 'Ana QA', rol: 'Administrador', permisos: [] }));
    TestBed.configureTestingModule({
      imports: [ReporteInventario],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  async function crear(respuesta = datos) {
    const fixture = TestBed.createComponent(ReporteInventario);
    const req = http.expectOne(url);
    return { fixture, req, cmp: fixture.componentInstance as any, html: fixture.nativeElement as HTMLElement, respuesta };
  }
  async function crearCargado() {
    const c = await crear();
    c.req.flush(c.respuesta);
    await c.fixture.whenStable();
    c.fixture.detectChanges();
    return c;
  }
  const ids = (html: HTMLElement) =>
    Array.from(html.querySelectorAll('tbody td.col-id')).map((td) => td.textContent?.replace('#', '').trim());
  const elegirOrden = (c: { fixture: any; html: HTMLElement }, valor: string) => {
    const sel = c.html.querySelector<HTMLSelectElement>('#orden-inventario')!;
    sel.value = valor;
    sel.dispatchEvent(new Event('change'));
    c.fixture.detectChanges();
  };
  const buscar = (c: { fixture: any; html: HTMLElement }, texto: string) => {
    const input = c.html.querySelector<HTMLInputElement>('#buscar-inventario')!;
    input.value = texto;
    input.dispatchEvent(new Event('input'));
    c.fixture.detectChanges();
  };

  describe('orden', () => {
    it('por defecto conserva el orden que envía el servidor', async () => {
      const c = await crearCargado();
      expect(ids(c.html)).toEqual(['1', '2', '3']);
    });

    it.each([
      ['NOMBRE', ['1', '3', '2']],
      ['STOCK_ASC', ['3', '2', '1']],
      ['STOCK_DESC', ['1', '2', '3']],
      ['ESTADO', ['3', '2', '1']], // agotado, bajo, normal
      ['PRECIO_DESC', ['1', '3', '2']], // el insumo sin precio queda al final
    ])('ordena por %s', async (valor, esperado) => {
      const c = await crearCargado();
      elegirOrden(c, valor);
      expect(ids(c.html)).toEqual(esperado);
    });

    it('volver a "Orden original" restaura la secuencia del servidor', async () => {
      const c = await crearCargado();
      elegirOrden(c, 'NOMBRE');
      elegirOrden(c, 'ORIGINAL');
      expect(ids(c.html)).toEqual(['1', '2', '3']);
    });

    it('un valor de orden desconocido se ignora', async () => {
      const c = await crearCargado();
      c.cmp.cambiarOrden('INVENTADO');
      expect(c.cmp.orden()).toBe('ORIGINAL');
    });

    it('ordenar no altera los datos originales (trabaja sobre una copia)', async () => {
      const c = await crearCargado();
      elegirOrden(c, 'STOCK_ASC');
      expect(c.cmp.items().map((i: ItemReporteInventario) => i.id_item)).toEqual([1, 2, 3]);
    });

    it('el orden se combina con el filtro y la búsqueda, y queda en el criterio impreso/PDF', async () => {
      const c = await crearCargado();
      c.cmp.cambiarFiltro('PRODUCTO');
      elegirOrden(c, 'STOCK_ASC');
      expect(ids(c.html)).toEqual(['3', '1']);
      expect(c.cmp.descripcionFiltroActual()).toBe('Solo productos · Orden: Stock (menor a mayor)');
    });
  });

  describe('búsqueda', () => {
    it('no distingue mayúsculas ni tildes: "choripan" encuentra "Choripán"', async () => {
      const c = await crearCargado();
      buscar(c, 'CHORIPAN');
      expect(ids(c.html)).toEqual(['1']);
    });

    it('busca también por categoría sin tildes ("panaderia" → "Panadería")', async () => {
      const c = await crearCargado();
      buscar(c, 'panaderia');
      expect(ids(c.html)).toEqual(['2']);
    });
  });

  describe('contador', () => {
    it('muestra cuántos ítems se ven del total y se actualiza con los filtros', async () => {
      const c = await crearCargado();
      const conteo = () => c.html.querySelector('[data-testid="conteo-inventario"]')!.textContent!.replace(/\s+/g, ' ').trim();
      expect(conteo()).toBe('Mostrando 3 de 3 ítems');

      buscar(c, 'cola');
      expect(conteo()).toBe('Mostrando 1 de 3 ítems');
    });
  });

  describe('carga, errores y membrete', () => {
    it('mientras carga muestra un esqueleto accesible', async () => {
      const c = await crear();
      c.fixture.detectChanges();
      const carga = c.html.querySelector('.carga')!;
      expect(carga.getAttribute('role')).toBe('status');
      expect(carga.textContent).toContain('Cargando reporte de inventario');
      expect(c.html.querySelectorAll('.esqueleto').length).toBeGreaterThan(0);
      c.req.flush(datos);
    });

    it('el membrete imprime el usuario de la sesión, no uno fijo', async () => {
      const c = await crearCargado();
      expect(c.html.querySelector('.membrete-meta')?.textContent).toContain('Usuario: Ana QA');
    });

    it('"Reintentar" cancela la consulta anterior y no deja dos en vuelo', async () => {
      const c = await crear();
      c.req.flush({}, { status: 500, statusText: 'Error' });
      c.fixture.detectChanges();

      c.cmp.cargarReporte();
      const segunda = http.expectOne(url);
      c.cmp.cargarReporte();
      expect(segunda.cancelled).toBe(true);
      http.expectOne(url).flush(datos);
    });

    it('los filtros de tipo indican cuál está activo con aria-pressed', async () => {
      const c = await crearCargado();
      c.cmp.cambiarFiltro('AGOTADOS');
      c.fixture.detectChanges();
      const activos = Array.from(c.html.querySelectorAll('.pestanas button[aria-pressed="true"]')).map((b) => b.textContent?.trim());
      expect(activos).toEqual(['Agotados (1)']);
    });
  });
});
