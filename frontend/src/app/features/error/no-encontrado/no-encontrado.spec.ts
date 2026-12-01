import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { NoEncontrado } from './no-encontrado';

describe('NoEncontrado (404)', () => {
  function crear() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(NoEncontrado);
    fixture.detectChanges();
    return { fixture, html: fixture.nativeElement as HTMLElement };
  }

  it('explica que la página no existe', () => {
    const { html } = crear();
    expect(html.querySelector('h1')?.textContent).toContain('Página no encontrada');
  });

  it('ofrece volver al inicio', () => {
    const { html } = crear();
    const enlace = html.querySelector('a.btn-primario') as HTMLAnchorElement;
    expect(enlace.getAttribute('href')).toBe('/');
  });

  it('"Volver" regresa a la página anterior', () => {
    const { html } = crear();
    const atras = vi.spyOn(TestBed.inject(Location), 'back').mockImplementation(() => {});
    (html.querySelector('button.btn-secundario') as HTMLButtonElement).click();
    expect(atras).toHaveBeenCalledOnce();
  });
});
