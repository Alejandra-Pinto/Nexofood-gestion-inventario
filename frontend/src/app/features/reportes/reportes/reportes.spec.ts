/** Pruebas unitarias: Reportes - Pruebas del resumen y exportación */
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Reportes } from './reportes';
import {
  MSJ_SIN_OPERACIONES,
  MSJ_SIN_PRODUCTOS_VENDIDOS,
  MSJ_SIN_VENTAS,
  ProductoRanking,
  rangoDe,
  ReporteProductosMasVendidos,
  ReporteVentas,
  ResumenPeriodo,
} from '../../../core/models/reportes.model';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { ToastService } from '../../../core/services/toast.service';

describe('Reportes · resumen por período', () => {
  let http: HttpTestingController;
  let toastMock: { exito: any; error: any; advertencia: any; info: any };
  const urlResumen = `${environment.apiUrl}/queries-reports/resumen`;
  const urlVentas = `${environment.apiUrl}/queries-reports/ventas`;
  const urlProductos = `${environment.apiUrl}/queries-reports/productos-mas-vendidos`;

  const reporteProductos = (cambios: Partial<ReporteProductosMasVendidos> = {}): ReporteProductosMasVendidos => ({
    desde: '2026-11-01',
    hasta: '2026-11-06',
    sin_ventas: false,
    total_unidades: 7,
    total_recaudado: 84000,
    productos: [
      { posicion: 1, id_item: 10, nombre: 'Choripán Clásico', unidades_vendidas: 4, total_recaudado: 48000 },
      { posicion: 2, id_item: 11, nombre: 'Choripán Especial', unidades_vendidas: 2, total_recaudado: 28000 },
      { posicion: 3, id_item: 12, nombre: 'Gaseosa Postobón', unidades_vendidas: 1, total_recaudado: 8000 },
    ],
    ...cambios,
  });

  const reporteVentas = (cambios: Partial<ReporteVentas> = {}): ReporteVentas => ({
    desde: '2026-11-01',
    hasta: '2026-11-06',
    sin_ventas: false,
    resumen: { ventas: 2, total_vendido: 54000, ticket_promedio: 27000 },
    por_medio_pago: [
      { medio_pago: 'EFECTIVO', ventas: 1, total: 36000 },
      { medio_pago: 'NEQUI', ventas: 1, total: 18000 },
    ],
    ventas: [
      { id_pedido: 3, fecha_hora: '2026-11-04T20:00:00.000Z', numero_mesa: 4, mesero: 'Mesero QA', medio_pago: 'EFECTIVO', total: 36000 },
      { id_pedido: 2, fecha_hora: '2026-11-04T18:00:00.000Z', numero_mesa: null, mesero: 'Cajero QA', medio_pago: 'NEQUI', total: 18000 },
    ],
    ...cambios,
  });

  const resumen = (cambios: Partial<ResumenPeriodo> = {}): ResumenPeriodo => ({
    desde: '2026-11-01',
    hasta: '2026-11-06',
    sin_operaciones: false,
    pedidos: { total: 4, en_curso: 1 },
    ventas: { cantidad: 2, total: 60000, ticket_promedio: 30000 },
    anulados: { cantidad: 1, total: 18000 },
    otros_ingresos: { cantidad: 0, total: 0 },
    por_dia: [{ fecha: '2026-11-03', pedidos: 3, ventas: 2, total_vendido: 60000, anulados: 1 }],
    ...cambios,
  });

  /** Crea la pantalla y responde la consulta inicial (este mes) */
  const crear = async (r: ResumenPeriodo) => {
    const fixture = TestBed.createComponent(Reportes);
    const req = http.expectOne((x) => x.url === urlResumen);
    expect(req.request.params.get('desde')).toBe(rangoDe('mes').desde);
    req.flush(r);
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, cmp: fixture.componentInstance as any, html: fixture.nativeElement as HTMLElement };
  };

  beforeEach(() => {
    toastMock = {
      exito: vi.fn(),
      error: vi.fn(),
      advertencia: vi.fn(),
      info: vi.fn(),
    };

    TestBed.configureTestingModule({
      imports: [Reportes],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ToastService, useValue: toastMock },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.removeItem('usuario');
  });

  it('muestra pedidos, ventas acumuladas, anulados y el detalle por día', async () => {
    const { html } = await crear(resumen());
    const texto = html.textContent!;
    expect(texto).toContain('Ventas acumuladas');
    expect(texto.replace(/\D/g, '')).toContain('60000');
    expect(texto).toContain('Pedidos anulados');
    expect(html.querySelectorAll('tbody tr').length).toBe(1);
  });

  it('período sin operaciones muestra el mensaje y no las cifras', async () => {
    const { html } = await crear(resumen({ sin_operaciones: true, pedidos: { total: 0, en_curso: 0 }, por_dia: [] }));
    expect(html.textContent).toContain(MSJ_SIN_OPERACIONES);
    expect(html.textContent).not.toContain('Ventas acumuladas');
  });

  it('"Hoy" consulta solo el día de hoy', async () => {
    const { cmp } = await crear(resumen());
    cmp.elegirPeriodo('hoy');
    const req = http.expectOne((x) => x.url === urlResumen);
    expect(req.request.params.get('desde')).toBe(req.request.params.get('hasta'));
    req.flush(resumen());
  });

  it('la pestaña Ventas muestra total vendido, medios de pago y la tabla de ventas', async () => {
    const { fixture, cmp, html } = await crear(resumen());
    cmp.cambiarPestana('ventas');
    const req = http.expectOne((x) => x.url === urlVentas);
    expect(req.request.params.get('desde')).toBe(rangoDe('mes').desde);
    req.flush(reporteVentas());
    await fixture.whenStable();
    fixture.detectChanges();
    const texto = html.textContent!;
    expect(texto).toContain('Total vendido');
    expect(texto).toContain('Nequi');
    const filas = html.querySelectorAll('tbody tr');
    expect(filas.length).toBe(2);
    expect(filas[0].textContent).toContain('#3');
    expect(filas[0].textContent).toContain('Mesa 4');
    expect(filas[1].textContent).toContain('Para llevar');
  });

  it('sin ventas en el período muestra el mensaje', async () => {
    const { fixture, cmp, html } = await crear(resumen());
    cmp.cambiarPestana('ventas');
    http.expectOne((x) => x.url === urlVentas).flush(reporteVentas({ sin_ventas: true, ventas: [], por_medio_pago: [] }));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(html.textContent).toContain(MSJ_SIN_VENTAS);
  });

  it('rango personalizado inválido no consulta', async () => {
    const { cmp } = await crear(resumen());
    cmp.elegirPeriodo('personalizado');
    cmp.desde.set('2026-11-06');
    cmp.hasta.set('2026-11-01');
    cmp.consultar();
    http.expectNone((x) => x.url === urlResumen);
    expect(cmp.errorPeriodo()).toContain('posterior');
  });

  it('HU-6.6: imprimir y descargar PDF funcionan en la pestaña Resumen', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const { cmp } = await crear(resumen());

    cmp.imprimir();
    expect(printSpy).toHaveBeenCalled();

    cmp.descargarPdf();
    expect(toastMock.exito).toHaveBeenCalledWith('Reporte de resumen descargado en PDF correctamente.');
    printSpy.mockRestore();
  });

  it('HU-6.6: imprimir y descargar PDF funcionan en la pestaña Ventas', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const { fixture, cmp } = await crear(resumen());

    cmp.cambiarPestana('ventas');
    http.expectOne((x) => x.url === urlVentas).flush(reporteVentas());
    await fixture.whenStable();

    cmp.imprimir();
    expect(printSpy).toHaveBeenCalled();

    cmp.descargarPdf();
    expect(toastMock.exito).toHaveBeenCalledWith('Reporte de ventas descargado en PDF correctamente.');
    printSpy.mockRestore();
  });

  it('HU-6.6: no permite imprimir ni descargar si no hay datos', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const { cmp } = await crear(resumen({ sin_operaciones: true, por_dia: [] }));

    cmp.imprimir();
    expect(printSpy).not.toHaveBeenCalled();
    expect(toastMock.error).toHaveBeenCalledWith('No hay datos en el período seleccionado para imprimir.');

    cmp.descargarPdf();
    expect(toastMock.error).toHaveBeenCalledWith('No hay datos en el período seleccionado para exportar a PDF.');
    printSpy.mockRestore();
  });

  it('la pestaña Productos más vendidos muestra total de unidades, total recaudado y la tabla de ranking (HU-6.3)', async () => {
    const { fixture, cmp, html } = await crear(resumen());
    cmp.cambiarPestana('productos');
    const req = http.expectOne((x) => x.url === urlProductos);
    expect(req.request.params.get('desde')).toBe(rangoDe('mes').desde);
    req.flush(reporteProductos());
    await fixture.whenStable();
    fixture.detectChanges();

    const texto = html.textContent!;
    expect(texto).toContain('Unidades vendidas');
    expect(texto).toContain('Choripán Clásico');
    expect(texto).toContain('Producto líder');

    const filas = html.querySelectorAll('tbody tr');
    expect(filas.length).toBe(3);
    expect(filas[0].textContent).toContain('#1');
    expect(filas[0].textContent).toContain('Choripán Clásico');
    expect(filas[0].textContent).toContain('4');
  });

  it('sin productos vendidos en el período muestra el mensaje de vacío (HU-6.3)', async () => {
    const { fixture, cmp, html } = await crear(resumen());
    cmp.cambiarPestana('productos');
    http.expectOne((x) => x.url === urlProductos).flush(reporteProductos({ sin_ventas: true, productos: [], total_unidades: 0, total_recaudado: 0 }));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(html.textContent).toContain(MSJ_SIN_PRODUCTOS_VENDIDOS);
  });

  it('HU-6.6: imprimir y descargar PDF funcionan en la pestaña Productos más vendidos', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const { fixture, cmp } = await crear(resumen());

    cmp.cambiarPestana('productos');
    http.expectOne((x) => x.url === urlProductos).flush(reporteProductos());
    await fixture.whenStable();

    cmp.imprimir();
    expect(printSpy).toHaveBeenCalled();

    cmp.descargarPdf();
    expect(toastMock.exito).toHaveBeenCalledWith('Reporte de productos más vendidos descargado en PDF correctamente.');
    printSpy.mockRestore();
  });

  it('HU-6.5: onAplicarFiltro actualiza fechas e ítem y consulta los reportes', async () => {
    const { cmp } = await crear(resumen());
    cmp.cambiarPestana('productos');
    http.expectOne((x) => x.url === urlProductos).flush(reporteProductos());

    cmp.onAplicarFiltro({ desde: '2026-11-05', hasta: '2026-11-10', id_item: 10 });

    const req = http.expectOne((x) => x.url === urlProductos);
    expect(req.request.params.get('desde')).toBe('2026-11-05');
    expect(req.request.params.get('hasta')).toBe('2026-11-10');
    expect(req.request.params.get('id_item')).toBe('10');
    req.flush(reporteProductos());
  });

  it('Cajero: solo ve las pestañas Ventas e Inventario y carga directamente Ventas', async () => {
    localStorage.setItem(
      'usuario',
      JSON.stringify({ nombre: 'Juan Cajero', rol: 'Cajero', permisos: ['ventas', 'productos', 'reportes'] }),
    );
    const fixture = TestBed.createComponent(Reportes);
    http.expectNone((x) => x.url === urlResumen);
    const req = http.expectOne((x) => x.url === urlVentas);
    req.flush(reporteVentas());
    await fixture.whenStable();
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;
    const tabs = Array.from(html.querySelectorAll('nav.tabs .tab')).map((t) => t.textContent?.trim());
    expect(tabs).toEqual(['Ventas', 'Inventario']);

    // Intentar cambiar a una pestaña exclusiva de Administrador no dispara peticiones
    (fixture.componentInstance as any).cambiarPestana('financiero');
    http.expectNone((x) => x.url.endsWith('/financiero'));
    expect((fixture.componentInstance as any).pestana()).toBe('ventas');
  });
});
