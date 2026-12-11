import psycopg

conn = psycopg.connect('postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal')
cur = conn.cursor()
cur.execute('SELECT id, "runType", status, "startedAt", "newsDiscovered", "relevantSelected", "draftsGenerated" FROM "ScrapeRun" ORDER BY "startedAt" DESC LIMIT 3')
for row in cur.fetchall():
    print('Run:', row)

cur.execute('SELECT count(*) FROM "RawNewsItem"')
print('Total RawNewsItems:', cur.fetchone()[0])

cur.execute('SELECT count(*) FROM "Article" WHERE "isDeleted" = false')
print('Total Articles:', cur.fetchone()[0])

cur.execute('SELECT status, count(*) FROM "Article" WHERE "isDeleted" = false GROUP BY status')
print('Articles by status:', cur.fetchall())

cur.execute('SELECT "spentUsd", "reservedUsd" FROM "AIBudgetPeriod" WHERE "periodType" = \'DAILY\' AND "periodKey" = \'2026-11-30\'')
print('Daily Budget Period:', cur.fetchone())

cur.execute('SELECT sum("estimatedCostUsd"), sum("promptTokens"), sum("completionTokens"), sum("totalTokens") FROM "AIUsageLedger"')
print('Total Ledger Tokens & Cost:', cur.fetchone())

cur.close()
conn.close()
