import psycopg

conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
cur = conn.cursor()

cur.execute('SELECT "isActive", count(*) FROM "GeoDistrict" GROUP BY "isActive"')
print('GeoDistrict isActive breakdown:', cur.fetchall())

cur.execute('''
    SELECT d.name, s.name, d."isActive"
    FROM "GeoDistrict" d
    JOIN "GeoState" s ON d."stateId" = s.id
    WHERE NOT EXISTS (
        SELECT 1 FROM "Article" a
        WHERE a."districtName" = d.name AND a.status = 'PUBLISHED' AND a."isDeleted" = false
    )
''')
rem = cur.fetchall()
print(f'Remaining {len(rem)} GeoDistrict rows without exact match:')
for r in rem:
    print('  Missing:', r)

cur.close()
conn.close()
