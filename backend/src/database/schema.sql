CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE IF NOT EXISTS roles (
    id_role INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    role_name VARCHAR(25) NOT NULL UNIQUE
);

INSERT INTO roles (role_name) VALUES ('owner'), ('admin'), ('member')
ON CONFLICT (role_name) DO NOTHING;

CREATE TABLE IF NOT EXISTS users (
    id_user INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username CITEXT NOT NULL UNIQUE CHECK (
        char_length(username) BETWEEN 1 AND 100
        AND username = btrim(username)
    ),
    password_hash VARCHAR(255) NOT NULL,
    role_id INTEGER NOT NULL,
    bio TEXT,
    trusted BOOLEAN NOT NULL DEFAULT FALSE,
    registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    FOREIGN KEY (role_id)
        REFERENCES roles(id_role)
        ON DELETE RESTRICT
);

-- NULL = cuenta activa; con fecha = baneada desde entonces
ALTER TABLE users ADD COLUMN IF NOT EXISTS banned_at TIMESTAMPTZ;

-- Quién baneó: un baneo del propietario solo lo levanta él
ALTER TABLE users ADD COLUMN IF NOT EXISTS banned_by INTEGER REFERENCES users (id_user) ON DELETE SET NULL;

-- Solo puede existir un propietario. El índice es único sobre una constante, así que una segunda fila owner choca.
-- El id del rol se resuelve aquí porque un índice parcial no admite subconsultas
DO $$
BEGIN
    EXECUTE format(
        'CREATE UNIQUE INDEX IF NOT EXISTS users_single_owner_idx ON users ((1)) WHERE role_id = %s',
        (SELECT id_role FROM roles WHERE role_name = 'owner')
    );
END $$;

CREATE TABLE IF NOT EXISTS workouts (
    id_workout INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL,
    workout_date DATE NOT NULL,
    duration_minutes SMALLINT NOT NULL CHECK (duration_minutes BETWEEN 1 AND 1440),
    notes VARCHAR(200) NOT NULL DEFAULT '',
    intensity VARCHAR(10) NOT NULL DEFAULT 'Moderado',
    exercise_types TEXT[] NOT NULL DEFAULT '{}',

    FOREIGN KEY (user_id)
        REFERENCES users(id_user)
        ON DELETE CASCADE
);

-- Migración de intensidad numérica a categorías descriptivas.
DO $$
DECLARE current_type TEXT;
BEGIN
    SELECT data_type INTO current_type
    FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'workouts' AND column_name = 'intensity';
    IF current_type IN ('smallint', 'integer') THEN
        ALTER TABLE workouts DROP CONSTRAINT IF EXISTS workouts_intensity_check;
        ALTER TABLE workouts ALTER COLUMN intensity DROP DEFAULT;
        ALTER TABLE workouts ALTER COLUMN intensity TYPE VARCHAR(10)
        USING CASE intensity WHEN 1 THEN 'Nada' WHEN 2 THEN 'Ligero' WHEN 3 THEN 'Moderado' ELSE 'Pesado' END;
    END IF;
END $$;
ALTER TABLE workouts ALTER COLUMN intensity SET DEFAULT 'Moderado';
ALTER TABLE workouts ADD COLUMN IF NOT EXISTS exercise_types TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE workouts DROP CONSTRAINT IF EXISTS workouts_intensity_check;
ALTER TABLE workouts ADD CONSTRAINT workouts_intensity_check
    CHECK (intensity IN ('Nada', 'Ligero', 'Moderado', 'Pesado'));
-- Cardio y Resistencia se fusionaron con Aeróbico y Fuerza. La restricción se quita antes de migrar las filas y se vuelve a poner después;
-- el UPDATE solo toca filas que aún tienen los nombres antiguos, así que es seguro en cada arranque
ALTER TABLE workouts DROP CONSTRAINT IF EXISTS workouts_exercise_types_check;
UPDATE workouts
SET exercise_types = ARRAY(
    SELECT DISTINCT CASE t WHEN 'Cardio' THEN 'Aeróbico' WHEN 'Resistencia' THEN 'Fuerza' ELSE t END AS merged
    FROM unnest(exercise_types) AS t ORDER BY merged)
