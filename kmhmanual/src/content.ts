export type Command = { description: string; command: string }

export type Block =
  | { type: 'text'; text: string }
  | { type: 'code'; code: string }
  | { type: 'commands'; items: Command[] }
  | { type: 'steps'; items: { text: string; code?: string }[] }
  | { type: 'note'; tone: 'tip' | 'warning'; text: string }
  | { type: 'table'; head: string[]; rows: string[][] }
  | { type: 'problems'; items: { symptom: string; fix: string }[] }

export type Section = { id: string; title: string; blocks: Block[] }

// Los comandos que se repiten en varias secciones se definen una sola vez
const UP: Command = {
  description: 'Levantar (y reconstruir) todo',
  command: 'docker compose up -d --build',
}

const LOGS: Command = {
  description: 'Ver los logs en vivo',
  command: 'docker compose logs -f',
}

const BACKUP =
  `mkdir -p backups && docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > backups/kmh-$(date +%F).sql.gz`

export const sections: Section[] = [
  {
    id: 'rapido',
    title: 'Lo que más usas',
    blocks: [
      {
        type: 'text',
        text: 'Todos los comandos se ejecutan desde la raíz del repositorio, donde está `docker-compose.yml`.',
      },
      {
        type: 'commands',
        items: [
          UP,
          LOGS,
          { description: 'Ver el estado de los servicios', command: 'docker compose ps' },
          { description: 'Hacer una copia de seguridad', command: BACKUP },
        ],
      },
    ],
  },
  {
    id: 'inicio',
    title: 'Primeros pasos',
    blocks: [
      {
        type: 'text',
        text: 'KnowMyHabits se levanta con Docker Compose: la base de datos (`db`), la API (`api`), el frontend (`web`) y Caddy (`caddy`), que es la única entrada y da el HTTPS.',
      },
      {
        type: 'steps',
        items: [
          {
            text: 'Clona el repositorio y entra en la carpeta.',
            code: 'git clone https://github.com/alonso-space/KnowMyHabits.git\ncd KnowMyHabits',
          },
          {
            text: 'Crea tu `.env` y genera el secreto de sesión.',
            code: 'cp .env.example .env\nopenssl rand -hex 32',
          },
          {
            text: 'En el `.env`, pega el valor generado en `SESSION_SECRET` y cambia `DB_PASSWORD` y `OWNER_PASSWORD`.',
          },
          { text: 'Levanta todo.', code: UP.command },
          {
            text: 'Abre `https://localhost` (con `:HTTPS_PORT` si lo definiste) y entra con `OWNER_USER` y `OWNER_PASSWORD`.',
          },
        ],
      },
      {
        type: 'note',
        tone: 'warning',
        text: 'Elige las variables `DB_*` antes del primer arranque. Postgres solo lee la contraseña cuando crea el volumen; cambiarla después en el `.env` no la cambia en la base.',
      },
      {
        type: 'text',
        text: 'El propietario se crea solo si la base no tiene usuarios, y nunca sobrescribe cuentas existentes.',
      },
      {
        type: 'text',
        text: 'Hay un solo propietario y no se puede borrar ni reemplazar. Desde la pestaña Admin crea cuentas, asciende admins y modera; con `GUEST_REGISTER=false` es la única forma de tener usuarios nuevos.',
      },
    ],
  },
  {
    id: 'docker',
    title: 'Docker Compose día a día',
    blocks: [
      {
        type: 'commands',
        items: [
          UP,
          { description: 'Ver estado y salud de los servicios', command: 'docker compose ps' },
          LOGS,
          {
            description: 'Logs de un servicio (api, db, web o caddy)',
            command: 'docker compose logs -f api',
          },
          { description: 'Reiniciar un servicio', command: 'docker compose restart api' },
          {
            description: 'Reconstruir un solo servicio tras cambiar su código',
            command: 'docker compose up -d --build api',
          },
          {
            description: 'Actualizar después de traer cambios',
            command: 'git pull && docker compose up -d --build',
          },
          {
            description: 'Abrir la consola de Postgres',
            command: `docker compose exec db sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"'`,
          },
          { description: 'Abrir una shell dentro de la API', command: 'docker compose exec api sh' },
          { description: 'Detener todo sin borrar datos', command: 'docker compose down' },
          { description: 'Ver cuánto espacio usa Docker', command: 'docker system df' },
          { description: 'Borrar imágenes huérfanas', command: 'docker image prune' },
        ],
      },
      {
        type: 'note',
        tone: 'warning',
        text: '`docker compose down -v` borra los volúmenes: la base de datos (`postgres_data`) y los certificados de Caddy. Haz una copia de seguridad antes.',
      },
      {
        type: 'text',
        text: 'Solo Caddy publica puertos en tu máquina. Postgres y la API viven en la red interna de Compose y no se alcanzan desde fuera.',
      },
    ],
  },
  {
    id: 'backup',
    title: 'Copias de seguridad',
    blocks: [
      {
        type: 'text',
        text: 'Toda la información vive en el volumen `postgres_data`. `pg_dump` genera un archivo SQL que puedes guardar y restaurar en cualquier Postgres. La opción `-T` desactiva la terminal interactiva, necesaria cuando el comando va en una tubería o en cron.',
      },
      { type: 'code', code: BACKUP },
      {
        type: 'commands',
        items: [
          {
            description: 'Comprobar que un archivo no está corrupto (cambia FECHA)',
            command: 'gunzip -t backups/kmh-FECHA.sql.gz && echo OK',
          },
          {
            description: 'Borrar copias de más de 30 días',
            command: `find backups -name 'kmh-*.sql.gz' -mtime +30 -delete`,
          },
        ],
      },
      {
        type: 'note',
        tone: 'warning',
        text: 'Las copias conservan los datos de las cuentas que se borren después de hacerlas, y al restaurar una copia esas cuentas vuelven. La política de privacidad de la app avisa de que las copias no se modifican al borrar una cuenta; bórralas tú cuando ya no las necesites.',
      },
      {
        type: 'note',
        tone: 'tip',
        text: 'Si la copia está en el mismo disco que la base, un fallo del disco se lleva las dos. Copia el archivo a otro dispositivo de vez en cuando.',
      },
      {
        type: 'note',
        tone: 'warning',
        text: 'Un volcado contiene todos tus datos y los hashes de las contraseñas. No lo subas a ningún sitio público. La carpeta `backups/` ya está en el `.gitignore`.',
      },
      {
        type: 'text',
        text: 'Para automatizarlo, edita tu crontab con `crontab -e` y añade esta línea (ejemplo: todos los días a las 21:00, la carpeta `backups/` debe existir ya). El portátil tiene que estar encendido a esa hora.',
      },
      {
        type: 'code',
        code: `0 21 * * * cd ~/mygithub/KnowMyHabits && docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > backups/kmh-$(date +\\%F).sql.gz`,
      },
      {
        type: 'note',
        tone: 'tip',
        text: 'En un crontab el símbolo `%` tiene un significado especial y hay que escribirlo como `\\%`. Por eso el `date +\\%F` de arriba difiere del comando normal.',
      },
    ],
  },
  {
    id: 'restore',
    title: 'Restaurar una copia',
    blocks: [
      {
        type: 'note',
        tone: 'warning',
        text: 'Restaurar reemplaza todo lo que haya en la base. Si dudas, haz una copia nueva antes para poder volver atrás.',
      },
      {
        type: 'steps',
        items: [
          { text: 'Detén la API para que nadie escriba mientras restauras.', code: 'docker compose stop api' },
          {
            text: 'Vacía el esquema actual.',
            code: `docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"'`,
          },
          {
            text: 'Carga la copia (cambia FECHA). `ON_ERROR_STOP` detiene la carga si algo falla, en vez de dejar la base a medias.',
            code: `gunzip -c backups/kmh-FECHA.sql.gz | docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" "$POSTGRES_DB"'`,
          },
          { text: 'Arranca la API de nuevo.', code: 'docker compose start api' },
          {
            text: 'Comprueba que los datos están.',
            code: `docker compose exec db sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB" -c "SELECT count(*) FROM workouts;"'`,
          },
        ],
      },
      {
        type: 'text',
        text: 'Para restaurar en una máquina nueva: clona el repositorio, crea el `.env` y levanta solo la base con `docker compose up -d db`. Luego sigue los pasos 2 y 3 (sin el paso 1, la API aún no existe) y termina con `docker compose up -d --build`.',
      },
      {
        type: 'note',
        tone: 'tip',
        text: 'Usa el mismo `DB_USER` en la máquina nueva: el volcado asigna los objetos a ese usuario y la carga falla si no existe.',
      },
    ],
  },
  {
    id: 'lan',
    title: 'Desplegar en la red local',
    blocks: [
      {
        type: 'text',
        text: 'Sirve para entrar desde el teléfono u otro equipo de tu casa.',
      },
      {
        type: 'steps',
        items: [
          {
            text: 'Reserva una IP fija para el equipo en tu router (reserva DHCP). Para ver la actual:',
            code: 'hostname -I',
          },
          {
            text: 'En el `.env`, pon esa IP en `DOMAIN`, por ejemplo `DOMAIN=192.168.1.50`. Deja `COOKIE_SECURE=true`: la cookie de sesión solo viaja por HTTPS.',
          },
          { text: 'Levanta todo.', code: UP.command },
          {
            text: 'Desde cualquier dispositivo de la misma red abre `https://192.168.1.50` (añade `:HTTPS_PORT` si lo definiste).',
          },
        ],
      },
      {
        type: 'text',
        text: 'Con una IP privada, Caddy firma el certificado con su propia CA local, así que el navegador avisa la primera vez. Puedes aceptar la excepción o quitar el aviso para siempre instalando el certificado raíz de Caddy en cada dispositivo:',
      },
      {
        type: 'code',
        code: 'docker compose cp caddy:/data/caddy/pki/authorities/local/root.crt ./caddy-root.crt',
      },
      {
        type: 'note',
        tone: 'warning',
        text: 'Comparte solo `caddy-root.crt`. La clave privada de esa CA se queda en el volumen `caddy_data` y no debe salir de ahí.',
      },
      {
        type: 'note',
        tone: 'tip',
        text: 'Si defines `HTTPS_PORT`, entra siempre con la URL `https://` y su puerto: la redirección automática de HTTP a HTTPS apunta al puerto por defecto. No añadas `tls internal` al Caddyfile: forzaría la CA local y rompería el despliegue en internet.',
      },
      {
        type: 'text',
        text: 'Mientras uses la app, el equipo no debe suspenderse, o se desconecta. Cuando tus cuentas estén creadas, pon `GUEST_REGISTER=false` para que nadie más pueda registrarse.',
      },
    ],
  },
  {
    id: 'internet',
    title: 'Desplegar en internet',
    blocks: [
      {
        type: 'steps',
        items: [
          {
            text: 'Consigue un dominio y crea un registro DNS (A, y AAAA si usas IPv6) que apunte a la IP pública de tu conexión.',
          },
          {
            text: 'En el router, redirige los puertos 80 y 443 hacia el equipo que corre Docker.',
          },
          {
            text: 'En el `.env`, pon tu dominio en `DOMAIN` y borra o comenta `HTTP_PORT` y `HTTPS_PORT`, para que Caddy use el 80 y el 443. Pon también `GUEST_REGISTER=false` si no quieres registros abiertos.',
          },
          { text: 'Levanta todo.', code: UP.command },
          {
            text: 'Caddy pide y renueva solo el certificado de Let\'s Encrypt. Para ver cómo va:',
            code: 'docker compose logs -f caddy',
          },
        ],
      },
      {
        type: 'note',
        tone: 'warning',
        text: 'Si tu proveedor de internet te pone detrás de CGNAT no puedes abrir puertos; consúltalo antes de intentar. Además, si tu IP pública cambia, necesitarás un servicio de DNS dinámico.',
      },
      {
        type: 'note',
        tone: 'tip',
        text: 'Expuesto a internet, mantén las imágenes de Docker actualizadas (`git pull && docker compose up -d --build`) y haz copias de seguridad con regularidad.',
      },
    ],
  },
  {
    id: 'termux',
    title: 'Instalar en Termux (Android)',
    blocks: [
      {
        type: 'text',
        text: 'Sirve para probar o desarrollar KnowMyHabits en un teléfono Android, sin Docker: Postgres, la API y Vite corren dentro de Termux. Es el mismo flujo de «Desarrollo sin Docker» del README; no hay código específico de Termux, así que el despliegue con Docker no cambia.',
      },
      {
        type: 'note',
        tone: 'warning',
        text: 'Instala Termux desde F-Droid o desde las releases de GitHub. La versión de Google Play está abandonada y sus paquetes ya no se actualizan.',
      },
      {
        type: 'steps',
        items: [
          {
            text: 'Actualiza los paquetes e instala lo necesario. `nodejs` incluye npm y debe ser la versión 22.18 o superior.',
            code: 'pkg update && pkg upgrade\npkg install git nodejs postgresql nano\nnode -v',
          },
          {
            text: 'Clona el repositorio dentro de Termux. No copies `node_modules` desde el PC: trae binarios de otra plataforma y fallan en Android.',
            code: 'git clone https://github.com/alonso-space/KnowMyHabits.git\ncd KnowMyHabits',
          },
          {
            text: 'Crea el clúster de Postgres. Con `--auth-host=scram-sha-256`, toda conexión por red (también la de otras apps del teléfono) exige contraseña; el socket local de Termux no la pide.',
            code: 'mkdir -p $PREFIX/var/lib/postgresql\ninitdb --auth-local=trust --auth-host=scram-sha-256 $PREFIX/var/lib/postgresql',
          },
          {
            text: 'Arranca Postgres.',
            code: 'pg_ctl -D $PREFIX/var/lib/postgresql -l $PREFIX/var/lib/postgresql/server.log start',
          },
          {
            text: 'Crea el usuario de la app, sin permisos de superusuario, y su base. `createuser` te pide la contraseña dos veces: es la que irá en `DB_PASSWORD`.',
            code: 'createuser --pwprompt kmh\ncreatedb --owner kmh kmh_db',
          },
          {
            text: 'Comprueba que este Postgres tenga la extensión `citext`, que usa el esquema. Debe imprimir `citext`.',
            code: 'psql kmh_db -tA -c "SELECT name FROM pg_available_extensions WHERE name = \'citext\'"',
          },
          {
            text: 'Crea el `.env` y genera el secreto de sesión (se pega en `SESSION_SECRET`).',
            code: 'cp .env.example .env\nnode -p "require(\'crypto\').randomBytes(32).toString(\'hex\')"',
          },
          {
            text: 'Edita el `.env` con `nano .env` (Ctrl+O guarda, Ctrl+X sale) y deja estos valores:',
          },
        ],
      },
      {
        type: 'table',
        head: ['Variable', 'Valor en Termux'],
        rows: [
          ['`DB_HOST`', '`localhost` (el `.env.example` trae `db`, que solo existe en Docker)'],
          ['`DB_PORT`', '`5432`'],
          ['`DB_USER`', '`kmh`'],
          ['`DB_PASSWORD`', 'la contraseña que pusiste en `createuser`'],
          ['`DB_DATABASE`', '`kmh_db`'],
          ['`APP_PORT`', '`3000`'],
          ['`SESSION_SECRET`', 'el valor generado en el paso anterior'],
          ['`COOKIE_SECURE`', '`true` (déjalo así: el proxy de Vite lo adapta)'],
          ['`OWNER_USER` y `OWNER_PASSWORD`', 'tu cuenta de propietario (contraseña de 8 a 128 caracteres)'],
        ],
      },
      {
        type: 'steps',
        items: [
          {
            text: 'Instala las dependencias y arranca la API. Debe terminar en «KnowMyHabits API listening on port 3000»; en el primer arranque crea el esquema y al propietario.',
            code: 'cd backend\nnpm ci\nnpm run dev',
          },
          {
            text: 'Abre una segunda sesión de Termux (desliza desde el borde izquierdo y pulsa «New session») y comprueba la API. Debe responder `{"status":"ok"}`.',
            code: 'curl localhost:3000/health',
          },
          {
            text: 'En esa misma sesión, levanta el frontend.',
            code: 'cd ~/KnowMyHabits/frontend\nnpm ci\nnpm run dev',
          },
          {
            text: 'Abre `http://localhost:5173` en el navegador del teléfono e inicia sesión con `OWNER_USER` y `OWNER_PASSWORD`.',
          },
        ],
      },
      {
        type: 'note',
        tone: 'tip',
        text: 'Entra siempre por el puerto 5173 (Vite), no por el 3000: el proxy de desarrollo adapta la cookie de sesión para que funcione por HTTP con `COOKIE_SECURE=true`.',
      },
      {
        type: 'text',
        text: 'Cada vez que abras Termux hay que arrancar Postgres, la API y el frontend de nuevo:',
      },
      {
        type: 'commands',
        items: [
          {
            description: 'Arrancar Postgres',
            command: 'pg_ctl -D $PREFIX/var/lib/postgresql -l $PREFIX/var/lib/postgresql/server.log start',
          },
          {
            description: 'Ver si Postgres corre',
            command: 'pg_ctl -D $PREFIX/var/lib/postgresql status',
          },
          {
            description: 'Detener Postgres',
            command: 'pg_ctl -D $PREFIX/var/lib/postgresql stop',
          },
          {
            description: 'Copia de seguridad (antes, una vez: `termux-setup-storage`)',
            command: 'pg_dump -h localhost -U kmh kmh_db > ~/storage/downloads/kmh-backup.sql',
          },
        ],
      },
      {
        type: 'note',
        tone: 'tip',
        text: 'Android puede cerrar Termux en segundo plano y con él Postgres y la API. Pulsa «Acquire wakelock» en la notificación de Termux y quita la optimización de batería para la app. Los datos viven dentro de Termux: si la desinstalas, se pierden, así que guarda copias de seguridad fuera.',
      },
      {
        type: 'note',
        tone: 'warning',
        text: 'La API escucha en todas las interfaces del teléfono, así que en una red Wi-Fi ajena otros dispositivos podrían alcanzar el puerto 3000. Úsalo en redes de confianza o con datos móviles, y detén la API cuando no la uses. Es una instalación para pruebas y desarrollo: para dejarlo siempre disponible usa Docker en un PC o servidor.',
      },
      {
        type: 'problems',
        items: [
          {
            symptom: 'Node dice `Unknown file extension ".ts"`',
            fix: 'Tu Node es anterior a 22.18, que es la primera versión que ejecuta TypeScript sin flags. Comprueba `node -v` y actualiza con `pkg upgrade nodejs` (el paquete `nodejs`, no `nodejs-lts` si este trae una versión vieja).',
          },
          {
            symptom: 'Vite falla al arrancar con «failed to load config» o «Cannot find native binding»',
            fix: 'Las dependencias se instalaron en otra plataforma (por ejemplo, copiaste `node_modules` desde el PC). Bórralas e instálalas dentro de Termux: `rm -rf node_modules && npm ci`.',
          },
          {
            symptom: 'Vite dice «APP_PORT debe ser un puerto válido»',
            fix: 'Falta `APP_PORT` en el `.env` de la raíz del repositorio (no en `frontend/`). Cópialo de `.env.example`.',
          },
          {
            symptom: 'La API dice «Falta la variable …»',
            fix: 'El `.env` está incompleto. La API exige `APP_PORT`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` y `SESSION_SECRET`; compara con `.env.example`.',
          },
          {
            symptom: 'La API falla con `ECONNREFUSED` al conectar con la base',
            fix: 'Postgres no está arrancado. Usa el comando de arranque de arriba y revisa `$PREFIX/var/lib/postgresql/server.log`.',
          },
          {
            symptom: 'La API dice «password authentication failed for user "kmh"»',
            fix: '`DB_PASSWORD` no coincide con la de `createuser`. Cámbiala sin dejarla en el historial: `psql postgres` y, dentro, `\\password kmh`.',
          },
          {
            symptom: 'El esquema falla con «extension "citext" is not available»',
            fix: 'Este Postgres no trae `citext` y la app lo necesita. Actualiza con `pkg upgrade` y repite la comprobación del paso 6.',
          },
          {
            symptom: '`pg_ctl` dice que ya hay otro servidor o que existe `postmaster.pid`',
            fix: 'Termux se cerró sin detener Postgres. Si `pg_ctl ... status` dice que no corre, borra `$PREFIX/var/lib/postgresql/postmaster.pid` y arranca de nuevo.',
          },
          {
            symptom: 'Inicio sesión pero la sesión no se mantiene',
            fix: 'Entraste por `http://localhost:3000` en vez de `http://localhost:5173`. Solo el proxy de Vite adapta la cookie.',
          },
        ],
      },
    ],
  },
  {
    id: 'config',
    title: 'Variables del .env',
    blocks: [
      {
        type: 'table',
        head: ['Variable', 'Qué hace', 'Notas'],
        rows: [
          [
            '`DOMAIN`',
            'Nombre o IP con el que Caddy atiende',
            '`localhost`, la IP de tu red o un dominio real. Decide el tipo de certificado.',
          ],
          [
            '`HTTP_PORT`, `HTTPS_PORT`',
            'Puertos de tu máquina que publica Caddy',
            'Solo para uso local. En producción no los definas: se usan el 80 y el 443.',
          ],
          [
            '`DB_USER`, `DB_PASSWORD`, `DB_DATABASE`',
            'Credenciales de Postgres',
            'Elígelas antes del primer arranque. `DB_PASSWORD` es obligatoria.',
          ],
          [
            '`DB_HOST`, `DB_PORT`, `APP_PORT`',
            'Conexión a la base y puerto de la API',
            'En Docker el compose los fija (`db`, `5432`, `3000`). Solo importan sin Docker.',
          ],
          [
            '`SESSION_SECRET`',
            'Firma la cookie de sesión',
            'Mínimo 32 caracteres: `openssl rand -hex 32`. Cambiarlo cierra todas las sesiones.',
          ],
          [
            '`COOKIE_SECURE`',
            'La cookie solo viaja por HTTPS',
            'En Docker el compose la fija en `true`.',
          ],
          [
            '`GUEST_REGISTER`',
            'Permite que cualquiera cree una cuenta',
            'Ponla en `false` cuando tus cuentas ya existan.',
          ],
          [
            '`OWNER_USER`, `OWNER_PASSWORD`',
            'Propietario inicial',
            'Solo se usan si la base no tiene usuarios. La contraseña, mínimo 8 caracteres.',
          ],
        ],
      },
    ],
  },
  {
    id: 'problemas',
    title: 'Problemas comunes',
    blocks: [
      {
        type: 'problems',
        items: [
          {
            symptom: 'El navegador avisa que el certificado no es de confianza',
            fix: 'En LAN es lo esperado: Caddy firma con su CA local. Acepta la excepción o instala `caddy-root.crt` en el dispositivo (ver "Desplegar en la red local").',
          },
          {
            symptom: 'No carga desde otro dispositivo',
            fix: 'Comprueba que `DOMAIN` sea la IP actual del equipo, que el router no tenga aislamiento de clientes ni red de invitados, y que uses el puerto de `HTTPS_PORT` si lo definiste.',
          },
          {
            symptom: 'El inicio de sesión no se mantiene',
            fix: '`COOKIE_SECURE=true` exige HTTPS. Entra siempre por `https://`, nunca por `http://`.',
          },
          {
            symptom: 'Una ruta de la API devuelve la página HTML en vez de JSON',
            fix: 'Falta la ruta en la lista `@api` del Caddyfile. Añádela y reinicia Caddy con `docker compose restart caddy`.',
          },
          {
            symptom: 'Al levantar aparece "Set DB_PASSWORD in .env"',
            fix: 'Falta `DB_PASSWORD` en el `.env`.',
          },
          {
            symptom: 'La API no se conecta tras cambiar `DB_PASSWORD`',
            fix: 'Postgres solo lee la contraseña al crear el volumen. Haz una copia de seguridad, ejecuta `docker compose down -v`, levanta de nuevo y restaura la copia.',
          },
          {
            symptom: 'Los logs dicen "La base no tiene usuarios"',
            fix: 'Define `OWNER_USER` y `OWNER_PASSWORD` (mínimo 8 caracteres) en el `.env` y reinicia la API.',
          },
          {
            symptom: 'La API dice que `SESSION_SECRET` debe tener al menos 32 caracteres',
            fix: 'Genera uno con `openssl rand -hex 32` y pégalo en el `.env`.',
          },
          {
            symptom: 'El puerto ya está en uso al levantar Caddy',
            fix: 'Mira qué lo ocupa con `sudo ss -ltnp | grep :443`, o cambia `HTTP_PORT` y `HTTPS_PORT` en el `.env`.',
          },
        ],
      },
    ],
  },
]
