import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfiguracionController } from './configuracion.controller';
import { ConfiguracionService } from './configuracion.service';
import { ConfiguracionNegocio } from './entities/configuracion-negocio.entity';
import { Categoria } from '../products/entities/categoria.entity';
import { Proveedor } from '../inventory/entities/proveedor.entity';

/** Pantalla "Configuración" del Administrador */
@Module({
  imports: [TypeOrmModule.forFeature([ConfiguracionNegocio, Categoria, Proveedor])],
  controllers: [ConfiguracionController],
  providers: [ConfiguracionService],
  exports: [ConfiguracionService],
})
export class ConfiguracionModule {}
