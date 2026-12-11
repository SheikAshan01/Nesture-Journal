import asyncio, sys
from pathlib import Path
sys.path.insert(0, r"d:\demo2\services\ai_engine")
sys.path.insert(0, r"d:\demo2\scripts")
import httpx
import continuous_poller

async def main():
    async with httpx.AsyncClient(follow_redirects=True) as client:
        for q in [
            "Dindigul real estate",
            "Dindigul housing",
            "Kodaikanal property",
            "Palani highway road project",
            "Dindigul Tamil Nadu",
            "Arwal Bihar",
            "Arwal Bihar bridge road",
        ]:
            entries, _ = await continuous_poller.fetch_rss_search_with_fallback(
                client, q, country_iso2="IN", max_entries=10, sparse_threshold=5
            )
            print(f"\nQuery: {q} -> {len(entries)} entries")
            for e in entries[:5]:
                print(" ", e["provider"], "|", e["title"][:90], "|", e["real_url"][:70])

asyncio.run(main())
