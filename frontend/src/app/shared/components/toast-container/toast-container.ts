import { Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';

/**
 * Pila de notificaciones. Va una sola vez en MainLayout.
 * Escritorio: esquina superior derecha. Móvil: abajo, al alcance del pulgar.
 */
@Component({
  selector: 'app-toast-container',
  template: `
    <div class="pila" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div class="toast" [class]="t.tipo" animate.leave="saliendo" [attr.role]="t.tipo === 'error' ? 'alert' : 'status'">
          <span class="icono" aria-hidden="true">
            @switch (t.tipo) {
              @case ('exito') {
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
              }
              @case ('error') {
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v5M12 16.5v.01" /><path d="M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /></svg>
              }
              @default {
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.6v.01" /></svg>
              }
            }
          </span>
          <div class="texto">
            <span class="titulo">{{ t.tipo === 'exito' ? 'Listo' : t.tipo === 'error' ? 'Algo salió mal' : 'Aviso' }}</span>
            <span class="mensaje">{{ t.mensaje }}</span>
          </div>
          <button type="button" class="cerrar" aria-label="Cerrar notificación" (click)="toast.descartar(t.id)">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
          @if (t.duracionMs > 0) {
            <span class="tiempo" [style.animation-duration.ms]="t.duracionMs"></span>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .pila { position: fixed; top: 20px; right: 20px; z-index: 1000; display: flex; flex-direction: column; gap: 10px;
            width: min(400px, calc(100vw - 40px)); pointer-events: none; }
    .toast { pointer-events: auto; position: relative; overflow: hidden; display: grid; grid-template-columns: auto minmax(0, 1fr) auto;
             align-items: start; gap: 12px; padding: 14px 12px 17px 14px; border-radius: 16px; color: var(--marfil);
             background: linear-gradient(160deg, #4a1519, var(--brasa)); border: 1px solid rgb(255 255 255 / 0.09);
             box-shadow: 0 18px 40px -12px rgb(27 12 14 / 0.55), 0 2px 6px rgb(0 0 0 / 0.2);
             animation: entrar 0.4s var(--ease) both; }
    .icono { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 50%; }
    .icono svg { width: 18px; height: 18px; }
    .exito .icono { background: rgb(74 222 128 / 0.16); color: #4ade80; }
    .error .icono { background: rgb(248 113 113 / 0.16); color: #f87171; }
    .info .icono { background: rgb(201 162 39 / 0.2); color: var(--dorado); }
    .texto { display: flex; flex-direction: column; gap: 2px; min-width: 0; padding-top: 1px; }
    .titulo { font-size: 0.7rem; font-weight: 700; letter-spacing: 0.09em; text-transform: uppercase; color: rgb(245 239 230 / 0.6); }
    .mensaje { font-size: 0.92rem; line-height: 1.4; overflow-wrap: anywhere; }
    .cerrar { display: grid; place-items: center; width: 28px; height: 28px; margin-top: 3px; padding: 0; border: 0; border-radius: 8px;
              background: transparent; color: rgb(245 239 230 / 0.55); cursor: pointer; transition: background-color 0.16s, color 0.16s; }
    .cerrar svg { width: 14px; height: 14px; }
    .cerrar:hover { background: rgb(255 255 255 / 0.1); color: #fff; }
    .cerrar:focus-visible { outline: 2px solid var(--dorado); outline-offset: 0; }
    /* Barra que se consume: indica cuánto falta para que el aviso se cierre */
    .tiempo { position: absolute; left: 0; bottom: 0; width: 100%; height: 3px; transform-origin: left;
              animation: consumir linear forwards; }
    .exito .tiempo { background: #4ade80; }
    .error .tiempo { background: #f87171; }
    .info .tiempo { background: var(--dorado); }
    .saliendo { animation: salir 0.24s ease-in forwards; }
    @keyframes entrar { from { opacity: 0; transform: translateY(-12px) scale(0.97); } }
    @keyframes entrar-abajo { from { opacity: 0; transform: translateY(14px) scale(0.97); } }
    @keyframes consumir { to { transform: scaleX(0); } }
    @keyframes salir { to { opacity: 0; transform: translateX(28px) scale(0.97); } }
    @media (max-width: 640px) {
      .pila { top: auto; right: 12px; left: 12px; width: auto; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); flex-direction: column-reverse; }
      .toast { animation-name: entrar-abajo; }
    }
  `],
})
export class ToastContainer {
  protected toast = inject(ToastService);
}
