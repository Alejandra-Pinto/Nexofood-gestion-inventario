import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { RolUsuario, User } from '../users/entities/user.entity';
import { CambiarPasswordDto } from './dto/cambiar-password.dto';

/** Pruebas: cambio de contraseña del usuario en sesión (PATCH /auth/password) */
describe('AuthService.cambiarPassword', () => {
  let service: AuthService;
  let hashActual: string;

  const usuario = (): User => ({
    id_usuario: 2,
    nombre_completo: 'Administrador General',
    credencial: 'admin@chori.com',
    password_hash: hashActual,
    rol: RolUsuario.ADMINISTRADOR,
    estado_activo: true,
    permisos: null,
  });

  const usersService = {
    findByIdConHash: jest.fn(),
    actualizarPassword: jest.fn(),
  };

  beforeAll(async () => {
    hashActual = await bcrypt.hash('admin123', 4);
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    usersService.findByIdConHash.mockResolvedValue(usuario());
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: JwtService, useValue: {} },
      ],
    }).compile();
    service = module.get(AuthService);
  });

  it('cambia la contraseña y la guarda cifrada', async () => {
    const r = await service.cambiarPassword(2, { password_actual: 'admin123', password_nueva: 'NuevaClave2026' });
    expect(r.mensaje).toMatch(/actualizada/i);
    expect(usersService.findByIdConHash).toHaveBeenCalledWith(2);
    const [id, hash] = usersService.actualizarPassword.mock.calls[0];
    expect(id).toBe(2);
    expect(hash).not.toBe('NuevaClave2026');
    expect(await bcrypt.compare('NuevaClave2026', hash)).toBe(true);
  });

  it('400 si la contraseña actual no es correcta (no 401, para no cerrar la sesión)', async () => {
    await expect(
      service.cambiarPassword(2, { password_actual: 'otra', password_nueva: 'NuevaClave2026' }),
    ).rejects.toThrow(BadRequestException);
    expect(usersService.actualizarPassword).not.toHaveBeenCalled();
  });

  it('400 si la nueva es igual a la actual', async () => {
    await expect(
      service.cambiarPassword(2, { password_actual: 'admin123', password_nueva: 'admin123' }),
    ).rejects.toThrow('diferente');
  });

  it('401 si el usuario no existe o está inactivo', async () => {
    usersService.findByIdConHash.mockResolvedValue({ ...usuario(), estado_activo: false });
    await expect(
      service.cambiarPassword(2, { password_actual: 'admin123', password_nueva: 'NuevaClave2026' }),
    ).rejects.toThrow(UnauthorizedException);
    usersService.findByIdConHash.mockResolvedValue(null);
    await expect(
      service.cambiarPassword(9, { password_actual: 'admin123', password_nueva: 'NuevaClave2026' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});

describe('CambiarPasswordDto', () => {
  const errores = async (body: object) =>
    (await validate(plainToInstance(CambiarPasswordDto, body))).map((e) => e.property);

  it('acepta una contraseña de 8+ caracteres con letras y números', async () => {
    expect(await errores({ password_actual: 'admin123', password_nueva: 'Chori2026' })).toEqual([]);
  });

  it.each(['corta1', 'soloLetrasLargas', '1234567890'])('rechaza "%s"', async (nueva) => {
    expect(await errores({ password_actual: 'admin123', password_nueva: nueva })).toContain('password_nueva');
  });

  it('exige la contraseña actual', async () => {
    expect(await errores({ password_actual: '', password_nueva: 'Chori2026' })).toContain('password_actual');
  });
});
