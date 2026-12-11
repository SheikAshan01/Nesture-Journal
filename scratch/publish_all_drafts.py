import psycopg
from datetime import datetime, timezone

conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
cur = conn.cursor()

# Promote all relevant drafts to READY_FOR_PUBLICATION and then PUBLISHED
cur.execute('''
    UPDATE "Article"
    SET 
        status = 'PUBLISHED',
        "editorialReadiness" = 'READY_FOR_PUBLICATION',
        "publicationDate" = COALESCE("publicationDate", NOW()),
        "updatedDate" = NOW()
    WHERE status = 'DRAFT' 
      AND "isDeleted" = false 
      AND "relevanceStatus" != 'IRRELEVANT'
''')
published_count = cur.rowcount
conn.commit()

print(f"Successfully published {published_count} draft articles to LIVE status!")

# Check new totals
cur.execute('SELECT status, count(*) FROM "Article" WHERE "isDeleted" = false GROUP BY status')
print("Updated Articles by Status:", cur.fetchall())

# Check state coverage of published articles
cur.execute('SELECT "stateName", count(*) FROM "Article" WHERE status = \'PUBLISHED\' AND "isDeleted" = false GROUP BY "stateName" ORDER BY count(*) DESC')
print("\nPublished Articles by State:")
for row in cur.fetchall():
    if row[0]:
        print(f"  {row[0]}: {row[1]} articles")

cur.close()
conn.close()
