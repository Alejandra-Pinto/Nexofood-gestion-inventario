import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { LoginUserDto } from '../users/dto/login-user.dto';
import { permisosEfectivos } from '../users/entities/user.entity';
import { CambiarPasswordDto } from './dto/cambiar-password.dto';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService
  ) {}

  async login(loginDto: LoginUserDto) {
    // 1. Buscar si el usuario existe
    const user = await this.usersService.findByCredencial(loginDto.credencial);
    if (!user) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    // 2. Validar que el usuario se encuentre activo
    if (!user.estado_activo) {
      throw new UnauthorizedException('El usuario se encuentra inactivo. Comuníquese con el administrador.');
    }

    // 3. Comparar la contraseña ingresada con el hash de la base de datos
    const isPasswordValid = await bcrypt.compare(loginDto.password, user.password_hash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    // 3. Generar el JWT (Payload incluye el rol para que el Frontend decida qué menú mostrar)
    const payload = { sub: user.id_usuario, rol: user.rol, nombre: user.nombre_completo };
    
    return {
      access_token: await this.jwtService.signAsync(payload),
      usuario: {
        nombre: user.nombre_completo,
        rol: user.rol,
        permisos: permisosEfectivos(user), // HU-1.4: el menú muestra solo estas funcionalidades
      }
    };
  }

  /**
   * PATCH /auth/password -> el usuario en sesión cambia su propia contraseña.
   *  1. El usuario debe existir y estar activo          -> si no, 401
   *  2. La contraseña actual debe ser correcta           -> si no, 400
   *     (400 y no 401 para que el frontend no cierre la sesión)
   *  3. La nueva debe ser diferente a la actual          -> si no, 400
   *  4. Se guarda cifrada con bcrypt
   */
  async cambiarPassword(idUsuario: number, dto: CambiarPasswordDto) {
    const user = await this.usersService.findByIdConHash(idUsuario);
    if (!user || !user.estado_activo) {
      throw new UnauthorizedException('Sesión no válida');
    }

    const actualCorrecta = await bcrypt.compare(dto.password_actual, user.password_hash);
    if (!actualCorrecta) {
      throw new BadRequestException('La contraseña actual no es correcta');
    }

    if (await bcrypt.compare(dto.password_nueva, user.password_hash)) {
      throw new BadRequestException('La nueva contraseña debe ser diferente a la actual');
    }

    const nuevoHash = await bcrypt.hash(dto.password_nueva, 10);
    await this.usersService.actualizarPassword(idUsuario, nuevoHash);
    return { mensaje: 'Contraseña actualizada correctamente' };
  }
}
