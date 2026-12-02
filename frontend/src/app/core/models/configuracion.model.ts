/** Datos del negocio y número de mesas (tabla configuracion_negocio) */
export interface ConfiguracionNegocio {
  nombre_negocio: string;
  nit: string | null;
  direccion: string | null;
  telefono: string | null;
  numero_mesas: number;
}

export type ActualizarConfiguracion = Partial<ConfiguracionNegocio>;

/** Categoría con cuántos productos la usan (si es > 0 no se puede eliminar) */
export interface CategoriaConUso {
  id_categoria: number;
  nombre: string;
  productos: number;
}

/** Proveedor con cuántos ingresos de inventario tiene */
export interface ProveedorConUso {
  id_proveedor: number;
  nombre: string;
  estado_activo: boolean;
  ingresos: number;
}

/** Mientras carga (o si falla) se usan estos valores */
export const CONFIGURACION_POR_DEFECTO: ConfiguracionNegocio = {
  nombre_negocio: 'Chori Company',
  nit: null,
  direccion: null,
  telefono: null,
  numero_mesas: 8,
};

export const MAX_MESAS = 50;
