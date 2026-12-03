/**
 * Servicio: ConfiguracionService
 * ------------------------------------------------------------------
 * - `negocio`: datos del negocio en memoria (nombre, NIT, dirección, teléfono, mesas).
 *   Se cargan una vez al entrar al sistema (MainLayout) y los usan la comanda
 *   y los membretes de los reportes.
 * - Pantalla "Configuración" (solo Administrador): datos del negocio, mesas,
 *   categorías y proveedores.
 */
import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ActualizarConfiguracion,
  CategoriaConUso,
  CONFIGURACION_POR_DEFECTO,
  ConfiguracionNegocio,
  ProveedorConUso,
} from '../models/configuracion.model';
import { textoHora } from '../utils/pedidos-vencidos';

@Injectable({ providedIn: 'root' })
export class ConfiguracionService {
  // Opcional: en pruebas de componentes sin HttpClient el servicio sigue funcionando
  private http = inject(HttpClient, { optional: true });
  private api = `${environment.apiUrl}/configuracion`;

  readonly negocio = signal<ConfiguracionNegocio>({ ...CONFIGURACION_POR_DEFECTO });

  /** Nombre en mayúsculas para comandas y membretes ("CHORI COMPANY") */
  readonly nombreMayus = computed(() => this.negocio().nombre_negocio.toUpperCase());

  /** "NIT 900.123.456-7 · Cra 5 # 10-20 · Tel. 312 000 0000" (vacío si no hay datos) */
  readonly contacto = computed(() => {
    const n = this.negocio();
    return [n.nit ? `NIT ${n.nit}` : '', n.direccion ?? '', n.telefono ? `Tel. ${n.telefono}` : '']
      .filter(Boolean)
      .join(' · ');
  });

  /** "12:00 m.", "3:00 p. m."… o null si el Administrador desactivó el cierre automático */
  readonly horaCierreTexto = computed(() => {
    const h = this.negocio().hora_cierre_automatico;
    return h === null || h === undefined ? null : textoHora(h);
  });

  /** GET /configuracion -> actualiza `negocio` (si falla se quedan los valores por defecto) */
  cargar(): void {
    this.http?.get<ConfiguracionNegocio>(this.api).subscribe({
      next: (c) => this.negocio.set(c),
      error: () => undefined,
    });
  }

  /** GET /configuracion (para la pantalla de Configuración) */
  obtener() {
    return this.http!.get<ConfiguracionNegocio>(this.api).pipe(tap((c) => this.negocio.set(c)));
  }

  /** PATCH /configuracion (solo Administrador) */
  actualizar(cambios: ActualizarConfiguracion) {
    return this.http!.patch<ConfiguracionNegocio>(this.api, cambios).pipe(tap((c) => this.negocio.set(c)));
  }

  // ---------- Categorías ----------
  categorias() {
    return this.http!.get<CategoriaConUso[]>(`${this.api}/categorias`);
  }
  crearCategoria(nombre: string) {
    return this.http!.post<{ id_categoria: number; nombre: string }>(`${this.api}/categorias`, { nombre });
  }
  renombrarCategoria(id: number, nombre: string) {
    return this.http!.patch<{ id_categoria: number; nombre: string }>(`${this.api}/categorias/${id}`, { nombre });
  }
  eliminarCategoria(id: number) {
    return this.http!.delete<{ mensaje: string }>(`${this.api}/categorias/${id}`);
  }

  // ---------- Proveedores ----------
  proveedores() {
    return this.http!.get<ProveedorConUso[]>(`${this.api}/proveedores`);
  }
  crearProveedor(nombre: string) {
    return this.http!.post<ProveedorConUso>(`${this.api}/proveedores`, { nombre });
  }
  actualizarProveedor(id: number, cambios: { nombre?: string; estado_activo?: boolean }) {
    return this.http!.patch<ProveedorConUso>(`${this.api}/proveedores/${id}`, cambios);
  }
}
