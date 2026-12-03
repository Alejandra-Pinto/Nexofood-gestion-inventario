import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { OrdersService } from './orders.service';
import { EstadoPedido, Pedido } from './entities/pedido.entity';
import { CierreAutomaticoService } from './cierre-automatico.service';
import { MOTIVO_CIERRE_AUTOMATICO } from './pedidos-vencidos';

describe('OrdersService - pedidos vencidos y cierre automático', () => {
  let service: OrdersService;
  let pedidosRepoMock: { find: jest.Mock; findOne: jest.Mock };
  let dataSourceMock: { query: jest.Mock; transaction: jest.Mock };

  // 20/11/2026 en hora de Colombia
  const nueveAm = new Date('2026-11-20T14:00:00Z');
  const unaPm = new Date('2026-11-20T18:00:00Z');
  const vencidos = [
    { id_pedido: 7, numero_mesa: 2, estado_pedido: EstadoPedido.ENTREGADO, fecha_hora: new Date('2026-11-19T20:00:00Z') },
    { id_pedido: 9, numero_mesa: 5, estado_pedido: EstadoPedido.PENDIENTE, fecha_hora: new Date('2026-11-19T23:00:00Z') },
  ];

  beforeEach(async () => {
    pedidosRepoMock = { find: jest.fn().mockResolvedValue(vencidos), findOne: jest.fn() };
    dataSourceMock = { query: jest.fn().mockResolvedValue([{ id_usuario: 1 }]), transaction: jest.fn() };
    delete process.env.CIERRE_AUTOMATICO_HORA;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: getRepositoryToken(Pedido), useValue: pedidosRepoMock },
        { provide: DataSource, useValue: dataSourceMock },
      ],
    }).compile();
    service = module.get(OrdersService);
  });

  it('busca solo pedidos activos creados antes de las 00:00 de hoy en Colombia', async () => {
    await service.pedidosVencidos(nueveAm);
    const where = pedidosRepoMock.find.mock.calls[0][0].where;
    expect(where.estado_pedido.value).toEqual([
      EstadoPedido.PENDIENTE,
      EstadoPedido.EN_PREPARACION,
      EstadoPedido.LISTO,
      EstadoPedido.ENTREGADO,
    ]);
    expect(where.fecha_hora.value.toISOString()).toBe('2026-11-20T05:00:00.000Z');
  });

  it('antes de la hora de cierre no anula nada (da tiempo de cerrarlos a mano)', async () => {
    const anular = jest.spyOn(service, 'anular');
    expect(await service.cerrarPedidosVencidos(nueveAm)).toEqual([]);
    expect(anular).not.toHaveBeenCalled();
  });

  it('desde la hora de cierre anula cada vencido con el motivo automático a nombre de un administrador', async () => {
    const anular = jest.spyOn(service, 'anular').mockResolvedValue({} as Pedido);
    expect(await service.cerrarPedidosVencidos(unaPm)).toEqual([7, 9]);
    expect(anular).toHaveBeenCalledWith(7, { motivo: MOTIVO_CIERRE_AUTOMATICO }, 1);
    expect(anular).toHaveBeenCalledWith(9, { motivo: MOTIVO_CIERRE_AUTOMATICO }, 1);
  });

  it('si uno ya se cobró o anuló mientras tanto, lo salta y sigue con los demás', async () => {
    jest
      .spyOn(service, 'anular')
      .mockRejectedValueOnce(new BadRequestException('El pedido #7 ya fue pagado'))
      .mockResolvedValueOnce({} as Pedido);
    expect(await service.cerrarPedidosVencidos(unaPm)).toEqual([9]);
  });

  it('sin un administrador activo no anula nada', async () => {
    dataSourceMock.query.mockResolvedValue([]);
    const anular = jest.spyOn(service, 'anular');
    expect(await service.cerrarPedidosVencidos(unaPm)).toEqual([]);
    expect(anular).not.toHaveBeenCalled();
  });

  it('respeta la hora configurada en CIERRE_AUTOMATICO_HORA', async () => {
    process.env.CIERRE_AUTOMATICO_HORA = '15';
    const anular = jest.spyOn(service, 'anular').mockResolvedValue({} as Pedido);
    expect(await service.cerrarPedidosVencidos(unaPm)).toEqual([]); // 1 p. m. < 3 p. m.
    expect(anular).not.toHaveBeenCalled();
    delete process.env.CIERRE_AUTOMATICO_HORA;
  });

  it('respeta la hora que el Administrador puso en Configuración', async () => {
    dataSourceMock.query.mockImplementation((sql: string) =>
      Promise.resolve(sql.includes('hora_cierre_automatico') ? [{ hora_cierre_automatico: 15 }] : [{ id_usuario: 1 }]),
    );
    const anular = jest.spyOn(service, 'anular').mockResolvedValue({} as Pedido);
    expect(await service.cerrarPedidosVencidos(unaPm)).toEqual([]); // 1 p. m. < 3 p. m.
    expect(await service.cerrarPedidosVencidos(new Date('2026-11-20T21:00:00Z'))).toEqual([7, 9]); // 4 p. m.
    expect(anular).toHaveBeenCalledTimes(2);
  });

  it('si el Administrador desactivó el cierre automático (null) no anula nada', async () => {
    dataSourceMock.query.mockImplementation((sql: string) =>
      Promise.resolve(sql.includes('hora_cierre_automatico') ? [{ hora_cierre_automatico: null }] : [{ id_usuario: 1 }]),
    );
    const anular = jest.spyOn(service, 'anular');
    expect(await service.cerrarPedidosVencidos(new Date('2026-11-21T03:00:00Z'))).toEqual([]);
    expect(anular).not.toHaveBeenCalled();
  });

  it('el servicio programado no rompe si el cierre falla', async () => {
    const programado = new CierreAutomaticoService(service);
    jest.spyOn(service, 'cerrarPedidosVencidos').mockRejectedValue(new Error('sin conexión'));
    await expect(programado.revisar(unaPm)).resolves.toEqual([]);
  });
});
