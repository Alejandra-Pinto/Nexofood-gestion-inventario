import { Routes } from '@angular/router';
import { LoginComponent } from './auth/login/login';
import { RegisterComponent } from './auth/register/register';
import { adminGuard, authGuard, guestGuard, permisoGuard, rolGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: 'login', title: 'Iniciar sesión', component: LoginComponent, canActivate: [guestGuard] },
  // HU-1.1 y Sección 5.2: Registro exclusivo para Administrador autenticado
  { path: 'register', title: 'Registrar colaborador', component: RegisterComponent, canActivate: [adminGuard] },

  // Pantallas internas: usan el diseño con menú lateral.
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/main-layout/main-layout').then((m) => m.MainLayout),
    children: [
      { path: '', redirectTo: 'productos', pathMatch: 'full' },

      {
        path: 'productos',
        title: 'Productos',
        loadComponent: () =>
          import('./features/productos/items-lista/items-lista').then(
            (m) => m.ItemsLista,
          ),
      },
      {
        // Detalle de un producto en pantalla propia (con botón "Volver a Productos")
        path: 'productos/:id',
        title: 'Detalle de producto',
        loadComponent: () =>
          import('./features/productos/item-detalle-pagina/item-detalle-pagina').then(
            (m) => m.ItemDetallePagina,
          ),
      },
      {
        path: 'inventario',
        canActivate: [permisoGuard('inventario')],
        children: [
          { path: '', redirectTo: 'ingresos', pathMatch: 'full' },
          {
            path: 'ingresos',
            title: 'Ingreso de inventario',
            loadComponent: () =>
              import('./features/inventario/ingreso-form/ingreso-form').then(
                (m) => m.IngresoForm,
              ),
          },
          {
            path: 'salidas',
            title: 'Salida de inventario',
            loadComponent: () =>
              import('./features/inventario/salida-form/salida-form').then(
                (m) => m.SalidaForm,
              ),
          },
        ],
      },
      {
        path: 'ventas',
        canActivate: [permisoGuard('ventas')],
        children: [
          { path: '', redirectTo: 'mesas', pathMatch: 'full' },
          {
            path: 'mesas',
            title: 'Mis mesas',
            loadComponent: () =>
              import('./features/ventas/mis-mesas/mis-mesas').then((m) => m.MisMesas),
          },
          {
            path: 'mesa/:numero',
            title: 'Nuevo pedido',
            loadComponent: () =>
              import('./features/ventas/nuevo-pedido/nuevo-pedido').then(
                (m) => m.NuevoPedido,
              ),
          },
          {
            path: 'nuevo-pedido',
            title: 'Nuevo pedido',
            loadComponent: () =>
              import('./features/ventas/nuevo-pedido/nuevo-pedido').then(
                (m) => m.NuevoPedido,
              ),
          },
          {
            path: 'cobrar',
            title: 'Cobrar pedido',
            canActivate: [rolGuard(['Administrador', 'Cajero'])],
            loadComponent: () =>
              import('./features/ventas/cobrar-pedido/cobrar-pedido').then(
                (m) => m.CobrarPedido,
              ),
          },
        ],
      },
      {
        // Datos del negocio, mesas, categorías y proveedores (solo Administrador)
        path: 'configuracion',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/configuracion/configuracion/configuracion').then((m) => m.Configuracion),
      },
      {
        // Cualquier usuario en sesión cambia su propia contraseña
        path: 'cambiar-contrasena',
        title: 'Cambiar contraseña',
        loadComponent: () =>
          import('./features/cuenta/cambiar-password/cambiar-password').then(
            (m) => m.CambiarPassword,
          ),
      },
      {
        path: 'usuarios',
        title: 'Usuarios y permisos',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/usuarios/permisos-usuarios/permisos-usuarios').then(
            (m) => m.PermisosUsuarios,
          ),
      },
      {
        path: 'historial',
        title: 'Historial de pedidos',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/historial/historial-pedidos/historial-pedidos').then(
            (m) => m.HistorialPedidos,
          ),
      },
      {
        path: 'reportes/inventario',
        title: 'Reporte de inventario',
        canActivate: [rolGuard(['Administrador', 'Cajero'])],
        loadComponent: () =>
          import('./features/reportes/reporte-inventario/reporte-inventario').then(
            (m) => m.ReporteInventario,
          ),
      },
      {
        path: 'reportes',
        title: 'Reportes',
        canActivate: [rolGuard(['Administrador', 'Cajero'])],
        loadComponent: () =>
          import('./features/reportes/reportes/reportes').then((m) => m.Reportes),
      },
      
      // ==========================================================
      // MÓDULO FINANCIERO (Padre con Rutas Anidadas)
      // ==========================================================
      {
        path: 'financiero',
        // HU-7.3: el historial lo consultan Administrador y Cajero
        canActivate: [rolGuard(['Administrador', 'Cajero'])],
        children: [
          { path: '', redirectTo: 'historial', pathMatch: 'full' },
          {
            // HU-7.3 Historial de ingresos y egresos con saldo neto
            path: 'historial',
            title: 'Control financiero',
            loadComponent: () =>
              import('./features/financiero/historial-financiero/historial-financiero').then(
                (m) => m.HistorialFinanciero,
              ),
          },
          {
            // HU-7.2 Registrar ingresos (solo Administrador)
            path: 'ingresos',
            title: 'Registrar ingreso',
            canActivate: [adminGuard],
            loadComponent: () =>
              import('./features/financiero/ingreso-financiero/ingreso-financiero').then(
                (m) => m.IngresoFinanciero,
              ),
          },
          {
            // HU-7.1 Registrar egresos (solo Administrador)
            path: 'egresos',
            title: 'Registrar egreso',
            canActivate: [adminGuard],
            loadComponent: () =>
              import('./features/financiero/egreso-form/egreso-form').then(
                (m) => m.EgresoFormComponent,
              ),
          },
        ],
      },

      {
        path: 'pedidos/:id',
        title: 'Detalle de pedido',
        loadComponent: () =>
          import('./features/pedidos/pedido-detalle/pedido-detalle').then(
            (m) => m.PedidoDetalleComponent,
          ),
      },
    ],
  },

  {
    path: '**',
    title: 'Página no encontrada',
    loadComponent: () =>
      import('./features/error/no-encontrado/no-encontrado').then((m) => m.NoEncontrado),
  },
];