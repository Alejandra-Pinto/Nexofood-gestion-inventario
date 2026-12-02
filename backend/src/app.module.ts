// import { Module } from '@nestjs/common';
// import { ConfigModule, ConfigService } from '@nestjs/config';
// import { TypeOrmModule } from '@nestjs/typeorm';

// import { AuthModule } from './auth/auth.module';
// import { UsersModule } from './users/users.module';
// import { ProductsModule } from './products/products.module';
// import { InventoryModule } from './inventory/inventory.module';
// import { OrdersModule } from './orders/orders.module';
// import { KitchenModule } from './kitchen/kitchen.module';
// import { FinanceModule } from './finance/finance.module';
// import { QueriesReportsModule } from './queries-reports/queries-reports.module';

// @Module({
//   imports: [
//     ConfigModule.forRoot({
//       isGlobal: true,
//     }),

//     TypeOrmModule.forRootAsync({
//       imports: [ConfigModule],
//       inject: [ConfigService],

//       useFactory: (configService: ConfigService) => ({
//         type: 'postgres',

//         host: configService.get<string>('DB_HOST'),
//         port: configService.get<number>('DB_PORT'),
//         username: configService.get<string>('DB_USERNAME'),
//         password: configService.get<string>('DB_PASSWORD'),
//         database: configService.get<string>('DB_DATABASE'),

//         autoLoadEntities: true,

//         ssl: { rejectUnauthorized: false },

//         synchronize: false,
//       }),
//     }),

//     AuthModule,
//     UsersModule,
//     ProductsModule,
//     InventoryModule,
//     OrdersModule,
//     KitchenModule,
//     FinanceModule,
//     QueriesReportsModule,
//   ],
// })
// export class AppModule {}

import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ConfidencialidadInterceptor } from './common/confidencialidad/confidencialidad.interceptor';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ProductsModule } from './products/products.module';
import { InventoryModule } from './inventory/inventory.module';
import { OrdersModule } from './orders/orders.module';
import { KitchenModule } from './kitchen/kitchen.module';
import { FinanceModule } from './finance/finance.module';
import { QueriesReportsModule } from './queries-reports/queries-reports.module';
import { ConfiguracionModule } from './configuracion/configuracion.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],

      useFactory: (configService: ConfigService) => ({
        type: 'postgres',

        host: configService.get<string>('DB_HOST'),
        port: configService.get<number>('DB_PORT'),
        username: configService.get<string>('DB_USERNAME'),
        password: configService.get<string>('DB_PASSWORD'),
        database: configService.get<string>('DB_DATABASE'),

        autoLoadEntities: true,

        // SSL solo se activa si DB_SSL está en 'true'
        ssl: configService.get<string>('DB_SSL') === 'true' ? { rejectUnauthorized: false } : false,

        synchronize: false,
      }),
    }),

    AuthModule,
    UsersModule,
    ProductsModule,
    InventoryModule,
    OrdersModule,
    KitchenModule,
    FinanceModule,
    QueriesReportsModule,
    ConfiguracionModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // HU-2.2 · SCRUM-193: el costo de fabricación solo sale en respuestas al Administrador
    { provide: APP_INTERCEPTOR, useClass: ConfidencialidadInterceptor },
  ],
})
export class AppModule {}