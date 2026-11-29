-- Pip's religious-history dataset: places, the 21 councils the Catholic Church
-- counts as ecumenical, some documents they produced, and well-known Bible
-- translations. Facts are kept to dates and places that standard references
-- agree on; each table names its source in `sources`. Where a year is only
-- known roughly, `approx` is 1. Check the sources before using a fact in a video.

CREATE TABLE places (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,        -- the historical name
  modern_name TEXT NOT NULL,
  country TEXT NOT NULL      -- the country it is in today
);
CREATE TABLE councils (
  id INTEGER PRIMARY KEY,    -- its number in the Catholic count (1 = Nicaea I)
  name TEXT NOT NULL,
  start_year INTEGER NOT NULL,
  end_year INTEGER NOT NULL,
  place_id INTEGER NOT NULL REFERENCES places(id),
  recognized_by TEXT NOT NULL -- 'catholic and orthodox' or 'catholic'
);
CREATE TABLE texts (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,        -- creed, definition, constitution, decree
  year INTEGER NOT NULL,
  council_id INTEGER NOT NULL REFERENCES councils(id)
);
CREATE TABLE translations (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  language TEXT NOT NULL,
  year INTEGER NOT NULL,     -- year the whole Bible (or the named part) was completed or first printed
  approx INTEGER NOT NULL DEFAULT 0,
  translator TEXT            -- NULL when it was a committee or is unknown
);
CREATE TABLE sources (
  table_name TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL
);

INSERT INTO places VALUES
  (1, 'Nicaea', 'İznik', 'Turkey'),
  (2, 'Constantinople', 'Istanbul', 'Turkey'),
  (3, 'Ephesus', 'near Selçuk', 'Turkey'),
  (4, 'Chalcedon', 'Kadıköy, Istanbul', 'Turkey'),
  (5, 'Rome (Lateran)', 'Rome', 'Italy'),
  (6, 'Lyon', 'Lyon', 'France'),
  (7, 'Vienne', 'Vienne', 'France'),
  (8, 'Constance', 'Konstanz', 'Germany'),
  (9, 'Florence', 'Florence', 'Italy'),
  (10, 'Trent', 'Trento', 'Italy'),
  (11, 'Vatican', 'Vatican City', 'Vatican City'),
  (12, 'Jerusalem', 'Jerusalem', 'Israel/Palestine');

INSERT INTO councils VALUES
  (1, 'First Council of Nicaea', 325, 325, 1, 'catholic and orthodox'),
  (2, 'First Council of Constantinople', 381, 381, 2, 'catholic and orthodox'),
  (3, 'Council of Ephesus', 431, 431, 3, 'catholic and orthodox'),
  (4, 'Council of Chalcedon', 451, 451, 4, 'catholic and orthodox'),
  (5, 'Second Council of Constantinople', 553, 553, 2, 'catholic and orthodox'),
  (6, 'Third Council of Constantinople', 680, 681, 2, 'catholic and orthodox'),
  (7, 'Second Council of Nicaea', 787, 787, 1, 'catholic and orthodox'),
  (8, 'Fourth Council of Constantinople', 869, 870, 2, 'catholic'),
  (9, 'First Lateran Council', 1123, 1123, 5, 'catholic'),
  (10, 'Second Lateran Council', 1139, 1139, 5, 'catholic'),
  (11, 'Third Lateran Council', 1179, 1179, 5, 'catholic'),
  (12, 'Fourth Lateran Council', 1215, 1215, 5, 'catholic'),
  (13, 'First Council of Lyon', 1245, 1245, 6, 'catholic'),
  (14, 'Second Council of Lyon', 1274, 1274, 6, 'catholic'),
  (15, 'Council of Vienne', 1311, 1312, 7, 'catholic'),
  (16, 'Council of Constance', 1414, 1418, 8, 'catholic'),
  (17, 'Council of Basel-Ferrara-Florence', 1431, 1449, 9, 'catholic'),
  (18, 'Fifth Lateran Council', 1512, 1517, 5, 'catholic'),
  (19, 'Council of Trent', 1545, 1563, 10, 'catholic'),
  (20, 'First Vatican Council', 1869, 1870, 11, 'catholic'),
  (21, 'Second Vatican Council', 1962, 1965, 11, 'catholic');

INSERT INTO texts VALUES
  (1, 'Nicene Creed (original form)', 'creed', 325, 1),
  (2, 'Niceno-Constantinopolitan Creed', 'creed', 381, 2),
  (3, 'Chalcedonian Definition', 'definition', 451, 4),
  (4, 'Decree on Justification', 'decree', 1547, 19),
  (5, 'Dei Filius', 'constitution', 1870, 20),
  (6, 'Pastor aeternus', 'constitution', 1870, 20),
  (7, 'Sacrosanctum concilium', 'constitution', 1963, 21),
  (8, 'Lumen gentium', 'constitution', 1964, 21),
  (9, 'Dei verbum', 'constitution', 1965, 21),
  (10, 'Gaudium et spes', 'constitution', 1965, 21),
  (11, 'Unitatis redintegratio', 'decree', 1964, 21),
  (12, 'Nostra aetate', 'declaration', 1965, 21);

INSERT INTO translations VALUES
  (1, 'Vulgate', 'Latin', 405, 1, 'Jerome'),
  (2, 'Wycliffe''s Bible', 'English', 1382, 1, NULL),
  (3, 'Tyndale New Testament', 'English', 1526, 0, 'William Tyndale'),
  (4, 'Luther Bible', 'German', 1534, 0, 'Martin Luther'),
  (5, 'Geneva Bible', 'English', 1560, 0, NULL),
  (6, 'Reina Bible', 'Spanish', 1569, 0, 'Casiodoro de Reina'),
  (7, 'Douay-Rheims Bible', 'English', 1610, 0, NULL),
  (8, 'King James Version', 'English', 1611, 0, NULL),
  (9, 'Revised Standard Version', 'English', 1952, 0, NULL),
  (10, 'Jerusalem Bible', 'English', 1966, 0, NULL),
  (11, 'New American Bible', 'English', 1970, 0, NULL),
  (12, 'Nova Vulgata', 'Latin', 1979, 0, NULL);

INSERT INTO sources VALUES
  ('councils', 'Wikipedia: Catholic ecumenical councils', 'https://en.wikipedia.org/wiki/Catholic_ecumenical_councils'),
  ('councils', 'Wikipedia: Ecumenical council', 'https://en.wikipedia.org/wiki/Ecumenical_council'),
  ('texts', 'Wikipedia: Second Vatican Council', 'https://en.wikipedia.org/wiki/Second_Vatican_Council'),
  ('texts', 'Wikipedia: Nicene Creed', 'https://en.wikipedia.org/wiki/Nicene_Creed'),
  ('translations', 'Wikipedia: Bible translations into English', 'https://en.wikipedia.org/wiki/Bible_translations_into_English'),
  ('translations', 'Wikipedia: Vulgate', 'https://en.wikipedia.org/wiki/Vulgate'),
  ('places', 'Wikipedia: Ecumenical council (locations)', 'https://en.wikipedia.org/wiki/Ecumenical_council');
