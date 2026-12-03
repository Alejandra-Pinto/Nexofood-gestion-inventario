/**
 * Componente: Configuracion  (ruta /configuracion · solo Administrador)
 * ------------------------------------------------------------------
 * Pestañas:
 *   - Negocio:     nombre, NIT, dirección y teléfono (salen en la comanda y los reportes)
 *   - Mesas:       cuántas mesas tiene el local (las ve el mesero en "Mis mesas")
 *   - Pedidos:     hora del cierre automático de pedidos de días anteriores (o desactivarlo)
 *   - Categorías:  crear, renombrar y eliminar (solo si ningún producto la usa)
 *   - Proveedores: crear, renombrar y activar/desactivar (no se borran: tienen ingresos)
 */
import { Component, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ConfiguracionService } from '../../../core/services/configuracion.service';
import { ToastService } from '../../../core/services/toast.service';
import { CategoriaConUso, MAX_MESAS, ProveedorConUso } from '../../../core/models/configuracion.model';
import { textoHora } from '../../../core/utils/pedidos-vencidos';

export type PestanaConfig = 'negocio' | 'mesas' | 'pedidos' | 'categorias' | 'proveedores';

/** Mensaje legible a partir del error del backend */
export function mensajeError(e: HttpErrorResponse, porDefecto: string): string {
  const msg = e?.error?.message;
  return Array.isArray(msg) ? msg.join('. ') : (msg ?? porDefecto);
}

@Component({
  selector: 'app-configuracion',
  imports: [ReactiveFormsModule, FormsModule],
  templateUrl: './configuracion.html',
  styleUrl: './configuracion.scss',
})
export class Configuracion {
  private service = inject(ConfiguracionService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);

  protected readonly MAX_MESAS = MAX_MESAS;
  protected pestana = signal<PestanaConfig>('negocio');
  protected cargando = signal(true);
  protected errorCarga = signal(false);
  protected guardando = signal(false);
  protected error = signal<string | null>(null);

  // ---------- Negocio ----------
  protected form = this.fb.nonNullable.group({
    nombre_negocio: ['', [Validators.required, Validators.maxLength(100)]],
    nit: ['', [Validators.maxLength(30), Validators.pattern(/^[0-9.\- ]*$/)]],
    direccion: ['', Validators.maxLength(150)],
    telefono: ['', [Validators.maxLength(30), Validators.pattern(/^[0-9+()\- ]*$/)]],
  });
  protected readonly negocio = this.service.negocio;
  protected readonly nombreMayus = this.service.nombreMayus;
  protected readonly contacto = this.service.contacto;

  // ---------- Mesas ----------
  protected mesas = signal(8);
  protected readonly listaMesas = computed(() => Array.from({ length: this.mesas() }, (_, i) => i + 1));
  protected readonly mesasCambiaron = computed(() => this.mesas() !== this.negocio().numero_mesas);

  // ---------- Pedidos: cierre automático ----------
  protected readonly HORAS = Array.from({ length: 24 }, (_, h) => ({ valor: h, texto: textoHora(h) }));
  protected cierreActivo = signal(true);
  protected horaCierre = signal(12);
  protected readonly cierreCambio = computed(() => {
    const guardada = this.negocio().hora_cierre_automatico;
    const nueva = this.cierreActivo() ? this.horaCierre() : null;
    return nueva !== (guardada ?? null);
  });
  protected readonly textoHoraCierre = computed(() => textoHora(this.horaCierre()));

  // ---------- Categorías ----------
  protected categorias = signal<CategoriaConUso[]>([]);
  protected nuevaCategoria = signal('');
  protected editandoCategoria = signal<number | null>(null);
  protected nombreEditado = signal('');
  protected confirmarEliminar = signal<number | null>(null);

  // ---------- Proveedores ----------
  protected proveedores = signal<ProveedorConUso[]>([]);
  protected nuevoProveedor = signal('');
  protected editandoProveedor = signal<number | null>(null);

  constructor() {
    this.cargarTodo();
  }

