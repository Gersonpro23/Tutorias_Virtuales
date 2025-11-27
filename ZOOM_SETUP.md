# Configuración de Zoom para la Aplicación

Esta aplicación está integrada con Zoom para proporcionar videollamadas profesionales en las sesiones virtuales.

## Paso 1: Crear una Aplicación en Zoom Marketplace

1. Ve a [Zoom App Marketplace](https://marketplace.zoom.us/)
2. Haz clic en "Develop" en la parte superior derecha
3. Selecciona "Build App"
4. Elige "Server-to-Server OAuth" como tipo de aplicación
5. Dale un nombre a tu aplicación (ej: "Sistema Educativo Virtual")

## Paso 2: Configurar la Aplicación

1. En la página de tu aplicación, ve a la sección "App Credentials"
2. Encontrarás tres valores importantes:
   - **Account ID**
   - **Client ID**
   - **Client Secret**

## Paso 3: Agregar Permisos (Scopes)

En la sección "Scopes", agrega los siguientes permisos:

- `meeting:write:admin` - Para crear reuniones
- `meeting:read:admin` - Para leer información de reuniones
- `user:read:admin` - Para leer información del usuario

Haz clic en "Add Scopes" y guarda los cambios.

## Paso 4: Activar la Aplicación

1. Ve a la sección "Activation"
2. Activa tu aplicación

## Paso 5: Configurar Variables de Entorno en Supabase

Ahora necesitas configurar las credenciales en tu proyecto de Supabase:

### Opción A: Usando el Dashboard de Supabase

1. Ve a [Supabase Dashboard](https://supabase.com/dashboard)
2. Selecciona tu proyecto
3. Ve a "Project Settings" > "Edge Functions" > "Secrets"
4. Agrega los siguientes secretos:

```
ZOOM_ACCOUNT_ID=tu_account_id_aqui
ZOOM_CLIENT_ID=tu_client_id_aqui
ZOOM_CLIENT_SECRET=tu_client_secret_aqui
```

### Opción B: Usando Supabase CLI

Si tienes Supabase CLI instalado:

```bash
supabase secrets set ZOOM_ACCOUNT_ID=tu_account_id_aqui
supabase secrets set ZOOM_CLIENT_ID=tu_client_id_aqui
supabase secrets set ZOOM_CLIENT_SECRET=tu_client_secret_aqui
```

## Paso 6: Desplegar la Edge Function

La función `create-zoom-meeting` ya está creada en `supabase/functions/create-zoom-meeting`.

Para desplegarla, usa el dashboard de Supabase o CLI:

```bash
supabase functions deploy create-zoom-meeting
```

## Paso 7: Aplicar Migración de Base de Datos

Ejecuta la migración para agregar los campos de Zoom a la tabla de sesiones:

```bash
supabase db push
```

O desde el dashboard de Supabase, ve a "SQL Editor" y ejecuta el contenido del archivo:
`supabase/migrations/20251015163255_add_zoom_fields_to_sesiones.sql`

## ¡Listo!

Una vez completados estos pasos, tu aplicación creará automáticamente reuniones de Zoom cuando:

1. Un docente inicie una sesión en vivo
2. Un docente programe una sesión futura

Los enlaces de Zoom se almacenarán en la base de datos y se abrirán automáticamente cuando el docente inicie la sesión.

## Solución de Problemas

### Error: "Zoom credentials not configured"

Verifica que las tres variables de entorno estén configuradas correctamente en Supabase.

### Error: "Failed to get Zoom access token"

- Verifica que las credenciales sean correctas
- Asegúrate de que la aplicación esté activada en Zoom Marketplace
- Confirma que estás usando el tipo "Server-to-Server OAuth"

### Error: "Failed to create Zoom meeting"

- Verifica que los scopes estén configurados correctamente
- Asegúrate de tener una cuenta Zoom Pro, Business, Education o Enterprise

## Notas Importantes

- La cuenta de Zoom debe ser Pro, Business, Education o Enterprise
- Las cuentas Basic (gratuitas) tienen limitaciones
- Los enlaces de reunión se crean automáticamente y son únicos para cada sesión
- Los docentes reciben el enlace "start_url" (host) y los estudiantes el "join_url" (participante)
