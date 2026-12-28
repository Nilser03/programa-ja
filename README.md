# PROGRAMA JA — Cronograma Dinámico Web (GitHub Pages)

Aplicación web pública y dinámica para el **Programa JA** (Enero, Febrero y Marzo — 13 Sábados), diseñada para alojarse gratuitamente en **GitHub Pages** (`https://Nilser03.github.io/programa-ja/`).

## Roles de Usuario
1. **👤 Usuario Normal (Público / Solo Lectura):**
   - Cualquier persona que abra el enlace entra automáticamente en modo de lectura sin editar.
   - Puede filtrar por mes (`Enero`, `Febrero`, `Marzo`), seleccionar un sábado específico, buscar por encargado o tema, alternar entre **Vista Tabla** y **Vista Tarjetas** e **imprimir / exportar a PDF**.
2. **🛡️ Usuario Administrador (Edición + Publicación):**
   - Haz clic en **`🔐 Acceso / Cambiar Rol`** → **`Administrador`**.
   - Usuario por defecto: `admin`
   - Contraseña por defecto: `AdminJA2026!` *(puedes cambiar el hash SHA-256 en `app.js`)*
   - Permite editar **Encargados**, el **título del TEMA**, el **Estado** (`Pendiente`, `Confirmado`, `Completado`), agregar nuevos sábados y **publicar los cambios directamente a GitHub** mediante **`☁️ Publicar en GitHub (Para todos)`**.

## Cómo subirlo a tu GitHub (`Nilser03`) en 2 minutos
1. Inicia sesión en tu cuenta **GitHub (`Nilser03`)** y crea un nuevo repositorio público llamado **`programa-ja`**.
2. Haz clic en **Add file → Upload files** y arrastra **todo el contenido** de la carpeta `programa-ja-web/` (`index.html`, `styles.css`, `app.js`, `README.md` y la carpeta `data/`).
3. Haz clic en **Commit changes**.
4. Ve a **Settings → Pages**:
   - En **Source**, elige `Deploy from a branch`.
   - En **Branch**, selecciona **`main`** y carpeta **`/ (root)`** → **Save**.
5. Espera 30–60 segundos y tu página quedará pública para todo el mundo en:
   `https://nilser03.github.io/programa-ja/`
