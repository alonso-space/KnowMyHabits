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

CREATE TABLE IF NOT EXISTS workouts (
    id_workout INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL,
    workout_date DATE NOT NULL,
    duration_minutes SMALLINT NOT NULL CHECK (duration_minutes BETWEEN 1 AND 1440),
    notes VARCHAR(200) NOT NULL DEFAULT '',
    intensity SMALLINT NOT NULL CHECK (intensity BETWEEN 1 AND 5),

    FOREIGN KEY (user_id)
        REFERENCES users(id_user)
        ON DELETE CASCADE
);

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
