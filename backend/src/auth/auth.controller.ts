import { Controller, Post, Patch, Body, HttpCode, HttpStatus, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginUserDto } from '../users/dto/login-user.dto';
import { CambiarPasswordDto } from './dto/cambiar-password.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import type { UsuarioAutenticado } from './strategies/jwt.strategy';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(@Body() loginDto: LoginUserDto) {
    return this.authService.login(loginDto);
  }

  /** PATCH /auth/password -> cualquier usuario en sesión cambia SU contraseña */
  @UseGuards(JwtAuthGuard)
  @Patch('password')
  cambiarPassword(@CurrentUser() usuario: UsuarioAutenticado, @Body() dto: CambiarPasswordDto) {
    return this.authService.cambiarPassword(usuario.id_usuario, dto);
  }
}
