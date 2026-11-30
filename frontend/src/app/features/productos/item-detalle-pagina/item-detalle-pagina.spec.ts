/**
 * Pruebas: pantalla "Detalle del producto" (/productos/:id)
 */
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ItemDetallePagina } from './item-detalle-pagina';
import { ItemDetalle } from '../item-detalle/item-detalle';
import { AuthService } from '../../../core/services/auth.service';
import { environment } from '../../../../environments/environment';

describe('ItemDetallePagina', () => {
  const api = environment.apiUrl;
  let http: HttpTestingController;

  const item = {
    id_item: 7,
    id_categoria: 2,
    nombre: 'Choripán Pampero',
    tipo_item: 'PRODUCTO',
    cantidad_stock: 20,
    stock_minimo: 5,
    precio_venta: 16000,
    estado_activo: true,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'productos/:id', component: ItemDetallePagina }]),
      ],
    });
    TestBed.inject(AuthService).usuarioActual.set({ nombre: 'Prueba', rol: 'Cajero', permisos: [] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Responde todo lo que la pantalla pide al abrirse (la página y la tarjeta piden el ítem) */
  function responder(harness: RouterTestingHarness) {
    http.match(`${api}/categories`).forEach((r) => r.flush([{ id_categoria: 2, nombre: 'Choripanes' }]));
    http.match(`${api}/products/7`).forEach((r) => r.flush(item));
    harness.detectChanges();
  }

  it('abre el detalle del ítem de la URL con el botón "Volver a Productos"', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/productos/7', ItemDetallePagina);
    responder(harness);
    await harness.fixture.whenStable();
    harness.detectChanges();

    const html = harness.routeNativeElement as HTMLElement;
    expect(html.textContent).toContain('Choripán Pampero');
    expect(html.textContent).toContain('Choripanes');
    const volver = html.querySelector('[data-testid="btn-volver"]') as HTMLAnchorElement;
    expect(volver.textContent).toContain('Volver a Productos');
    expect(volver.getAttribute('href')).toBe('/productos');
  });

  it('con un id inválido no consulta el ítem y ofrece volver', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/productos/abc', ItemDetallePagina);
    http.match(`${api}/categories`).forEach((r) => r.flush([]));
    harness.detectChanges();

    const html = harness.routeNativeElement as HTMLElement;
    expect(html.querySelector('app-item-detalle')).toBeNull();
    expect(html.textContent).toContain('El enlace del producto no es válido');
    http.expectNone(`${api}/products/NaN`);
  });

  it('al cerrar la tarjeta vuelve a la lista de productos', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/productos/7', ItemDetallePagina);
    responder(harness);
    await harness.fixture.whenStable();
    harness.detectChanges();

    const tarjeta = harness.routeDebugElement!.query((d) => d.componentInstance instanceof ItemDetalle);
    const router = TestBed.inject(Router);
    const ir = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    (tarjeta.componentInstance as ItemDetalle).cerrado.emit();
    expect(ir).toHaveBeenCalledWith(['/productos']);
  });
});
