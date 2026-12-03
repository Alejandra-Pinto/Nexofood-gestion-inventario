/**
 * DTO: ActualizarConfiguracionDto  (PATCH /configuracion · solo Administrador)
 * Todos los campos son opcionales: solo se cambia lo que se envía.
 */
import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { MAX_MESAS } from '../configuracion.defaults';

const limpiar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;

/** Texto vacío -> null (para poder borrar NIT, dirección o teléfono) */
const limpiarOpcional = ({ value }: { value: unknown }) => {
  const v = limpiar({ value });
  return v === '' ? null : v;
};

export class ActualizarConfiguracionDto {
  @IsOptional()
  @Transform(limpiar)
  @IsString({ message: 'El nombre del negocio debe ser texto' })
  @IsNotEmpty({ message: 'El nombre del negocio es obligatorio' })
  @MaxLength(100, { message: 'El nombre admite máximo 100 caracteres' })
  nombre_negocio?: string;

  @IsOptional()
  @Transform(limpiarOpcional)
  @IsString({ message: 'El NIT debe ser texto' })
  @MaxLength(30, { message: 'El NIT admite máximo 30 caracteres' })
  @Matches(/^[0-9.\- ]+$/, { message: 'El NIT solo puede tener números, puntos y guiones' })
  nit?: string | null;

  @IsOptional()
  @Transform(limpiarOpcional)
  @IsString({ message: 'La dirección debe ser texto' })
  @MaxLength(150, { message: 'La dirección admite máximo 150 caracteres' })
  direccion?: string | null;

  @IsOptional()
  @Transform(limpiarOpcional)
  @IsString({ message: 'El teléfono debe ser texto' })
  @MaxLength(30, { message: 'El teléfono admite máximo 30 caracteres' })
  @Matches(/^[0-9+()\- ]+$/, { message: 'El teléfono solo puede tener números, espacios, +, ( ) y guiones' })
  telefono?: string | null;

  @IsOptional()
  @IsInt({ message: 'El número de mesas debe ser un número entero' })
  @Min(1, { message: 'Debe haber al menos 1 mesa' })
  @Max(MAX_MESAS, { message: `El máximo es ${MAX_MESAS} mesas` })
  numero_mesas?: number;

  /** Hora de Colombia (0 a 23) del cierre automático de pedidos vencidos; null = desactivado */
  @ValidateIf((o: ActualizarConfiguracionDto) => o.hora_cierre_automatico !== undefined && o.hora_cierre_automatico !== null)
  @IsInt({ message: 'La hora de cierre debe ser un número entero de 0 a 23' })
  @Min(0, { message: 'La hora de cierre debe estar entre 0 y 23' })
  @Max(23, { message: 'La hora de cierre debe estar entre 0 y 23' })
  hora_cierre_automatico?: number | null;
}
