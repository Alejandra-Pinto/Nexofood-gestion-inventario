/**
 * Componente: ReporteInventario
 * HU-6.1 · Generar reporte de inventario consolidado
 * HU-6.6 · Descargar y/o imprimir reportes
 *
 * Disponible para Administrador y Cajero (protegido por rolGuard en rutas).
 */
import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { ReportesService } from '../../../core/services/reportes.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfiguracionService } from '../../../core/services/configuracion.service';
import { ItemReporteInventario, ReporteInventarioResultado } from '../../../core/models/reporte.model';
import { descargarReporteInventarioPdf } from '../../../core/utils/reporte-pdf.util';
import { MSJ_ERROR_SERVIDOR, MSJ_SIN_CONEXION, textoDelServidor } from '../../../core/utils/mensajes-error';
import { AuthService } from '../../../core/services/auth.service';
import { Subscription } from 'rxjs';

export type FiltroReporte = 'TODOS' | 'PRODUCTO' | 'INSUMO' | 'BAJO_STOCK' | 'AGOTADOS';

/** Orden de la tabla (solo presentación): lo que se ve es también lo que se imprime y se exporta */
export type OrdenInventario = 'ORIGINAL' | 'NOMBRE' | 'STOCK_ASC' | 'STOCK_DESC' | 'ESTADO' | 'PRECIO_DESC';

export const OPCIONES_ORDEN: { valor: OrdenInventario; texto: string }[] = [
  { valor: 'ORIGINAL', texto: 'Orden original' },
  { valor: 'NOMBRE', texto: 'Nombre (A–Z)' },
  { valor: 'STOCK_ASC', texto: 'Stock (menor a mayor)' },
  { valor: 'STOCK_DESC', texto: 'Stock (mayor a menor)' },
  { valor: 'ESTADO', texto: 'Estado (más urgente primero)' },
  { valor: 'PRECIO_DESC', texto: 'Precio (mayor a menor)' },
];

/** Minúsculas y sin tildes: "choripan" encuentra "Choripán" */
const normalizar = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const GRAVEDAD: Record<string, number> = { AGOTADO: 0, BAJO: 1, NORMAL: 2 };
const comparadorTexto = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

@Component({
  selector: 'app-reporte-inventario',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink],
  templateUrl: './reporte-inventario.html',
  styleUrl: './reporte-inventario.scss',
})
export class ReporteInventario implements OnDestroy {
  /** Nombre y datos del negocio para el membrete (pantalla Configuración) */
  protected readonly negocio = inject(ConfiguracionService);
  private service = inject(ReportesService);
  private toast = inject(ToastService);
  private auth = inject(AuthService);
  private consulta?: Subscription;

  /** Quién genera el reporte (membrete de impresión) */
  protected readonly usuarioImpresion = computed(() => this.auth.usuarioActual()?.nombre ?? '—');
  /** Solo el Administrador ve todos los reportes; el Cajero únicamente consulta Ventas e Inventario */
  protected readonly esAdmin = computed(() => {
    const rol = this.auth.usuarioActual()?.rol;
    return !rol || rol === 'Administrador';
  });
  protected readonly opcionesOrden = OPCIONES_ORDEN;

  // Estados de carga y datos
  protected cargando = signal(true);
  protected errorCarga = signal<string | null>(null);
  protected resultado = signal<ReporteInventarioResultado | null>(null);

  // Filtros interactivos en pantalla
  protected filtroSeleccionado = signal<FiltroReporte>('TODOS');
  protected terminoBusqueda = signal('');
  protected orden = signal<OrdenInventario>('ORIGINAL');

  // Computados
  protected items = computed<ItemReporteInventario[]>(() => this.resultado()?.items ?? []);
  protected resumen = computed(() => this.resultado()?.resumen ?? null);
  protected fechaGeneracion = computed(() => this.resultado()?.fecha_generacion ?? null);
  protected inventarioVacio = computed(() => !this.cargando() && this.items().length === 0);

  protected itemsFiltrados = computed<ItemReporteInventario[]>(() => {
    let lista = this.items();
    const filtro = this.filtroSeleccionado();
    const busqueda = normalizar(this.terminoBusqueda().trim());

    if (filtro === 'PRODUCTO') {
      lista = lista.filter((i) => i.tipo_item === 'PRODUCTO');
    } else if (filtro === 'INSUMO') {
      lista = lista.filter((i) => i.tipo_item === 'INSUMO');
    } else if (filtro === 'BAJO_STOCK') {
      lista = lista.filter((i) => i.estado_stock === 'BAJO');
    } else if (filtro === 'AGOTADOS') {
      lista = lista.filter((i) => i.estado_stock === 'AGOTADO');
    }

    if (busqueda) {
      lista = lista.filter(
        (i) =>
          normalizar(i.nombre).includes(busqueda) ||
          normalizar(i.categoria).includes(busqueda) ||
          String(i.id_item).includes(busqueda),
      );
    }

    return this.ordenar(lista, this.orden());
  });

