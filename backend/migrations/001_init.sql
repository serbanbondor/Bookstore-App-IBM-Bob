-- Paper & Poetry e-bookstore: initial schema (PostgreSQL)
-- Monetary values are stored in minor units (euro cents): 1499 = EUR 14.99

CREATE TABLE users (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         TEXT NOT NULL CHECK (email = lower(email) AND length(email) <= 254),
  name          TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  password_hash TEXT NOT NULL,
  gift_points   INTEGER NOT NULL DEFAULT 0 CHECK (gift_points >= 0),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_uq ON users (email);

-- Opaque session tokens; only the SHA-256 hash of the token is stored.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE categories (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  slug       TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

-- "Brands" in the catalogue are publishers/imprints.
CREATE TABLE brands (
  id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE writers (
  id   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  bio  TEXT NOT NULL DEFAULT ''
);

CREATE TABLE books (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title         TEXT NOT NULL,
  writer_id     BIGINT NOT NULL REFERENCES writers(id),
  brand_id      BIGINT NOT NULL REFERENCES brands(id),
  category_id   BIGINT NOT NULL REFERENCES categories(id),
  description   TEXT NOT NULL,
  format        TEXT NOT NULL CHECK (format IN ('Paperback', 'Hardcover', 'eBook')),
  language      TEXT NOT NULL DEFAULT 'English',
  price_minor   INTEGER NOT NULL CHECK (price_minor > 0),
  tags          TEXT[] NOT NULL DEFAULT '{}',
  shelf         TEXT NOT NULL DEFAULT 'regular' CHECK (shelf IN ('regular', 'bestseller', 'new')),
  delivery_days INTEGER NOT NULL DEFAULT 4 CHECK (delivery_days BETWEEN 0 AND 30),
  copies_sold   INTEGER NOT NULL DEFAULT 0 CHECK (copies_sold >= 0),
  cover_color   TEXT NOT NULL CHECK (cover_color ~ '^#[0-9a-fA-F]{6}$'),
  cover_accent  TEXT NOT NULL CHECK (cover_accent ~ '^#[0-9a-fA-F]{6}$'),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX books_category_idx ON books (category_id);
CREATE INDEX books_brand_idx ON books (brand_id);
CREATE INDEX books_writer_idx ON books (writer_id);
CREATE INDEX books_shelf_idx ON books (shelf);

CREATE TABLE reviews (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  book_id    BIGINT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body       TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (book_id, user_id)
);

CREATE TABLE wishlist_items (
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id    BIGINT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, book_id)
);

CREATE TABLE cart_items (
  user_id  BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id  BIGINT NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  PRIMARY KEY (user_id, book_id)
);

CREATE TABLE addresses (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  last_name  TEXT NOT NULL,
  email      TEXT NOT NULL,
  line1      TEXT NOT NULL,
  line2      TEXT NOT NULL DEFAULT '',
  city       TEXT NOT NULL,
  state      TEXT NOT NULL,
  pin        TEXT NOT NULL,
  country    TEXT NOT NULL,
  phone_code TEXT NOT NULL,
  phone      TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX addresses_user_idx ON addresses (user_id);

CREATE TABLE coupons (
  code               TEXT PRIMARY KEY CHECK (code = upper(code)),
  discount_minor     INTEGER NOT NULL CHECK (discount_minor > 0),
  min_subtotal_minor INTEGER NOT NULL DEFAULT 0 CHECK (min_subtotal_minor >= 0),
  active             BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at         TIMESTAMPTZ
);

CREATE TABLE orders (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id           BIGINT NOT NULL REFERENCES users(id),
  status            TEXT NOT NULL DEFAULT 'PLACED' CHECK (status IN ('PLACED', 'CANCELLED')),
  subtotal_minor    INTEGER NOT NULL CHECK (subtotal_minor >= 0),
  tax_minor         INTEGER NOT NULL CHECK (tax_minor >= 0),
  delivery_minor    INTEGER NOT NULL CHECK (delivery_minor >= 0),
  discount_minor    INTEGER NOT NULL CHECK (discount_minor >= 0),
  points_redeemed   INTEGER NOT NULL DEFAULT 0 CHECK (points_redeemed >= 0),
  points_earned     INTEGER NOT NULL DEFAULT 0 CHECK (points_earned >= 0),
  total_minor       INTEGER NOT NULL CHECK (total_minor >= 0),
  coupon_code       TEXT REFERENCES coupons(code),
  address           JSONB NOT NULL,           -- snapshot of the delivery address
  payment_method    TEXT NOT NULL CHECK (payment_method IN ('credit_card', 'debit_card', 'upi', 'wallet')),
  payment_reference TEXT NOT NULL,
  payment_last4     TEXT,                     -- only the last 4 card digits; never full PAN or CVV
  placed_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  cancelled_at      TIMESTAMPTZ
);
CREATE INDEX orders_user_idx ON orders (user_id, placed_at DESC);

CREATE TABLE order_items (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id         BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  book_id          BIGINT NOT NULL REFERENCES books(id),
  quantity         INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  unit_price_minor INTEGER NOT NULL CHECK (unit_price_minor > 0),
  delivery_days    INTEGER NOT NULL
);
CREATE INDEX order_items_order_idx ON order_items (order_id);
CREATE INDEX order_items_book_idx ON order_items (book_id);
