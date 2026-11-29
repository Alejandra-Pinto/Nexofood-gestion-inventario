/**
 * Pruebas de la pila de notificaciones.
 */
import { TestBed } from '@angular/core/testing';
import { ToastService } from '../../../core/services/toast.service';
import { ToastContainer } from './toast-container';

describe('ToastContainer', () => {
  async function crear() {
    await TestBed.configureTestingModule({ imports: [ToastContainer] }).compileComponents();
    const fixture = TestBed.createComponent(ToastContainer);
    const toast = TestBed.inject(ToastService);
    return { fixture, toast, html: fixture.nativeElement as HTMLElement };
  }

  it('muestra el título y el mensaje según el tipo de aviso', async () => {
    const { fixture, toast, html } = await crear();
    toast.exito('Pago registrado', 0);
    toast.error('No se pudo guardar', 0);
    await fixture.whenStable();

    const avisos = html.querySelectorAll('.toast');
    expect(avisos.length).toBe(2);
    expect(avisos[0].textContent).toContain('Listo');
    expect(avisos[0].textContent).toContain('Pago registrado');
    expect(avisos[1].textContent).toContain('Algo salió mal');
  });

  it('los errores usan role="alert" y los demás role="status"', async () => {
    const { fixture, toast, html } = await crear();
    toast.error('Falló', 0);
    toast.info('Dato', 0);
    await fixture.whenStable();

    const avisos = html.querySelectorAll('.toast');
    expect(avisos[0].getAttribute('role')).toBe('alert');
    expect(avisos[1].getAttribute('role')).toBe('status');
  });

  it('muestra la barra de tiempo solo si el aviso se descarta solo', async () => {
    const { fixture, toast, html } = await crear();
    toast.exito('Con tiempo', 5000);
    toast.exito('Sin tiempo', 0);
    await fixture.whenStable();

    const avisos = html.querySelectorAll('.toast');
    expect(avisos[0].querySelector('.tiempo')).not.toBeNull();
    expect(avisos[1].querySelector('.tiempo')).toBeNull();
  });

  it('el botón de cerrar descarta el aviso', async () => {
    const { fixture, toast, html } = await crear();
    toast.info('Cerrar', 0);
    await fixture.whenStable();

    (html.querySelector('.cerrar') as HTMLButtonElement).click();
    expect(toast.toasts().length).toBe(0);
  });
});
