"""
StreamBeat music-streaming dataset generator (the second QueryQuest dataset).

Run:  python data/build_music.py
Makes:
  data/streambeat.sql  - schema + data (plain SQL, open in any SQLite tool)
  data/streambeat.db   - ready-made SQLite database file
  app/data-music.js    - the SQL embedded for the browser, plus MUSIC_TABLE_INFO (schema panel text)

The random seed is fixed, so every run produces exactly the same data.

Deliberate "mess" that challenges rely on:
  * artists: 6 have no albums; 3 names exist twice in different capitalisation (different artist_id)
  * albums: some have a NULL label; ~20 are one-track singles
  * tracks: about 100 are never played; one is very long (ambient); a few plays run far past the duration
  * listeners: NULL birth_year; ~25 never played anything; plan mix shifts with signup year
  * plays: NULL seconds_played (tracking gaps); a summer hit (Jun-Aug) and a December spike
  * playlists: some are empty; follows: some artists have no followers
"""
import json
import random
import sqlite3
from datetime import date, datetime, timedelta
from pathlib import Path

random.seed(2024)
ROOT = Path(__file__).resolve().parent.parent
START, END = date(2023, 1, 1), date(2025, 12, 31)

SCHEMA = """
-- =====================================================================
--  StreamBeat : a music-streaming service database for learning SQL
-- =====================================================================

CREATE TABLE artists (
    artist_id   INTEGER PRIMARY KEY,
    name        TEXT    NOT NULL,
    country     TEXT    NOT NULL,
    formed_year INTEGER NOT NULL,
    is_active   INTEGER NOT NULL DEFAULT 1      -- 1 = still releasing music
);

CREATE TABLE genres (
    genre_id        INTEGER PRIMARY KEY,
    name            TEXT NOT NULL,
    parent_genre_id INTEGER REFERENCES genres(genre_id)   -- NULL = top-level genre
);

CREATE TABLE albums (
    album_id     INTEGER PRIMARY KEY,
    artist_id    INTEGER NOT NULL REFERENCES artists(artist_id),
    title        TEXT    NOT NULL,
    release_date TEXT    NOT NULL,       -- 'YYYY-MM-DD'
    label        TEXT                    -- NULL = self-released
);

CREATE TABLE tracks (
    track_id     INTEGER PRIMARY KEY,
    album_id     INTEGER NOT NULL REFERENCES albums(album_id),
    title        TEXT    NOT NULL,
    duration_sec INTEGER NOT NULL,
    genre_id     INTEGER NOT NULL REFERENCES genres(genre_id),
    explicit     INTEGER NOT NULL DEFAULT 0,   -- 1 = explicit lyrics
    track_no     INTEGER NOT NULL              -- position on the album
);

CREATE TABLE listeners (
    listener_id INTEGER PRIMARY KEY,
    name        TEXT NOT NULL,
    email       TEXT NOT NULL,
    country     TEXT NOT NULL,
    signup_date TEXT NOT NULL,           -- 'YYYY-MM-DD'
    plan        TEXT NOT NULL,           -- 'free' | 'premium' | 'family' (the current plan)
    birth_year  INTEGER                  -- may be NULL
);

CREATE TABLE plays (
    play_id        INTEGER PRIMARY KEY,
    listener_id    INTEGER NOT NULL REFERENCES listeners(listener_id),
    track_id       INTEGER NOT NULL REFERENCES tracks(track_id),
    played_at      TEXT    NOT NULL,     -- 'YYYY-MM-DD HH:MM:SS'
    seconds_played INTEGER,              -- may be NULL (tracking gap)
    device         TEXT    NOT NULL,     -- mobile | desktop | speaker | tv
    skipped        INTEGER NOT NULL DEFAULT 0   -- 1 = listener skipped before the end
);

CREATE TABLE playlists (
    playlist_id INTEGER PRIMARY KEY,
    listener_id INTEGER NOT NULL REFERENCES listeners(listener_id),
    name        TEXT    NOT NULL,
    created_at  TEXT    NOT NULL,        -- 'YYYY-MM-DD HH:MM:SS'
    is_public   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE playlist_tracks (
    playlist_id INTEGER NOT NULL REFERENCES playlists(playlist_id),
    track_id    INTEGER NOT NULL REFERENCES tracks(track_id),
    position    INTEGER NOT NULL,
    added_at    TEXT    NOT NULL,
    PRIMARY KEY (playlist_id, track_id)
);

CREATE TABLE follows (
    listener_id INTEGER NOT NULL REFERENCES listeners(listener_id),
    artist_id   INTEGER NOT NULL REFERENCES artists(artist_id),
    followed_at TEXT    NOT NULL,        -- 'YYYY-MM-DD HH:MM:SS'
    PRIMARY KEY (listener_id, artist_id)
);
"""

