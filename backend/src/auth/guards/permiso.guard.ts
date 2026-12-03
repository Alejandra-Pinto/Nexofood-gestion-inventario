/**
 * Guard: PermisoGuard (HU-1.4 · error E-02 de las pruebas TF-03)
 * ------------------------------------------------------------------
 * Además del rol, revisa que el usuario tenga habilitada la funcionalidad
 * (@RequierePermiso). Los permisos se leen de la base de datos en cada
 * petición, así un cambio del Administrador aplica de inmediato aunque el
 * usuario tenga la sesión abierta. El Administrador siempre pasa.
 */
import { CanActivate, ExecutionContext, ForbiddenException, Injectable, Optional } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { PermisoUsuario, RolUsuario, permisosEfectivos } from '../../users/entities/user.entity';
import { PERMISO_KEY } from '../decorators/permiso.decorator';
import type { UsuarioAutenticado } from '../strategies/jwt.strategy';

@Injectable()
export class PermisoGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Optional() private readonly dataSource?: DataSource,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permiso = this.reflector.getAllAndOverride<PermisoUsuario | undefined>(PERMISO_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!permiso) return true;

    const usuario: UsuarioAutenticado | undefined = context.switchToHttp().getRequest().user;
    if (!usuario) throw new ForbiddenException('Usuario no autenticado');
    if (usuario.rol === RolUsuario.ADMINISTRADOR || !this.dataSource) return true;

    const filas: { rol: RolUsuario; permisos: PermisoUsuario[] | null; estado_activo: boolean }[] =
      await this.dataSource.query('SELECT rol, permisos, estado_activo FROM usuarios WHERE id_usuario = $1', [
        usuario.id_usuario,
      ]);
    const u = filas[0];
    if (!u || u.estado_activo === false || !permisosEfectivos(u).includes(permiso)) {
      throw new ForbiddenException(`No tienes habilitada la funcionalidad "${permiso}". Pídesela al administrador.`);
    }
    return true;
  }
}
