/** Pantalla: Reportes - Resumen del período y reporte de ventas */
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, OnDestroy, signal, WritableSignal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ReportesService } from '../../../core/services/reportes.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfiguracionService } from '../../../core/services/configuracion.service';
import {
  fechaColombia,
  FiltrosReporteData,
  formatoCop,
  MSJ_SIN_MOVIMIENTOS_FINANCIEROS,
  MSJ_SIN_OPERACIONES,
  MSJ_SIN_PRODUCTOS_VENDIDOS,
  MSJ_SIN_VENTAS,
  PeriodoRapido,
  rangoDe,
  ReporteFinanciero,
  ReporteProductosMasVendidos,
  ReporteVentas,
  ResumenPeriodo,
  TEXTO_MEDIO,
} from '../../../core/models/reportes.model';
import { FiltrosReportes } from '../../../shared/components/filtros-reportes/filtros-reportes';
import { GraficoVentasDia } from '../../../shared/components/grafico-ventas-dia/grafico-ventas-dia';
import {
  descargarReporteFinancieroCsv,
  descargarReporteFinancieroPdf,
  descargarReporteProductosPdf,
  descargarReporteResumenPdf,
  descargarReporteVentasPdf,
} from '../../../core/utils/reporte-pdf.util';
import { MSJ_ERROR_SERVIDOR, MSJ_SIN_CONEXION, textoDelServidor } from '../../../core/utils/mensajes-error';

/** Pestañas del reporte (como en el prototipo de Reportes) */
type Pestana = 'resumen' | 'ventas' | 'productos' | 'financiero';

/** Filas por página de la tabla de movimientos financieros (solo presentación) */
const MOVIMIENTOS_POR_PAGINA = 10;

