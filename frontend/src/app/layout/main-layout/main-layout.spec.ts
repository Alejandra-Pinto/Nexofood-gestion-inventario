/**
 * Pruebas del diseño principal (menú lateral).
 * HU-2.1 · SCRUM-125
 */
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MainLayout } from './main-layout';

describe('MainLayout', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MainLayout],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => localStorage.removeItem('usuario'));

  it('HU-1.4: muestra solo las funcionalidades habilitadas al usuario en sesión', async () => {
    localStorage.setItem('usuario', JSON.stringify({ nombre: 'Pepe', rol: 'Mesero', permisos: ['ventas'] }));
    const fixture = TestBed.createComponent(MainLayout);
    await fixture.whenStable();
    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('.menu')?.textContent).toContain('Ventas');
    expect(html.querySelector('.menu')?.textContent).not.toContain('Productos');
    expect(html.querySelector('.menu')?.textContent).not.toContain('Usuarios');
    expect(html.querySelector('.menu')?.textContent).not.toContain('Reportes');
  });

  it('HU-6.1 / HU-6.2: el Cajero ve Reportes en el menú lateral aunque no tenga Historial ni Usuarios', async () => {
    localStorage.setItem(
      'usuario',
      JSON.stringify({ nombre: 'Carlos Cajero', rol: 'Cajero', permisos: ['ventas', 'productos', 'reportes'] }),
    );
    const fixture = TestBed.createComponent(MainLayout);
    await fixture.whenStable();
    const menuTexto = fixture.nativeElement.querySelector('.menu')?.textContent ?? '';
    expect(menuTexto).toContain('Reportes');
    expect(menuTexto).toContain('Control financiero');
    expect(menuTexto).not.toContain('Historial');
    expect(menuTexto).not.toContain('Usuarios');
  });

  it('muestra el nombre del negocio y la opción Productos', async () => {
    const fixture = TestBed.createComponent(MainLayout);
    await fixture.whenStable();
    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('.marca')?.textContent).toContain('Chori Company');
    expect(html.textContent).toContain('Productos');
  });

  it('menú móvil: el botón hamburguesa abre y cierra el panel y actualiza aria-expanded', async () => {
    const fixture = TestBed.createComponent(MainLayout);
    await fixture.whenStable();
    const html = fixture.nativeElement as HTMLElement;
    const boton = html.querySelector('.btn-menu') as HTMLButtonElement;
    const panel = html.querySelector('.sidebar') as HTMLElement;

    expect(boton.getAttribute('aria-expanded')).toBe('false');
    expect(panel.classList.contains('abierto')).toBe(false);

    boton.click();
    await fixture.whenStable();
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    expect(panel.classList.contains('abierto')).toBe(true);
    expect(document.body.classList.contains('sin-scroll')).toBe(true);

    boton.click();
    await fixture.whenStable();
    expect(panel.classList.contains('abierto')).toBe(false);
    expect(document.body.classList.contains('sin-scroll')).toBe(false);
  });

  it('menú móvil: se cierra con Escape y al tocar el fondo oscuro', async () => {
    const fixture = TestBed.createComponent(MainLayout);
    await fixture.whenStable();
    const html = fixture.nativeElement as HTMLElement;
    const boton = html.querySelector('.btn-menu') as HTMLButtonElement;
    const panel = html.querySelector('.sidebar') as HTMLElement;

    boton.click();
    await fixture.whenStable();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(panel.classList.contains('abierto')).toBe(false);

    boton.click();
    await fixture.whenStable();
    (html.querySelector('.velo') as HTMLElement).click();
    await fixture.whenStable();
    expect(panel.classList.contains('abierto')).toBe(false);
  });
});
