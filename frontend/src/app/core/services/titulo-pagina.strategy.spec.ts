import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router, TitleStrategy } from '@angular/router';
import { Component } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { NOMBRE_APP, TituloPaginaStrategy } from './titulo-pagina.strategy';

@Component({ template: '' })
class Vacia {}

describe('TituloPaginaStrategy', () => {
  function preparar() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'mesas', title: 'Mis mesas', component: Vacia },
          { path: 'sin-titulo', component: Vacia },
        ]),
        { provide: TitleStrategy, useClass: TituloPaginaStrategy },
      ],
    });
    return { router: TestBed.inject(Router), titulo: TestBed.inject(Title) };
  }

  it('compone "<sección> · NexoFood" con el título de la ruta', async () => {
    const { router, titulo } = preparar();
    await router.navigateByUrl('/mesas');
    expect(titulo.getTitle()).toBe(`Mis mesas · ${NOMBRE_APP}`);
  });

  it('sin título en la ruta deja solo el nombre de la app', async () => {
    const { router, titulo } = preparar();
    await router.navigateByUrl('/sin-titulo');
    expect(titulo.getTitle()).toBe(NOMBRE_APP);
  });
});
