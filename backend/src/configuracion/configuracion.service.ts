/**
 * Servicio: ConfiguracionService
 * ------------------------------------------------------------------
 * Pantalla "Configuración" del Administrador:
 *   - Datos del negocio (nombre, NIT, dirección, teléfono)
 *   - Número de mesas del local
 *   - Categorías de productos (crear, renombrar, eliminar si no se usan)
 *   - Proveedores (crear, renombrar, activar/desactivar)
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ConfiguracionNegocio } from './entities/configuracion-negocio.entity';
import { CONFIGURACION_POR_DEFECTO } from './configuracion.defaults';
import { ActualizarConfiguracionDto } from './dto/actualizar-configuracion.dto';
import { ActualizarProveedorDto } from './dto/catalogo.dto';
import { Categoria } from '../products/entities/categoria.entity';
import { Proveedor } from '../inventory/entities/proveedor.entity';

/** Estados de pedido que mantienen una mesa ocupada (todo menos PAGADO y ANULADO) */
const ESTADOS_ACTIVOS = ['PENDIENTE', 'EN_PREPARACION', 'LISTO', 'ENTREGADO'];

export interface CategoriaConUso {
  id_categoria: number;
  nombre: string;
  /** Cuántos productos/insumos usan la categoría (si es > 0 no se puede eliminar) */
  productos: number;
}

export interface ProveedorConUso {
  id_proveedor: number;
  nombre: string;
  estado_activo: boolean;
  /** Cuántos ingresos de inventario tiene registrados */
  ingresos: number;
}

/** Código de Postgres cuando la tabla no existe (no se ha corrido el script 013) */
const TABLA_NO_EXISTE = '42P01';
/** Código de Postgres cuando falta una columna (no se ha corrido el script 015) */
const COLUMNA_NO_EXISTE = '42703';

@Injectable()
export class ConfiguracionService {
  constructor(
    @InjectRepository(ConfiguracionNegocio)
    private readonly configRepo: Repository<ConfiguracionNegocio>,
    @InjectRepository(Categoria)
    private readonly categoriasRepo: Repository<Categoria>,
    @InjectRepository(Proveedor)
    private readonly proveedoresRepo: Repository<Proveedor>,
    private readonly dataSource: DataSource,
  ) {}

  // ===================== Datos del negocio y mesas =====================

