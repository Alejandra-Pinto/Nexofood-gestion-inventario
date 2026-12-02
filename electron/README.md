# NexoFood Printer — Agente de impresión silenciosa

App de escritorio (Electron) para el PC conectado físicamente a la impresora térmica de cocina en Chori Company.

## Características

- **Seguridad nativa (safeStorage / DPAPI):** Las credenciales se cifran con la clave del sistema operativo Windows. No se guardan contraseñas ni tokens en texto plano.
- **Auto-reautenticación invisible:** El token JWT dura 8 horas. Cuando expira, el agente renueva el token por debajo en milisegundos sin interrumpir la operación del cajero.
- **Auto-inicio con el sistema operativo:** Inicia automáticamente al encender el PC (`openAtLogin`).
- **Ventana de Login inicial:** Si es la primera vez que se ejecuta en el PC, muestra una ventana de inicio de sesión con el estilo de Chori Company. Una vez autenticado, se oculta y trabaja en segundo plano.
- **Impresión silenciosa:** Renderiza las comandas de cocina en una ventana oculta y las imprime sin cuadros de diálogo.
- **Configuración desacoplada:** La URL del backend, la impresora y el ancho del ticket se configuran externamente en `config.json`.

## Requisitos

- **En desarrollo:** Node.js ≥ 22
- **En el PC del cliente:** Solo Windows (64 bits) e impresora térmica instalada — **no requiere instalar Node.js** cuando se usa el instalador `.exe`.

## Instalación en desarrollo

```bash
cd electron
npm install
```

## Generar el instalador `.exe` para Windows

```bash
cd electron
npm run build:win
```

El instalador generado quedará en `electron/dist/NexoFood-Printer-Setup-1.0.0.exe`.

## Configuración (`config.json`)

```json
{
  "URL_BACKEND": "https://nexofood-backend.onrender.com",
  "NOMBRE_IMPRESORA": "SAT SAT38TUSE",
  "ANCHO_TICKET": "72mm",
  "INTERVALO_POLLING_MS": 4000
}
```

- **En desarrollo:** se lee desde `electron/config.json`.
- **En la versión instalada (`.exe`):** se copia automáticamente a `%APPDATA%\nexofood-printer\config.json` para poder editarlo sin recompilar el instalador (también accesible desde clic derecho en el ícono de la bandeja > `⚙️ Abrir configuración`).
- **`URL_BACKEND`**: Dirección de la API NestJS desplegada en Render.
- **`NOMBRE_IMPRESORA`**: Nombre exacto de la impresora en Windows (`"SAT SAT38TUSE"`). Si se deja vacío (`""`), usa automáticamente la **impresora predeterminada del sistema**. Si el nombre configurado no existe en Windows, el agente registra un error claro en `printer.log` y notificación con la lista de impresoras disponibles.
- **`ANCHO_TICKET`**: Ancho del ticket térmico (`72mm` para rollo de 80mm; `48mm` para rollo de 58mm).
- **`INTERVALO_POLLING_MS`**: Frecuencia de consulta de comandas nuevas (4000 ms = 4s).

> **Prioridad:** Si existe la variable de entorno `URL_BACKEND`, `NOMBRE_IMPRESORA` o `ANCHO_TICKET` en el sistema, esta tendrá prioridad sobre `config.json`.

## Comanda de Prueba (Sin tocar código)

Puedes probar la impresión térmica en cualquier momento con datos ficticios sin necesidad de pedidos reales:

- **Opción 1 (Desde la bandeja del sistema / System Tray):**
  Haz clic derecho sobre el ícono de NexoFood junto al reloj de Windows y selecciona:
  `🧾 Imprimir comanda de prueba`.

- **Opción 2 (Desde la terminal en desarrollo):**
  ```bash
  cd electron
  npm run test-print
  ```
  Imprime una comanda de prueba con el formato de 72mm y finaliza automáticamente.

## Instrucciones de Instalación para el Cliente

1. **Instalar el Driver de la impresora:**
   - Conectar la impresora térmica **SAT38TUSE** al puerto USB del PC de caja y encenderla.
   - Instalar el driver oficial del fabricante en Windows.
   - Verificar en *Panel de Control > Dispositivos e Impresoras* que figure con el nombre **`SAT SAT38TUSE`**.
2. **Instalar NexoFood Printer:**
   - Ejecutar `NexoFood-Printer-Setup-1.0.0.exe`.
   - Si Windows SmartScreen muestra *"Windows protegió su PC"*, hacer clic en **Más información** → **Ejecutar de todas formas**.
   - Seguir el asistente (*Siguiente → Instalar → Finalizar*). Quedará configurado para arrancar automáticamente con Windows.
3. **Iniciar sesión por única vez:**
   - Al abrirse la ventana de inicio de sesión, ingresar usuario y contraseña de Cajero o Administrador.
   - La ventana se cerrará y el agente quedará activo junto al reloj de Windows.
4. **Probar la Impresión:**
   - Hacer clic derecho sobre el ícono de Chori Company junto al reloj > **`🧾 Imprimir comanda de prueba`**.
   - Si el nombre de la impresora en Windows fuera diferente, clic derecho > **`⚙️ Abrir configuración (config.json)`**, actualizar `"NOMBRE_IMPRESORA"`, guardar y reiniciar el agente.

## Uso

Para iniciar el agente:

```bash
cd electron
npm start
```

1. La primera vez se abrirá la ventana para ingresar tu usuario y contraseña.
2. Al dar clic en **Iniciar Agente**, las credenciales se guardan protegidas en el almacén seguro de Windows.
3. La ventana se cierra y el agente queda vigilando las comandas e imprimiendo en silencio.
