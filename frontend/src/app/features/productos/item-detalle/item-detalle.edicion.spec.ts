/**
 * Pruebas unitarias: ItemDetalle · edición de productos (solo Administrador)
 * ------------------------------------------------------------------
 * PATCH /products/:id
 *   - El botón "Editar" solo aparece para el Administrador.
 *   - Guardar envía solo los campos editables (nunca el stock ni el tipo).
 *   - Un insumo no envía precio de venta.
 *   - Si el backend responde error, se muestra el mensaje y no se cierra el formulario.
 */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ItemDetalle } from './item-detalle';
import { AuthService } from '../../../core/services/auth.service';
import { RolUsuario } from '../../../core/models/usuario.model';
import { ItemInventario } from '../../../core/models/item-inventario.model';
import { environment } from '../../../../environments/environment';

describe('ItemDetalle · edición (solo Administrador)', () => {
  let fixture: ComponentFixture<ItemDetalle>;
  let http: HttpTestingController;
  const api = environment.apiUrl;

  const producto: ItemInventario = {
    id_item: 1,
    id_categoria: 1,
    nombre: 'Choripán Pampero',
    tipo_item: 'PRODUCTO',
    cantidad_stock: 20,
    stock_minimo: 5,
    costo_fabricacion: 5500,
    precio_venta: 16000,
    estado_activo: true,
  };
  const categorias = [
    { id_categoria: 1, nombre: 'Choripanes' },
    { id_categoria: 2, nombre: 'Bebidas' },
  ];

  const renderizar = async (rol: RolUsuario, respuesta: object = producto) => {
    TestBed.inject(AuthService).usuarioActual.set({ nombre: 'Prueba', rol, permisos: [] });
    fixture = TestBed.createComponent(ItemDetalle);
    fixture.componentRef.setInput('idItem', 1);
    fixture.componentRef.setInput('categoria', 'Choripanes');
    fixture.detectChanges();
    http.expectOne(`${api}/products/1`).flush(respuesta);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  const abrirEdicion = async (html: HTMLElement) => {
    (html.querySelector('[data-testid="btn-editar"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne(`${api}/categories`).flush(categorias);
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const escribir = (html: HTMLElement, selector: string, valor: string) => {
    const input = html.querySelector(selector) as HTMLInputElement;
    input.value = valor;
    input.dispatchEvent(new Event('input'));
  };

  const enviar = (html: HTMLElement) => {
    (html.querySelector('[data-testid="form-editar"]') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ItemDetalle],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it.each<RolUsuario>(['Cajero', 'Mesero'])('%s: no ve el botón Editar', async (rol) => {
    const { costo_fabricacion: _c, ...sinCosto } = producto;
    const html = await renderizar(rol, sinCosto);
    expect(html.querySelector('[data-testid="btn-editar"]')).toBeNull();
  });

  it('Administrador: cambia el precio y envía solo los campos editables', async () => {
    const html = await renderizar('Administrador');
    let emitido: ItemInventario | undefined;
    fixture.componentInstance.actualizado.subscribe((i) => (emitido = i));

    await abrirEdicion(html);
    expect((html.querySelector('#ed-nombre') as HTMLInputElement).value).toBe('Choripán Pampero');

    escribir(html, '#ed-precio', '17500');
    enviar(html);

    const req = http.expectOne(`${api}/products/1`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      nombre: 'Choripán Pampero',
      id_categoria: 1,
      stock_minimo: 5,
      estado_activo: true,
      precio_venta: 17500,
      costo_fabricacion: 5500,
      imagen_url: null,
    });
    expect(req.request.body.cantidad_stock).toBeUndefined();
    req.flush({ ...producto, precio_venta: 17500 });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(emitido?.precio_venta).toBe(17500);
    expect(html.querySelector('[data-testid="form-editar"]')).toBeNull();
    expect(html.textContent).toContain('Cambios guardados');
    expect(html.textContent).toContain('17,500');
  });

  it('Administrador: un precio en 0 no se envía al backend', async () => {
    const html = await renderizar('Administrador');
    await abrirEdicion(html);
    escribir(html, '#ed-precio', '0');
    enviar(html);
    http.expectNone(`${api}/products/1`);
    expect(html.textContent).toContain('Número entero mayor a 0');
  });

  it('Administrador: un insumo no muestra ni envía precio de venta', async () => {
    const html = await renderizar('Administrador', { ...producto, tipo_item: 'INSUMO', precio_venta: 0 });
    await abrirEdicion(html);
    expect(html.querySelector('#ed-precio')).toBeNull();
    enviar(html);
    const req = http.expectOne(`${api}/products/1`);
    expect(req.request.body.precio_venta).toBeUndefined();
    req.flush({ ...producto, tipo_item: 'INSUMO', precio_venta: 0 });
  });

  it('Administrador: si el nombre está repetido muestra el error del backend', async () => {
    const html = await renderizar('Administrador');
    await abrirEdicion(html);
    escribir(html, '#ed-nombre', 'Gaseosa');
    enviar(html);
    http
      .expectOne(`${api}/products/1`)
      .flush({ message: 'Ya existe un ítem llamado "Gaseosa"' }, { status: 409, statusText: 'Conflict' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(html.querySelector('[data-testid="form-editar"]')).not.toBeNull();
    expect(html.textContent).toContain('Ya existe un ítem llamado "Gaseosa"');
  });
});