TABLE_INFO = {
    "artists": "Musicians and bands. Six have no albums, and a few names appear twice with different capitalisation.",
    "genres": "A two-level genre tree: top-level genres and their sub-genres (parent_genre_id is NULL at the top).",
    "albums": "Albums and singles. label is NULL for self-released records.",
    "tracks": "Every song, with its album, genre, length and explicit flag. Some tracks have never been played.",
    "listeners": "People with an account. plan is the current plan; birth_year may be NULL.",
    "plays": "One row per listen. seconds_played can be NULL, and skipped = 1 means the listener moved on early.",
    "playlists": "Playlists created by listeners (some are empty).",
    "playlist_tracks": "Which tracks sit in which playlist, in order (a many-to-many link table).",
    "follows": "Which listener follows which artist (another many-to-many link table).",
}


def rdate(a, b):
    return a + timedelta(days=random.randint(0, (b - a).days))


def sql_value(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, int):
        return str(v)
    if isinstance(v, float):
        return repr(round(v, 2))
    return "'" + str(v).replace("'", "''") + "'"


def inserts(table, cols, rows, chunk=400):
    out = []
    for i in range(0, len(rows), chunk):
        part = rows[i:i + chunk]
        values = ",\n".join("(" + ", ".join(sql_value(v) for v in r) + ")" for r in part)
        out.append(f"INSERT INTO {table} ({', '.join(cols)}) VALUES\n{values};")
    return "\n".join(out)


def fmt(dt):
    return dt.strftime("%Y-%m-%d %H:%M:%S")


# ----------------------------------------------------------------------- genres
genres = [
    (1, "Rock", None), (2, "Pop", None), (3, "Hip-Hop", None), (4, "Electronic", None),
    (5, "Jazz", None), (6, "Classical", None), (7, "Latin", None),
    (8, "Indie Rock", 1), (9, "Hard Rock", 1), (10, "Punk", 1),
    (11, "Synthpop", 2), (12, "Dance Pop", 2),
    (13, "Trap", 3), (14, "Boom Bap", 3),
    (15, "House", 4), (16, "Techno", 4), (17, "Ambient", 4),
    (18, "Bebop", 5), (19, "Reggaeton", 7),
    (20, "Opera", 6),            # a genre with no tracks at all
]
GENRE = {g[1]: g[0] for g in genres}
# genres that tracks are drawn from, with weights
genre_pool = [("Indie Rock", 12), ("Hard Rock", 6), ("Punk", 5), ("Synthpop", 9), ("Dance Pop", 11), ("Trap", 9),
              ("Boom Bap", 5), ("House", 8), ("Techno", 5), ("Ambient", 4), ("Bebop", 3), ("Reggaeton", 7),
              ("Classical", 3), ("Rock", 4), ("Pop", 6), ("Jazz", 2)]