  /** Descripción textual del filtro actual para encabezados de impresión y PDF */
  protected descripcionFiltroActual = computed(() => {
    const f = this.filtroSeleccionado();
    const b = this.terminoBusqueda().trim();
    let texto = 'Todos los registros';

    if (f === 'PRODUCTO') texto = 'Solo productos';
    else if (f === 'INSUMO') texto = 'Solo insumos';
    else if (f === 'BAJO_STOCK') texto = 'Ítems con stock bajo';
    else if (f === 'AGOTADOS') texto = 'Ítems agotados';

    if (b) {
      texto += ` · Búsqueda: "${b}"`;
    }
    const o = this.orden();
    if (o !== 'ORIGINAL') {
      texto += ` · Orden: ${OPCIONES_ORDEN.find((x) => x.valor === o)?.texto}`;
    }
    return texto;
  });

  constructor() {
    this.cargarReporte();
  }

  ngOnDestroy(): void {
    this.consulta?.unsubscribe();
  }

  cargarReporte(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);

    this.consulta?.unsubscribe(); // un "Reintentar" repetido no deja dos consultas en vuelo
    this.consulta = this.service.obtenerReporteInventario().subscribe({
      next: (res) => {
        this.resultado.set(res);
        this.cargando.set(false);
      },
      error: (e: HttpErrorResponse) => {
        this.cargando.set(false);
        this.errorCarga.set(this.obtenerMensajeError(e));
      },
    });
  }

  cambiarFiltro(f: FiltroReporte): void {
    this.filtroSeleccionado.set(f);
  }

  actualizarBusqueda(termino: string): void {
    this.terminoBusqueda.set(termino);
  }

  cambiarOrden(valor: string): void {
    if (OPCIONES_ORDEN.some((o) => o.valor === valor)) this.orden.set(valor as OrdenInventario);
  }

  /** Devuelve una copia ordenada; 'ORIGINAL' conserva el orden que envía el servidor */
  private ordenar(lista: ItemReporteInventario[], orden: OrdenInventario): ItemReporteInventario[] {
    const nombre = (a: ItemReporteInventario, b: ItemReporteInventario) => comparadorTexto.compare(a.nombre, b.nombre);
    switch (orden) {
      case 'NOMBRE':
        return [...lista].sort(nombre);
      case 'STOCK_ASC':
        return [...lista].sort((a, b) => a.cantidad_stock - b.cantidad_stock || nombre(a, b));
      case 'STOCK_DESC':
        return [...lista].sort((a, b) => b.cantidad_stock - a.cantidad_stock || nombre(a, b));
      case 'ESTADO':
        return [...lista].sort(
          (a, b) => GRAVEDAD[a.estado_stock] - GRAVEDAD[b.estado_stock] || a.cantidad_stock - b.cantidad_stock || nombre(a, b),
        );
      case 'PRECIO_DESC':
        // los insumos no tienen precio de venta: van al final
        return [...lista].sort((a, b) => precio(b) - precio(a) || nombre(a, b));
      default:
        return lista;
    }
  }

  /**
   * HU-6.6 · Descarga del reporte en formato PDF estándar.
   * Respeta los filtros aplicados en pantalla (todos, insumos, productos, bajo stock, agotados y búsqueda).
   */
  descargarPdf(): void {
    if (this.items().length === 0) {
      this.toast.error('No hay datos en el reporte para exportar a PDF.');
      return;
    }

    const items = this.itemsFiltrados();
    if (items.length === 0) {
      this.toast.error('No hay datos en el reporte para exportar a PDF con el filtro seleccionado.');
      return;
    }

    try {
      const ok = descargarReporteInventarioPdf(
        items,
        this.resumen(),
        this.descripcionFiltroActual(),
      );
      if (ok) {
        this.toast.exito('Reporte de inventario descargado en PDF correctamente.');
      } else {
        this.toast.error('No se pudo generar el archivo PDF.');
      }
    } catch {
      this.toast.error('Ocurrió un error al preparar el archivo PDF.');
    }
  }

  /**
   * HU-6.6 · Impresión directa del reporte con formato limpio (sin barras, menús ni botones).
   * Imprime la información visible en pantalla respetando los filtros aplicados.
   */
  imprimir(): void {
    if (this.items().length === 0) {
      this.toast.error('No hay datos en el inventario para imprimir.');
      return;
    }
    if (this.itemsFiltrados().length === 0) {
      this.toast.error('No hay datos en el inventario para imprimir con el filtro seleccionado.');
      return;
    }
    window.print();
  }

  private obtenerMensajeError(e: HttpErrorResponse): string {
    if (e.status === 401) return 'Sesión expirada. Inicie sesión nuevamente.';
    if (e.status === 403) return 'No tiene autorización para consultar reportes de inventario.';
    if (e.status === 0) return MSJ_SIN_CONEXION;
    if (e.status >= 500) return MSJ_ERROR_SERVIDOR;
    return textoDelServidor(e) ?? 'Error al obtener el reporte consolidado de existencias.';
  }
}

/** Precio de venta para ordenar: los insumos (sin precio) cuentan como -1 */
function precio(i: ItemReporteInventario): number {
  return i.tipo_item === 'PRODUCTO' ? i.precio_venta : -1;
}
