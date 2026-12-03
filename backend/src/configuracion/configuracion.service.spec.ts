/**
 * Pruebas unitarias: ConfiguracionService (pantalla "Configuración" del Administrador)
 * No se usa la base de datos real: repositorios y DataSource son mocks.
 */
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DataSource } from 'typeorm';
import { ConfiguracionService } from './configuracion.service';
import { ConfiguracionNegocio } from './entities/configuracion-negocio.entity';
import { Categoria } from '../products/entities/categoria.entity';
import { Proveedor } from '../inventory/entities/proveedor.entity';
import { numeroMesasConfigurado } from './configuracion.defaults';
import { ActualizarConfiguracionDto } from './dto/actualizar-configuracion.dto';

describe('ConfiguracionService', () => {
  let service: ConfiguracionService;
  let duplicado: unknown;

  const qb = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getOne: jest.fn(() => Promise.resolve(duplicado)),
  };
  // "Base de datos" en memoria para la fila de configuración
  let fila: Record<string, unknown> | null;
  const configRepo = {
    findOne: jest.fn(() => Promise.resolve(fila ? { ...fila } : null)),
    update: jest.fn((_w, cambios) => {
      if (!fila) return Promise.resolve({ affected: 0 });
      fila = { ...fila, ...cambios };
      return Promise.resolve({ affected: 1 });
    }),
    save: jest.fn((c) => {
      fila = { ...c };
      return Promise.resolve({ ...c, actualizado_en: new Date() });
    }),
  };
  const categoriasRepo = {
    findOne: jest.fn(),
    save: jest.fn((c) => Promise.resolve({ id_categoria: 9, ...c })),
    create: jest.fn((c) => c),
    delete: jest.fn(),
    createQueryBuilder: jest.fn(() => qb),
  };
  const proveedoresRepo = {
    findOne: jest.fn(),
    save: jest.fn((p) => Promise.resolve({ id_proveedor: 4, ...p })),
    create: jest.fn((p) => p),
    createQueryBuilder: jest.fn(() => qb),
  };
  const dataSource = { query: jest.fn() };

  const config = {
    id: 1,
    nombre_negocio: 'Chori Company',
    nit: null,
    direccion: null,
    telefono: null,
    numero_mesas: 8,
    hora_cierre_automatico: 12,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    duplicado = null;
    fila = { ...config };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConfiguracionService,
        { provide: getRepositoryToken(ConfiguracionNegocio), useValue: configRepo },
        { provide: getRepositoryToken(Categoria), useValue: categoriasRepo },
        { provide: getRepositoryToken(Proveedor), useValue: proveedoresRepo },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();
    service = module.get(ConfiguracionService);
  });

  describe('datos del negocio y mesas', () => {
    it('si la tabla no existe todavía, responde los valores por defecto (8 mesas)', async () => {
      configRepo.findOne.mockRejectedValueOnce({ code: '42P01' });
      expect((await service.obtener()).numero_mesas).toBe(8);
    });

    it('guarda los datos del negocio', async () => {
      const r = await service.actualizar({ nombre_negocio: 'Chori Company Centro', nit: '900123456-7' });
      expect(r.nombre_negocio).toBe('Chori Company Centro');
      expect(r.nit).toBe('900123456-7');
      expect(r.numero_mesas).toBe(8);
      expect(configRepo.update).toHaveBeenCalledWith({ id: 1 }, { nombre_negocio: 'Chori Company Centro', nit: '900123456-7' });
    });

    it('aumentar mesas no revisa pedidos', async () => {
      await service.actualizar({ numero_mesas: 12 });
      expect(dataSource.query).not.toHaveBeenCalled();
      expect(configRepo.update).toHaveBeenCalledWith({ id: 1 }, { numero_mesas: 12 });
    });

    it('409 si al bajar mesas alguna que desaparece tiene pedido activo', async () => {
      dataSource.query.mockResolvedValue([{ numero_mesa: 7 }, { numero_mesa: 8 }]);
      await expect(service.actualizar({ numero_mesas: 6 })).rejects.toThrow(ConflictException);
      await expect(service.actualizar({ numero_mesas: 6 })).rejects.toThrow('7, 8');
      expect(configRepo.update).not.toHaveBeenCalled();
    });

    it('bajar mesas libres sí se permite', async () => {
      dataSource.query.mockResolvedValue([]);
      const r = await service.actualizar({ numero_mesas: 6 });
      expect(r.numero_mesas).toBe(6);
    });

    it('400 claro si falta crear la tabla al guardar', async () => {
      configRepo.update.mockRejectedValueOnce({ code: '42P01' });
      await expect(service.actualizar({ nombre_negocio: 'X' })).rejects.toThrow(BadRequestException);
    });

    it('guarda la hora de cierre automático y permite desactivarlo (null)', async () => {
      expect((await service.actualizar({ hora_cierre_automatico: 18 })).hora_cierre_automatico).toBe(18);
      expect((await service.actualizar({ hora_cierre_automatico: null })).hora_cierre_automatico).toBeNull();
    });

    it('si falta la columna de la hora (script 015) igual muestra la configuración con la hora por defecto', async () => {
      configRepo.findOne.mockRejectedValueOnce({ code: '42703' });
      dataSource.query.mockResolvedValueOnce([{ id: 1, nombre_negocio: 'Chori Company', numero_mesas: 9 }]);
      const r = await service.obtener();
      expect(r.numero_mesas).toBe(9);
      expect(r.hora_cierre_automatico).toBe(12);
    });

    it('400 claro si se intenta guardar la hora sin la columna', async () => {
      configRepo.update.mockRejectedValueOnce({ code: '42703' });
      await expect(service.actualizar({ hora_cierre_automatico: 10 })).rejects.toThrow('015');
    });

    it('si la fila no existe, la crea', async () => {
      fila = null;
      await service.actualizar({ nit: '123' });
      expect(configRepo.save).toHaveBeenCalled();
    });
  });

  describe('categorías', () => {
    it('crea una categoría', async () => {
      const r = await service.crearCategoria('Postres');
      expect(r.nombre).toBe('Postres');
    });

    it('409 si el nombre ya existe (sin importar mayúsculas)', async () => {
      duplicado = { id_categoria: 2, nombre: 'Bebidas' };
      await expect(service.crearCategoria('bebidas')).rejects.toThrow(ConflictException);
    });

    it('renombra excluyendo la misma categoría en la validación', async () => {
      categoriasRepo.findOne.mockResolvedValue({ id_categoria: 2, nombre: 'Bebidas' });
      const r = await service.renombrarCategoria(2, 'Bebidas frías');
      expect(r.nombre).toBe('Bebidas frías');
      expect(qb.andWhere).toHaveBeenCalledWith('c.id_categoria <> :id', { id: 2 });
    });

    it('404 al renombrar una que no existe', async () => {
      categoriasRepo.findOne.mockResolvedValue(null);
      await expect(service.renombrarCategoria(99, 'X')).rejects.toThrow(NotFoundException);
    });

    it('no elimina una categoría que usan productos', async () => {
      categoriasRepo.findOne.mockResolvedValue({ id_categoria: 1, nombre: 'Choripanes' });
      dataSource.query.mockResolvedValue([{ productos: 5 }]);
      await expect(service.eliminarCategoria(1)).rejects.toThrow('la usan 5 productos');
      expect(categoriasRepo.delete).not.toHaveBeenCalled();
    });

    it('no elimina si la usan adicionales o promociones (llave foránea)', async () => {
      categoriasRepo.findOne.mockResolvedValue({ id_categoria: 3, nombre: 'Salsas' });
      dataSource.query.mockResolvedValue([{ productos: 0 }]);
      categoriasRepo.delete.mockRejectedValueOnce({ code: '23503' });
      await expect(service.eliminarCategoria(3)).rejects.toThrow(ConflictException);
    });

    it('elimina una categoría sin uso', async () => {
      categoriasRepo.findOne.mockResolvedValue({ id_categoria: 5, nombre: 'Vacía' });
      dataSource.query.mockResolvedValue([{ productos: 0 }]);
      const r = await service.eliminarCategoria(5);
      expect(r.mensaje).toContain('eliminada');
      expect(categoriasRepo.delete).toHaveBeenCalledWith({ id_categoria: 5 });
    });
  });

  describe('proveedores', () => {
    it('crea un proveedor activo', async () => {
      const r = await service.crearProveedor('Carnes La Pradera');
      expect(r.estado_activo).toBe(true);
    });

    it('409 si el proveedor ya existe', async () => {
      duplicado = { id_proveedor: 1, nombre: 'Carnes del Sur' };
      await expect(service.crearProveedor('carnes del sur')).rejects.toThrow(ConflictException);
    });

    it('desactiva un proveedor sin borrarlo', async () => {
      proveedoresRepo.findOne.mockResolvedValue({ id_proveedor: 1, nombre: 'Carnes del Sur', estado_activo: true });
      const r = await service.actualizarProveedor(1, { estado_activo: false });
      expect(r.estado_activo).toBe(false);
      expect(r.nombre).toBe('Carnes del Sur');
    });

    it('404 si el proveedor no existe', async () => {
      proveedoresRepo.findOne.mockResolvedValue(null);
      await expect(service.actualizarProveedor(9, { nombre: 'X' })).rejects.toThrow(NotFoundException);
    });
  });
});