@Component({
  selector: 'app-reportes',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, RouterLink, FiltrosReportes, GraficoVentasDia],
  templateUrl: './reportes.html',
  styleUrl: './reportes.scss',
})
export class Reportes implements OnDestroy {
  /** Nombre y datos del negocio para el membrete (pantalla Configuración) */
  protected readonly negocio = inject(ConfiguracionService);
  private service = inject(ReportesService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private auth = inject(AuthService);

  /** Petición en curso: se cancela al lanzar otra para que una respuesta vieja no pise a la nueva */
  private consulta?: Subscription;

  /** Quién genera el reporte (membrete de impresión) */
  protected readonly usuarioImpresion = computed(() => this.auth.usuarioActual()?.nombre ?? '—');
  /** Solo el Administrador ve todos los reportes; el Cajero únicamente consulta Ventas e Inventario */
  protected readonly esAdmin = computed(() => {
    const rol = this.auth.usuarioActual()?.rol;
    return !rol || rol === 'Administrador';
  });
  protected readonly msjSinOperaciones = MSJ_SIN_OPERACIONES;
  protected readonly msjSinVentas = MSJ_SIN_VENTAS;
  protected readonly msjSinProductosVendidos = MSJ_SIN_PRODUCTOS_VENDIDOS;
  protected readonly textoMedio = TEXTO_MEDIO;
  protected pestana = signal<Pestana>('resumen');
  protected readonly hoy = fechaColombia();
  protected readonly periodos: { valor: PeriodoRapido; texto: string }[] = [
    { valor: 'hoy', texto: 'Hoy' },
    { valor: 'semana', texto: 'Esta semana' },
    { valor: 'mes', texto: 'Este mes' },
    { valor: 'personalizado', texto: 'Personalizado' },
  ];

  // Período e Ítem (HU-6.5)
  protected periodo = signal<PeriodoRapido>('mes');
  protected desde = signal(rangoDe('mes').desde);
  protected hasta = signal(rangoDe('mes').hasta);
  protected idItem = signal<number | ''>('');
  protected idItemNombre = signal<string | null>(null);
  protected errorPeriodo = computed(() => {
    if (!this.desde() || !this.hasta()) return 'Indique la fecha inicial y la fecha final.';
    if (this.desde() > this.hasta()) return 'La fecha inicial no puede ser posterior a la fecha final.';
    return null;
  });

  protected rangoTexto = computed(() => `${this.desde()} al ${this.hasta()}`);
  /** El ítem solo filtra Ventas y Productos: en las demás pestañas no debe figurar en el criterio */
  protected criterioTexto = computed(() => {
    let t = `${this.desde()} al ${this.hasta()}`;
    const aplicaItem = this.pestana() === 'ventas' || this.pestana() === 'productos';
    if (aplicaItem && this.idItem()) {
      t += this.idItemNombre() ? ` · Ítem: ${this.idItemNombre()}` : ` · Ítem #${this.idItem()}`;
    }
    return t;
  });

  // Resumen
  protected resumen = signal<ResumenPeriodo | null>(null);
  protected cargando = signal(false);
  protected errorCarga = signal<string | null>(null);
  /** Días del período con movimiento (los días en cero no se listan) */
  protected diasConMovimiento = computed(() => (this.resumen()?.por_dia ?? []).filter((d) => d.pedidos > 0));
  /** Día con mayor recaudación de ventas en el resumen del período */
  protected diaMayorVenta = computed(() => {
    const dias = (this.resumen()?.por_dia ?? []).filter((d) => d.total_vendido > 0);
    if (dias.length === 0) return null;
    return dias.reduce((max, d) => (d.total_vendido > max.total_vendido ? d : max), dias[0]);
  });
  /** Tasa de efectividad operativa (% pedidos pagados respecto al total) */
  protected tasaEfectividad = computed(() => {
    const r = this.resumen();
    if (!r || r.pedidos.total === 0) return 0;
    return Math.round((r.ventas.cantidad / r.pedidos.total) * 100);
  });
  /** Promedio de pedidos por día con actividad */
  protected promedioPedidosDia = computed(() => {
    const r = this.resumen();
    const dias = this.diasConMovimiento();
    if (!r || dias.length === 0) return '0';
    return (r.pedidos.total / dias.length).toFixed(1);
  });

  // Ventas
  protected reporteVentas = signal<ReporteVentas | null>(null);
  /** Para las barras de "Ventas por medio de pago" */
  protected maxPorMedio = computed(() => Math.max(1, ...(this.reporteVentas()?.por_medio_pago ?? []).map((m) => m.total)));
  /** Mayor venta registrada en el período de ventas */
  protected mayorVenta = computed(() => {
    const v = this.reporteVentas()?.ventas ?? [];
    if (v.length === 0) return null;
    return v.reduce((max, actual) => (actual.total > max.total ? actual : max), v[0]);
  });
  protected mayorVentaValor = computed(() => this.mayorVenta()?.total ?? 0);

  // Productos más vendidos (HU-6.3)
  protected reporteProductos = signal<ReporteProductosMasVendidos | null>(null);

  // Financiero (HU-6.4): todos los totales vienen del backend; aquí solo se presentan
  protected readonly msjSinMovimientosFinancieros = MSJ_SIN_MOVIMIENTOS_FINANCIEROS;
  protected readonly cop = formatoCop;
  protected reporteFinanciero = signal<ReporteFinanciero | null>(null);
  protected paginaMovimientos = signal(1);
  protected totalPaginasMovimientos = computed(() =>
    Math.max(1, Math.ceil((this.reporteFinanciero()?.movimientos.length ?? 0) / MOVIMIENTOS_POR_PAGINA)),
  );
  protected movimientosPagina = computed(() => {
    const inicio = (this.paginaMovimientos() - 1) * MOVIMIENTOS_POR_PAGINA;
    return (this.reporteFinanciero()?.movimientos ?? []).slice(inicio, inicio + MOVIMIENTOS_POR_PAGINA);
  });
  protected paginas = computed(() => Array.from({ length: this.totalPaginasMovimientos() }, (_, i) => i + 1));
  /** Para las barras del desglose por medio de pago */
  protected maxMedioFinanciero = computed(() =>
    Math.max(1, ...(this.reporteFinanciero()?.ingresos.por_medio_pago ?? []).map((m) => m.total)),
  );

  protected sinDatosReporte = computed(() => {
    if (this.pestana() === 'financiero') {
      const f = this.reporteFinanciero();
      return !f || f.sin_movimientos;
    }
    if (this.pestana() === 'ventas') {
      const v = this.reporteVentas();
      return !v || v.sin_ventas || (v.ventas || []).length === 0;
    }
    if (this.pestana() === 'productos') {
      const p = this.reporteProductos();
      return !p || p.sin_ventas || (p.productos || []).length === 0;
    }
    const r = this.resumen();
    return !r || r.sin_operaciones;
  });

  ngOnDestroy(): void {
    this.consulta?.unsubscribe();
  }

  constructor() {
    const tabParam = this.route.snapshot.queryParamMap.get('tab');
    if (!this.esAdmin()) {
      this.pestana.set('ventas');
    } else if (tabParam === 'ventas') {
      this.pestana.set('ventas');
    } else if (tabParam === 'productos') {
      this.pestana.set('productos');
    } else if (tabParam === 'financiero') {
      this.pestana.set('financiero');
    }
    this.consultar();
  }

  protected cambiarPestana(p: Pestana): void {
    if (!this.esAdmin() && p !== 'ventas') return;
    if (this.pestana() === p) return;
    this.pestana.set(p);
    // La pestaña queda en la URL (?tab=): sobrevive a F5 y se puede compartir el enlace
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab: p === 'resumen' ? null : p },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    this.consultar();
  }

