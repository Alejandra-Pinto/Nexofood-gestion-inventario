import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { DialogoDirective } from './dialogo.directive';

@Component({
  imports: [DialogoDirective],
  template: `
    <button id="abre" type="button" (click)="abierto.set(true)">Abrir</button>
    @if (abierto()) {
      <div class="ventana" role="dialog" aria-modal="true" appDialogo (appDialogoEscape)="escape()">
        <button type="button" class="ventana-cerrar" id="x">×</button>
        <input id="campo" />
        <button type="button" id="ultimo">Aceptar</button>
      </div>
    }
  `,
})
class Anfitrion {
  readonly abierto = signal(false);
  readonly escape = vi.fn();
}

function abrir() {
  const fixture = TestBed.createComponent(Anfitrion);
  fixture.detectChanges();
  const html = fixture.nativeElement as HTMLElement;
  document.body.appendChild(html); // el foco real exige que esté en el documento
  const abre = html.querySelector('#abre') as HTMLButtonElement;
  abre.focus();
  fixture.componentInstance.abierto.set(true);
  fixture.detectChanges();
  return { fixture, html, abre };
}

const tecla = (key: string, shiftKey = false) =>
  document.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }));

describe('DialogoDirective', () => {
  it('al abrir enfoca el primer control útil, no el botón de cerrar', () => {
    const { html } = abrir();
    expect(document.activeElement).toBe(html.querySelector('#campo'));
  });

  it('Escape emite el evento para que la pantalla decida cerrar', () => {
    const { fixture } = abrir();
    tecla('Escape');
    expect(fixture.componentInstance.escape).toHaveBeenCalledOnce();
  });

  it('Tab en el último control vuelve al primero (foco atrapado)', () => {
    const { html } = abrir();
    (html.querySelector('#ultimo') as HTMLElement).focus();
    tecla('Tab');
    expect(document.activeElement).toBe(html.querySelector('#x'));
  });

  it('Shift+Tab en el primero salta al último', () => {
    const { html } = abrir();
    (html.querySelector('#x') as HTMLElement).focus();
    tecla('Tab', true);
    expect(document.activeElement).toBe(html.querySelector('#ultimo'));
  });

  it('si el foco se pierde fuera del diálogo, Tab lo recupera', () => {
    const { html } = abrir();
    (document.activeElement as HTMLElement).blur();
    tecla('Tab');
    expect(html.querySelector('.ventana')?.contains(document.activeElement)).toBe(true);
  });

  it('al cerrar devuelve el foco al elemento que abrió el diálogo', () => {
    const { fixture, abre } = abrir();
    fixture.componentInstance.abierto.set(false);
    fixture.detectChanges();
    expect(document.activeElement).toBe(abre);
  });

  it('cerrado ya no escucha el teclado', () => {
    const { fixture } = abrir();
    fixture.componentInstance.abierto.set(false);
    fixture.detectChanges();
    tecla('Escape');
    expect(fixture.componentInstance.escape).not.toHaveBeenCalled();
  });
});
