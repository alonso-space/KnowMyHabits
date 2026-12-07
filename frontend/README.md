# KnowMyHabits frontend

Cliente React + TypeScript + Vite con Tailwind CSS v4 y Recharts. Permite iniciar sesión y gestionar entrenamientos, sueño y rachas de la cuenta autenticada, con promedios y gráficos, además de personalizar los colores de la interfaz.

## Desarrollo

1. Desde `frontend/`, instala dependencias: `npm install`.
2. Inicia el backend en `http://localhost:3000`.
3. Inicia el frontend con `npm run dev` y abre la URL que indique Vite.

Vite redirige `/auth`, `/workouts`, `/sleep`, `/streaks` y `/health` al backend local (ver `vite.config.ts`; una ruta nueva del backend hay que añadirla ahí y en el `Caddyfile`). Las peticiones mantienen la cookie de sesión (`credentials: include`); no se guarda token en el frontend.
