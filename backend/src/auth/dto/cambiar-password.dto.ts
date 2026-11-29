/**
 * DTO: CambiarPasswordDto  (PATCH /auth/password)
 * ------------------------------------------------------------------
 * Cada usuario en sesión cambia su propia contraseña.
 * Reglas de la nueva contraseña:
 *  - mínimo 8 caracteres (máximo 72: límite de bcrypt)
 *  - al menos una letra y un número
 */
import { IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CambiarPasswordDto {
  @IsString({ message: 'Ingresa tu contraseña actual' })
  @IsNotEmpty({ message: 'Ingresa tu contraseña actual' })
  password_actual: string;

  @IsString({ message: 'La nueva contraseña debe ser texto' })
  @MinLength(8, { message: 'La nueva contraseña debe tener mínimo 8 caracteres' })
  @MaxLength(72, { message: 'La nueva contraseña admite máximo 72 caracteres' })
  @Matches(/^(?=.*[A-Za-zÁÉÍÓÚÑáéíóúñ])(?=.*\d).+$/, {
    message: 'La nueva contraseña debe tener al menos una letra y un número',
  })
  password_nueva: string;
}