  protected elegirPeriodo(p: PeriodoRapido): void {
    this.periodo.set(p);
    if (p === 'personalizado') return; // Espera a que elija las fechas
    const r = rangoDe(p);
    this.desde.set(r.desde);
    this.hasta.set(r.hasta);
    this.consultar();
  }

  /** HU-6.5 · Evento emitido al hacer clic en APLICAR FILTRO */
  protected onAplicarFiltro(f: FiltrosReporteData): void {
    this.desde.set(f.desde);
    this.hasta.set(f.hasta);
    this.idItem.set(f.id_item ?? '');
    this.idItemNombre.set(f.nombre_item ?? null);
    this.consultar();
  }

  /** Consulta el reporte del período elegido */
  protected consultar(): void {
    if (this.errorPeriodo()) return;
    this.cargando.set(true);
    this.errorCarga.set(null);

    switch (this.pestana()) {
      case 'ventas':
        return this.ejecutar(this.service.ventas(this.desde(), this.hasta(), this.idItem()), this.reporteVentas);
      case 'financiero':
        return this.ejecutar(this.service.financiero(this.desde(), this.hasta()), this.reporteFinanciero, () =>
          this.paginaMovimientos.set(1),
        );
      case 'productos':
        return this.ejecutar(
          this.service.productosMasVendidos(this.desde(), this.hasta(), this.idItem()),
          this.reporteProductos,
        );
      default:
        return this.ejecutar(this.service.resumen(this.desde(), this.hasta()), this.resumen);
    }
  }

  /** Lanza la petición cancelando la anterior; guarda el resultado en su señal o deja el error visible */
  private ejecutar<T>(origen: Observable<T>, destino: WritableSignal<T | null>, alExito?: () => void): void {
    this.consulta?.unsubscribe();
    this.consulta = origen.subscribe({
      next: (r) => {
        destino.set(r);
        alExito?.();
        this.cargando.set(false);
      },
      error: (e: HttpErrorResponse) => {
        destino.set(null);
        this.cargando.set(false);
        this.errorCarga.set(this.mensajeError(e));
      },
    });
  }

