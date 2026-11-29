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
