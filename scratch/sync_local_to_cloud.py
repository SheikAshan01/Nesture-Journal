import os
import psycopg

LOCAL_URL = "postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal"
CLOUD_URL = os.environ["CLOUD_DATABASE_URL"]

TABLES_IN_ORDER = [
    "Role",
    "Permission",
    "RolePermission",
    "User",
    "Author",
    "SiteSettings",
    "SEOSettings",
    "NavbarItem",
    "Category",
    "Subcategory",
    "Tag",
    "MarketData",
    "GeoCountry",
    "GeoState",
    "GeoDistrict",
    "ContentSource",
    "NewsSource",
    "Article",
]


def get_columns(cur, table: str) -> list[str]:
    cur.execute(
        """
        SELECT column_name
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = %s
        ORDER BY ordinal_position
        """,
        (table,),
    )
    return [r[0] for r in cur.fetchall()]


def main():
    with psycopg.connect(LOCAL_URL) as lconn, psycopg.connect(CLOUD_URL) as cconn:
        with lconn.cursor() as lcur, cconn.cursor() as ccur:
            for table in TABLES_IN_ORDER:
                lcols = get_columns(lcur, table)
                ccols = set(get_columns(ccur, table))
                cols = [c for c in lcols if c in ccols]
                if not cols:
                    continue

                quoted_cols = ", ".join(f'"{c}"' for c in cols)
                placeholders = ", ".join(["%s"] * len(cols))

                lcur.execute(f'SELECT {quoted_cols} FROM "{table}"')
                rows = lcur.fetchall()
                if not rows:
                    print(f"[EMPTY] {table}: 0 rows")
                    continue

                sql = f'''
                    INSERT INTO "{table}" ({quoted_cols})
                    VALUES ({placeholders})
                    ON CONFLICT DO NOTHING
                '''

                batch_size = 500
                for idx in range(0, len(rows), batch_size):
                    ccur.executemany(sql, rows[idx : idx + batch_size])
                cconn.commit()

                ccur.execute(f'SELECT count(*) FROM "{table}"')
                cloud_count = ccur.fetchone()[0]
                print(f"[SYNCED] {table}: local={len(rows)} -> cloud={cloud_count}", flush=True)


if __name__ == "__main__":
    main()
