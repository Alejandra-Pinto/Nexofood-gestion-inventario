/**
 * Título de la pestaña del navegador.
 * Cada ruta declara `title: 'Mis mesas'` y aquí se compone "Mis mesas · NexoFood".
 * Sin título en la ruta queda solo "NexoFood".
 */
import { inject, Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

export const NOMBRE_APP = 'NexoFood';

@Injectable({ providedIn: 'root' })
export class TituloPaginaStrategy extends TitleStrategy {
  private readonly titulo = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const seccion = this.buildTitle(snapshot);
    this.titulo.setTitle(seccion ? `${seccion} · ${NOMBRE_APP}` : NOMBRE_APP);
  }
}
