# KnowMyHabits frontend

Cliente mínimo React + TypeScript + Vite con Tailwind CSS v4. Permite iniciar sesión y ver, crear, editar y eliminar entrenamientos de la cuenta autenticada.


## Desarrollo

1. Desde `frontend/`, instala dependencias: `npm install`.
2. Inicia el backend en `http://localhost:3000`.
3. Inicia el frontende con `npm run dev` y abre la URL que indique Vite.

Vite redirige `/auth` y `/workouts` al backend local. Las peticiones mantienen la cookie de sesión (`credentials: include`); no se guarda token en el frontende.
