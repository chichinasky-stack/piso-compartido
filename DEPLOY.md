# Despliegue en Render (gratuito)

## 1. Preparar el repositorio

```bash
git init
git add .
git commit -m "feat: piso-compartido initial commit"
# Sube a GitHub (nuevo repo público o privado)
git remote add origin https://github.com/TU_USUARIO/piso-compartido.git
git push -u origin main
```

## 2. Crear el servicio en Render

1. Ve a https://render.com y crea una cuenta gratuita
2. Haz clic en **New → Web Service**
3. Conecta tu repositorio de GitHub
4. Rellena los campos:
   - **Name:** piso-compartido (o el que quieras)
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Plan:** Free
5. En **Environment Variables** añade:
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = `./db/piso.db`
6. En **Disks** (importante para persistir SQLite):
   - **Mount Path:** `/opt/render/project/src/db`
   - **Size:** 1 GB
7. Haz clic en **Create Web Service**

> ⚠️ El plan gratuito de Render "duerme" el servidor tras 15 min de inactividad.
> La primera petición puede tardar ~30 s. Para evitarlo, considera el plan Starter ($7/mes).

## 3. Compartir la URL con tus compañeros

Una vez desplegado obtendrás una URL como:
```
https://piso-compartido.onrender.com
```

Comparte esa URL y el **código de piso** que hayas elegido.
Todos los compañeros entran con el mismo código → datos compartidos en tiempo real.

---

## Desarrollo local

```bash
cd piso-compartido
cp .env.example .env
npm install
npm run dev      # con nodemon (auto-reload)
# o
npm start        # sin nodemon
```

Abre http://localhost:3000

---

## Estructura del proyecto

```
piso-compartido/
├── server.js              ← Express + socket.io
├── db/
│   └── database.js        ← SQLite + schema
├── routes/
│   ├── pisos.js           ← join/crear piso
│   ├── tareas.js
│   ├── turnos.js
│   ├── gastos.js
│   ├── compra.js
│   ├── mensajes.js
│   ├── debates.js
│   └── reclamaciones.js
├── public/
│   ├── index.html         ← Shell HTML
│   ├── style.css          ← Estilos dark mode
│   └── app.js             ← Toda la lógica frontend
├── render.yaml            ← Config despliegue Render
└── package.json
```

## Flujo de datos

```
Usuario abre la app
  → Introduce nombre + código de piso
  → POST /api/pisos/join (crea el piso si no existe)
  → Se guarda en localStorage (no hace falta volver a poner el nombre)
  → socket.emit('join-piso', codigo) → entra en la sala WS del piso
  → Carga todos los datos vía API REST

Usuario hace una acción (añadir tarea, etc.)
  → POST/PUT/DELETE /api/p/:pisoId/...
  → El servidor actualiza la DB
  → El servidor emite socket.io al room del piso
  → Todos los dispositivos conectados actualizan su UI automáticamente
```

## Migrar a PostgreSQL (opcional)

Si quieres escalar o usar Render con PostgreSQL:

1. Crea una base de datos PostgreSQL en Render (free tier disponible)
2. Instala el driver: `npm install pg`
3. Modifica `db/database.js` para usar `pg` en lugar de `better-sqlite3`
4. Cambia `DATABASE_URL` en las env vars de Render a la cadena de conexión de Postgres
