# Visor de Cotiza (local, solo lectura)

Muestra **toda la información guardada en Supabase**:

- cuentas (negocios), personas, planes y pagos;
- clientes, productos y cotizaciones de cada cuenta, con el detalle de cada cotización.

Funciona **solo en tu computadora**. No se publica: está excluido de Vercel (`.vercelignore`), y el archivo con la llave no se sube a GitHub (`.gitignore`).

## Cómo funciona (seguridad)

- La llave secreta de Supabase vive en `visualize/.env`. Solo la lee `server.mjs`, que corre en tu PC. **Nunca llega al navegador.**
- El servidor solo escucha en `127.0.0.1` (tu propia computadora) y rechaza las conexiones de otras páginas.
- **Solo lectura:** únicamente hace consultas de lectura (GET). No hay ninguna función para cambiar o borrar datos.

## Primera vez

1. En Supabase abre **Project Settings → API Keys**.
2. Copia la llave **secreta**: `secret` (empieza con `sb_secret_`) o, en la pestaña de llaves antiguas, `service_role`. **Nunca la compartas ni la pegues en un chat.**
3. Abre `visualize/.env` y pégala después de `SUPABASE_SECRET_KEY=`, sin espacios ni comillas. Guarda.

La dirección del proyecto se toma sola de `../.env.local`.

## Abrirlo

En una terminal, dentro de la carpeta `COTIZADOR`:

```bash
npm run visor
```

Se abre solo en el navegador: **http://localhost:4000**. Para cerrarlo, presiona `Ctrl + C` en la terminal.

Usa el botón **Actualizar** para volver a leer los datos.

## Cuidados

- Cualquiera que use tu computadora podría abrir el visor: protege tu sesión de Windows con contraseña.
- No copies `visualize/.env` a un USB, a la nube ni a un correo.
- Si crees que la llave se filtró, en Supabase (**API Keys**) crea una nueva y borra o rota la anterior; luego pega la nueva aquí.
- Son datos de los clientes de tus usuarios (Ley N.° 29733): úsalos solo para soporte y para mantener el servicio.
