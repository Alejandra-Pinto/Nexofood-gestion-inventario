/**
 * Pruebas unitarias: CambiarPassword (PATCH /auth/password)
 */
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { CambiarPassword } from './cambiar-password';
import { AuthService } from '../../../core/services/auth.service';
import { environment } from '../../../../environments/environment';

describe('CambiarPassword', () => {
  let fixture: ComponentFixture<CambiarPassword>;
  let http: HttpTestingController;
  let html: HTMLElement;
  const url = `${environment.apiUrl}/auth/password`;

  const escribir = (id: string, valor: string) => {
    const input = html.querySelector(id) as HTMLInputElement;
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
  };
  const enviar = () => {
    (html.querySelector('[data-testid="form-password"]') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CambiarPassword],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthService).usuarioActual.set({ nombre: 'Mesero de Turno', rol: 'Mesero', permisos: ['ventas'] });
    fixture = TestBed.createComponent(CambiarPassword);
    fixture.detectChanges();
    html = fixture.nativeElement;
  });

  afterEach(() => http.verify());

  it('envía la contraseña actual y la nueva, y muestra el mensaje de éxito', async () => {
    escribir('#pw-actual', 'Mesero123*');
    escribir('#pw-nueva', 'Chori2026');
    escribir('#pw-confirmar', 'Chori2026');
    enviar();

    const req = http.expectOne(url);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ password_actual: 'Mesero123*', password_nueva: 'Chori2026' });
    req.flush({ mensaje: 'Contraseña actualizada correctamente' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(html.textContent).toContain('Tu contraseña se cambió');
    expect((html.querySelector('#pw-nueva') as HTMLInputElement).value).toBe('');
  });

  it('no envía si la nueva es débil', () => {
    escribir('#pw-actual', 'Mesero123*');
    escribir('#pw-nueva', 'abcdefgh');
    escribir('#pw-confirmar', 'abcdefgh');
    enviar();
    http.expectNone(url);
    expect(html.textContent).toContain('al menos una letra y un número');
  });

  it('no envía si la confirmación no coincide', () => {
    escribir('#pw-actual', 'Mesero123*');
    escribir('#pw-nueva', 'Chori2026');
    escribir('#pw-confirmar', 'Chori2027');
    enviar();
    http.expectNone(url);
    expect(html.textContent).toContain('no coinciden');
  });

  it('no envía si la nueva es igual a la actual', () => {
    escribir('#pw-actual', 'Chori2026');
    escribir('#pw-nueva', 'Chori2026');
    escribir('#pw-confirmar', 'Chori2026');
    enviar();
    http.expectNone(url);
    expect(html.textContent).toContain('diferente a la actual');
  });

  it('muestra el error del backend si la contraseña actual es incorrecta', async () => {
    escribir('#pw-actual', 'equivocada1');
    escribir('#pw-nueva', 'Chori2026');
    escribir('#pw-confirmar', 'Chori2026');
    enviar();
    http
      .expectOne(url)
      .flush({ message: 'La contraseña actual no es correcta' }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(html.textContent).toContain('La contraseña actual no es correcta');
  });
});
