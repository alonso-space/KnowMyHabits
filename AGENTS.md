# AGENTS.md

Guía para agentes de IA que trabajen en este repositorio.

## Principios

- **Seguridad primero.** El código no debe introducir vulnerabilidades ni bugs. Validar las entradas, manejar los errores y no dejar credenciales ni secretos en el código.
- **Lo mínimo que funcione.** Sin dependencias, capas ni abstracciones anticipadas. Si algo se puede hacer con Node o con lo ya instalado, no añadir nada.
- **Pocos comentarios.** No comentar lo obvio. Los comentarios explican el porqué de una decisión, no el qué hace cada línea.
- **Código entendible.** Evitar trucos y "magia negra". Preferir la solución clara y directa; si hace falta algo poco evidente, explicarlo en un comentario.
- **El sistema manda.** El frontend es necesario, pero no debe distraer del backend ni de la base de datos.

## Estructura del proyecto

- `backend/`: backend (Node.js >= 22.18, Express 5, TypeScript, ES Modules, PostgreSQL). El esquema está en `backend/src/database/schema.sql`.
- `frontend/`: React + Vite + TypeScript con Tailwind CSS v4 y Recharts para los gráficos. No comparte código con `backend/`; solo hablan por la API.
- `kmhmanual/`: manual personal (React + Vite + TypeScript) con los comandos de Docker, copias de seguridad, restauración y despliegue. Es un proyecto aparte, sin código compartido: su contenido está en `src/content.ts` y se publica en GitHub Pages con `.github/workflows/deploy-manual.yml`.
- `Caddyfile`: Caddy es la única entrada pública, da el HTTPS y reparte entre la API y el frontend. Cada router nuevo del backend hay que añadirlo a la lista `@api` (y al proxy de `frontend/vite.config.ts` para desarrollo).
- `.env`, `.env.example` y `docker-compose.yml` viven en la raíz del repositorio.
- El backend sigue el flujo `routes → controllers → services → database`: los controllers validan y responden (sin SQL) y los services tienen la lógica y las consultas (sin `req` ni `res`).

## TypeScript y ejecución

- Node ejecuta TypeScript directo: `node --watch app.ts`. No usar `tsx` ni generar `dist/`. El `package.json` del backend solo tiene `start`, `dev` y `test`; no añadir más scripts.
- Node solo borra los tipos, no los comprueba. Los tipos los verifica `npx tsc` (y el editor).
- Los imports de archivos propios llevan extensión `.ts`, y los tipos se importan con `import type`.
- Solo sintaxis que Node pueda borrar (`erasableSyntaxOnly`): sin `enum`, sin `namespace` y sin parámetros-propiedad en constructores.
- Las lecturas de `process.env` se centralizan en `src/env.ts`, que carga el `.env` y es el primer import de `app.ts`.

## Configuración y Docker

- `src/env.ts` carga el `.env` con `process.loadEnvFile` solo si existe. En Docker el compose se lo pasa a la API con `env_file` y fija encima `DB_HOST`, `DB_PORT`, `APP_PORT` y `COOKIE_SECURE` (siempre `true`: en Docker todo pasa por HTTPS).
- Toda variable nueva se documenta en `.env.example`. Si el compose la usa en su propia configuración, se declara con `${VAR:-default}`; las obligatorias con `${VAR:?mensaje}`.
- El `.env` nunca se sube al repositorio.
- El stack tiene cuatro servicios: `db` (Postgres), `api`, `web` (nginx con el frontend compilado) y `caddy`. Solo Caddy publica puertos.
- El `Dockerfile` de la API está en `backend/` y se construye con la raíz como contexto: imagen `node:24-alpine`, `npm ci --omit=dev`, `USER node`, `CMD ["npm", "start"]`. El `.dockerignore` está en la raíz y el `Dockerfile` del frontend en `frontend/`.
- En desarrollo se usa `node --watch` directo; Docker sirve para probar las imágenes y para desplegar.
- Termux usa ese mismo flujo sin Docker (guía en el manual). No hay código, scripts ni ramas específicos de Termux: solo documentación y `.env`. Si un cambio pensado para Termux toca el código, tiene que funcionar igual en Docker. En particular, `vite build` no debe leer el `.env`: en la imagen de `web` no existe.

## Base de datos

