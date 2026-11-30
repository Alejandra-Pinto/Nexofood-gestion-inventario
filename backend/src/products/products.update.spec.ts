import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ProductsService } from './products.service';
import { Categoria } from './entities/categoria.entity';
import { ItemInventario, TipoItem } from './entities/item-inventario.entity';
import { UpdateItemDto } from './dto/update-item.dto';
import { ROLES_KEY } from '../auth/decorators/roles.decorator';
import { ProductsController } from './products.controller';
import { RolUsuario } from '../users/entities/user.entity';

/** Pruebas de la edición de productos e insumos (PATCH /products/:id) */
describe('ProductsService.update', () => {
  let service: ProductsService;
  let duplicado: ItemInventario | null;
  let existente: ItemInventario | null;

  const queryBuilder = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getOne: jest.fn(() => Promise.resolve(duplicado)),
  };
  const itemsRepo = {
    createQueryBuilder: jest.fn(() => queryBuilder),
    findOne: jest.fn(() => Promise.resolve(existente ? { ...existente } : null)),
    save: jest.fn((item: ItemInventario) => Promise.resolve(item)),
  };
  const categoriasRepo = { findOne: jest.fn() };

  const producto = {
    id_item: 7,
    id_categoria: 1,
    nombre: 'Choripán clásico',
    tipo_item: TipoItem.PRODUCTO,
    cantidad_stock: 20,
    stock_minimo: 5,
    costo_fabricacion: 5500,
    precio_venta: 12000,
    estado_activo: true,
  } as ItemInventario;

  beforeEach(async () => {
    jest.clearAllMocks();
    duplicado = null;
    existente = producto;
    categoriasRepo.findOne.mockResolvedValue({ id_categoria: 2, nombre: 'Bebidas' });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: getRepositoryToken(ItemInventario), useValue: itemsRepo },
        { provide: getRepositoryToken(Categoria), useValue: categoriasRepo },
      ],
    }).compile();
    service = module.get(ProductsService);
  });

  it('cambia el precio y el nombre de un producto', async () => {
    const r = await service.update(7, { precio_venta: 13500, nombre: 'Choripán especial' });
    expect(r.precio_venta).toBe(13500);
    expect(r.nombre).toBe('Choripán especial');
    expect(r.cantidad_stock).toBe(20); // el stock no se toca
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('i.id_item <> :id', { id: 7 });
  });

  it('permite desactivar un producto (deja de venderse)', async () => {
    const r = await service.update(7, { estado_activo: false });
    expect(r.estado_activo).toBe(false);
  });

  it('404 si el ítem no existe', async () => {
    existente = null;
    await expect(service.update(99, { precio_venta: 1000 })).rejects.toThrow(NotFoundException);
  });

  it('409 si el nuevo nombre ya lo usa otro ítem', async () => {
    duplicado = { id_item: 8, nombre: 'Gaseosa' } as ItemInventario;
    await expect(service.update(7, { nombre: 'gaseosa' })).rejects.toThrow(ConflictException);
    expect(itemsRepo.save).not.toHaveBeenCalled();
  });

  it('400 si la nueva categoría no existe', async () => {
    categoriasRepo.findOne.mockResolvedValue(null);
    await expect(service.update(7, { id_categoria: 50 })).rejects.toThrow(BadRequestException);
  });

  it('400 si el precio de un producto queda en 0', async () => {
    await expect(service.update(7, { precio_venta: 0 })).rejects.toThrow(BadRequestException);
  });

  it('un insumo mantiene el precio de venta en 0', async () => {
    existente = { ...producto, tipo_item: TipoItem.INSUMO, precio_venta: 0 } as ItemInventario;
    const r = await service.update(7, { precio_venta: 5000, stock_minimo: 3 });
    expect(r.precio_venta).toBe(0);
    expect(r.stock_minimo).toBe(3);
  });
});

describe('UpdateItemDto', () => {
  const errores = async (body: object) =>
    (await validate(plainToInstance(UpdateItemDto, body))).map((e) => e.property);

  it('acepta un cambio parcial y limpia el nombre', async () => {
    const dto = plainToInstance(UpdateItemDto, { nombre: '  Choripán   doble ' });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.nombre).toBe('Choripán doble');
  });

  it('rechaza valores negativos o nombre vacío', async () => {
    expect(await errores({ stock_minimo: -1, costo_fabricacion: -5, nombre: '   ' })).toEqual(
      expect.arrayContaining(['stock_minimo', 'costo_fabricacion', 'nombre']),
    );
  });
});

describe('PATCH /products/:id', () => {
  it('solo lo puede usar el Administrador', () => {
    const roles = Reflect.getMetadata(ROLES_KEY, ProductsController.prototype.update);
    expect(roles).toEqual([RolUsuario.ADMINISTRADOR]);
  });
});