# ---------------------------------------------------------------------- artists
countries = ["USA", "UK", "Canada", "Brazil", "Germany", "Sweden", "Japan", "Nigeria", "Mexico", "Australia", "France", "India"]
artist_names = [
    "Neon Harbor", "The Paper Kites Club", "Velvet Static", "Marlow Finch", "Echo Valley", "Luna Okafor",
    "Digital Orchard", "Saffron Road", "The Midnight Larks", "Kairo Blue", "Atlas Bloom", "Pixel Parade",
    "Ruby Delacroix", "Stone & Sparrow", "Hollow Pines", "Mira Tanaka", "Sunday Engine", "Cobalt Kings",
    "Wren Alder", "Glass Animals Anonymous", "Delta Dusk", "Nova Reyes", "Quiet Thunder", "Tidal Roses",
    "Iron Lotus", "June Calloway", "Fable Street", "Orbit Junction", "Casper Vale", "Amber Wolves",
    "Lofi Lighthouse", "Dune Runner", "Peach Fuzz", "Monsoon Choir", "Zephyr Moon", "The Late Bloomers",
    "Hexagon Sun", "Rosa Montoya", "Brass Compass", "Cinder & Smoke", "Opal Avenue", "Tiger Lily Riot",
    "Northern Static", "Violet Hour", "Kasimir", "Bright Machines", "Coral Reef Club", "Silver Tongue",
    "Mango Lane", "The Understudies", "Ember Fields", "Drift Theory", "Lazlo Park", "Solstice Kid",
    "Harbor Lights", "Rhythm Bandits", "Moss & Marrow", "Paper Planes", "Crimson Tide Radio", "Yuki Aoyama",
    "Basement Prophets", "Gold Coast Ghosts", "Fennel", "Ola Bankole",
]
artists = []
for i, name in enumerate(artist_names, 1):
    artists.append([i, name, random.choice(countries), random.randint(1988, 2022), 1 if random.random() < 0.82 else 0])
n = len(artists)
# duplicate-looking names: same name, different capitalisation, different artist
for base, newname, ctry in [(5, "ECHO VALLEY", "Canada"), (17, "cobalt kings", "Germany"), (22, "NOVA REYES", "Brazil")]:
    n += 1
    artists.append([n, newname, ctry, random.randint(2005, 2020), 1])
artists = [tuple(a) for a in artists]
NO_ALBUMS = [10, 26, 38, 49, 57, 62]           # artists without albums (all original ids)
dupe_ids = [65, 66, 67]

# ----------------------------------------------------------------------- albums
labels = ["Northwind Records", "Blue Door Music", "Parallel Sound", "Harbor Lane", "Sunroom Records", "Kilo Kilo"]
w1 = ["Midnight", "Golden", "Paper", "Electric", "Silent", "Neon", "Broken", "Velvet", "Hollow", "Crystal", "Wild", "Lost",
      "Burning", "Faded", "Gentle", "Static", "Cosmic", "Rusty", "Sleepy", "Brave", "Distant", "Marble", "Honey", "Iron",
      "Amber", "Quiet", "Savage", "Lucky", "Frozen", "Scarlet", "Hidden", "Slow", "Bitter", "Sunny", "Pale", "Loud", "Tender", "Chrome", "Restless", "Lazy"]
w2 = ["Hearts", "Rivers", "Skyline", "Echoes", "Garden", "Machine", "Letters", "Shadows", "Summer", "Fever", "Highway",
      "Mirror", "Ocean", "Parade", "Signal", "Weather", "Orchard", "Engine", "Lights", "Dreams", "Rain", "Compass", "Moon", "Fire",
      "Carousel", "Satellite", "Harvest", "Kingdom", "Tides", "Voices", "Avenue", "Bridges", "Thunder", "Pictures", "Runaway", "Anthem", "Daylight", "Telephone", "Island", "Gravity"]
used_titles = set()


def new_title():
    while True:
        t = random.choice(w1) + " " + random.choice(w2)
        if t not in used_titles:
            used_titles.add(t)
            return t


artist_weight = {}
for a in artists:
    artist_weight[a[0]] = random.lognormvariate(0, 0.9)

