# Sitio web IVN Limpieza y Mantención

Todo está en esta carpeta, sin subcarpetas. Se sube tal cual a Netlify.

| Archivo | Para qué sirve |
|---|---|
| `index.html` | Página principal |
| `blog-*.html` | Los 6 artículos del blog |
| `casa-ivn-3d*.webp` | La casa 3D de la portada |
| `og-ivn.jpg` | Imagen que se ve al compartir el enlace |
| `llms.txt` | Resumen del negocio para asistentes de IA |
| `admin.html` | Panel: visitas, precios, fotos y contacto |
| `config.js` | **Aquí van tus datos de Supabase** |
| `supabase-setup.sql` | Crea la base de datos (se pega en Supabase) |
| `supabase-resenas.sql` | Activa las reseñas de clientes (se pega en Supabase después del anterior) |
| `site.js` / `admin.js` | Funcionamiento del sitio y del panel |
| `styles.css` / `admin.css` | Diseño |
| `sitemap.xml` / `robots.txt` | Para Google |

Ya vienen cargados: Talca y alrededores, WhatsApp +56 9 7378 9211, los 5 planes ($30.000 a $53.000), los extras y el recargo de limpieza full ($25.000). Todo se puede cambiar desde el panel.

Sin Supabase el sitio funciona igual con esos datos, y el panel se abre en **modo demostración**: empieza en cero y los cambios se guardan solo en ese navegador (botón «Reiniciar demostración» para volver a cero).

Acceso directo al panel: `tusitio.cl/admin.html` o `tusitio.cl/#panel`.

---

## 1. Crear la base de datos (Supabase, plan gratis)

1. Entra a supabase.com, crea un proyecto (región recomendada: São Paulo, la más cercana a Chile).
2. **SQL Editor → New query** → pega todo `supabase-setup.sql` → **Run**.
3. **Authentication → Users → Add user**: crea tu usuario con correo y una contraseña segura (marca la opción para confirmarlo automáticamente).
4. En el SQL Editor ejecuta esto, con tu correo:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'tu-correo@ejemplo.cl'
   on conflict (user_id) do nothing;
   ```
5. En **Authentication**, desactiva la opción que permite que usuarios nuevos se registren solos. Así solo tú entras al panel.
6. Para activar las reseñas, pega todo `supabase-resenas.sql` en otra consulta del SQL Editor → **Run**. Hasta que lo hagas, la sección de reseñas no aparece en la web.

## 2. Conectar el sitio

En **Project Settings → API Keys** copia la **Project URL** y la **publishable key** (o *anon public key*) y pégalas en `config.js`.
Nunca pegues ahí la *secret key* ni la *service_role*.

## 3. Publicar en Netlify

En tu sitio de Netlify → **Deploys** → arrastra esta carpeta completa. (O crea uno nuevo: *Add new site → Deploy manually*.)

## 4. Configurar desde el panel

Abre `tusitio.cl/admin.html` e ingresa con tu usuario:

- **Contacto y zona**: número de WhatsApp (+56 9…), correo, ciudad y comunas. Con esto se activan todos los botones de WhatsApp.
- **Precios y servicios**: nombre, descripción, precio (vacío = «Consultar») y foto de cada ítem. Con **+ Agregar** sumas planes, extras o áreas nuevas, y con **Mostrar en el sitio** ocultas lo que no ofreces.
- **Quiénes somos**: textos de ¿Quiénes somos?, Misión y Visión.
- **Reseñas**: oculta o elimina reseñas. Se publican solas cuando alguien las escribe, una por persona (por navegador). Para pedirlas, manda la dirección de tu web terminada en `#resenas`.
- **Imágenes del sitio**: logo y foto principal de la portada.
- Activa **«No contar mis visitas»** en tu celular y computador.

## 5. Google

1. En `sitemap.xml` y `robots.txt` cambia `TU-DOMINIO.cl` por tu dominio real.
2. Si cambias precios, WhatsApp o zona de forma permanente, actualiza también `llms.txt` y los valores escritos en las páginas: algunos asistentes de IA leen solo ese texto, sin los cambios del panel.
3. Agrega el sitio en **Google Search Console** y envía el `sitemap.xml`.
4. En tu **Perfil de Empresa de Google** pon la dirección de tu sitio terminada en `?utm_source=google`.

---

## Cómo se miden las visitas

- Son anónimas: no se guarda IP ni datos personales.
- El origen se detecta solo (Facebook, Instagram, TikTok, Google, WhatsApp, etc.).
- Instagram y TikTok a veces no informan el origen y la visita aparece como «Directo». Para medirlas bien, pon en tu bio la dirección de tu sitio terminada en `?utm_source=instagram` o `?utm_source=tiktok`.
- Cada clic en un botón de WhatsApp queda registrado, con el nombre del botón y la red de origen.
- No se cuentan bots ni tus propias visitas (si activaste la opción).

Si ya habías creado la base de datos antes, vuelve a ejecutar `supabase-setup.sql` completo: agrega lo nuevo sin borrar tus datos.

Nota: si el proyecto gratis de Supabase queda en pausa por falta de uso, se reactiva desde el panel de Supabase.
