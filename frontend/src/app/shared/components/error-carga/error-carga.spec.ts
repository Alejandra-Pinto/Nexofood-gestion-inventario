import { TestBed } from '@angular/core/testing';
import { ErrorCarga } from './error-carga';

describe('ErrorCarga', () => {
  it('muestra el mensaje y avisa cuando se pide reintentar', async () => {
    const fixture = TestBed.createComponent(ErrorCarga);
    fixture.componentRef.setInput('mensaje', 'No se pudieron cargar los pedidos.');
    let avisos = 0;
    fixture.componentInstance.reintentar.subscribe(() => avisos++);
    await fixture.whenStable();
    fixture.detectChanges();

    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('[role="alert"]')?.textContent).toContain('No se pudieron cargar los pedidos.');

    html.querySelector('button')!.click();
    expect(avisos).toBe(1);
  });
});
