/**
 * Pruebas unitarias: Configuracion (pantalla del Administrador)
 */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Configuracion } from './configuracion';
import { ConfiguracionService } from '../../../core/services/configuracion.service';
import { environment } from '../../../../environments/environment';

describe('Configuracion', () => {
  let fixture: ComponentFixture<Configuracion>;
  let http: HttpTestingController;
  let html: HTMLElement;
  const api = `${environment.apiUrl}/configuracion`;

  const config = { nombre_negocio: 'Chori Company', nit: null, direccion: null, telefono: null, numero_mesas: 8, hora_cierre_automatico: 12 };
  const categorias = [
    { id_categoria: 2, nombre: 'Bebidas', productos: 3 },
    { id_categoria: 7, nombre: 'Postres', productos: 0 },
  ];
  const proveedores = [{ id_proveedor: 1, nombre: 'Carnes del Sur', estado_activo: true, ingresos: 4 }];

  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const pestana = async (texto: string) => {
    const b = [...html.querySelectorAll('.segmento')].find((x) => x.textContent?.trim() === texto) as HTMLButtonElement;
    b.click();
    await render();
  };
  const boton = (texto: string, dentro: ParentNode = html) =>
    [...dentro.querySelectorAll('button')].find((b) => b.textContent?.trim() === texto) as HTMLButtonElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Configuracion],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Configuracion);
    html = fixture.nativeElement;
    http.expectOne(api).flush(config);
    http.expectOne(`${api}/categorias`).flush(categorias);
    http.expectOne(`${api}/proveedores`).flush(proveedores);
    await render();
  });

  afterEach(() => http.verify());

  it('guarda los datos del negocio y actualiza el nombre que usan comanda y reportes', async () => {
    const input = html.querySelector('#cf-nit') as HTMLInputElement;
    input.value = '900.123.456-7';
    input.dispatchEvent(new Event('input'));
    (html.querySelector('[data-testid="form-negocio"]') as HTMLFormElement).dispatchEvent(new Event('submit'));

    const req = http.expectOne(api);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ nombre_negocio: 'Chori Company', nit: '900.123.456-7', direccion: '', telefono: '' });
    req.flush({ ...config, nit: '900.123.456-7' });
    await render();

    expect(TestBed.inject(ConfiguracionService).contacto()).toBe('NIT 900.123.456-7');
    expect(html.querySelector('.ticket-papel')?.textContent).toContain('NIT 900.123.456-7');
  });

  it('no envía si el NIT tiene letras', () => {
    const input = html.querySelector('#cf-nit') as HTMLInputElement;
    input.value = 'ABC';
    input.dispatchEvent(new Event('input'));
    (html.querySelector('[data-testid="form-negocio"]') as HTMLFormElement).dispatchEvent(new Event('submit'));
    http.expectNone(api);
  });

  it('cambia el número de mesas', async () => {
    await pestana('Mesas');
    expect(html.querySelectorAll('.mesa').length).toBe(8);
    boton('+').click();
    boton('+').click();
    await render();
    expect(html.querySelectorAll('.mesa').length).toBe(10);
    expect(html.querySelectorAll('.mesa.nueva').length).toBe(2);

    (html.querySelector('[data-testid="guardar-mesas"]') as HTMLButtonElement).click();
    const req = http.expectOne(api);
    expect(req.request.body).toEqual({ numero_mesas: 10 });
    req.flush({ ...config, numero_mesas: 10 });
  });

  it('si no se pueden quitar mesas muestra el motivo y vuelve al número guardado', async () => {
    await pestana('Mesas');
    boton('−').click();
    await render();
    (html.querySelector('[data-testid="guardar-mesas"]') as HTMLButtonElement).click();
    http
      .expectOne(api)
      .flush({ message: 'No se puede bajar a 7 mesas: la mesa 8 tiene pedidos activos. Ciérralos primero.' }, { status: 409, statusText: 'Conflict' });
    await render();
    expect(html.textContent).toContain('la mesa 8 tiene pedidos activos');
    expect(html.querySelectorAll('.mesa').length).toBe(8);
  });

  it('categorías: no deja eliminar una usada y pide confirmación para eliminar una libre', async () => {
    await pestana('Categorías');
    const filas = html.querySelectorAll('[data-testid="seccion-categorias"] tbody tr');
    expect(boton('Eliminar', filas[0]).disabled).toBe(true);

    boton('Eliminar', filas[1]).click();
    await render();
    http.expectNone(`${api}/categorias/7`);
    expect(html.textContent).toContain('¿Eliminar?');

    boton('Sí, eliminar').click();
    const req = http.expectOne(`${api}/categorias/7`);
    expect(req.request.method).toBe('DELETE');
    req.flush({ mensaje: 'Categoría "Postres" eliminada' });
    await render();
    expect(html.querySelectorAll('[data-testid="seccion-categorias"] tbody tr').length).toBe(1);
  });

  it('categorías: agrega una nueva', async () => {
    await pestana('Categorías');
    const input = html.querySelector('input[name="nueva-categoria"]') as HTMLInputElement;
    input.value = 'Combos';
    input.dispatchEvent(new Event('input'));
    await render();
    (html.querySelector('[data-testid="seccion-categorias"] form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    const req = http.expectOne(`${api}/categorias`);
    expect(req.request.body).toEqual({ nombre: 'Combos' });
    req.flush({ id_categoria: 9, nombre: 'Combos' });
    await render();
    expect(html.textContent).toContain('Combos');
  });

  it('proveedores: desactiva sin borrar', async () => {
    await pestana('Proveedores');
    boton('Desactivar').click();
    const req = http.expectOne(`${api}/proveedores/1`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ estado_activo: false });
    req.flush({ id_proveedor: 1, nombre: 'Carnes del Sur', estado_activo: false });
    await render();
    expect(html.textContent).toContain('Inactivo');
    expect(boton('Activar')).toBeTruthy();
  });

  it('pedidos: cambia la hora del cierre automático', async () => {
    await pestana('Pedidos');
    const sel = html.querySelector('#cf-hora-cierre') as HTMLSelectElement;
    expect(sel.selectedOptions[0].textContent?.trim()).toBe('12:00 m.');
    sel.value = sel.options[15].value;
    sel.dispatchEvent(new Event('change'));
    await render();
    expect(html.textContent).toContain('Desde las 3:00 p. m.');
    (html.querySelector('[data-testid="guardar-cierre"]') as HTMLButtonElement).click();
    const req = http.expectOne(api);
    expect(req.request.body).toEqual({ hora_cierre_automatico: 15 });
    req.flush({ ...config, hora_cierre_automatico: 15 });
    await render();
    expect(TestBed.inject(ConfiguracionService).horaCierreTexto()).toBe('3:00 p. m.');
  });

  it('pedidos: desactiva el cierre automático (envía null)', async () => {
    await pestana('Pedidos');
    (html.querySelector('[data-testid="cierre-activo"]') as HTMLInputElement).click();
    await render();
    expect(html.querySelector('#cf-hora-cierre')).toBeNull();
    expect(html.textContent).toContain('Desactivado');
    (html.querySelector('[data-testid="guardar-cierre"]') as HTMLButtonElement).click();
    const req = http.expectOne(api);
    expect(req.request.body).toEqual({ hora_cierre_automatico: null });
    req.flush({ ...config, hora_cierre_automatico: null });
    await render();
    expect(TestBed.inject(ConfiguracionService).horaCierreTexto()).toBeNull();
  });
});
