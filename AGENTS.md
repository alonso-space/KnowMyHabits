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
- `frontend/`: React + Vite + TypeScript. No comparte código con `backend/`; solo hablan por la API.
- `.env`, `.env.example` y `docker-compose.yml` viven en la raíz del repositorio.
- Mientras el servidor sea pequeño cabe en `app.ts`. Al dividirlo, seguir el flujo `routes → controllers → services → database`: los controllers validan y responden (sin SQL) y los services tienen la lógica y las consultas (sin `req` ni `res`).

## TypeScript y ejecución

- Node ejecuta TypeScript directo: `node --watch app.ts`. No usar `tsx`, no generar `dist/` y no añadir scripts a `package.json`.
- Node solo borra los tipos, no los comprueba. Los tipos los verifica `npx tsc` (y el editor).
- Los imports de archivos propios llevan extensión `.ts`, y los tipos se importan con `import type`.
- Solo sintaxis que Node pueda borrar (`erasableSyntaxOnly`): sin `enum`, sin `namespace` y sin parámetros-propiedad en constructores.
- Las lecturas de `process.env` van después de cargar el `.env`. Si se divide en módulos, un `env.ts` es el primer import.

## Configuración y Docker

- El `.env` se carga desde `app.ts` con `process.loadEnvFile` solo si existe. En Docker no existe y las variables vienen del `docker-compose.yml`.
- Toda variable nueva se documenta en `.env.example` y se declara en el compose con `${VAR:-default}`; las obligatorias con `${VAR:?mensaje}`.
- El `.env` nunca se sube al repositorio.
- El `Dockerfile` y el `.dockerignore` están en `backend/`: imagen `node:24-alpine`, `npm ci --omit=dev`, `USER node`, `CMD ["node", "app.ts"]`.
- En desarrollo se usa `node --watch` directo; Docker sirve para probar la imagen.

## Base de datos

- Los cambios van en `schema.sql` y deben poder ejecutarse más de una vez sin romper (`IF NOT EXISTS`, `ON CONFLICT DO NOTHING`).
- Los nombres de columnas son iguales en SQL, en el código y en el JSON de la API.
- Tablas en plural y `snake_case`.
- Consultas siempre parametrizadas (`$1`, `$2`...). Nunca concatenar valores dentro del SQL.
- Las restricciones (`CHECK`, `UNIQUE`, claves foráneas) viven en la base; la validación en Express no las reemplaza, las complementa.
- `backend/bootstrap.ts` aplica `schema.sql` y crea el propietario si no hay usuarios. Se ejecuta a mano: `node bootstrap.ts`.

## Seguridad

- Toda entrada (`req.body`, `req.query`, `req.params`) es no confiable: comprobar su tipo (puede llegar un array u objeto, no solo un string), su largo y su rango antes de usarla. La validación es manual, sin librerías.
- Responder `400` con un mensaje claro si la entrada es inválida y `201` al crear.
- Los mensajes de error al frontende no revelan detalles internos (stack traces, consultas, rutas). El detalle va al log del servidor.
- Las contraseñas no se guardan, registran ni loguean en claro, y no se les hace `trim`. Se hashean con scrypt de `node:crypto` (`utils/passwords.ts`). El largo permitido es de 8 a 128 caracteres (`utils/validators.ts`); no añadir reglas de complejidad por cuenta propia.
- Permisos con el mínimo privilegio: los roles (`owner`, `admin`, `member`) se comprueban en middlewares de Express, nunca confiando en que la interfaz oculte un botón.
- La sesión usa `express-session` con la cookie `kmh.sid` (`HttpOnly`, `SameSite=Strict`) y solo guarda `id_user`. El registro público siempre crea usuarios `member`: el rol nunca se recibe del frontende.
- Todo dato de un usuario se consulta filtrando por su `user_id`; si no es suyo, se responde 404.

## Estilo y convenciones

- Identificadores en inglés; comentarios y mensajes para el usuario en español.
- Sin líneas en blanco dentro de un bloque de código; solo entre bloques.
- Comillas dobles, punto y coma y 2 espacios, como en `app.ts`.
- Imágenes vectoriales: usar archivos `.svg` (en `frontend/src/assets/` o `frontend/public/`), nunca vectores escritos a mano dentro del código (`<svg>` o `<path>` incrustados).
- Funciones pequeñas con un solo propósito, nombres que digan qué hacen y retornos tempranos en vez de `if` anidados.

## Dependencias

Antes de añadir una, comprobar que Node o las ya instaladas no resuelven el problema. Si se añade, justificar para qué sirve. No actualizar versiones ni editar `package-lock.json` a mano si no es parte de la tarea.

## Verificación

Desde `backend/`:

```bash
npx tsc
```

Una tarea no está terminada hasta que `npx tsc` pasa y el servidor arranca sin errores.

## Cómo trabajar

- Hacer cambios pequeños y enfocados en lo que se pidió. Si se detecta otro problema por el camino, avisarlo en vez de arreglarlo sin decirlo.
- Explicar el porqué de cada decisión, no solo entregar código.
- Si algo pedido es inseguro o una mala práctica, decirlo y proponer la alternativa antes de implementarlo.
- Si no se está seguro de cómo funciona algo, leer el código o preguntar; no inventar.
- No tocar `LICENSE` sin que se pida expresamente.
- Mantener `README.md` al día cuando cambie el comportamiento visible o la configuración.

## Identidad
- **Colores por defecto (fábrica y fallback):** `#ff0000` y `#208080`, pensados para que el usuario pueda personalizar casi todos los colores importantes de la página.
- **Tema estético:** Analítica y estadística, con un guiño espacial sutil.
- **Estilo visual:** Limpio, legible y centrado en los datos, evitando decoración excesiva y respetando la personalización activa del usuario.