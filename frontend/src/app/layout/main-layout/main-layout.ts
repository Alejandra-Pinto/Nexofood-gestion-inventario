/**
 * Diseño principal: menú lateral + contenido de cada pantalla.
 */
import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, HostListener, effect, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ToastContainer } from '../../shared/components/toast-container/toast-container';
import { PermisoUsuario, RolUsuario } from '../../core/models/usuario.model';
import { AuthService, UsuarioSesion } from '../../core/services/auth.service';
import { ConfiguracionService } from '../../core/services/configuracion.service';

interface OpcionMenu {
  texto: string;
  ruta: string;
  icono: string;
  permiso?: PermisoUsuario;
  soloAdmin?: boolean;
  /** Si se indica, solo estos roles ven la opción */
  roles?: RolUsuario[];
}

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ToastContainer],
  selector: 'app-main-layout',
  styleUrl: './main-layout.scss',
  templateUrl: './main-layout.html',
})
export class MainLayout {
  private authService = inject(AuthService);
  protected readonly usuario = this.authService.usuarioActual;

  private readonly opciones: OpcionMenu[] = [
    { texto: 'Ventas', ruta: '/ventas', permiso: 'ventas', icono: 'M3 4h2l2.4 11h10.2L20 7H6.2M9 20h.01M17 20h.01' },
    { texto: 'Productos', ruta: '/productos', permiso: 'productos', icono: 'M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8' },
    { texto: 'Inventario', ruta: '/inventario', permiso: 'inventario', icono: 'M12 3 2 8l10 5 10-5zM2 12.5l10 5 10-5M2 17l10 5 10-5' },
    { texto: 'Historial', ruta: '/historial', soloAdmin: true, icono: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2' }, // HU-5.2
    { texto: 'Usuarios', ruta: '/usuarios', soloAdmin: true, icono: 'M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20M10 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M20 20v-1.5a3.5 3.5 0 0 0-2.5-3.3M15.5 4.2a3.5 3.5 0 0 1 0 6.6' },
    // HU-6.1 / HU-6.2: Reportes habilitados para Administrador y Cajero (el Cajero solo ve Ventas e Inventario)
    { texto: 'Reportes', ruta: '/reportes', roles: ['Administrador', 'Cajero'], permiso: 'reportes', icono: 'M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6' },
    // HU-7.3: "Control financiero" abre el historial (Administrador y Cajero)
    { texto: 'Control financiero', ruta: '/financiero', roles: ['Administrador', 'Cajero'], icono: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M6 9h.01M18 15h.01' },    // Datos del negocio, mesas, categorías y proveedores
    { texto: 'Configuración', ruta: '/configuracion', soloAdmin: true, icono: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1' },
  ];

  protected readonly menu = this.opciones.filter((op) => puedeVer(op, this.usuario()));

  /** Menú lateral desplegable (solo se usa en pantallas pequeñas) */
  protected readonly menuAbierto = signal(false);
  private readonly documento = inject(DOCUMENT);

  constructor() {
    // Datos del negocio (nombre, NIT…) para la comanda y los membretes de reportes
    inject(ConfiguracionService).cargar();
    // Con el menú abierto se bloquea el scroll de la pantalla de fondo
    effect(() => this.documento.body.classList.toggle('sin-scroll', this.menuAbierto()));
    inject(DestroyRef).onDestroy(() => this.documento.body.classList.remove('sin-scroll'));
  }

  alternarMenu(): void {
    this.menuAbierto.update((abierto) => !abierto);
  }

  cerrarMenu(): void {
    this.menuAbierto.set(false);
  }

  @HostListener('document:keydown.escape')
  protected alPulsarEscape(): void {
    this.cerrarMenu();
  }

  logout(): void {
    this.cerrarMenu();
    this.authService.logout();
  }
}

function puedeVer(op: OpcionMenu, u: UsuarioSesion | null): boolean {
  if (op.roles) {
    if (!u || !op.roles.includes(u.rol)) return false;
    // HU-1.4: si además pide un permiso, el usuario (no administrador) debe tenerlo
    return u.rol === 'Administrador' || !op.permiso || !u.permisos || u.permisos.includes(op.permiso);
  }
  if (!u?.permisos || u.rol === 'Administrador') return true;
  if (op.soloAdmin) return false;
  return !op.permiso || u.permisos.includes(op.permiso);
}