WHERE exercise_types && ARRAY['Cardio', 'Resistencia']::TEXT[];
ALTER TABLE workouts ADD CONSTRAINT workouts_exercise_types_check
    CHECK (exercise_types <@ ARRAY['Aeróbico', 'Fuerza', 'Flexibilidad', 'Equilibrio']::TEXT[]);

-- Migración: las bases creadas antes limitaban a un entrenamiento por día
ALTER TABLE workouts DROP CONSTRAINT IF EXISTS workouts_user_id_workout_date_key;
CREATE INDEX IF NOT EXISTS workouts_user_date_idx ON workouts (user_id, workout_date DESC);

-- sleep_date es el día en que el usuario despierta; bedtime y wake_time son horas locales sin zona
CREATE TABLE IF NOT EXISTS sleep_logs (
    id_sleep_log INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL,
    sleep_date DATE NOT NULL,
    bedtime TIME(0) NOT NULL,
    wake_time TIME(0) NOT NULL,

    UNIQUE (user_id, sleep_date),
    CHECK (bedtime <> wake_time),
    FOREIGN KEY (user_id)
        REFERENCES users(id_user)
        ON DELETE CASCADE
);

-- extinguished_on: apagado manual; solo cuentan los check-ins posteriores a esa fecha
CREATE TABLE IF NOT EXISTS streaks (
    id_streak INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL,
    name VARCHAR(60) NOT NULL,
    description VARCHAR(200) NOT NULL DEFAULT '',
    goal VARCHAR(100) NOT NULL DEFAULT '',
    flame_color CHAR(7) NOT NULL DEFAULT '#ff0000' CHECK (flame_color ~ '^#[0-9a-fA-F]{6}$'),
    extinguished_on DATE,

    FOREIGN KEY (user_id)
        REFERENCES users(id_user)
        ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS streak_checkins (
    streak_id INTEGER NOT NULL,
    checkin_date DATE NOT NULL,

    PRIMARY KEY (streak_id, checkin_date),
    FOREIGN KEY (streak_id)
        REFERENCES streaks(id_streak)
        ON DELETE CASCADE
);

-- Valores por porción, como en la etiqueta nutricional chilena; sodio en mg y el resto en g
CREATE TABLE IF NOT EXISTS foods (
    id_food INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL,
    name VARCHAR(100) NOT NULL CHECK (btrim(name) <> ''),
    serving_size NUMERIC(6,1) NOT NULL CHECK (serving_size > 0),
    serving_unit VARCHAR(2) NOT NULL CHECK (serving_unit IN ('g', 'ml')),
    servings_per_pack NUMERIC(5,1) CHECK (servings_per_pack > 0),
    calories INTEGER NOT NULL CHECK (calories BETWEEN 0 AND 5000),
    protein_g NUMERIC(6,1) NOT NULL DEFAULT 0 CHECK (protein_g >= 0),
    fat_g NUMERIC(6,1) NOT NULL DEFAULT 0 CHECK (fat_g >= 0),
    saturated_fat_g NUMERIC(6,1) NOT NULL DEFAULT 0 CHECK (saturated_fat_g >= 0),
    carbs_g NUMERIC(6,1) NOT NULL DEFAULT 0 CHECK (carbs_g >= 0),
    sugars_g NUMERIC(6,1) NOT NULL DEFAULT 0 CHECK (sugars_g >= 0),
    sodium_mg NUMERIC(6,1) NOT NULL DEFAULT 0 CHECK (sodium_mg >= 0),

    FOREIGN KEY (user_id)
        REFERENCES users(id_user)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS foods_user_name_idx ON foods (user_id, name);

-- Nutrientes que la etiqueta chilena no obliga a declarar: NULL es «no declarado», que no es lo mismo que 0.
-- El alcohol de azúcar es solo informativo: no se suma a los hidratos de carbono ni a las calorías
ALTER TABLE foods ADD COLUMN IF NOT EXISTS monounsaturated_fat_g NUMERIC(6,1) CHECK (monounsaturated_fat_g >= 0);
ALTER TABLE foods ADD COLUMN IF NOT EXISTS polyunsaturated_fat_g NUMERIC(6,1) CHECK (polyunsaturated_fat_g >= 0);
ALTER TABLE foods ADD COLUMN IF NOT EXISTS trans_fat_g NUMERIC(6,1) CHECK (trans_fat_g >= 0);
ALTER TABLE foods ADD COLUMN IF NOT EXISTS cholesterol_mg NUMERIC(6,1) CHECK (cholesterol_mg >= 0);
ALTER TABLE foods ADD COLUMN IF NOT EXISTS fiber_g NUMERIC(6,1) CHECK (fiber_g >= 0);
ALTER TABLE foods ADD COLUMN IF NOT EXISTS sugar_alcohols_g NUMERIC(6,1) CHECK (sugar_alcohols_g >= 0);

-- La foto va en la base (unos 100 KB, ya reducida por el frontend): entra en el mismo respaldo y se
-- borra sola con el alimento. Tabla aparte para que listar alimentos no cargue los bytes
CREATE TABLE IF NOT EXISTS food_images (
    food_id INTEGER PRIMARY KEY,
    content_type VARCHAR(10) NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
    data BYTEA NOT NULL CHECK (octet_length(data) BETWEEN 1 AND 307200),

    FOREIGN KEY (food_id)
        REFERENCES foods(id_food)
        ON DELETE CASCADE
);

-- Una comida (desayuno, almuerzo...) agrupa las entradas de alimento de un mismo momento
CREATE TABLE IF NOT EXISTS meals (
    id_meal INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL,
    meal_date DATE NOT NULL,
    name VARCHAR(60) NOT NULL CHECK (btrim(name) <> ''),

    FOREIGN KEY (user_id)
        REFERENCES users(id_user)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS meals_user_date_idx ON meals (user_id, meal_date DESC);

-- calories y protein_g son el total de la entrada (porciones incluidas), copiado al registrar:
-- así editar o borrar un alimento no cambia el historial. Sin food_id es un registro manual.
-- user_id y meal_date repiten los de la comida para que las estadísticas no necesiten JOIN
CREATE TABLE IF NOT EXISTS meal_entries (
    id_meal_entry INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    meal_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    food_id INTEGER,
    meal_date DATE NOT NULL,
    name VARCHAR(100) NOT NULL,
    servings NUMERIC(5,2) NOT NULL DEFAULT 1 CHECK (servings > 0),
    calories INTEGER NOT NULL CHECK (calories BETWEEN 0 AND 100000),
    protein_g NUMERIC(6,1) NOT NULL DEFAULT 0 CHECK (protein_g >= 0),

    FOREIGN KEY (meal_id)
        REFERENCES meals(id_meal)
        ON DELETE CASCADE,
    FOREIGN KEY (user_id)
        REFERENCES users(id_user)
        ON DELETE CASCADE,
    FOREIGN KEY (food_id)
        REFERENCES foods(id_food)
        ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS meal_entries_user_date_idx ON meal_entries (user_id, meal_date DESC);

-- Nutrientes de cada comida registrada (NULL = sin dato). Solo se migra una vez: las comidas anteriores
-- toman los valores actuales de su alimento, y después cada entrada conserva los suyos
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'meal_entries' AND column_name = 'fiber_g'
    ) THEN
        ALTER TABLE meal_entries
            ADD COLUMN fat_g NUMERIC(9,1) CHECK (fat_g >= 0),
            ADD COLUMN saturated_fat_g NUMERIC(9,1) CHECK (saturated_fat_g >= 0),
            ADD COLUMN monounsaturated_fat_g NUMERIC(9,1) CHECK (monounsaturated_fat_g >= 0),
            ADD COLUMN polyunsaturated_fat_g NUMERIC(9,1) CHECK (polyunsaturated_fat_g >= 0),
            ADD COLUMN trans_fat_g NUMERIC(9,1) CHECK (trans_fat_g >= 0),
            ADD COLUMN cholesterol_mg NUMERIC(9,1) CHECK (cholesterol_mg >= 0),
            ADD COLUMN carbs_g NUMERIC(9,1) CHECK (carbs_g >= 0),
            ADD COLUMN sugars_g NUMERIC(9,1) CHECK (sugars_g >= 0),
            ADD COLUMN fiber_g NUMERIC(9,1) CHECK (fiber_g >= 0),
            ADD COLUMN sodium_mg NUMERIC(9,1) CHECK (sodium_mg >= 0);
        UPDATE meal_entries e SET
            fat_g = round(f.fat_g * e.servings, 1),
            saturated_fat_g = round(f.saturated_fat_g * e.servings, 1),
            monounsaturated_fat_g = round(f.monounsaturated_fat_g * e.servings, 1),
            polyunsaturated_fat_g = round(f.polyunsaturated_fat_g * e.servings, 1),
            trans_fat_g = round(f.trans_fat_g * e.servings, 1),
            cholesterol_mg = round(f.cholesterol_mg * e.servings, 1),
            carbs_g = round(f.carbs_g * e.servings, 1),
            sugars_g = round(f.sugars_g * e.servings, 1),
            fiber_g = round(f.fiber_g * e.servings, 1),
            sodium_mg = round(f.sodium_mg * e.servings, 1)
        FROM foods f WHERE f.id_food = e.food_id;
    END IF;
END $$;

-- Migración: las entradas anteriores no tenían comida; se agrupan en una por usuario y día
ALTER TABLE meal_entries ADD COLUMN IF NOT EXISTS meal_id INTEGER REFERENCES meals(id_meal) ON DELETE CASCADE;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM meal_entries WHERE meal_id IS NULL) THEN
        INSERT INTO meals (user_id, meal_date, name)
        SELECT DISTINCT user_id, meal_date, 'Registros anteriores' FROM meal_entries WHERE meal_id IS NULL;
        UPDATE meal_entries e SET meal_id = m.id_meal
        FROM meals m
        WHERE e.meal_id IS NULL AND m.user_id = e.user_id AND m.meal_date = e.meal_date AND m.name = 'Registros anteriores';
    END IF;
END $$;

ALTER TABLE meal_entries ALTER COLUMN meal_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS meal_entries_meal_idx ON meal_entries (meal_id);

-- Datos para estimar la meta diaria de calorías; el usuario los edita, por eso una sola fila por usuario
CREATE TABLE IF NOT EXISTS body_profiles (
    user_id INTEGER PRIMARY KEY,
    height_cm SMALLINT NOT NULL CHECK (height_cm BETWEEN 100 AND 250),
    birth_date DATE NOT NULL CHECK (birth_date >= DATE '1900-01-01'),
    sex VARCHAR(6) NOT NULL CHECK (sex IN ('male', 'female')),
    activity_level VARCHAR(10) NOT NULL CHECK (activity_level IN ('sedentary', 'light', 'moderate', 'intense')),

    FOREIGN KEY (user_id)
        REFERENCES users(id_user)
        ON DELETE CASCADE
);

-- Objetivo de peso: ambos NULL = sin objetivo; el ritmo se elige entre los que el código considera seguros
ALTER TABLE body_profiles ADD COLUMN IF NOT EXISTS goal_weight_kg NUMERIC(4, 1) CHECK (goal_weight_kg BETWEEN 20 AND 400);
ALTER TABLE body_profiles ADD COLUMN IF NOT EXISTS goal_rate_kg_week NUMERIC(3, 2) CHECK (goal_rate_kg_week IN (0.25, 0.5));

CREATE TABLE IF NOT EXISTS weight_logs (
    id_weight_log INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL,
    weigh_date DATE NOT NULL,
    weight_kg NUMERIC(4,1) NOT NULL CHECK (weight_kg BETWEEN 20 AND 400),

    UNIQUE (user_id, weigh_date),
    FOREIGN KEY (user_id)
        REFERENCES users(id_user)
        ON DELETE CASCADE
);

-- Plantilla de comida: alimentos del catálogo con sus porciones, para registrarla en un día con un toque.
-- Si se borra un alimento, desaparece también de los presets que lo usaban
CREATE TABLE IF NOT EXISTS meal_presets (
    id_meal_preset INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL,
    name VARCHAR(60) NOT NULL CHECK (btrim(name) <> ''),

    FOREIGN KEY (user_id)
        REFERENCES users(id_user)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS meal_presets_user_name_idx ON meal_presets (user_id, name);

CREATE TABLE IF NOT EXISTS meal_preset_items (
    id_meal_preset_item INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    preset_id INTEGER NOT NULL,
    food_id INTEGER NOT NULL,
    servings NUMERIC(5,2) NOT NULL CHECK (servings > 0),

    FOREIGN KEY (preset_id)
        REFERENCES meal_presets(id_meal_preset)
        ON DELETE CASCADE,
    FOREIGN KEY (food_id)
        REFERENCES foods(id_food)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS meal_preset_items_preset_idx ON meal_preset_items (preset_id);

-- Montos como enteros en la unidad mínima (pesos, centavos): con decimales flotantes los saldos se descuadran
CREATE TABLE IF NOT EXISTS wallets (
    id_wallet INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id_user) ON DELETE CASCADE,
    name VARCHAR(60) NOT NULL,
    currency VARCHAR(3) NOT NULL CHECK (currency IN ('CLP', 'USD', 'EUR')),
    UNIQUE (user_id, name)
);

CREATE TABLE IF NOT EXISTS transactions (
    id_transaction INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    wallet_id INTEGER NOT NULL REFERENCES wallets (id_wallet) ON DELETE CASCADE,
    kind VARCHAR(7) NOT NULL CHECK (kind IN ('income', 'expense')),
    amount BIGINT NOT NULL CHECK (amount BETWEEN 1 AND 1000000000000),
    transaction_date DATE NOT NULL,
    description VARCHAR(100) NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS transactions_wallet_date_idx ON transactions (wallet_id, transaction_date);

CREATE TABLE IF NOT EXISTS tags (
    id_tag INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id_user) ON DELETE CASCADE,
    name CITEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 30),
    color VARCHAR(7) NOT NULL DEFAULT '#e69f00' CHECK (color ~ '^#[0-9a-f]{6}$'),
    UNIQUE (user_id, name)
);

-- Un gasto puede tener varias etiquetas. Borrar una etiqueta o un gasto solo borra el vínculo
CREATE TABLE IF NOT EXISTS transaction_tags (
    transaction_id INTEGER NOT NULL REFERENCES transactions (id_transaction) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES tags (id_tag) ON DELETE CASCADE,
    PRIMARY KEY (transaction_id, tag_id)
);

CREATE INDEX IF NOT EXISTS transaction_tags_tag_idx ON transaction_tags (tag_id);

-- Migraciones desde las versiones con una sola etiqueta: primero como texto (tag) y luego como tag_id
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = current_schema() AND table_name = 'transactions' AND column_name = 'tag') THEN
        INSERT INTO tags (user_id, name)
        SELECT DISTINCT ON (w.user_id, t.tag) w.user_id, t.tag
        FROM transactions t JOIN wallets w ON w.id_wallet = t.wallet_id
        WHERE t.tag <> ''
        ON CONFLICT (user_id, name) DO NOTHING;
        INSERT INTO transaction_tags (transaction_id, tag_id)
        SELECT t.id_transaction, g.id_tag
        FROM transactions t JOIN wallets w ON w.id_wallet = t.wallet_id
        JOIN tags g ON g.user_id = w.user_id AND g.name = t.tag
        ON CONFLICT DO NOTHING;
        ALTER TABLE transactions DROP COLUMN tag CASCADE;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = current_schema() AND table_name = 'transactions' AND column_name = 'tag_id') THEN
        INSERT INTO transaction_tags (transaction_id, tag_id)
        SELECT id_transaction, tag_id FROM transactions WHERE tag_id IS NOT NULL
        ON CONFLICT DO NOTHING;
        ALTER TABLE transactions DROP COLUMN tag_id CASCADE;
    END IF;
END $$;