albums, tracks = [], []
album_id = track_id = 0
HIT_TITLE, XMAS_TITLE, LONG_TITLE = "Sunburn Season", "Snowglobe Lullaby", "Tidal Drift (Extended Mix)"
hit_id = xmas_id = long_id = None
for a in artists:
    aid = a[0]
    if aid in NO_ALBUMS:
        continue
    k = random.choices([1, 2, 3, 4], weights=[3, 4, 3, 1])[0] if aid not in dupe_ids else 1
    for _ in range(k):
        album_id += 1
        single = random.random() < 0.28 if aid not in dupe_ids else True
        rel = rdate(date(2015, 1, 1), date(2025, 11, 30)) if aid < 60 else rdate(date(2021, 1, 1), date(2025, 6, 30))
        label = random.choice(labels) if random.random() > 0.2 else None
        size = 1 if single else random.randint(4, 12)
        main_genre = random.choices([g for g, _ in genre_pool], weights=[w for _, w in genre_pool])[0]
        albums.append((album_id, aid, "", rel.isoformat(), label))
        for no in range(1, size + 1):
            track_id += 1
            g = main_genre if random.random() < 0.8 else random.choices([g for g, _ in genre_pool], weights=[w for _, w in genre_pool])[0]
            dur = int(random.gauss(205, 38)) if g != "Ambient" else int(random.gauss(380, 60))
            dur = max(95, min(dur, 420))
            title = new_title()
            tracks.append([track_id, album_id, title, dur, GENRE[g], 1 if (g in ("Trap", "Boom Bap", "Punk") and random.random() < 0.6) or random.random() < 0.06 else 0, no])
        t0 = tracks[-size]
        albums[-1] = (album_id, aid, tracks[-1][2] if size == 1 else new_title(), rel.isoformat(), label)

# plant the special tracks on existing albums (replace titles / genres)
def plant(index, title, genre, dur=None):
    t = tracks[index]
    t[2], t[4] = title, GENRE[genre]
    if dur:
        t[3] = dur
    return t[0]

hit_id = plant(41, HIT_TITLE, "Reggaeton", 198)
xmas_id = plant(133, XMAS_TITLE, "Pop", 187)
long_id = plant(77, LONG_TITLE, "Ambient", 612)
# the album of the summer hit is released in spring 2024 and the holiday track in autumn 2023
alb = {a[0]: list(a) for a in albums}
alb[tracks[41][1]][3] = "2024-05-17"
alb[tracks[133][1]][3] = "2023-11-10"
alb[tracks[77][1]][3] = "2022-09-02"
albums = [tuple(alb[a[0]]) for a in albums]
alb_release = {a[0]: a[3] for a in albums}
tracks = [tuple(t) for t in tracks]
# the 3 duplicate-name artists got singles: the hit's artist should not be one of them (no special rule needed)

# ---------------------------------------------------------------------- listeners
first = ["Ava", "Liam", "Noah", "Mia", "Zoe", "Kai", "Ivy", "Leo", "Nina", "Omar", "Ravi", "Sara", "Tomas", "Uma", "Vera",
         "Wes", "Xena", "Yara", "Zane", "Aria", "Ben", "Cleo", "Dev", "Elio", "Fia", "Gus", "Hana", "Ian", "Jade", "Kofi",
         "Lena", "Milo", "Nia", "Otis", "Pia", "Quin", "Rhea", "Sam", "Tara", "Ugo"]
last = ["Silva", "Khan", "Nguyen", "Smith", "Garcia", "Okoye", "Tanaka", "Muller", "Rossi", "Patel", "Brown", "Lopez",
        "Berg", "Dubois", "Kim", "Costa", "Ivanov", "Haddad", "Novak", "Jones"]
listeners = []
span = (END - START).days
N_LIST = 420
lifespan, lweight = {}, {}
for lid in range(1, N_LIST + 1):
    sd = START + timedelta(days=int(span * (random.random() ** 0.9)))
    year_prob = {2023: 0.30, 2024: 0.40, 2025: 0.50}[sd.year]
    r = random.random()
    plan = "premium" if r < year_prob else ("family" if r < year_prob + 0.07 else "free")
    nm = f"{random.choice(first)} {random.choice(last)}"
    email = f"{nm.lower().replace(' ', '.')}{lid}@example.com"
    by = None if random.random() < 0.12 else random.randint(1960, 2010)
    listeners.append((lid, nm, email, random.choice(countries), sd.isoformat(), plan, by))
    scale = 450 if plan != "free" else 200
    lifespan[lid] = int(random.expovariate(1 / scale)) + 20
    lweight[lid] = 0.0 if random.random() < 0.06 else random.lognormvariate(0, 0.8) * (1.7 if plan != "free" else 1.0)
