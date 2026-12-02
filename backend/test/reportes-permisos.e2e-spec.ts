/**
 * Pruebas E2E / Sistema: Permisos por rol en Reportes e Historial
 * ------------------------------------------------------------------
 * Verifica con RolesGuard real que:
 * - Administrador accede a todos los endpoints de reportes e historial.
 * - Cajero accede únicamente a inventario (HU-6.1) y ventas (HU-6.2),
 *   y recibe 403 Forbidden en resumen, productos más vendidos, financiero e historial.
 * - Mesero recibe 403 Forbidden en todos los reportes e historial.
 */
import { CanActivate, ExecutionContext, INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';

import { QueriesReportsController } from '../src/queries-reports/queries-reports.controller';
import { QueriesReportsService } from '../src/queries-reports/queries-reports.service';
import { ReportesController } from '../src/queries-reports/reportes.controller';
import { ReportesService } from '../src/queries-reports/reportes.service';
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard';
import { RolUsuario } from '../src/users/entities/user.entity';

class JwtRolHeaderGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest();
    req.user = { id_usuario: 1, rol: req.headers['x-rol'], nombre_completo: 'Usuario QA' };
    return true;
  }
}

describe('E2E Sistema · Permisos de reportes por rol (HU-6.1, HU-6.2)', () => {
  let app: INestApplication<App>;

  const queriesReportsMock = {
    historial: jest.fn().mockResolvedValue({ filtros: {}, resumen: { pedidos: 0, ventas: 0, total_vendido: 0 }, pedidos: [] }),
    reporteInventario: jest.fn().mockResolvedValue({
      resumen: { total_items: 1, total_productos: 1, total_insumos: 0, items_bajo_stock: 0, items_agotados: 0 },
      items: [],
      fecha_generacion: '2026-12-02T00:00:00.000Z',
    }),
  };

  const reportesMock = {
    resumen: jest.fn().mockResolvedValue({ desde: '2026-12-01', hasta: '2026-12-02', sin_operaciones: true }),
    ventas: jest.fn().mockResolvedValue({
      desde: '2026-12-01',
      hasta: '2026-12-02',
      sin_ventas: false,
      resumen: { ventas: 1, total_vendido: 25000, ticket_promedio: 25000 },
      por_medio_pago: [{ medio_pago: 'EFECTIVO', ventas: 1, total: 25000 }],
      ventas: [],
    }),
    productosMasVendidos: jest.fn().mockResolvedValue({ desde: '2026-12-01', hasta: '2026-12-02', sin_ventas: true, productos: [] }),
    financiero: jest.fn().mockResolvedValue({ desde: '2026-12-01', hasta: '2026-12-02', sin_movimientos: true }),
  };

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [QueriesReportsController, ReportesController],
      providers: [
        { provide: QueriesReportsService, useValue: queriesReportsMock },
        { provide: ReportesService, useValue: reportesMock },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useClass(JwtRolHeaderGuard)
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (ruta: string, rol: RolUsuario) =>
    request(app.getHttpServer()).get(ruta).set('x-rol', rol);

  describe('Cajero', () => {
    it('puede consultar el reporte completo de inventario (HU-6.1) -> 200', async () => {
      await get('/queries-reports/reportes/inventario', RolUsuario.CAJERO).expect(200);
    });

    it('puede consultar el reporte completo de ventas (HU-6.2) -> 200', async () => {
      await get('/queries-reports/ventas?desde=2026-12-01&hasta=2026-12-02', RolUsuario.CAJERO).expect(200);
    });

    it.each([
      '/queries-reports/resumen?desde=2026-12-01&hasta=2026-12-02',
      '/queries-reports/productos-mas-vendidos?desde=2026-12-01&hasta=2026-12-02',
      '/queries-reports/financiero?desde=2026-12-01&hasta=2026-12-02',
      '/queries-reports/historial',
    ])('recibe 403 en el reporte exclusivo de Administrador: %s', async (ruta) => {
      await get(ruta, RolUsuario.CAJERO).expect(403);
    });
  });

  describe('Administrador', () => {
    it.each([
      '/queries-reports/reportes/inventario',
      '/queries-reports/ventas?desde=2026-12-01&hasta=2026-12-02',
      '/queries-reports/resumen?desde=2026-12-01&hasta=2026-12-02',
      '/queries-reports/productos-mas-vendidos?desde=2026-12-01&hasta=2026-12-02',
      '/queries-reports/financiero?desde=2026-12-01&hasta=2026-12-02',
      '/queries-reports/historial',
    ])('mantiene acceso completo a %s -> 200', async (ruta) => {
      await get(ruta, RolUsuario.ADMINISTRADOR).expect(200);
    });
  });

  describe('Mesero', () => {
    it.each([
      '/queries-reports/reportes/inventario',
      '/queries-reports/ventas?desde=2026-12-01&hasta=2026-12-02',
      '/queries-reports/resumen?desde=2026-12-01&hasta=2026-12-02',
      '/queries-reports/productos-mas-vendidos?desde=2026-12-01&hasta=2026-12-02',
      '/queries-reports/financiero?desde=2026-12-01&hasta=2026-12-02',
      '/queries-reports/historial',
    ])('recibe 403 en %s', async (ruta) => {
      await get(ruta, RolUsuario.MESERO).expect(403);
    });
  });
});
