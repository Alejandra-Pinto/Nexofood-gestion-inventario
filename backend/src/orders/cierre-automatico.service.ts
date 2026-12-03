/** Revisa cada 15 minutos los pedidos vencidos y los anula desde la hora de cierre automático */
import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { INTERVALO_CIERRE_MS } from './pedidos-vencidos';

@Injectable()
export class CierreAutomaticoService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(CierreAutomaticoService.name);
  private intervalo?: ReturnType<typeof setInterval>;
  private primeraRevision?: ReturnType<typeof setTimeout>;
  private enCurso = false;

  constructor(private readonly ordersService: OrdersService) {}

  onApplicationBootstrap(): void {
    // En las pruebas automáticas no se programa nada
    if (process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID) return;
    this.primeraRevision = setTimeout(() => void this.revisar(), 60 * 1000);
    this.intervalo = setInterval(() => void this.revisar(), INTERVALO_CIERRE_MS);
    this.primeraRevision.unref?.();
    this.intervalo.unref?.();
  }

  onApplicationShutdown(): void {
    clearTimeout(this.primeraRevision);
    clearInterval(this.intervalo);
  }

  /** Anula los pedidos vencidos (si ya es la hora) y deja constancia en el registro */
  async revisar(ahora: Date = new Date()): Promise<number[]> {
    if (this.enCurso) return [];
    this.enCurso = true;
    try {
      const anulados = await this.ordersService.cerrarPedidosVencidos(ahora);
      if (anulados.length > 0) {
        this.logger.log(`Cierre automático: se anularon los pedidos vencidos ${anulados.map((id) => `#${id}`).join(', ')}`);
      }
      return anulados;
    } catch (error) {
      this.logger.error(`Falló el cierre automático de pedidos vencidos: ${(error as Error).message}`);
      return [];
    } finally {
      this.enCurso = false;
    }
  }
}