  /** % de participación de un valor sobre el total (0 si no hay total) */
  protected participacion(valor: number, total: number): number {
    return total > 0 ? (valor / total) * 100 : 0;
  }

  /**
   * HU-6.6 · Impresión directa del reporte actual respetando el período consultado.
   */
  imprimir(): void {
    if (this.sinDatosReporte()) {
      this.toast.error('No hay datos en el período seleccionado para imprimir.');
      return;
    }
    window.print();
  }

  /**
   * HU-6.6 · Descarga del reporte actual en formato PDF estándar.
   */
  descargarPdf(): void {
    if (this.sinDatosReporte()) {
      this.toast.error('No hay datos en el período seleccionado para exportar a PDF.');
      return;
    }

    if (this.pestana() === 'ventas') {
      const v = this.reporteVentas();
      if (!v) return;
      try {
        const ok = descargarReporteVentasPdf(v, this.criterioTexto());
        if (ok) {
          this.toast.exito('Reporte de ventas descargado en PDF correctamente.');
        } else {
          this.toast.error('No se pudo generar el archivo PDF de ventas.');
        }
      } catch {
        this.toast.error('Ocurrió un error al preparar el PDF de ventas.');
      }
      return;
    }

    if (this.pestana() === 'financiero') {
      const f = this.reporteFinanciero();
      if (!f) return;
      try {
        if (descargarReporteFinancieroPdf(f, this.rangoTexto())) {
          this.toast.exito('Reporte financiero descargado en PDF correctamente.');
        } else {
          this.toast.error('No se pudo generar el archivo PDF del reporte financiero.');
        }
      } catch {
        this.toast.error('Ocurrió un error al preparar el PDF del reporte financiero.');
      }
      return;
    }

    if (this.pestana() === 'productos') {
      const p = this.reporteProductos();
      if (!p) return;
      try {
        const ok = descargarReporteProductosPdf(p, this.criterioTexto());
        if (ok) {
          this.toast.exito('Reporte de productos más vendidos descargado en PDF correctamente.');
        } else {
          this.toast.error('No se pudo generar el archivo PDF de productos más vendidos.');
        }
      } catch {
        this.toast.error('Ocurrió un error al preparar el PDF de productos más vendidos.');
      }
      return;
    }

    const r = this.resumen();
    if (!r) return;
    try {
      const ok = descargarReporteResumenPdf(r, this.rangoTexto());
      if (ok) {
        this.toast.exito('Reporte de resumen descargado en PDF correctamente.');
      } else {
        this.toast.error('No se pudo generar el archivo PDF del resumen.');
      }
    } catch {
      this.toast.error('Ocurrió un error al preparar el PDF del resumen.');
    }
  }

  /** HU-6.4 · "Descargar Excel" del reporte financiero (CSV UTF-8 que abre Excel) */
  descargarExcel(): void {
    const f = this.reporteFinanciero();
    if (!f || f.sin_movimientos) {
      this.toast.error('No hay datos en el período seleccionado para exportar a Excel.');
      return;
    }
    try {
      if (descargarReporteFinancieroCsv(f)) {
        this.toast.exito('Reporte financiero descargado para Excel correctamente.');
      } else {
        this.toast.error('No se pudo generar el archivo para Excel.');
      }
    } catch {
      this.toast.error('Ocurrió un error al preparar el archivo para Excel.');
    }
  }

  protected irAPaginaMovimientos(p: number): void {
    if (p >= 1 && p <= this.totalPaginasMovimientos()) this.paginaMovimientos.set(p);
  }

  protected mensajeError(e: HttpErrorResponse): string {
    if (e.status === 0) return MSJ_SIN_CONEXION;
    if (e.status === 403) return 'No tiene autorización para consultar este reporte.';
    if (e.status >= 500) return MSJ_ERROR_SERVIDOR;
    return textoDelServidor(e) ?? 'No se pudo generar el reporte. Intente de nuevo.';
  }
}
