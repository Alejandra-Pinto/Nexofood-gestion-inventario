/**
 * DTO: UpdateItemDto
 * ------------------------------------------------------------------
 * Datos que el Administrador puede editar de un producto o insumo.
 * Todos son opcionales: solo se cambia lo que se envía.
 *
 * No se permite cambiar:
 *  - tipo_item: un insumo no se vuelve producto (ni al revés).
 *  - cantidad_stock: el stock solo cambia con movimientos de inventario,
 *    para que quede trazabilidad de cada entrada y salida.
 */
import { Transform } from 'class-transformer';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, IsUrl, MaxLength, Min } from 'class-validator';

export class UpdateItemDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value))
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre es obligatorio' })
  @MaxLength(80, { message: 'El nombre admite máximo 80 caracteres' })
  nombre?: string;

  @IsOptional()
  @IsInt({ message: 'La categoría es obligatoria' })
  @Min(1, { message: 'La categoría es obligatoria' })
  id_categoria?: number;

  @IsOptional()
  @IsInt({ message: 'El stock mínimo debe ser un número entero' })
  @Min(0, { message: 'El stock mínimo no puede ser negativo' })
  stock_minimo?: number;

  @IsOptional()
  @IsInt({ message: 'El costo debe ser un número entero (COP)' })
  @Min(0, { message: 'El costo no puede ser negativo' })
  costo_fabricacion?: number;

  /** Solo aplica a PRODUCTO (se valida > 0 en el servicio). Para INSUMO se ignora */
  @IsOptional()
  @IsInt({ message: 'El precio de venta debe ser un número entero (COP)' })
  @Min(0, { message: 'El precio de venta no puede ser negativo' })
  precio_venta?: number;

  /** false = el ítem deja de ofrecerse a la venta (no se borra) */
  @IsOptional()
  @IsBoolean({ message: 'El estado debe ser verdadero o falso' })
  estado_activo?: boolean;

  /** URL https de la foto (opcional). Vacío o null = sin imagen */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() || null : value))
  @IsUrl({ protocols: ['https'], require_protocol: true }, { message: 'La imagen debe ser una URL https válida' })
  @MaxLength(500, { message: 'La URL de la imagen admite máximo 500 caracteres' })
  imagen_url?: string | null;
}
