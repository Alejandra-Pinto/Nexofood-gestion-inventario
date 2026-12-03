import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PermisoUsuario, RolUsuario } from '../models/usuario.model';

export interface UsuarioSesion {
  nombre: string;
  rol: RolUsuario;
  permisos: PermisoUsuario[];
}

export interface LoginResponse {
  access_token: string;
  usuario: UsuarioSesion;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private api = environment.apiUrl;

  readonly usuarioActual = signal<UsuarioSesion | null>(this.obtenerSesionGuardada());

  private obtenerSesionGuardada(): UsuarioSesion | null {
    try {
      const data = localStorage.getItem('usuario');
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  }

  login(credenciales: { credencial: string; password: string }) {
    return this.http.post<LoginResponse>(`${this.api}/auth/login`, credenciales).pipe(
      tap((res) => {
        localStorage.setItem('access_token', res.access_token);
        localStorage.setItem('usuario', JSON.stringify(res.usuario));
        this.usuarioActual.set(res.usuario);
      }),
    );
  }

  logout(): void {
    localStorage.removeItem('access_token');
    localStorage.removeItem('usuario');
    this.usuarioActual.set(null);
    this.router.navigate(['/login']);
  }

  /** PATCH /auth/password -> el usuario en sesión cambia su propia contraseña */
  cambiarPassword(password_actual: string, password_nueva: string) {
    return this.http.patch<{ mensaje: string }>(`${this.api}/auth/password`, {
      password_actual,
      password_nueva,
    });
  }

  estaAutenticado(): boolean {
    return !!localStorage.getItem('access_token');
  }

  /**
   * Pantalla a la que entra cada usuario al iniciar sesión, según su rol y sus permisos (HU-1.4).
   * Nunca manda a una pantalla que el usuario no tenga permitida.
   */
  obtenerRutaInicial(): string {
    const usuario = this.usuarioActual();
    if (!usuario) return '/login';
    if (usuario.rol === 'Administrador') return '/productos';

    const permisos = usuario.permisos ?? [];
    if (permisos.includes('productos')) return '/productos';
    if (permisos.includes('ventas')) {
      // El cajero entra a cobrar; el mesero, a sus mesas (HU-3.1)
      return usuario.rol === 'Cajero' ? '/ventas/cobrar' : '/ventas/mesas';
    }
    if (permisos.includes('inventario')) return '/inventario';
    if (usuario.rol === 'Cajero' && permisos.includes('reportes')) return '/reportes';
    // Sin funcionalidades habilitadas: solo puede cambiar su contraseña
    return '/cambiar-contrasena';
  }
}

