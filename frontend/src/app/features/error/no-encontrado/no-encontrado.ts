/**
 * Pantalla 404: cualquier URL que no coincide con una ruta de la aplicación.
 * Vive fuera del layout con menú para verse igual con o sin sesión iniciada;
 * "Ir al inicio" pasa por authGuard, que envía al login si no hay sesión.
 */
import { Location } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-no-encontrado',
  imports: [RouterLink],
  templateUrl: './no-encontrado.html',
  styleUrl: './no-encontrado.scss',
})
export class NoEncontrado {
  private readonly ubicacion = inject(Location);

  protected volver(): void {
    this.ubicacion.back();
  }
}
