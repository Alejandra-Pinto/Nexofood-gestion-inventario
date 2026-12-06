# Sitio web del equipo CORVSOFT

Página estática (HTML, CSS y JavaScript sin dependencias) que presenta al equipo CORVSOFT y al sistema NexoFood. Corresponde a las tareas TF-10 y TF-11 del Sprint 4.

## Estructura

```
web-corvsoft/
├── index.html        Contenido del sitio (una sola página con anclas)
├── styles.css        Estilos y adaptación a celular
├── script.js         Menú móvil, sección activa y visor de módulos
├── assets/img/       Logos, escudo de Unicauca y capturas de los prototipos
└── docs/             PDF enlazados en la sección Documentación
```

## Verlo en tu computador

Abre `index.html` con doble clic en Chrome o Edge. No necesita servidor.

## Publicarlo en Vercel (recomendado)

1. Sube la carpeta `web-corvsoft` al repositorio (rama `main`) con un commit y un push.
2. Entra a https://vercel.com, inicia sesión con GitHub y elige **Add New → Project**.
3. Importa el repositorio `Nexofood-gestion-inventario`.
4. En **Root Directory** selecciona `web-corvsoft`. En **Framework Preset** deja **Other**. No hay comando de build.
5. Pulsa **Deploy**. Vercel entrega una URL del tipo `https://<nombre>.vercel.app`.
6. Opcional: en **Settings → Domains** cambia el nombre a algo como `corvsoft.vercel.app`.

Cada push a `main` que toque esta carpeta vuelve a publicar el sitio solo.

## Alternativa: GitHub Pages

Si el repositorio es público: **Settings → Pages → Deploy from a branch → main / (root)**. El sitio queda en
`https://alejandra-pinto.github.io/Nexofood-gestion-inventario/web-corvsoft/`.

## Pendientes antes de la entrega

- Confirmar el correo de contacto (hoy usa el institucional del Product Owner).
- Agregar el GitHub de Juan Esteban Mera si lo tiene.
- Enlazar el manual técnico (TF-08) en `#documentacion` cuando esté en Drive. Los videotutoriales ya están enlazados.
- Si el repositorio es privado, el enlace "Ver en GitHub" dará 404 a los visitantes.