  cargarTodo(): void {
    this.cargando.set(true);
    this.errorCarga.set(false);
    this.service.obtener().subscribe({
      next: (c) => {
        this.form.reset({
          nombre_negocio: c.nombre_negocio,
          nit: c.nit ?? '',
          direccion: c.direccion ?? '',
          telefono: c.telefono ?? '',
        });
        this.mesas.set(c.numero_mesas);
        this.cierreActivo.set(c.hora_cierre_automatico !== null && c.hora_cierre_automatico !== undefined);
        this.horaCierre.set(c.hora_cierre_automatico ?? 12);
        this.cargando.set(false);
      },
      error: () => {
        this.errorCarga.set(true);
        this.cargando.set(false);
      },
    });
    this.service.categorias().subscribe({ next: (l) => this.categorias.set(l), error: () => undefined });
    this.service.proveedores().subscribe({ next: (l) => this.proveedores.set(l), error: () => undefined });
  }

  cambiarPestana(p: PestanaConfig): void {
    this.pestana.set(p);
    this.error.set(null);
    this.editandoCategoria.set(null);
    this.editandoProveedor.set(null);
    this.confirmarEliminar.set(null);
  }

  protected invalido(campo: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[campo];
    return c.invalid && (c.touched || c.dirty);
  }

  // ===================== Negocio =====================
  guardarNegocio(): void {
    if (this.guardando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.guardar({ nombre_negocio: v.nombre_negocio, nit: v.nit, direccion: v.direccion, telefono: v.telefono }, 'Datos del negocio guardados');
  }

  // ===================== Mesas =====================
  cambiarMesas(n: number): void {
    if (!Number.isFinite(n)) return;
    this.mesas.set(Math.min(MAX_MESAS, Math.max(1, Math.round(n))));
    this.error.set(null);
  }

  guardarMesas(): void {
    if (this.guardando() || !this.mesasCambiaron()) return;
    this.guardar({ numero_mesas: this.mesas() }, `Ahora el local tiene ${this.mesas()} mesas`, () =>
      this.mesas.set(this.negocio().numero_mesas),
    );
  }

  // ===================== Pedidos: cierre automático =====================
  guardarCierre(): void {
    if (this.guardando() || !this.cierreCambio()) return;
    const hora = this.cierreActivo() ? Number(this.horaCierre()) : null;
    this.guardar(
      { hora_cierre_automatico: hora },
      hora === null ? 'Cierre automático desactivado' : `Cierre automático a las ${textoHora(hora)}`,
    );
  }

  private guardar(cambios: object, ok: string, alFallar?: () => void): void {
    this.guardando.set(true);
    this.error.set(null);
    this.service.actualizar(cambios).subscribe({
      next: () => {
        this.guardando.set(false);
        this.form.markAsPristine();
        this.toast.exito(ok);
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        this.error.set(mensajeError(e, 'No se pudieron guardar los cambios.'));
        alFallar?.();
      },
    });
  }

  // ===================== Categorías =====================
  agregarCategoria(): void {
    const nombre = this.nuevaCategoria().trim();
    if (!nombre || this.guardando()) return;
    this.guardando.set(true);
    this.error.set(null);
    this.service.crearCategoria(nombre).subscribe({
      next: (c) => {
        this.guardando.set(false);
        this.nuevaCategoria.set('');
        this.categorias.update((l) => [...l, { ...c, productos: 0 }].sort((a, b) => a.nombre.localeCompare(b.nombre)));
        this.toast.exito(`Categoría "${c.nombre}" creada`);
      },
      error: (e: HttpErrorResponse) => this.fallo(e, 'No se pudo crear la categoría.'),
    });
  }

  editarCategoria(c: CategoriaConUso): void {
    this.editandoCategoria.set(c.id_categoria);
    this.nombreEditado.set(c.nombre);
    this.confirmarEliminar.set(null);
    this.error.set(null);
  }

  guardarCategoria(c: CategoriaConUso): void {
    const nombre = this.nombreEditado().trim();
    if (!nombre || this.guardando()) return;
    if (nombre === c.nombre) {
      this.editandoCategoria.set(null);
      return;
    }
    this.guardando.set(true);
    this.service.renombrarCategoria(c.id_categoria, nombre).subscribe({
      next: (r) => {
        this.guardando.set(false);
        this.editandoCategoria.set(null);
        this.categorias.update((l) =>
          l.map((x) => (x.id_categoria === c.id_categoria ? { ...x, nombre: r.nombre } : x)).sort((a, b) => a.nombre.localeCompare(b.nombre)),
        );
        this.toast.exito('Categoría renombrada');
      },
      error: (e: HttpErrorResponse) => this.fallo(e, 'No se pudo renombrar la categoría.'),
    });
  }

  eliminarCategoria(c: CategoriaConUso): void {
    if (this.guardando()) return;
    if (this.confirmarEliminar() !== c.id_categoria) {
      this.confirmarEliminar.set(c.id_categoria);
      return;
    }
    this.guardando.set(true);
    this.service.eliminarCategoria(c.id_categoria).subscribe({
      next: (r) => {
        this.guardando.set(false);
        this.confirmarEliminar.set(null);
        this.categorias.update((l) => l.filter((x) => x.id_categoria !== c.id_categoria));
        this.toast.exito(r.mensaje);
      },
      error: (e: HttpErrorResponse) => {
        this.confirmarEliminar.set(null);
        this.fallo(e, 'No se pudo eliminar la categoría.');
      },
    });
  }

  // ===================== Proveedores =====================
  agregarProveedor(): void {
    const nombre = this.nuevoProveedor().trim();
    if (!nombre || this.guardando()) return;
    this.guardando.set(true);
    this.error.set(null);
    this.service.crearProveedor(nombre).subscribe({
      next: (p) => {
        this.guardando.set(false);
        this.nuevoProveedor.set('');
        this.proveedores.update((l) => this.ordenarProveedores([...l, { ...p, ingresos: 0 }]));
        this.toast.exito(`Proveedor "${p.nombre}" creado`);
      },
      error: (e: HttpErrorResponse) => this.fallo(e, 'No se pudo crear el proveedor.'),
    });
  }

  editarProveedor(p: ProveedorConUso): void {
    this.editandoProveedor.set(p.id_proveedor);
    this.nombreEditado.set(p.nombre);
    this.error.set(null);
  }

  guardarProveedor(p: ProveedorConUso): void {
    const nombre = this.nombreEditado().trim();
    if (!nombre || this.guardando()) return;
    if (nombre === p.nombre) {
      this.editandoProveedor.set(null);
      return;
    }
    this.actualizarProveedor(p, { nombre }, 'Proveedor renombrado');
  }

  alternarProveedor(p: ProveedorConUso): void {
    if (this.guardando()) return;
    this.actualizarProveedor(
      p,
      { estado_activo: !p.estado_activo },
      p.estado_activo ? `"${p.nombre}" ya no aparece al registrar ingresos` : `"${p.nombre}" activado`,
    );
  }

  private actualizarProveedor(p: ProveedorConUso, cambios: { nombre?: string; estado_activo?: boolean }, ok: string): void {
    this.guardando.set(true);
    this.error.set(null);
    this.service.actualizarProveedor(p.id_proveedor, cambios).subscribe({
      next: (r) => {
        this.guardando.set(false);
        this.editandoProveedor.set(null);
        this.proveedores.update((l) =>
          this.ordenarProveedores(l.map((x) => (x.id_proveedor === p.id_proveedor ? { ...x, nombre: r.nombre, estado_activo: r.estado_activo } : x))),
        );
        this.toast.exito(ok);
      },
      error: (e: HttpErrorResponse) => this.fallo(e, 'No se pudo actualizar el proveedor.'),
    });
  }

  private ordenarProveedores(l: ProveedorConUso[]): ProveedorConUso[] {
    return [...l].sort((a, b) => Number(b.estado_activo) - Number(a.estado_activo) || a.nombre.localeCompare(b.nombre));
  }

  private fallo(e: HttpErrorResponse, porDefecto: string): void {
    this.guardando.set(false);
    this.error.set(mensajeError(e, porDefecto));
  }
}
