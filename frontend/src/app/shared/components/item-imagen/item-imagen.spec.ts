/**
 * Pruebas de la imagen de producto: con imagen, sin imagen y con imagen rota.
 */
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ItemImagen } from './item-imagen';

@Component({
  imports: [ItemImagen],
  template: `<app-item-imagen [src]="src()" [nombre]="nombre()" />`,
})
class Anfitrion {
  src = signal<string | null | undefined>(null);
  nombre = signal('chori clásico');
}

describe('ItemImagen', () => {
  async function crear() {
    await TestBed.configureTestingModule({ imports: [Anfitrion] }).compileComponents();
    const fixture = TestBed.createComponent(Anfitrion);
    await fixture.whenStable();
    return { fixture, html: fixture.nativeElement as HTMLElement };
  }

  it('sin imagen muestra la inicial en mayúscula y no pinta <img>', async () => {
    const { html } = await crear();
    expect(html.querySelector('img')).toBeNull();
    expect(html.querySelector('.inicial')?.getAttribute('data-inicial')).toBe('C');
  });

  it('la inicial no se mezcla con el texto de la página', async () => {
    const { html } = await crear();
    expect(html.textContent?.trim()).toBe('');
  });

  it('con imagen pinta <img> decorativo con carga diferida', async () => {
    const { fixture, html } = await crear();
    fixture.componentInstance.src.set('https://ejemplo.com/chori.jpg');
    await fixture.whenStable();
    const img = html.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('https://ejemplo.com/chori.jpg');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('alt')).toBe('');
  });

  it('si la imagen falla vuelve a la inicial', async () => {
    const { fixture, html } = await crear();
    fixture.componentInstance.src.set('https://ejemplo.com/rota.jpg');
    await fixture.whenStable();
    html.querySelector('img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(html.querySelector('img')).toBeNull();
    expect(html.querySelector('.inicial')).not.toBeNull();
  });

  it('si cambia la URL tras un fallo, vuelve a intentar con la nueva', async () => {
    const { fixture, html } = await crear();
    fixture.componentInstance.src.set('https://ejemplo.com/rota.jpg');
    await fixture.whenStable();
    html.querySelector('img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    fixture.componentInstance.src.set('https://ejemplo.com/buena.jpg');
    await fixture.whenStable();
    expect(html.querySelector('img')?.getAttribute('src')).toBe('https://ejemplo.com/buena.jpg');
  });

  it('una URL en blanco cuenta como sin imagen', async () => {
    const { fixture, html } = await crear();
    fixture.componentInstance.src.set('   ');
    await fixture.whenStable();
    expect(html.querySelector('img')).toBeNull();
  });
});
