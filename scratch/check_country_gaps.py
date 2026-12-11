import psycopg

conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
cur = conn.cursor()

cur.execute('SELECT count(*) FROM "GeoCountry" WHERE "isActive" = true')
print("Total active GeoCountries:", cur.fetchone()[0])

cur.execute('''
    SELECT count(DISTINCT c.id)
    FROM "GeoCountry" c
    WHERE c."isActive" = true
      AND EXISTS (
          SELECT 1 FROM "Article" a
          WHERE a."countryCode" = c.iso2 AND a."isDeleted" = false
      )
''')
print("GeoCountries with at least 1 Article:", cur.fetchone()[0])

cur.execute('''
    SELECT c.iso2, c.name, c.continent
    FROM "GeoCountry" c
    WHERE c."isActive" = true
      AND NOT EXISTS (
          SELECT 1 FROM "Article" a
          WHERE a."countryCode" = c.iso2 AND a."isDeleted" = false
      )
    ORDER BY c.continent, c.name
    LIMIT 30
''')
print("Sample countries without articles:")
for r in cur.fetchall():
    print(" ", r)

cur.execute('''
    SELECT count(DISTINCT d.id)
    FROM "GeoDistrict" d
    WHERE d."isActive" = true
      AND NOT EXISTS (
          SELECT 1 FROM "Article" a
          WHERE a."districtName" = d.name AND a."isDeleted" = false
      )
''')
print("Active GeoDistricts without any Article:", cur.fetchone()[0])

cur.close()
conn.close()
