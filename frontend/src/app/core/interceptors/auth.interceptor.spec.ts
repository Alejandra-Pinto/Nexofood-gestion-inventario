import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastService } from '../services/toast.service';
import { MSJ_ERROR_SERVIDOR, MSJ_RESPUESTA_LENTA, MSJ_SIN_CONEXION } from '../utils/mensajes-error';
import { authInterceptor, ESPERA_AVISO_LENTO_MS } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let toast: ToastService;
  const navigate = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    navigate.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigate } },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    toast = TestBed.inject(ToastService);
  });

  afterEach(() => {
    controller.verify();
    vi.useRealTimers();
    localStorage.clear();
  });

  it('agrega el token Bearer cuando hay sesión', () => {
    localStorage.setItem('access_token', 'abc');
    http.get('/items').subscribe();

    const req = controller.expectOne('/items');
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc');
    req.flush([]);
  });

  it('un 401 limpia la sesión y redirige al login', () => {
    localStorage.setItem('access_token', 'abc');
    localStorage.setItem('usuario', '{}');
    http.get('/items').subscribe({ error: () => {} });

    controller.expectOne('/items').flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(localStorage.getItem('access_token')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('un 401 del propio login (credenciales incorrectas) no redirige ni borra nada', () => {
    localStorage.setItem('access_token', 'abc');
    http.post('/auth/login', {}).subscribe({ error: () => {} });

    controller.expectOne('/auth/login').flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(localStorage.getItem('access_token')).toBe('abc');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('sin conexión (status 0) muestra un aviso de error', () => {
    http.get('/items').subscribe({ error: () => {} });

    controller.expectOne('/items').error(new ProgressEvent('error'));

    expect(toast.toasts().map((t) => t.mensaje)).toEqual([MSJ_SIN_CONEXION]);
  });

  it('un 500 muestra el aviso de error del servidor', () => {
    http.get('/items').subscribe({ error: () => {} });

    controller.expectOne('/items').flush({}, { status: 500, statusText: 'Server Error' });

    expect(toast.toasts().map((t) => t.mensaje)).toEqual([MSJ_ERROR_SERVIDOR]);
  });

  it('los errores de negocio (400, 403, 404, 409) no generan aviso global', () => {
    for (const status of [400, 403, 404, 409]) {
      http.get(`/x${status}`).subscribe({ error: () => {} });
      controller.expectOne(`/x${status}`).flush({}, { status, statusText: 'Error' });
    }

    expect(toast.toasts().length).toBe(0);
  });

  it('si la respuesta tarda, avisa y retira el aviso cuando llega', () => {
    http.get('/items').subscribe();
    const req = controller.expectOne('/items');

    vi.advanceTimersByTime(ESPERA_AVISO_LENTO_MS - 1);
    expect(toast.toasts().length).toBe(0);

    vi.advanceTimersByTime(1);
    expect(toast.toasts().map((t) => t.mensaje)).toEqual([MSJ_RESPUESTA_LENTA]);

    req.flush([]);
    expect(toast.toasts().length).toBe(0);
  });

  it('una respuesta rápida nunca muestra el aviso de lentitud', () => {
    http.get('/items').subscribe();
    controller.expectOne('/items').flush([]);

    vi.advanceTimersByTime(ESPERA_AVISO_LENTO_MS * 2);
    expect(toast.toasts().length).toBe(0);
  });
});
