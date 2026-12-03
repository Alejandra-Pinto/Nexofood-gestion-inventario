/**
 * Controlador: QueriesReportsController
 * ------------------------------------------------------------------
 * Endpoints:
 *   GET /queries-reports/historial            -> HU-5.1 y HU-5.2 historial de pedidos y ventas (solo Administrador)
 *   GET /queries-reports/reportes/inventario  -> HU-6.1 reporte consolidado de inventario (Administrador y Cajero)
 *
 * Los demás roles reciben 403.
 */
import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { QueriesReportsService, ReporteInventarioResultado, ResultadoHistorial } from './queries-reports.service';
import { FiltrosHistorialDto } from './dto/filtros-historial.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RequierePermiso } from '../auth/decorators/permiso.decorator';
import { PermisoGuard } from '../auth/guards/permiso.guard';
import { PermisoUsuario, RolUsuario } from '../users/entities/user.entity';

@Controller('queries-reports')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RolUsuario.ADMINISTRADOR)
export class QueriesReportsController {
  constructor(private readonly service: QueriesReportsService) {}

  @Get('historial')
  historial(@Query() filtros: FiltrosHistorialDto): Promise<ResultadoHistorial> {
    return this.service.historial(filtros);
  }

  @Get('reportes/inventario')
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.CAJERO)
  @UseGuards(PermisoGuard)
  @RequierePermiso(PermisoUsuario.REPORTES)
  reporteInventario(): Promise<ReporteInventarioResultado> {
    return this.service.reporteInventario();
  }
}
