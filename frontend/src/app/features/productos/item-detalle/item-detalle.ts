/**
 * Componente: ItemDetalle (tarjeta "VER DETALLES" · Prototipo 12)
 * ------------------------------------------------------------------
 * Muestra toda la información de un producto o insumo consultando
 * GET /products/:id.
 *
 * HU-2.2 · SCRUM-194 Confidencialidad del costo de fabricación
 *   - El bloque "COSTO (SOLO ADMIN)" se renderiza solo si el usuario es
 *     Administrador Y el backend envió el campo. Para los demás roles el
 *     bloque NO existe en el DOM (ni "$0", ni "—", ni "oculto").
 *   - La protección real está en el backend (ConfidencialidadInterceptor):
 *     a un no-admin el campo ni siquiera le llega en el JSON.
 *
 * Edición (solo Administrador · PATCH /products/:id)
 *   - Botón "Editar" que abre el formulario en la misma tarjeta.
 *   - Se puede cambiar nombre, categoría, stock mínimo, costo, precio de venta
 *     (solo productos) y si el ítem está activo para la venta.
 *   - El stock NO se edita aquí: cambia con ingresos y salidas de inventario.
 */
import { ItemImagen } from '../../../shared/components/item-imagen/item-imagen';
import { Component, computed, inject, input, output, signal, effect } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { InventarioService } from '../../../core/services/inventario.service';
import { AuthService } from '../../../core/services/auth.service';
import { ActualizarItem, Categoria, ItemInventario, tieneCosto } from '../../../core/models/item-inventario.model';
import { StockBadge } from '../../../shared/components/stock-badge/stock-badge';

@Component({
  selector: 'app-item-detalle',
  imports: [CurrencyPipe, ReactiveFormsModule, StockBadge, ItemImagen],
  templateUrl: './item-detalle.html',
  styleUrl: './item-detalle.scss',
})
export class ItemDetalle {
  private service = inject(InventarioService);
  private auth = inject(AuthService);
  private fb = inject(FormBuilder);

  /** Id del ítem a consultar */
  readonly idItem = input.required<number>();
  /** Nombre de la categoría (la lista ya la tiene cargada) */
  readonly categoria = input<string>('—');
  readonly cerrado = output<void>();
  /** Se emite con el ítem ya guardado para que la lista se actualice */
  readonly actualizado = output<ItemInventario>();

  protected item = signal<ItemInventario | null>(null);
  protected cargando = signal(true);
  protected error = signal(false);

  protected readonly esAdmin = computed(() => this.auth.usuarioActual()?.rol === 'Administrador');

  /** Costo a mostrar, o null si el bloque no debe existir */
  protected costo = computed<number | null>(() => {
    const item = this.item();
    if (!this.esAdmin() || !item || !tieneCosto(item)) return null;
    return item.costo_fabricacion;
  });

  // ---------- Edición (solo Administrador) ----------
  protected editando = signal(false);
  protected guardando = signal(false);
  protected errorGuardar = signal<string | null>(null);
  protected guardadoOk = signal(false);
  protected categorias = signal<Categoria[]>([]);

  private static readonly ENTERO = /^\d+$/;

  protected form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(80)]],
    id_categoria: [0, [Validators.required, Validators.min(1)]],
    stock_minimo: [0, [Validators.required, Validators.min(0), Validators.pattern(ItemDetalle.ENTERO)]],
    costo_fabricacion: [0, [Validators.required, Validators.min(0), Validators.pattern(ItemDetalle.ENTERO)]],
    precio_venta: [0, [Validators.required, Validators.min(1), Validators.pattern(ItemDetalle.ENTERO)]],
    imagen_url: ['', [Validators.maxLength(500), Validators.pattern(/^\s*(https:\/\/\S+)?\s*$/)]],
    estado_activo: [true],
  });

  /** true si el control se tocó y tiene error */
  protected invalido(campo: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[campo];
    return c.invalid && (c.touched || c.dirty);
  }

  /** Abre el formulario con los datos actuales del ítem */
  editar(): void {
    const i = this.item();
    if (!i || !this.esAdmin()) return;
    this.form.reset({
      nombre: i.nombre,
      id_categoria: i.id_categoria,
      stock_minimo: i.stock_minimo,
      costo_fabricacion: i.costo_fabricacion ?? 0,
      precio_venta: i.precio_venta,
      imagen_url: i.imagen_url ?? '',
      estado_activo: i.estado_activo,
    });
    // Un insumo no tiene precio de venta: el control no se valida
    if (i.tipo_item === 'INSUMO') this.form.controls.precio_venta.disable();
    else this.form.controls.precio_venta.enable();
    // El costo solo se edita si llegó del backend (solo Administrador)
    if (tieneCosto(i)) this.form.controls.costo_fabricacion.enable();
    else this.form.controls.costo_fabricacion.disable();

    this.errorGuardar.set(null);
    this.guardadoOk.set(false);
    this.editando.set(true);
    if (this.categorias().length === 0) {
      this.service.categorias().subscribe({ next: (c) => this.categorias.set(c) });
    }
  }

  cancelarEdicion(): void {
    this.editando.set(false);
    this.errorGuardar.set(null);
  }

  /** Envía solo los campos editables a PATCH /products/:id */
  guardar(): void {
    const i = this.item();
    if (!i || this.guardando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const cambios: ActualizarItem = {
      nombre: v.nombre,
      id_categoria: Number(v.id_categoria),
      stock_minimo: Number(v.stock_minimo),
      estado_activo: v.estado_activo,
      imagen_url: v.imagen_url.trim() || null,
    };
    if (i.tipo_item === 'PRODUCTO') cambios.precio_venta = Number(v.precio_venta);
    if (this.form.controls.costo_fabricacion.enabled) cambios.costo_fabricacion = Number(v.costo_fabricacion);

    this.guardando.set(true);
    this.errorGuardar.set(null);
    this.service.actualizar(i.id_item, cambios).subscribe({
      next: (actualizado) => {
        this.item.set(actualizado);
        this.guardando.set(false);
        this.editando.set(false);
        this.guardadoOk.set(true);
        this.actualizado.emit(actualizado);
      },
      error: (e: HttpErrorResponse) => {
        this.guardando.set(false);
        const msg = e.error?.message;
        this.errorGuardar.set(
          Array.isArray(msg) ? msg.join('. ') : (msg ?? 'No se pudieron guardar los cambios. Intenta de nuevo.'),
        );
      },
    });
  }

  constructor() {
    effect(() => {
      const id = this.idItem();
      this.editando.set(false);
      this.guardadoOk.set(false);
      this.cargando.set(true);
      this.error.set(false);
      this.service.obtener(id).subscribe({
        next: (i) => {
          this.item.set(i);
          this.cargando.set(false);
        },
        error: () => {
          this.error.set(true);
          this.cargando.set(false);
        },
      });
    });
  }
}
