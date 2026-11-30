/**
 * Pantalla "Detalle del producto" (ruta /productos/:id)
 * ------------------------------------------------------------------
 * Antes el detalle se abría arriba de la tabla y, con una lista larga, el usuario
 * no veía que algo había pasado. Ahora es una pantalla propia con botón "Volver".
 *
 * Reutiliza la tarjeta ItemDetalle (ver, editar, costo solo Administrador).
 */
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { InventarioService } from '../../../core/services/inventario.service';
import { ItemInventario } from '../../../core/models/item-inventario.model';
import { ItemDetalle } from '../item-detalle/item-detalle';

@Component({
  selector: 'app-item-detalle-pagina',
  imports: [ItemDetalle, RouterLink],
  templateUrl: './item-detalle-pagina.html',
  styleUrl: './item-detalle-pagina.scss',
})
export class ItemDetallePagina {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private service = inject(InventarioService);

  /** Id de la URL (/productos/:id). NaN si no es un número */
  protected readonly id = toSignal(this.route.paramMap.pipe(map((p) => Number(p.get('id')))), {
    initialValue: NaN,
  });
  protected readonly idValido = computed(() => Number.isInteger(this.id()) && this.id() > 0);

  /** Para mostrar el nombre de la categoría (la tarjeta lo recibe ya resuelto) */
  private categorias = toSignal(this.service.categorias(), { initialValue: [] });
  private idCategoria = signal<number | null>(null);
  protected readonly categoria = computed(
    () => this.categorias().find((c) => c.id_categoria === this.idCategoria())?.nombre ?? '—',
  );

  constructor() {
    // La pantalla anterior pudo quedar scrolleada: se abre siempre desde arriba
    window.scrollTo({ top: 0 });
    // Id de categoría del ítem (la tarjeta carga el resto del detalle por su cuenta)
    const sub = this.route.paramMap.subscribe((p) => {
      const id = Number(p.get('id'));
      this.idCategoria.set(null);
      if (Number.isInteger(id) && id > 0) {
        this.service.obtener(id).subscribe({
          next: (i) => this.idCategoria.set(i.id_categoria),
          error: () => undefined, // la tarjeta ya muestra el error
        });
      }
    });
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }

  /** El Administrador editó el ítem: la categoría mostrada se actualiza */
  protected alActualizar(item: ItemInventario): void {
    this.idCategoria.set(item.id_categoria);
  }

  protected volver(): void {
    void this.router.navigate(['/productos']);
  }
}