  /**
   * GET /configuracion
   *  - Si la tabla aún no existe (script 014) responde los valores por defecto.
   *  - Si falta la columna de la hora de cierre (script 015) responde lo demás y la hora por defecto.
   */
  async obtener(): Promise<Omit<ConfiguracionNegocio, 'actualizado_en'>> {
    try {
      const config = await this.configRepo.findOne({ where: { id: 1 } });
      return config ? { ...config } : { ...CONFIGURACION_POR_DEFECTO };
    } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code === TABLA_NO_EXISTE) return { ...CONFIGURACION_POR_DEFECTO };
      if (code === COLUMNA_NO_EXISTE) {
        const filas = await this.dataSource.query('SELECT * FROM configuracion_negocio WHERE id = 1');
        const { actualizado_en: _, ...fila } = filas?.[0] ?? {};
        return { ...CONFIGURACION_POR_DEFECTO, ...fila };
      }
      throw e;
    }
  }

  /**
   * PATCH /configuracion
   * Si se reduce el número de mesas, ninguna de las mesas que desaparecen
   * puede tener un pedido activo (409).
   */
  async actualizar(dto: ActualizarConfiguracionDto): Promise<Omit<ConfiguracionNegocio, 'actualizado_en'>> {
    const actual = await this.obtener();

    if (dto.numero_mesas !== undefined && dto.numero_mesas < actual.numero_mesas) {
      const ocupadas: { numero_mesa: number }[] = await this.dataSource.query(
        `SELECT DISTINCT numero_mesa FROM pedidos
          WHERE numero_mesa > $1 AND estado_pedido = ANY($2)
          ORDER BY numero_mesa`,
        [dto.numero_mesas, ESTADOS_ACTIVOS],
      );
      if (ocupadas.length) {
        const lista = ocupadas.map((m) => m.numero_mesa).join(', ');
        throw new ConflictException(
          `No se puede bajar a ${dto.numero_mesas} mesas: la${ocupadas.length > 1 ? 's mesas' : ' mesa'} ${lista} tiene${ocupadas.length > 1 ? 'n' : ''} pedidos activos. Ciérralos primero.`,
        );
      }
    }

    const cambios = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined));
    try {
      // Solo se actualizan las columnas que llegaron (así funciona aunque falte una columna nueva)
      const r = await this.configRepo.update({ id: 1 }, cambios);
      if (!r.affected) await this.configRepo.save({ ...actual, ...cambios, id: 1 });
      return this.obtener();
    } catch (e) {
      const code = (e as { code?: string })?.code;
      if (code === TABLA_NO_EXISTE) {
        throw new BadRequestException(
          'Falta crear la tabla de configuración en la base de datos (script database/014_configuracion_negocio.sql).',
        );
      }
      if (code === COLUMNA_NO_EXISTE) {
        throw new BadRequestException(
          'Falta agregar la hora de cierre en la base de datos (script database/015_hora_cierre_automatico.sql).',
        );
      }
      throw e;
    }
  }

  // ===================== Categorías =====================

  listarCategorias(): Promise<CategoriaConUso[]> {
    return this.dataSource
      .query(
        `SELECT c.id_categoria, c.nombre,
                (SELECT COUNT(*) FROM item_inventario i WHERE i.id_categoria = c.id_categoria)::int AS productos
           FROM categoria c
          ORDER BY c.nombre`,
      )
      .then((filas: CategoriaConUso[]) => filas.map((f) => ({ ...f, productos: Number(f.productos) })));
  }

  async crearCategoria(nombre: string): Promise<Categoria> {
    await this.validarNombreCategoria(nombre);
    return this.categoriasRepo.save(this.categoriasRepo.create({ nombre }));
  }

  async renombrarCategoria(id: number, nombre: string): Promise<Categoria> {
    const categoria = await this.categoriasRepo.findOne({ where: { id_categoria: id } });
    if (!categoria) throw new NotFoundException('Categoría no encontrada');
    await this.validarNombreCategoria(nombre, id);
    categoria.nombre = nombre;
    return this.categoriasRepo.save(categoria);
  }

  /** Solo se elimina si ningún producto, adicional o promoción la usa */
  async eliminarCategoria(id: number): Promise<{ mensaje: string }> {
    const categoria = await this.categoriasRepo.findOne({ where: { id_categoria: id } });
    if (!categoria) throw new NotFoundException('Categoría no encontrada');

    const [uso] = await this.dataSource.query(
      `SELECT (SELECT COUNT(*) FROM item_inventario WHERE id_categoria = $1)::int AS productos`,
      [id],
    );
    const productos = Number(uso?.productos ?? 0);
    if (productos > 0) {
      throw new ConflictException(
        `No se puede eliminar "${categoria.nombre}": la usa${productos > 1 ? 'n' : ''} ${productos} producto${productos > 1 ? 's' : ''}. Cámbiales la categoría primero.`,
      );
    }

    try {
      await this.categoriasRepo.delete({ id_categoria: id });
    } catch (e) {
      // Llave foránea (adicionales o promociones que usan la categoría)
      if ((e as { code?: string })?.code === '23503') {
        throw new ConflictException(
          `No se puede eliminar "${categoria.nombre}": la usan adicionales o promociones.`,
        );
      }
      throw e;
    }
    return { mensaje: `Categoría "${categoria.nombre}" eliminada` };
  }

  private async validarNombreCategoria(nombre: string, excluirId?: number): Promise<void> {
    const qb = this.categoriasRepo
      .createQueryBuilder('c')
      .where('LOWER(TRIM(c.nombre)) = LOWER(TRIM(:nombre))', { nombre });
    if (excluirId !== undefined) qb.andWhere('c.id_categoria <> :id', { id: excluirId });
    const duplicada = await qb.getOne();
    if (duplicada) throw new ConflictException(`Ya existe la categoría "${duplicada.nombre}"`);
  }

  // ===================== Proveedores =====================

  /** Todos los proveedores (activos e inactivos) con cuántos ingresos tienen */
  listarProveedores(): Promise<ProveedorConUso[]> {
    return this.dataSource
      .query(
        `SELECT p.id_proveedor, p.nombre, p.estado_activo,
                (SELECT COUNT(*) FROM movimiento_inventario m WHERE m.id_proveedor = p.id_proveedor)::int AS ingresos
           FROM proveedor p
          ORDER BY p.estado_activo DESC, p.nombre`,
      )
      .then((filas: ProveedorConUso[]) => filas.map((f) => ({ ...f, ingresos: Number(f.ingresos) })));
  }

  async crearProveedor(nombre: string): Promise<Proveedor> {
    await this.validarNombreProveedor(nombre);
    return this.proveedoresRepo.save(this.proveedoresRepo.create({ nombre, estado_activo: true }));
  }

  /** Renombrar y/o activar/desactivar (no se borra: los ingresos pasados lo referencian) */
  async actualizarProveedor(id: number, dto: ActualizarProveedorDto): Promise<Proveedor> {
    const proveedor = await this.proveedoresRepo.findOne({ where: { id_proveedor: id } });
    if (!proveedor) throw new NotFoundException('Proveedor no encontrado');
    if (dto.nombre !== undefined) {
      await this.validarNombreProveedor(dto.nombre, id);
      proveedor.nombre = dto.nombre;
    }
    if (dto.estado_activo !== undefined) proveedor.estado_activo = dto.estado_activo;
    return this.proveedoresRepo.save(proveedor);
  }

  private async validarNombreProveedor(nombre: string, excluirId?: number): Promise<void> {
    const qb = this.proveedoresRepo
      .createQueryBuilder('p')
      .where('LOWER(TRIM(p.nombre)) = LOWER(TRIM(:nombre))', { nombre });
    if (excluirId !== undefined) qb.andWhere('p.id_proveedor <> :id', { id: excluirId });
    const duplicado = await qb.getOne();
    if (duplicado) throw new ConflictException(`Ya existe el proveedor "${duplicado.nombre}"`);
  }
}
