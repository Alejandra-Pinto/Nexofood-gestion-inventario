import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { PermisoGuard } from './permiso.guard';
import { PermisoUsuario, RolUsuario } from '../../users/entities/user.entity';
import { ReportesController } from '../../queries-reports/reportes.controller';
import { QueriesReportsController } from '../../queries-reports/queries-reports.controller';
import { PERMISO_KEY } from '../decorators/permiso.decorator';

/** E-02 (pruebas TF-03): quitarle el permiso Reportes a un cajero sí le quita el acceso */
describe('PermisoGuard', () => {
  const contexto = (user: object | undefined) =>
    ({
      getHandler: () => null,
      getClass: () => null,
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as unknown as ExecutionContext;

  const reflector = { getAllAndOverride: jest.fn(() => PermisoUsuario.REPORTES) } as unknown as Reflector;
  const query = jest.fn();
  const guard = new PermisoGuard(reflector, { query } as unknown as DataSource);
  const cajero = { id_usuario: 4, rol: RolUsuario.CAJERO, nombre: 'Caja' };

  beforeEach(() => query.mockReset());

  it('el administrador siempre pasa (sin consultar la base)', async () => {
    await expect(guard.canActivate(contexto({ id_usuario: 1, rol: RolUsuario.ADMINISTRADOR }))).resolves.toBe(true);
    expect(query).not.toHaveBeenCalled();
  });

  it('cajero con el permiso Reportes pasa', async () => {
    query.mockResolvedValue([{ rol: 'Cajero', permisos: ['ventas', 'reportes'], estado_activo: true }]);
    await expect(guard.canActivate(contexto(cajero))).resolves.toBe(true);
  });

  it('cajero con los permisos por defecto de su rol (null) pasa: incluyen Reportes', async () => {
    query.mockResolvedValue([{ rol: 'Cajero', permisos: null, estado_activo: true }]);
    await expect(guard.canActivate(contexto(cajero))).resolves.toBe(true);
  });

  it('cajero al que el administrador le quitó Reportes: 403', async () => {
    query.mockResolvedValue([{ rol: 'Cajero', permisos: ['ventas'], estado_activo: true }]);
    await expect(guard.canActivate(contexto(cajero))).rejects.toThrow(ForbiddenException);
  });

  it('usuario desactivado: 403', async () => {
    query.mockResolvedValue([{ rol: 'Cajero', permisos: ['reportes'], estado_activo: false }]);
    await expect(guard.canActivate(contexto(cajero))).rejects.toThrow(ForbiddenException);
  });

  it('sin @RequierePermiso no revisa nada', async () => {
    const libre = new PermisoGuard({ getAllAndOverride: () => undefined } as unknown as Reflector, { query } as unknown as DataSource);
    await expect(libre.canActivate(contexto(cajero))).resolves.toBe(true);
  });

  it('los reportes del cajero (ventas e inventario) piden el permiso Reportes', () => {
    expect(Reflect.getMetadata(PERMISO_KEY, ReportesController.prototype.ventas)).toBe(PermisoUsuario.REPORTES);
    expect(Reflect.getMetadata(PERMISO_KEY, QueriesReportsController.prototype.reporteInventario)).toBe(PermisoUsuario.REPORTES);
  });
});
