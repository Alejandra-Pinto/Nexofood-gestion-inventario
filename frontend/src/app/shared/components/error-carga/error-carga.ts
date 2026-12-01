import { Component, input, output } from '@angular/core';

/** Aviso de fallo al cargar datos, con la acción para volver a pedirlos. */
@Component({
  selector: 'app-error-carga',
  template: `
    <div class="alerta alerta-error" role="alert">
      <span><span aria-hidden="true">⚠ </span>{{ mensaje() }}</span>
      <button type="button" class="btn btn-secundario btn-sm" (click)="reintentar.emit()">Reintentar</button>
    </div>
  `,
  styles: [`
    :host { display: block; }
    .alerta { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; }
    .btn { min-height: 40px; }
  `],
})
export class ErrorCarga {
  readonly mensaje = input.required<string>();
  readonly reintentar = output<void>();
}
