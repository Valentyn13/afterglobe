import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

/** A random id, like the ones in the account. */
export const NEW_ID = "lower(hex(randomblob(4)) || '-' || hex(randomblob(2)) || '-4' || substr(hex(randomblob(2)), 2) || '-8' || substr(hex(randomblob(2)), 2) || '-' || hex(randomblob(6)))";

/**
 * Each entry moves the database one version forward. Never change an entry that users already have:
 * add a new one at the end.
 */
export const VERSIONS = [
  `
  -- A photo or video. The app has its own id, because Android can change the id of a photo.
  CREATE TABLE items (
    id INTEGER PRIMARY KEY,
    phone_id TEXT UNIQUE, -- Empty when a kept photo is gone from the phone.
    video INTEGER NOT NULL,
    taken_at REAL,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    seconds REAL NOT NULL,
    bytes INTEGER, -- Android only.
    lat REAL,
    lng REAL,
    unreadable INTEGER NOT NULL,
    town_id TEXT, -- See towns.ts.
    town TEXT,
    is_new INTEGER NOT NULL,
    period_id INTEGER -- The older period that brought it, if any.
  );
  CREATE INDEX items_new ON items (is_new) WHERE is_new;

  CREATE TABLE kept (
    item_id INTEGER PRIMARY KEY REFERENCES items (id),
    kept_at REAL NOT NULL,
    preview TEXT NOT NULL, -- A file name in the preview folder.
    -- The place that the user chose, when it is not the one in the photo.
    lat REAL,
    lng REAL,
    town_id TEXT,
    town TEXT
  );

  -- Older periods that the user added. "until" is not included. It is not done while the app still reads it.
  CREATE TABLE periods (
    id INTEGER PRIMARY KEY,
    "from" REAL NOT NULL,
    until REAL NOT NULL,
    done INTEGER NOT NULL
  );

  CREATE TABLE hidden_areas (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    meters REAL NOT NULL
  );

  -- What the app knows about the phone's library. One row.
  CREATE TABLE library (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    start REAL NOT NULL, -- The first day on the globe: 14 days before photo access was given.
    marker TEXT, -- Everything up to this marker is in the database. Empty until the first scan ends.
    checked_at REAL,
    access TEXT, -- 'all' or 'limited', when the marker was saved.
    places INTEGER -- Whether the app could read places then.
  );
  `,
  `
  -- The place that the user chose. It wins over the one in the photo. Before, only a kept memory could have one.
  ALTER TABLE items ADD COLUMN my_lat REAL;
  ALTER TABLE items ADD COLUMN my_lng REAL;
  ALTER TABLE items ADD COLUMN my_town_id TEXT;
  ALTER TABLE items ADD COLUMN my_town TEXT;
  UPDATE items SET my_lat = kept.lat, my_lng = kept.lng, my_town_id = kept.town_id, my_town = kept.town FROM kept WHERE item_id = items.id AND kept.lat IS NOT NULL;
  CREATE TABLE kept_without_place (
    item_id INTEGER PRIMARY KEY REFERENCES items (id),
    kept_at REAL NOT NULL,
    preview TEXT NOT NULL -- A file name in the preview folder.
  );
  INSERT INTO kept_without_place SELECT item_id, kept_at, preview FROM kept;
  DROP TABLE kept;
  ALTER TABLE kept_without_place RENAME TO kept;
  `,
  `
  -- Trips of the user. "until" is not included, and empty while the trip is active.
  CREATE TABLE trips (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    "from" REAL NOT NULL,
    until REAL,
    asked_at REAL NOT NULL -- When the user last said that it is still going on.
  );
  -- The trip that the user chose, or 0 for none. Empty when the date decides.
  ALTER TABLE items ADD COLUMN my_trip INTEGER;
  `,
  `
  -- What the account has of each kept memory.
  ALTER TABLE kept ADD COLUMN memory_id TEXT; -- In the account. The same on every phone.
  ALTER TABLE kept ADD COLUMN uploaded_at REAL; -- Empty until the server has all its files.
  ALTER TABLE kept ADD COLUMN tries INTEGER NOT NULL DEFAULT 0; -- How often uploading failed.
  ALTER TABLE kept ADD COLUMN problem TEXT; -- Why the app does not try again by itself. See uploads.ts.
  ALTER TABLE kept ADD COLUMN changes INTEGER NOT NULL DEFAULT 0; -- What the user changed later, and the account does not know yet.
  UPDATE kept SET memory_id = ${NEW_ID};
  CREATE TRIGGER kept_id AFTER INSERT ON kept WHEN new.memory_id IS NULL BEGIN
    UPDATE kept SET memory_id = ${NEW_ID} WHERE item_id = new.item_id;
  END;
  CREATE TRIGGER kept_changed AFTER UPDATE OF my_lat, my_lng, my_town_id, my_town, my_trip ON items
    WHEN old.my_lat IS NOT new.my_lat OR old.my_lng IS NOT new.my_lng OR old.my_trip IS NOT new.my_trip BEGIN
    UPDATE kept SET changes = changes + 1 WHERE item_id = new.id;
  END;

  -- Memories that the user removed, until the account knows. Two photos with the same file are one memory in the account.
  CREATE TABLE removed (id TEXT PRIMARY KEY);
  CREATE TRIGGER kept_removed AFTER DELETE ON kept WHEN NOT EXISTS (SELECT 1 FROM kept WHERE memory_id = old.memory_id) BEGIN
    INSERT OR IGNORE INTO removed VALUES (old.memory_id);
  END;
  `,
  `
  -- Only for a memory that came from the account: how large its file is there. Its "preview" is '' until the small picture has arrived.
  ALTER TABLE kept ADD COLUMN account_bytes INTEGER;
  CREATE INDEX items_taken ON items (taken_at);
  `,
  `
  -- What the account has of each trip and hidden area.
  ALTER TABLE trips ADD COLUMN account_id TEXT; -- In the account. The same on every phone.
  ALTER TABLE trips ADD COLUMN saved INTEGER NOT NULL DEFAULT 0; -- The account has it.
  ALTER TABLE trips ADD COLUMN changes INTEGER NOT NULL DEFAULT 1; -- What the account does not know yet.
  ALTER TABLE hidden_areas ADD COLUMN account_id TEXT;
  ALTER TABLE hidden_areas ADD COLUMN saved INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE hidden_areas ADD COLUMN changes INTEGER NOT NULL DEFAULT 1;
  UPDATE trips SET account_id = ${NEW_ID};
  UPDATE hidden_areas SET account_id = ${NEW_ID};
  CREATE TRIGGER trips_id AFTER INSERT ON trips WHEN new.account_id IS NULL BEGIN
    UPDATE trips SET account_id = ${NEW_ID} WHERE id = new.id;
  END;
  CREATE TRIGGER hidden_areas_id AFTER INSERT ON hidden_areas WHEN new.account_id IS NULL BEGIN
    UPDATE hidden_areas SET account_id = ${NEW_ID} WHERE id = new.id;
  END;
  CREATE TRIGGER trips_changed AFTER UPDATE OF name, "from", until ON trips
    WHEN old.name IS NOT new.name OR old."from" IS NOT new."from" OR old.until IS NOT new.until BEGIN
    UPDATE trips SET changes = changes + 1 WHERE id = new.id;
  END;
  CREATE TRIGGER hidden_areas_changed AFTER UPDATE OF name, lat, lng, meters ON hidden_areas
    WHEN old.name IS NOT new.name OR old.lat IS NOT new.lat OR old.lng IS NOT new.lng OR old.meters IS NOT new.meters BEGIN
    UPDATE hidden_areas SET changes = changes + 1 WHERE id = new.id;
  END;

  -- "removed" also has trips and hidden areas now. "what" is the name of the table in the account.
  ALTER TABLE removed ADD COLUMN what TEXT NOT NULL DEFAULT 'memories';
  DROP TRIGGER kept_removed;
  CREATE TRIGGER kept_removed AFTER DELETE ON kept WHEN NOT EXISTS (SELECT 1 FROM kept WHERE memory_id = old.memory_id) BEGIN
    INSERT OR IGNORE INTO removed (id) VALUES (old.memory_id);
  END;
  CREATE TRIGGER trips_removed AFTER DELETE ON trips BEGIN
    INSERT OR IGNORE INTO removed VALUES (old.account_id, 'trips');
  END;
  CREATE TRIGGER hidden_areas_removed AFTER DELETE ON hidden_areas BEGIN
    INSERT OR IGNORE INTO removed VALUES (old.account_id, 'hidden_areas');
  END;

  -- Until now, the account did not hear which trip the user chose for a memory.
  UPDATE kept SET changes = changes + 1 WHERE item_id IN (SELECT id FROM items WHERE my_trip > 0);
  `,
];

