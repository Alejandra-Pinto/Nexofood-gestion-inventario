/**
 * Directiva: appDialogo
 * ------------------------------------------------------------------
 * Comportamiento de accesibilidad de los diálogos modales:
 *  - Al abrir, el foco pasa al diálogo (al primer control útil, no al botón "×").
 *  - Tab y Shift+Tab quedan atrapados dentro: no se llega a la pantalla de fondo.
 *  - Escape emite `appDialogoEscape`; la pantalla decide si cierra
 *    (p. ej. no mientras hay un guardado en curso).
 *  - Al cerrar, el foco vuelve al elemento que abrió el diálogo.
 *
 * Uso:
 *   <div class="ventana" role="dialog" aria-modal="true" aria-labelledby="..."
 *        appDialogo (appDialogoEscape)="cerrar()">
 *
 * Si hay varios diálogos abiertos, solo responde el último en abrirse.
 */
import { DOCUMENT } from '@angular/common';
import { AfterViewInit, Directive, ElementRef, OnDestroy, inject, output } from '@angular/core';

const ENFOCABLES = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/** Diálogos abiertos, en orden de apertura (el último es el que recibe el teclado) */
const abiertos: DialogoDirective[] = [];

@Directive({ selector: '[appDialogo]' })
export class DialogoDirective implements AfterViewInit, OnDestroy {
  readonly escape = output<void>({ alias: 'appDialogoEscape' });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly documento = inject(DOCUMENT);
  private elementoPrevio: HTMLElement | null = null;

  private readonly alTeclear = (e: KeyboardEvent): void => {
    if (abiertos[abiertos.length - 1] !== this) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      this.escape.emit();
      return;
    }
    if (e.key !== 'Tab') return;

    const lista = this.enfocables();
    if (lista.length === 0) {
      e.preventDefault();
      this.host.focus();
      return;
    }
    const primero = lista[0];
    const ultimo = lista[lista.length - 1];
    const activo = this.documento.activeElement;
    const dentro = activo !== null && this.host.contains(activo);

    if (e.shiftKey && (!dentro || activo === primero || activo === this.host)) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && (!dentro || activo === ultimo)) {
      e.preventDefault();
      primero.focus();
    }
  };

  ngAfterViewInit(): void {
    this.elementoPrevio = this.documento.activeElement as HTMLElement | null;
    if (!this.host.hasAttribute('tabindex')) this.host.setAttribute('tabindex', '-1');

    abiertos.push(this);
    this.documento.addEventListener('keydown', this.alTeclear);

    const inicial =
      this.host.querySelector<HTMLElement>('[autofocus]') ??
      this.enfocables().find((el) => !el.classList.contains('ventana-cerrar')) ??
      this.host;
    inicial.focus();
  }

  ngOnDestroy(): void {
    this.documento.removeEventListener('keydown', this.alTeclear);
    const i = abiertos.indexOf(this);
    if (i >= 0) abiertos.splice(i, 1);

    // El elemento que abrió el diálogo puede haber desaparecido: entonces no se toca el foco
    if (this.elementoPrevio?.isConnected) this.elementoPrevio.focus();
  }

  private enfocables(): HTMLElement[] {
    return Array.from(this.host.querySelectorAll<HTMLElement>(ENFOCABLES));
  }
}