- Los cambios van en `schema.sql` y deben poder ejecutarse más de una vez sin romper (`IF NOT EXISTS`, `ON CONFLICT DO NOTHING`).
- Los nombres de columnas son iguales en SQL, en el código y en el JSON de la API.
- Tablas en plural y `snake_case`.
- Un nutriente opcional (el que la etiqueta chilena no obliga a declarar) guarda `NULL` para «no declarado»: el 0 es un dato real.
- Consultas siempre parametrizadas (`$1`, `$2`...). Nunca concatenar valores dentro del SQL.
- Las restricciones (`CHECK`, `UNIQUE`, claves foráneas) viven en la base; la validación en Express no las reemplaza, las complementa.
- `backend/bootstrap.ts` aplica `schema.sql` y crea el propietario si no hay usuarios. La API lo ejecuta al arrancar, por eso `schema.sql` debe poder repetirse sin romper; también se puede lanzar a mano con `node bootstrap.ts`.

## Seguridad

- Toda entrada (`req.body`, `req.query`, `req.params`) es no confiable: comprobar su tipo (puede llegar un array u objeto, no solo un string), su largo y su rango antes de usarla. La validación es manual, sin librerías.
- Responder `400` con un mensaje claro si la entrada es inválida y `201` al crear.
- Los mensajes de error al frontend no revelan detalles internos (stack traces, consultas, rutas). El detalle va al log del servidor.
- Las contraseñas no se guardan, registran ni loguean en claro, y no se les hace `trim`. Se hashean con scrypt de `node:crypto` (`utils/passwords.ts`). El largo permitido es de 8 a 128 caracteres (`utils/validators.ts`); no añadir reglas de complejidad por cuenta propia.
- Permisos con el mínimo privilegio: los roles (`owner`, `admin`, `member`) se comprueban en middlewares de Express, nunca confiando en que la interfaz oculte un botón.
- Hay un solo propietario: lo crea `bootstrap.ts`, un índice único de `schema.sql` impide un segundo y ningún endpoint asigna ese rol. Quién puede actuar sobre quién se decide solo en `utils/permissions.ts`; los servicios de admin comprueban el permiso con la fila del objetivo bloqueada (`FOR UPDATE`) y la interfaz solo muestra los botones que la API indica (`can_ban`, `can_delete`, `can_set_role`).
- La sesión usa `express-session` con la cookie `kmh.sid` (`HttpOnly`, `SameSite=Strict`) y solo guarda `id_user`. El registro público siempre crea usuarios `member`: el rol nunca se recibe del frontend.
- Todo dato de un usuario se consulta filtrando por su `user_id`; si no es suyo, se responde 404.

## Estilo y convenciones

- Identificadores en inglés; comentarios y mensajes para el usuario en español.
- Sin líneas en blanco dentro de un bloque de código; solo entre bloques.
- Backend: comillas dobles, punto y coma y 2 espacios, como en `app.ts`. `frontend/` y `kmhmanual/` siguen el estilo de la plantilla de Vite (comillas simples, sin punto y coma).
- Imágenes vectoriales: usar archivos `.svg` (en `frontend/src/assets/` o `frontend/public/`), nunca vectores escritos a mano dentro del código (`<svg>` o `<path>` incrustados).
- Funciones pequeñas con un solo propósito, nombres que digan qué hacen y retornos tempranos en vez de `if` anidados.

## Dependencias

Antes de añadir una, comprobar que Node o las ya instaladas no resuelven el problema. Si se añade, justificar para qué sirve. No actualizar versiones ni editar `package-lock.json` a mano si no es parte de la tarea.

## Verificación

Desde `backend/`:

```bash
npx tsc
npm test
```

Desde `frontend/` (y `kmhmanual/` si se tocó):

```bash
npm run lint
npm run build
```

Una tarea no está terminada hasta que pasan las comprobaciones de la parte que se tocó y el servidor arranca sin errores.

## Cómo trabajar

- Hacer cambios pequeños y enfocados en lo que se pidió. Si se detecta otro problema por el camino, avisarlo en vez de arreglarlo sin decirlo.
- Explicar el porqué de cada decisión, no solo entregar código.
- Si algo pedido es inseguro o una mala práctica, decirlo y proponer la alternativa antes de implementarlo.
- Si no se está seguro de cómo funciona algo, leer el código o preguntar; no inventar.
- No tocar `LICENSE` sin que se pida expresamente.
- Mantener `README.md` y el manual `kmhmanual/` al día cuando cambie el comportamiento visible, la configuración o un comando de despliegue.

## Identidad
- **Colores por defecto (fábrica y fallback):** `#ff0000` y `#802020`, pensados para que el usuario pueda personalizar casi todos los colores importantes de la página.
- **Tema estético:** Analítica y estadística, con un guiño espacial sutil.
- **Estilo visual:** Limpio, legible y centrado en los datos, evitando decoración excesiva y respetando la personalización activa del usuario.