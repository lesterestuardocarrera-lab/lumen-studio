# Activar cuentas y control remoto (Supabase + Vercel)

Esto se hace **una sola vez** y toma unos 15 minutos. Todo es gratis (plan Free de Supabase).
Mientras no lo hagas, Lumen sigue funcionando igual que antes, guardando todo en cada equipo.

## Paso 1 · Crear el proyecto en Supabase

1. Entra a **supabase.com** y pulsa **Start your project**. Entra con tu cuenta de GitHub (es lo más fácil).
2. Pulsa **New project**.
3. Llena así:
   - **Name:** `lumen-studio`
   - **Database Password:** pulsa **Generate a password** y **guárdala** en un lugar seguro (no la vas a necesitar seguido, pero no la pierdas).
   - **Region:** elige **East US (North Virginia)** (es la más cercana a Guatemala).
   - Plan: **Free**.
4. Pulsa **Create new project** y espera 1 o 2 minutos a que termine.

## Paso 2 · Crear las tablas (copiar y pegar)

1. En el menú de la izquierda pulsa **SQL Editor** (ícono de `>_`).
2. Pulsa **New query** (o el botón **+**).
3. Abre el archivo `supabase/schema.sql` del repositorio en GitHub, pulsa el botón **Copy raw file** (dos cuadritos) y pégalo completo en el editor.
4. Pulsa **Run** (abajo a la derecha). Debe decir **Success. No rows returned**.
   - Si sale un aviso de «destructive operation», pulsa **Run this query**: es normal, solo borra reglas viejas para volver a crearlas.

## Paso 3 · Proteger el control remoto

1. Menú izquierdo → **Realtime** → **Settings**.
2. Desactiva **Allow public access** y pulsa **Save**.
   Así solo tus aparatos (con tu cuenta) pueden mandar órdenes a tu proyector.

## Paso 4 · Decirle a Supabase cuál es tu sitio

1. Menú izquierdo → **Authentication** → **URL Configuration**.
2. En **Site URL** escribe: `https://lumen-studio-lemon.vercel.app` y pulsa **Save**.
3. En **Redirect URLs** pulsa **Add URL** y agrega: `https://lumen-studio-lemon.vercel.app/**` → **Save**.

(Esto hace que los enlaces de «confirma tu correo» y «olvidé mi contraseña» lleven a Lumen.)

## Paso 5 · Copiar las dos claves

1. Arriba, pulsa el botón **Connect** (o ve a **Project Settings → API Keys**).
2. Copia en un bloc de notas:
   - **Project URL** (algo como `https://abcdxyz.supabase.co`)
   - **Publishable key** (empieza con `sb_publishable_...`). Si tu proyecto solo muestra la **anon public** key, sirve igual.
   - ⚠️ **Nunca** copies la **secret key** ni la **service_role**: esa no va en Vercel.

## Paso 6 · Ponerlas en Vercel

1. Entra a **vercel.com** → tu proyecto **lumen-studio** → **Settings** → **Environment Variables**.
2. Agrega la primera:
   - **Key:** `NEXT_PUBLIC_SUPABASE_URL`
   - **Value:** el Project URL que copiaste
   - Deja marcados **Production**, **Preview** y **Development** → **Save**.
3. Agrega la segunda:
   - **Key:** `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - **Value:** la publishable key → **Save**.
4. Ve a **Deployments**, en el más reciente pulsa los **tres puntitos (⋯)** → **Redeploy** → **Redeploy**.
   (Las variables solo se aplican en una publicación nueva.)

## Paso 7 · Probar

1. En la PC abre `https://lumen-studio-lemon.vercel.app/cuenta` → **Crear cuenta nueva**.
2. Revisa tu correo y pulsa el enlace de confirmación. Vuelve a `/cuenta` y **Entra**.
   - Las canciones que ya tenías en esa PC se suben solas a tu cuenta.
3. Abre el **Operador**. Arriba verás **📱 Control remoto** con un puntito verde (= canciones al día en la nube).
4. En el iPad o celular abre `https://lumen-studio-lemon.vercel.app/control` y entra con la **misma cuenta**.
   - Arriba debe decir **Conectado a Computadora**.
   - Prueba **Siguiente ▶**, elige una canción en **Canciones**, cambia el **Fondo**.
5. Consejo: en el iPad, en Safari pulsa **Compartir → Agregar a pantalla de inicio** para tenerlo como app.

## Cómo funciona (resumen)

- **Canciones:** se guardan en cada equipo y también en la nube. Si editas en dos lugares, gana el cambio más reciente.
- **Sin internet:** la PC sigue proyectando normal. Los cambios se guardan ahí y se suben solos cuando vuelve el internet. El control remoto necesita internet en la PC y en el iPad.
- **Prueba gratis:** cada cuenta nueva queda con 14 días de prueba (ya se guarda la fecha; los pagos vendrán después).
- **No se sincronizan todavía:** la configuración de pantallas (es distinta en cada equipo) ni los recursos personales (fotos/videos de tu carpeta).

## Si algo falla

- **«Falta confirmar tu correo»:** abre el correo de Supabase (revisa Spam).
- **El correo no llega:** el correo gratis de Supabase envía pocos por hora. Espera unos minutos, o en **Authentication → Sign In / Providers → Email** desactiva **Confirm email** mientras pruebas.
- **El iPad dice «Buscando la PC…»:** revisa que en la PC esté abierto el **Operador** con la misma cuenta y que las dos tengan internet.
- **Punto rojo en «Control remoto»:** no se pudo sincronizar; casi siempre es que faltó el Paso 2.
