import psycopg

conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
cur = conn.cursor()

# 1. Move all auto-published articles (since 2026-11-30 11:00) back to DRAFT (Unpublished)
cur.execute('''
    UPDATE "Article"
    SET 
        status = 'DRAFT',
        "publicationDate" = NULL,
        "updatedDate" = NOW()
    WHERE status = 'PUBLISHED'
      AND "isDeleted" = false
      AND "publicationDate" >= '2026-11-30 11:00:00'
''')
reverted = cur.rowcount
print(f"Reverted {reverted} auto-published articles back to DRAFT (Unpublished queue)!")

# 2. Sync GeoDistrict scanStatus & discoveryOutcome for all districts that have articles (DRAFT or PUBLISHED)
cur.execute('''
    UPDATE "GeoDistrict" d
    SET 
        "scanStatus" = 'COVERED',
        "discoveryOutcome" = 'NEWS_FOUND',
        "lastScannedAt" = COALESCE(d."lastScannedAt", NOW()),
        "lastSuccessAt" = COALESCE(d."lastSuccessAt", NOW())
    WHERE d."isActive" = true
      AND EXISTS (
          SELECT 1 FROM "Article" a
          WHERE a."districtName" = d.name AND a."isDeleted" = false
      )
''')
synced_dists = cur.rowcount
print(f"Synced {synced_dists} active GeoDistrict records to COVERED / NEWS_FOUND!")

conn.commit()

cur.execute('SELECT status, count(*) FROM "Article" WHERE "isDeleted" = false GROUP BY status ORDER BY status')
print("Article Status Breakdown:", cur.fetchall())

cur.execute('SELECT "scanStatus", count(*) FROM "GeoDistrict" WHERE "isActive" = true GROUP BY "scanStatus"')
print("Active GeoDistrict scanStatus:", cur.fetchall())

cur.close()
conn.close()
