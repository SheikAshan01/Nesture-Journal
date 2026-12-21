import { expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as sources } from "@/app/api/sources/route";
import { GET as monitor } from "@/app/api/ai-news/monitoring/route";
import { GET as summary } from "@/app/api/ai-news/coverage/route";
import db from "@/lib/db";
vi.mock("@/lib/security/api-helpers", () => ({
  requireApiAuth: async () => ({ user: { id: "unit" } }),
  safeServerError: (m: string) => {
    throw Error(m);
  },
}));
it.runIf(process.env.RUN_LOCAL_GEO_AUDIT === "1")(
  "checks the local directory and coverage handlers without writing",
  async () => {
    const req = (q: string) => new NextRequest("http://localhost/api/" + q);
    const before = await db.contentSource.count();
    const linked = await (await sources(req("sources?all=1"))).json();
    const tamil = await (
      await sources(req("sources?country=India&state=Tamil%20Nadu&district=Chennai"))
    ).json();
    expect(tamil.filteredTotal).toBeGreaterThan(0);
    expect(tamil.sources.every((r: { districtName: string }) => r.districtName === "Chennai")).toBe(true);
    expect(linked.sources.length).toBe(linked.regionCounts.all);
    expect(await db.contentSource.count()).toBe(before);
    const property = await (await sources(req("sources?region=property&limit=48"))).json();
    expect(property.totalSources).toBeGreaterThan(0);
    expect(property.sources.every((row: { sampleUrl: string }) => row.sampleUrl.startsWith("https://"))).toBe(
      true,
    );
    expect(new Set(property.sources.map((row: { domain: string }) => row.domain)).size).toBe(
      property.sources.length,
    );
    const multiple = await (await sources(req("sources?region=property&provider=multiple"))).json();
    const headlines = await (await sources(req("sources?region=property&provider=headlines"))).json();
    const leads = await (await sources(req("sources?region=property&provider=GDELT"))).json();
    expect(multiple.filteredTotal).toBe(property.multipleSources);
    expect(headlines.filteredTotal).toBe(property.headlineSources);
    expect(headlines.filteredTotal + leads.filteredTotal).toBe(property.totalSources);
    expect(multiple.sources.length).toBeGreaterThan(0);
    for (const row of multiple.sources) {
      expect(row.headlineCount).toBeGreaterThanOrEqual(2);
      expect(row.otherSamples[0].headline).toBeTruthy();
      expect(row.otherSamples[0].link).not.toBe(row.sampleUrl);
    }
    const live = await (await monitor(req("ai-news/monitoring"))).json();
    const coverage = await (await summary()).json();
    expect(live.coverage.configuredDistricts).toBe(
      live.districts.filter((d: { configured: boolean }) => d.configured).length,
    );
    console.log("Local geography and directory audit", live.coverage, { domains: property.totalSources });
    expect(live.coverage.totalDistricts).toBe(live.districts.length);
    expect(live.coverage.districtsNewsFound).toBe(
      live.districts.filter((d: { publishedCount: number }) => d.publishedCount > 0).length,
    );
    expect(coverage.india.districtsCovered).toBe(live.coverage.districtsNewsFound);
    expect(coverage.worldwide.overseasAreas).toBe(live.coverage.overseasAreas);
  },
  45000,
);
