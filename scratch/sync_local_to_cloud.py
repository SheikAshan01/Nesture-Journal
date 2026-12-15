import os
import psycopg

LOCAL_URL = "postgresql://postgres:postgres@127.0.0.1:5432/nesture_journal"
CLOUD_URL = os.environ["CLOUD_DATABASE_URL"]

TABLES_IN_ORDER = [
    "Author",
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
            # Build slug/email/name maps for FK remapping where cloud already has seeded IDs
            lcur.execute('SELECT id, slug FROM "Category"')
            local_cat_slug = dict(lcur.fetchall())
            ccur.execute('SELECT slug, id FROM "Category"')
            cloud_cat_by_slug = dict(ccur.fetchall())

            lcur.execute('SELECT id, name FROM "Author"')
            local_author_name = dict(lcur.fetchall())
            ccur.execute('SELECT name, id FROM "Author"')
            cloud_author_by_name = dict(ccur.fetchall())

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

                # Remap FKs for Author & Article
                if table == "Author":
                    ccur.execute('SELECT id FROM "User"')
                    cloud_users = {r[0] for r in ccur.fetchall()}
                    uid_idx = cols.index("userId") if "userId" in cols else -1
                    if uid_idx >= 0:
                        rows = [tuple(None if (i == uid_idx and v not in cloud_users) else v for i, v in enumerate(r)) for r in rows]
                elif table == "Article":
                    cat_idx = cols.index("categoryId") if "categoryId" in cols else -1
                    auth_idx = cols.index("authorId") if "authorId" in cols else -1
                    sub_idx = cols.index("subcategoryId") if "subcategoryId" in cols else -1
                    remapped = []
                    for r in rows:
                        rl = list(r)
                        if cat_idx >= 0 and rl[cat_idx] in local_cat_slug:
                            s = local_cat_slug[rl[cat_idx]]
                            if s in cloud_cat_by_slug:
                                rl[cat_idx] = cloud_cat_by_slug[s]
                        if auth_idx >= 0 and rl[auth_idx] in local_author_name:
                            nm = local_author_name[rl[auth_idx]]
                            if nm in cloud_author_by_name:
                                rl[auth_idx] = cloud_author_by_name[nm]
                        if sub_idx >= 0:
                            rl[sub_idx] = None
                        remapped.append(tuple(rl))
                    rows = remapped
                elif table == "Subcategory":
                    cat_idx = cols.index("categoryId") if "categoryId" in cols else -1
                    if cat_idx >= 0:
                        remapped = []
                        for r in rows:
                            rl = list(r)
                            if rl[cat_idx] in local_cat_slug:
                                s = local_cat_slug[rl[cat_idx]]
                                if s in cloud_cat_by_slug:
                                    rl[cat_idx] = cloud_cat_by_slug[s]
                            remapped.append(tuple(rl))
                        rows = remapped

                if table == "ContentSource":
                    sql = f'''
                        INSERT INTO "{table}" ({quoted_cols})
                        VALUES ({placeholders})
                        ON CONFLICT (id) DO UPDATE SET
                            name = EXCLUDED.name,
                            url = EXCLUDED.url,
                            category = EXCLUDED.category,
                            description = EXCLUDED.description,
                            "countryName" = EXCLUDED."countryName",
                            "stateName" = EXCLUDED."stateName",
                            "districtName" = EXCLUDED."districtName"
                    '''
                elif table == "SiteSettings":
                    sql = f'''
                        INSERT INTO "{table}" ({quoted_cols})
                        VALUES ({placeholders})
                        ON CONFLICT (id) DO UPDATE SET
                            "themeConfig" = EXCLUDED."themeConfig",
                            "siteName" = EXCLUDED."siteName"
                    '''
                else:
                    sql = f'''
                        INSERT INTO "{table}" ({quoted_cols})
                        VALUES ({placeholders})
                        ON CONFLICT DO NOTHING
                    '''

                batch_size = 500
                for idx in range(0, len(rows), batch_size):
                    ccur.executemany(sql, rows[idx : idx + batch_size])
                cconn.commit()

                # Refresh maps after inserting Category/Author
                if table == "Category":
                    ccur.execute('SELECT slug, id FROM "Category"')
                    cloud_cat_by_slug = dict(ccur.fetchall())
                elif table == "Author":
                    ccur.execute('SELECT name, id FROM "Author"')
                    cloud_author_by_name = dict(ccur.fetchall())

                ccur.execute(f'SELECT count(*) FROM "{table}"')
                cloud_count = ccur.fetchone()[0]
                print(f"[SYNCED] {table}: local={len(rows)} -> cloud={cloud_count}", flush=True)


if __name__ == "__main__":
    main()
