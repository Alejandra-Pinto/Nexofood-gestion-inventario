/**
 * Controlador: ConfiguracionController
 * ------------------------------------------------------------------
 *   GET    /configuracion                      -> datos del negocio y número de mesas (cualquier usuario en sesión)
 *   PATCH  /configuracion                      -> actualizar (solo Administrador)
 *   GET    /configuracion/categorias           -> categorías con cuántos productos las usan
 *   POST   /configuracion/categorias           -> crear
 *   PATCH  /configuracion/categorias/:id       -> renombrar
 *   DELETE /configuracion/categorias/:id       -> eliminar (solo si ningún producto la usa)
 *   GET    /configuracion/proveedores          -> todos (activos e inactivos)
 *   POST   /configuracion/proveedores          -> crear
 *   PATCH  /configuracion/proveedores/:id      -> renombrar / activar / desactivar
 */
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolUsuario } from '../users/entities/user.entity';
import { ConfiguracionService } from './configuracion.service';
import { ActualizarConfiguracionDto } from './dto/actualizar-configuracion.dto';
import { ActualizarProveedorDto, CategoriaDto, CrearProveedorDto } from './dto/catalogo.dto';

@Controller('configuracion')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RolUsuario.ADMINISTRADOR)
export class ConfiguracionController {
  constructor(private readonly service: ConfiguracionService) {}

  /** Todos los roles la leen: el nombre del negocio sale en comandas y reportes */
  @Get()
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.CAJERO, RolUsuario.MESERO)
  obtener() {
    return this.service.obtener();
  }

  @Patch()
  actualizar(@Body() dto: ActualizarConfiguracionDto) {
    return this.service.actualizar(dto);
  }

  // ---------- Categorías ----------

  @Get('categorias')
  listarCategorias() {
    return this.service.listarCategorias();
  }

  @Post('categorias')
  crearCategoria(@Body() dto: CategoriaDto) {
    return this.service.crearCategoria(dto.nombre);
  }

  @Patch('categorias/:id')
  renombrarCategoria(@Param('id', ParseIntPipe) id: number, @Body() dto: CategoriaDto) {
    return this.service.renombrarCategoria(id, dto.nombre);
  }

  @Delete('categorias/:id')
  eliminarCategoria(@Param('id', ParseIntPipe) id: number) {
    return this.service.eliminarCategoria(id);
  }

  // ---------- Proveedores ----------

  @Get('proveedores')
  listarProveedores() {
    return this.service.listarProveedores();
  }

  @Post('proveedores')
  crearProveedor(@Body() dto: CrearProveedorDto) {
    return this.service.crearProveedor(dto.nombre);
  }

  @Patch('proveedores/:id')
  actualizarProveedor(@Param('id', ParseIntPipe) id: number, @Body() dto: ActualizarProveedorDto) {
    return this.service.actualizarProveedor(id, dto);
  }
}