plan_of = {l[0]: l[5] for l in listeners}
signup = {l[0]: date.fromisoformat(l[4]) for l in listeners}

# ------------------------------------------------------------------------ plays
# track popularity: lognormal x artist popularity; some tracks never get played
album_artist = {a[0]: a[1] for a in albums}
base_w = {}
for t in tracks:
    base_w[t[0]] = random.lognormvariate(0, 0.8) * artist_weight[album_artist[t[1]]]
never_played = set(t[0] for t in random.sample(tracks, 40) if t[0] not in (hit_id, xmas_id, long_id))
for tid in never_played:
    base_w[tid] = 0.0
base_w[long_id] = 0.8
top = sorted(base_w.values())[-1]
base_w[hit_id] = top * 0.9
base_w[xmas_id] = top * 0.2


def month_weights(month):
    out = {}
    for t in tracks:
        w = base_w[t[0]]
        if t[0] == hit_id:
            w *= 6.0 if month in (6, 7, 8) else 0.15
        elif t[0] == xmas_id:
            w *= 14.0 if month in (11, 12) else 0.05
        out[t[0]] = w
    return out


mw = {m: month_weights(m) for m in range(1, 13)}
ids_by_month = {m: [t[0] for t in tracks if mw[m][t[0]] > 0] for m in mw}
wts_by_month = {m: [mw[m][i] for i in ids_by_month[m]] for m in mw}
listener_ids = [l for l in lweight if lweight[l] > 0]
listener_w = [lweight[l] * (max(1, min(lifespan[l], (END - signup[l]).days)) ** 0.5) for l in listener_ids]
devs = ["mobile", "desktop", "speaker", "tv"]
rows = []
N_PLAYS = 8200
while len(rows) < N_PLAYS:
    lid = random.choices(listener_ids, weights=listener_w)[0]
    s = signup[lid]
    e = min(END, s + timedelta(days=lifespan[lid]))
    if s > END:
        continue
    d = rdate(s, e)
    if d.month != 12 and random.random() > 0.65:      # December is ~1.5x busier
        continue
    ids, wts = ids_by_month[d.month], wts_by_month[d.month]
    for _ in range(20):
        tid = random.choices(ids, weights=wts)[0]
        if alb_release[tracks[tid - 1][1]] <= d.isoformat():
            break
    else:
        continue
    hour = random.choices(range(24), weights=[1, 1, 1, 1, 1, 2, 3, 6, 7, 5, 4, 4, 5, 5, 4, 4, 5, 6, 8, 9, 9, 8, 5, 3])[0]
    ts = datetime(d.year, d.month, d.day, hour, random.randint(0, 59), random.randint(0, 59))
    free = plan_of[lid] == "free"
    skipped = 1 if random.random() < (0.34 if free else 0.14) else 0
    dur = tracks[tid - 1][3]
    sec = random.randint(3, min(40, dur - 1)) if skipped else dur
    if not skipped and random.random() < 0.15:
        sec = dur - random.randint(1, 12)
    if random.random() < 0.03:
        sec = None
    dev = random.choices(devs, weights=[55, 25, 12, 8] if hour < 17 else [40, 20, 20, 20])[0]
    rows.append([lid, tid, fmt(ts), sec, dev, skipped])
rows.sort(key=lambda r: (r[2], r[0], r[1]))
# a few "stuck" plays that ran far beyond the track length
for i in random.sample([i for i, r in enumerate(rows) if r[3] is not None and r[5] == 0], 7):
    rows[i][3] = tracks[rows[i][1] - 1][3] * random.randint(4, 9)
plays = [(i + 1,) + tuple(r) for i, r in enumerate(rows)]

# -------------------------------------------------------------------- playlists
pl_names = ["Gym", "Chill", "Road Trip", "Focus", "Morning Run", "Sunday Slow", "Throwbacks", "Study Beats", "Party", "Rainy Day",
            "Favourites", "New Finds", "Late Night", "Cooking", "Workout Mix"]
