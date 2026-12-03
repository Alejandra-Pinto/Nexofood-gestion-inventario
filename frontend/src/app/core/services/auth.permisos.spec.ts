/**
 * E-02 (pruebas TF-03): la pantalla inicial y el menú respetan los permisos de cada usuario (HU-1.4)
 */
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { AuthService, UsuarioSesion } from './auth.service';
import { MainLayout } from '../../layout/main-layout/main-layout';

describe('Permisos por usuario (E-02)', () => {
  let auth: AuthService;
  const usar = (u: UsuarioSesion) => auth.usuarioActual.set(u);

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [MainLayout], providers: [provideHttpClient(), provideRouter([])] });
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => localStorage.removeItem('usuario'));

  it('pantalla inicial según rol y permisos', () => {
    usar({ nombre: 'A', rol: 'Administrador', permisos: [] });
    expect(auth.obtenerRutaInicial()).toBe('/productos');
    usar({ nombre: 'C', rol: 'Cajero', permisos: ['ventas', 'productos', 'reportes'] });
    expect(auth.obtenerRutaInicial()).toBe('/productos');
    usar({ nombre: 'C', rol: 'Cajero', permisos: ['ventas'] });
    expect(auth.obtenerRutaInicial()).toBe('/ventas/cobrar');
    usar({ nombre: 'M', rol: 'Mesero', permisos: ['ventas'] });
    expect(auth.obtenerRutaInicial()).toBe('/ventas/mesas');
    usar({ nombre: 'C', rol: 'Cajero', permisos: ['reportes'] });
    expect(auth.obtenerRutaInicial()).toBe('/reportes');
    usar({ nombre: 'C', rol: 'Cajero', permisos: [] });
    expect(auth.obtenerRutaInicial()).toBe('/cambiar-contrasena');
  });

  const menuDe = async (u: UsuarioSesion) => {
    localStorage.setItem('usuario', JSON.stringify(u));
    auth.usuarioActual.set(u);
    const f = TestBed.createComponent(MainLayout);
    await f.whenStable();
    return (f.nativeElement as HTMLElement).querySelector('.menu')?.textContent ?? '';
  };

  it('a un cajero sin el permiso Reportes no le aparece Reportes', async () => {
    const menu = await menuDe({ nombre: 'C', rol: 'Cajero', permisos: ['ventas'] });
    expect(menu).toContain('Ventas');
    expect(menu).not.toContain('Reportes');
    expect(menu).not.toContain('Productos');
  });

  it('el cajero con el permiso Reportes sí lo ve, y el administrador siempre', async () => {
    expect(await menuDe({ nombre: 'C', rol: 'Cajero', permisos: ['ventas', 'reportes'] })).toContain('Reportes');
    expect(await menuDe({ nombre: 'A', rol: 'Administrador', permisos: [] })).toContain('Reportes');
  });
});