describe('numeroMesasConfigurado', () => {
  it('lee el número de mesas de la configuración', async () => {
    const db = { query: jest.fn().mockResolvedValue([{ numero_mesas: 12 }]) };
    expect(await numeroMesasConfigurado(db as never)).toBe(12);
  });

  it('si la tabla no existe o falla, son 8 mesas', async () => {
    const db = { query: jest.fn().mockRejectedValue({ code: '42P01' }) };
    expect(await numeroMesasConfigurado(db as never)).toBe(8);
    expect(await numeroMesasConfigurado({} as never)).toBe(8);
  });
});

describe('ActualizarConfiguracionDto', () => {
  const errores = async (body: object) =>
    (await validate(plainToInstance(ActualizarConfiguracionDto, body))).map((e) => e.property);

  it('acepta datos válidos y convierte texto vacío en null', async () => {
    const dto = plainToInstance(ActualizarConfiguracionDto, { nit: '', telefono: '+57 312 000 0000', numero_mesas: 10 });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.nit).toBeNull();
  });

  it('rechaza mesas fuera de rango, NIT con letras y nombre vacío', async () => {
    expect(await errores({ numero_mesas: 0 })).toContain('numero_mesas');
    expect(await errores({ numero_mesas: 51 })).toContain('numero_mesas');
    expect(await errores({ nit: 'ABC' })).toContain('nit');
    expect(await errores({ nombre_negocio: '   ' })).toContain('nombre_negocio');
    expect(await errores({ hora_cierre_automatico: 24 })).toContain('hora_cierre_automatico');
    expect(await errores({ hora_cierre_automatico: 7.5 })).toContain('hora_cierre_automatico');
  });

  it('acepta la hora de cierre entre 0 y 23 o null (desactivado)', async () => {
    expect(await errores({ hora_cierre_automatico: 0 })).toEqual([]);
    expect(await errores({ hora_cierre_automatico: 23 })).toEqual([]);
    expect(await errores({ hora_cierre_automatico: null })).toEqual([]);
  });
});
