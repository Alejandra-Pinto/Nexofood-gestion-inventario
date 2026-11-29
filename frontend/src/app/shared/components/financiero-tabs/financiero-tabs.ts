/** Pestañas Ingresos | Egresos del módulo Financiero (HU-7.1 y HU-7.2) */
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'app-financiero-tabs',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="pestanas segmentado" aria-label="Módulo financiero">
      <a routerLink="/financiero/ingresos" routerLinkActive="activa" class="pestana segmento">Ingresos</a>
      <a routerLink="/financiero/egresos" routerLinkActive="activa" class="pestana segmento">Egresos</a>
    </nav>
  `,
  styles: `
    :host { display: block; padding: 16px 32px 0; }
    @media (max-width: 720px) { :host { padding: 12px 16px 0; } .pestanas { display: flex; width: 100%; } .segmento { flex: 1; } }
  `,
})
export class FinancieroTabs {}