/** The user said something about it: a place or a trip. It stays in the database when the photo is gone, because the photo can come back. */
export const BY_HAND = '(my_lat IS NOT NULL OR my_trip IS NOT NULL)';

/** Where an item is: the place that the user chose, or else the one in the photo. */
export const PLACE = 'coalesce(my_lat, lat) AS lat, coalesce(my_lng, lng) AS lng, coalesce(my_town_id, town_id) AS town_id, coalesce(my_town, town) AS town';

let opening: Promise<SQLiteDatabase> | undefined;

export function database() {
  opening ??= open().catch(error => {
    opening = undefined;
    throw error;
  });
  return opening;
}

async function open() {
  const db = await openDatabaseAsync('afterglobe.db');
  await db.execAsync('PRAGMA journal_mode = WAL');
  const { user_version: version } = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))!;
  for (let next = version; next < VERSIONS.length; next++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(`${VERSIONS[next]}; PRAGMA user_version = ${next + 1};`);
    });
  }
  return db;
}

/** Runs jobs one after another, in the order they were asked for. */
export function queue() {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(job: () => Promise<T>): Promise<T> => {
    const run = last.then(job, job);
    last = run.catch(() => {});
    return run;
  };
}

const inTurn = queue();

/** Everything in `job` is saved together or not at all. Only one runs at a time. */
export const write = <T>(job: (db: SQLiteDatabase) => Promise<T>) =>
  inTurn(async () => {
    const db = await database();
    let result: T;
    await db.withTransactionAsync(async () => {
      result = await job(db);
    });
    return result!;
  });
