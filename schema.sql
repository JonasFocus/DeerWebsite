CREATE TABLE reservations (
  id uuid PRIMARY KEY,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  phone text NOT NULL UNIQUE CHECK (phone ~ '^[0-9]{10}$'),
  spots integer NOT NULL CHECK (spots BETWEEN 1 AND 25),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE limits (
  key text PRIMARY KEY,
  hits integer NOT NULL,
  expires timestamptz NOT NULL
);
CREATE TABLE sessions (
  digest text PRIMARY KEY,
  expires timestamptz NOT NULL
);
CREATE TABLE assignments (
  number smallint PRIMARY KEY CHECK (number BETWEEN 1 AND 126),
  reservation_id uuid NOT NULL REFERENCES reservations(id)
);
CREATE TABLE raffle_winner (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  number smallint NOT NULL REFERENCES assignments(number),
  drawn_at timestamptz NOT NULL DEFAULT now()
);
