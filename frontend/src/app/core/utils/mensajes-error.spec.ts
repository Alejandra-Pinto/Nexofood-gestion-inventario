import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { MSJ_SIN_CONEXION, textoDelServidor } from './mensajes-error';

const error = (body: unknown) => new HttpErrorResponse({ status: 400, error: body });

describe('mensajes-error', () => {
  it('textoDelServidor devuelve el mensaje cuando viene como texto', () => {
    expect(textoDelServidor(error({ message: 'Stock insuficiente' }))).toBe('Stock insuficiente');
  });

  it('textoDelServidor une una lista de mensajes de validación', () => {
    expect(textoDelServidor(error({ message: ['Nombre requerido', 'Precio inválido'] }))).toBe(
      'Nombre requerido. Precio inválido',
    );
  });

  it('textoDelServidor devuelve undefined si no hay mensaje utilizable', () => {
    expect(textoDelServidor(error(null))).toBeUndefined();
    expect(textoDelServidor(error({ message: '   ' }))).toBeUndefined();
    expect(textoDelServidor(error({ message: 42 }))).toBeUndefined();
  });

  it('los textos para el usuario no contienen jerga técnica', () => {
    expect(MSJ_SIN_CONEXION).not.toMatch(/backend|cors|localhost/i);
  });
});
