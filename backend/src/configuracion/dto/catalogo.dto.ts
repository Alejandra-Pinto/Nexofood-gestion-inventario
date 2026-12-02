/**
 * DTOs de Categorías y Proveedores (pantalla "Configuración" · solo Administrador)
 */
import { Transform } from 'class-transformer';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

const limpiar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;

/** POST y PATCH /configuracion/categorias */
export class CategoriaDto {
  @Transform(limpiar)
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre de la categoría es obligatorio' })
  @MaxLength(60, { message: 'El nombre admite máximo 60 caracteres' })
  nombre: string;
}

/** POST /configuracion/proveedores */
export class CrearProveedorDto {
  @Transform(limpiar)
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre del proveedor es obligatorio' })
  @MaxLength(120, { message: 'El nombre admite máximo 120 caracteres' })
  nombre: string;
}

/** PATCH /configuracion/proveedores/:id -> renombrar y/o activar/desactivar */
export class ActualizarProveedorDto {
  @IsOptional()
  @Transform(limpiar)
  @IsString({ message: 'El nombre debe ser texto' })
  @IsNotEmpty({ message: 'El nombre del proveedor es obligatorio' })
  @MaxLength(120, { message: 'El nombre admite máximo 120 caracteres' })
  nombre?: string;

  @IsOptional()
  @IsBoolean({ message: 'El estado debe ser verdadero o falso' })
  estado_activo?: boolean;
}
