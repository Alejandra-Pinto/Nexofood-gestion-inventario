import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';

/**
 * Imagen de un producto. Rellena el contenedor donde se coloque (el padre define tamaño y borde).
 *
 * - Si el producto tiene `src`, la muestra con carga diferida y un fundido suave.
 * - Si no tiene imagen, o falla al cargar, muestra la inicial del nombre sobre el fondo de la marca.
 *
 * La inicial se dibuja con CSS (data-inicial + ::before), así no se mezcla con el texto de la página
 * ni la leen los lectores de pantalla: el nombre del producto ya aparece escrito al lado.
 */
@Component({
  selector: 'app-item-imagen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="inicial" aria-hidden="true" [attr.data-inicial]="inicial()"></span>
    @if (mostrar()) {
      <img
        class="img"
        [class.lista]="cargada()"
        [src]="src()"
        alt=""
        loading="lazy"
        decoding="async"
        (load)="cargada.set(true)"
        (error)="fallo.set(true)"
      />
    }
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      width: 100%;
      height: 100%;
      overflow: hidden;
      border-radius: inherit;
      background: linear-gradient(145deg, #7b272b, var(--brasa));
    }
    .inicial {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      font-family: var(--fuente-titulos);
      font-size: inherit;
      font-weight: 600;
      color: var(--dorado);
    }
    .inicial::before { content: attr(data-inicial); }
    .img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
      opacity: 0;
      transition: opacity 0.3s var(--ease);
    }
    .img.lista { opacity: 1; }
  `,
})
export class ItemImagen {
  /** URL de la imagen; puede venir vacía si el producto no tiene */
  readonly src = input<string | null | undefined>();
  /** Nombre del producto: de aquí sale la inicial de respaldo */
  readonly nombre = input<string | null | undefined>();

  /** Se reinician al cambiar la imagen (por ejemplo, al editar el producto) */
  protected readonly fallo = linkedSignal<boolean>(() => (this.src(), false));
  protected readonly cargada = linkedSignal<boolean>(() => (this.src(), false));

  protected readonly mostrar = computed(() => !!this.src()?.trim() && !this.fallo());
  protected readonly inicial = computed(() => (this.nombre()?.trim().charAt(0) ?? '?').toUpperCase() || '?');
}
