import { SetMetadata } from '@nestjs/common';
import { PermisoUsuario } from '../../users/entities/user.entity';

export const PERMISO_KEY = 'permiso';

/**
 * HU-1.4 · El usuario (no administrador) necesita esta funcionalidad habilitada.
 * Se usa junto con PermisoGuard, después de JwtAuthGuard y RolesGuard.
 */
export const RequierePermiso = (permiso: PermisoUsuario) => SetMetadata(PERMISO_KEY, permiso);