owners = [l for l in listener_ids if random.random() < 0.38]
playlists, plt = [], []
pid = 0
played_tracks = [t[0] for t in tracks if t[0] not in never_played]
for lid in owners:
    for _ in range(random.choices([1, 2, 3], weights=[6, 3, 1])[0]):
        pid += 1
        ca = datetime.combine(signup[lid], datetime.min.time()) + timedelta(days=random.randint(0, 200), hours=random.randint(8, 22), minutes=random.randint(0, 59))
        if ca.date() > END:
            ca = datetime(2025, 12, 20, 12, 0, 0)
        playlists.append((pid, lid, random.choice(pl_names), fmt(ca), 1 if random.random() < 0.4 else 0))
        size = 0 if random.random() < 0.07 else random.randint(3, 25)
        chosen = random.sample(played_tracks + random.sample(tracks, 5) and [t[0] for t in tracks], size)
        for pos, tid in enumerate(chosen, 1):
            added = min(datetime(2025, 12, 31, 23, 0, 0), ca + timedelta(days=random.randint(0, 120), minutes=random.randint(0, 600)))
            plt.append((pid, tid, pos, fmt(added)))

# ---------------------------------------------------------------------- follows
follows = []
seen = set()
artist_ids = [a[0] for a in artists]
no_followers = [14, 31, 45]
fw = [artist_weight[a] if a not in no_followers else 0.0 for a in artist_ids]
for lid in listener_ids:
    for _ in range(random.choices([0, 1, 2, 3, 5, 8], weights=[2, 3, 3, 2, 2, 1])[0]):
        aid = random.choices(artist_ids, weights=fw)[0]
        if (lid, aid) in seen:
            continue
        seen.add((lid, aid))
        fa = datetime.combine(signup[lid], datetime.min.time()) + timedelta(days=random.randint(0, 300), hours=random.randint(7, 23), minutes=random.randint(0, 59))
        if fa.date() > END:
            fa = datetime(2025, 12, 28, 18, 0, 0)
        follows.append((lid, aid, fmt(fa)))
follows.sort(key=lambda f: (f[2], f[0], f[1]))

# ----------------------------------------------------------------------- output
COLS = {
    "artists": ["artist_id", "name", "country", "formed_year", "is_active"],
    "genres": ["genre_id", "name", "parent_genre_id"],
    "albums": ["album_id", "artist_id", "title", "release_date", "label"],
    "tracks": ["track_id", "album_id", "title", "duration_sec", "genre_id", "explicit", "track_no"],
    "listeners": ["listener_id", "name", "email", "country", "signup_date", "plan", "birth_year"],
    "plays": ["play_id", "listener_id", "track_id", "played_at", "seconds_played", "device", "skipped"],
    "playlists": ["playlist_id", "listener_id", "name", "created_at", "is_public"],
    "playlist_tracks": ["playlist_id", "track_id", "position", "added_at"],
    "follows": ["listener_id", "artist_id", "followed_at"],
}
DATA = {"artists": artists, "genres": genres, "albums": albums, "tracks": tracks, "listeners": listeners, "plays": plays,
        "playlists": playlists, "playlist_tracks": plt, "follows": follows}

sql = [SCHEMA.strip(), ""]
for table, rws in DATA.items():
    sql.append(f"-- {table}: {len(rws)} rows")
    sql.append(inserts(table, COLS[table], rws))
    sql.append("")
full_sql = "\n".join(sql)

(ROOT / "data" / "streambeat.sql").write_text(full_sql, encoding="utf-8")
db_path = ROOT / "data" / "streambeat.db"
if db_path.exists():
    db_path.unlink()
con = sqlite3.connect(db_path)
con.executescript(full_sql)
con.commit()
con.close()

js = ("// Auto-generated by data/build_music.py - do not edit by hand.\nwindow.SEED_SQL_MUSIC = " + json.dumps(full_sql, ensure_ascii=False) + ";\n"
      "window.MUSIC_TABLE_INFO = " + json.dumps(TABLE_INFO, ensure_ascii=False, indent=2) + ";\n")
(ROOT / "app" / "data-music.js").write_text(js, encoding="utf-8")

total = 0
for table, rws in DATA.items():
    total += len(rws)
    print(f"{table:16s} {len(rws):6d} rows")
print(f"{'total':16s} {total:6d} rows")
