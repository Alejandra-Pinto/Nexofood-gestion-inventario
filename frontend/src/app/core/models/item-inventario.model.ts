/** Tabla categoria */
export interface Categoria {
  id_categoria: number;
  nombre: string;
}

/** PRODUCTO = se vende · INSUMO = materia prima */
export type TipoItem = 'PRODUCTO' | 'INSUMO';

/** Tabla item_inventario (productos e insumos) */
export interface ItemInventario {
  id_item: number;
  id_categoria: number;
  nombre: string;
  tipo_item: TipoItem;
  cantidad_stock: number;
  stock_minimo: number;
  /**
   * HU-2.2: confidencial. El backend SOLO lo envía al Administrador; para
   * Cajero, Mesero o cualquier otro rol la propiedad no existe en el JSON.
   */
  costo_fabricacion?: number;
  precio_venta: number;
  estado_activo: boolean;
  /** Imagen del producto. Opcional: si el backend no la envía, se muestra la inicial de la marca. */
  imagen_url?: string | null;
}

/** Datos que se envían al registrar (el id y el estado los pone el backend) */
/** (solo el Administrador registra ítems, así que aquí el costo sí es obligatorio) */
export type CrearItem = Omit<ItemInventario, 'id_item' | 'estado_activo' | 'costo_fabricacion'> & {
  costo_fabricacion: number;
};

/**
 * Campos que el Administrador puede editar (PATCH /products/:id).
 * El tipo y el stock no se editan: el stock cambia con movimientos de inventario.
 */
export type ActualizarItem = Partial<
  Pick<ItemInventario, 'nombre' | 'id_categoria' | 'stock_minimo' | 'precio_venta' | 'estado_activo' | 'imagen_url'>
> & { costo_fabricacion?: number };

/** HU-2.2: true solo si el costo llegó del backend como número válido */
export function tieneCosto(i: Pick<ItemInventario, 'costo_fabricacion'>): i is { costo_fabricacion: number } {
  return typeof i.costo_fabricacion === 'number' && Number.isFinite(i.costo_fabricacion);
}

/** true si el stock actual llegó al mínimo -> etiqueta "Bajo" */
export type NivelStock = 'ok' | 'bajo' | 'agotado';

/** HU-2.5: bajo = stock <= mínimo · agotado = stock en 0 (nivel crítico) */
export function nivelStock(i: Pick<ItemInventario, 'cantidad_stock' | 'stock_minimo'>): NivelStock {
  if (i.cantidad_stock <= 0) return 'agotado';
  if (i.cantidad_stock <= i.stock_minimo) return 'bajo';
  return 'ok';
}

export function tieneStockBajo(i: Pick<ItemInventario, 'cantidad_stock' | 'stock_minimo'>): boolean {
  return nivelStock(i) !== 'ok';
}
