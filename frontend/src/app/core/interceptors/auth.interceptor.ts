/**
 * Interceptor HTTP: AuthInterceptor
 * ------------------------------------------------------------------
 * 1. Agrega `Authorization: Bearer <token>` a cada petición saliente.
 * 2. 401 (token vencido o inválido) -> limpia la sesión y vuelve al login.
 *    El propio POST /auth/login queda fuera: ahí un 401 son credenciales
 *    incorrectas y la pantalla de login ya lo explica.
 * 3. Sin conexión (status 0) o error del servidor (5xx) -> aviso global.
 *    Los 4xx de negocio (400, 403, 404, 409) los resuelve cada pantalla.
 * 4. Si una respuesta tarda demasiado (p. ej. el servidor se está
 *    reactivando) se muestra un aviso informativo hasta que responda.
 */
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, throwError } from 'rxjs';
import { ToastService } from '../services/toast.service';
import { MSJ_ERROR_SERVIDOR, MSJ_RESPUESTA_LENTA, MSJ_SIN_CONEXION } from '../utils/mensajes-error';

/** Tiempo de espera antes de avisar que la respuesta está tardando */
export const ESPERA_AVISO_LENTO_MS = 6000;

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const toast = inject(ToastService);
  const token = localStorage.getItem('access_token');
  const esLogin = req.url.includes('/auth/login');

  // Las peticiones HTTP en Angular son inmutables, por eso se clona.
  const peticion = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  let avisoLento: number | null = null;
  const temporizador = setTimeout(() => {
    avisoLento = toast.info(MSJ_RESPUESTA_LENTA, 0);
  }, ESPERA_AVISO_LENTO_MS);

  return next(peticion).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !esLogin) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('usuario');
        router.navigate(['/login']);
      } else if (error.status === 0) {
        toast.error(MSJ_SIN_CONEXION);
      } else if (error.status >= 500) {
        toast.error(MSJ_ERROR_SERVIDOR);
      }
      return throwError(() => error);
    }),
    // finalize corre al completar, fallar o cancelar la petición
    finalize(() => {
      clearTimeout(temporizador);
      if (avisoLento !== null) toast.descartar(avisoLento);
    }),
  );
};
