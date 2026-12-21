import prisma from "@/lib/db";

const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
function names(raw: string | null): string[] {
  try {
    const a = JSON.parse(raw || "[]");
    return Array.isArray(a) ? a.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

// Require independent text evidence. Generated location prefixes cannot support themselves.
export function mentionsDistrict(
  text: string,
  state: string,
  district: string,
  aliases: string[],
) {
  const haystack = " " + normalize(text) + " ";
  const has = (word: string) => haystack.includes(" " + normalize(word) + " ");
  if (district === "Mon")
    return has("Mon district") || (has("Nagaland") && has("Mon"));
  if (
    /^(north|south|east|west|central|new)( (east|west|north|south))?$/i.test(
      district,
    )
  ) {
    return has(district + " " + state) || has(state + " " + district);
  }
  return (
    has(district) || aliases.some((a) => normalize(a).length >= 4 && has(a))
  );
}

export async function storyCoverage(params = new URLSearchParams()) {
  const [states, stories, countries] = await Promise.all([
    prisma.geoState.findMany({
      where: { isActive: true, regionType: { in: ["STATE", "UT"] } },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        stateCode: true,
        regionType: true,
        districts: {
          where: { isActive: true },
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            lgdCode: true,
            aliases: true,
            majorCities: true,
            lastScannedAt: true,
            lastSuccessAt: true,
            scanStatus: true,
            lastError: true,
            consecutiveFailures: true,
            _count: {
              select: {
                queries: { where: { isActive: true } },
                sourceMappings: {
                  where: { scope: "DISTRICT", source: { isEnabled: true } },
                },
              },
            },
          },
        },
      },
    }),
    prisma.article.findMany({
      where: {
        isDeleted: false,
        status: "PUBLISHED",
        relevanceStatus: "RELEVANT",
        countryCode: "IN",
        districtName: { not: null },
        stateName: { not: null },
        OR: [
          { publicationDate: null },
          { publicationDate: { lte: new Date() } },
        ],
      },
      select: {
        stateName: true,
        districtName: true,
        originalSourceTitle: true,
        originalSourceContent: true,
        sourceUrl: true,
      },
    }),
    prisma.geoCountry.findMany({
      where: { isActive: true },
      select: { iso2: true },
    }),
  ]);
  const evidence = new Map<string, string[]>();
  for (const a of stories) {
    const key = normalize(a.stateName!) + "/" + normalize(a.districtName!);
    const texts = evidence.get(key) || [];
    texts.push(
      [a.originalSourceTitle, a.originalSourceContent, a.sourceUrl].join(" "),
    );
    evidence.set(key, texts);
  }
  const rows = states.flatMap((s) =>
    s.districts.map((d) => {
      const texts =
        evidence.get(normalize(s.name) + "/" + normalize(d.name)) || [];
      const aliases = [...names(d.aliases), ...names(d.majorCities)];
      const count = texts.filter((t) =>
        mentionsDistrict(t, s.name, d.name, aliases),
      ).length;
      const { aliases: _a, majorCities: _m, _count, ...rest } = d;
      return {
        ...rest,
        stateName: s.name,
        stateCode: s.stateCode,
        collectionStatus: d.scanStatus,
        scanStatus: count ? "NEWS_FOUND" : "NO_NEWS_FOUND",
        sourceCount: _count.sourceMappings,
        configured: _count.queries > 0 && _count.sourceMappings > 0,
        successfulDiscoveryCount: count,
        publishedCount: count,
      };
    }),
  );
  const covered = rows.filter((d) => d.publishedCount > 0).length;
  const stateCoverage = states.map((s) => {
    const totalDistricts = s.districts.length;
    const newsFoundDistricts = rows.filter(
      (d) => d.stateCode === s.stateCode && d.publishedCount > 0,
    ).length;
    return {
      id: s.id,
      stateName: s.name,
      stateCode: s.stateCode,
      regionType: s.regionType,
      totalDistricts,
      newsFoundDistricts,
      coveragePct: totalDistricts
        ? (100 * newsFoundDistricts) / totalDistricts
        : 0,
    };
  });
  return {
    coverage: {
      totalStates: states.filter((s) => s.regionType === "STATE").length,
      totalUts: states.filter((s) => s.regionType === "UT").length,
      totalDistricts: rows.length,
      configuredDistricts: rows.filter((d) => d.configured).length,
      districtsNewsFound: covered,
      districtsCovered: covered,
      districtsNoNews: rows.length - covered,
      districtsFailed: rows.filter((d) =>
        ["FAILED", "RETRY_SCHEDULED", "SOURCE_UNAVAILABLE"].includes(
          d.collectionStatus,
        ),
      ).length,
      overseasAreas: new Set(
        countries
          .map((c) => c.iso2.trim().toUpperCase())
          .filter((c) => /^[A-Z]{2}$/.test(c) && !["IN", "ZZ"].includes(c)),
      ).size,
    },
    stateCoverage,
    districts: rows.filter(
      (d) =>
        normalize(d.stateName).includes(normalize(params.get("state") || "")) &&
        normalize(d.name).includes(normalize(params.get("district") || "")),
    ),
  };
}
