import { propertyDirectory } from "@/lib/property-publishers";
import {
  directory,
  domain,
  sourceKey,
  invalidPublisher,
} from "@/lib/source-directory";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiAuth, safeServerError } from "@/lib/security/api-helpers";
import { validateExternalHttpUrl } from "@/lib/security/ssrf";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { logAuditEvent } from "@/lib/auth/audit";
import { getClientIp } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const CreateSourceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  url: z.string().trim().min(8).max(2048),
  category: z.string().trim().max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  countryName: z.string().trim().max(120).nullable().optional(),
  stateName: z.string().trim().max(120).nullable().optional(),
  districtName: z.string().trim().max(120).nullable().optional(),
});

const PORTAL_NAMES = [
  "Magicbricks News",
  "Housing.com News",
  "99acres News",
  "PropTiger News",
  "Realty+",
  "Square Yards Insights",
  "NoBroker Times",
  "CommonFloor",
  "RoofandFloor (The Hindu)",
  "MakaanIQ",
  "PropertyFinder UAE",
  "Rightmove UK",
  "Zillow Research",
  "Redfin News",
];

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth({
      roles: ["SUPER_ADMIN", "EDITOR", "ADMIN"],
    });
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const returnAll = searchParams.get("all") === "1";
    const page = Math.max(
      1,
      parseInt(searchParams.get("page") || "1", 10) || 1,
    );
    const limit = Math.min(
      200,
      Math.max(1, parseInt(searchParams.get("limit") || "48", 10) || 48),
    );
    const q = (
      searchParams.get("q") ||
      searchParams.get("search") ||
      ""
    ).trim();
    const region = (searchParams.get("region") || "all").trim();
    const country = (searchParams.get("country") || "").trim();
    const state = (searchParams.get("state") || "").trim();
    const district = (searchParams.get("district") || "").trim();

    if (region === "property")
      return NextResponse.json(
        await propertyDirectory(
          page,
          limit,
          q,
          searchParams.get("language") ?? country,
          searchParams.get("edition") ?? "",
          searchParams.get("provider") ?? "",
        ),
        { headers: { "Cache-Control": "private, no-store" } },
      );
    const [records, links, districts, countries] = await Promise.all([
      prisma.contentSource.findMany(),
      prisma.article.findMany({
        where: {
          isDeleted: false,
          status: { not: "ARCHIVED" },
          sourceUrl: { not: null },
        },
        select: {
          sourceUrl: true,
          countryCode: true,
          stateName: true,
          districtName: true,
        },
      }),
      prisma.geoDistrict.findMany({
        select: { name: true, state: { select: { name: true } } },
        where: { isActive: true, state: { isActive: true } },
      }),
      prisma.geoCountry.findMany({
        where: { isActive: true },
        select: { iso2: true, name: true },
      }),
    ]);
    const countryNames = new Map(countries.map((c) => [c.iso2, c.name]));
    const india = new Map<string, Set<string>>();
    for (const d of districts) {
      if (!india.has(d.state.name)) india.set(d.state.name, new Set());
      india.get(d.state.name)!.add(d.name);
    }
    // Source geography describes linked article tags, never a guessed publisher address.
    type Place = {
      countryName: string;
      stateName: string | null;
      districtName: string | null;
    };
    const locations = new Map<string, Place[]>();
    for (const a of links) {
      const countryName = countryNames.get(a.countryCode || "");
      if (!countryName) continue;
      const stateName =
        a.countryCode === "IN" && a.stateName && india.has(a.stateName)
          ? a.stateName
          : null;
      const districtName =
        stateName && a.districtName && india.get(stateName)?.has(a.districtName)
          ? a.districtName
          : null;
      const host = domain(a.sourceUrl);
      if (!locations.has(host)) locations.set(host, []);
      locations.get(host)!.push({ countryName, stateName, districtName });
    }
    const eq = (val: string | null, filter: string) =>
      !filter || val?.toLowerCase() === filter.toLowerCase();
    const placeMatches = (a: Place) =>
      eq(a.countryName, country) &&
      eq(a.stateName, state) &&
      eq(a.districtName, district);
    const sources = directory(records, links).sources.map((r) => {
      const places = locations.get(domain(r.url)) || [];
      if (!r.articleCount) return { ...r, region: null };
      const place = places.find(placeMatches);
      const indiaTags = places.filter((p) => p.countryName === "India");
      const region = indiaTags.length
        ? indiaTags.some((p) => p.stateName)
          ? "india-regional"
          : "india-national"
        : places.length
          ? "global"
          : "unknown";
      const uniqueValue = (field: keyof Place) =>
        new Set(places.map((p) => p[field])).size === 1
          ? places[0][field]
          : null;
      const countryName =
        country || state || district
          ? place?.countryName || null
          : uniqueValue("countryName") ||
            (places.length ? "Multiple countries" : null);
      const stateName =
        state || district ? place?.stateName || null : uniqueValue("stateName");
      const districtName = district
        ? place?.districtName || null
        : uniqueValue("districtName");
      return { ...r, region, countryName, stateName, districtName };
    });
    const classify = (r: (typeof sources)[number]) => {
      if (
        PORTAL_NAMES.includes(r.name) ||
        r.category?.startsWith("Property Portal")
      )
        return "portals";
      return r.region || "unknown";
    };
    const linked = sources.filter((r) => r.articleCount > 0);
    const pending = sources.filter((r) => !r.articleCount);
    const base = region === "pending" ? pending : linked;
    const regionCounts: Record<string, number> = {
      all: linked.length,
      pending: pending.length,
    };
    for (const r of linked) {
      const k = classify(r);
      regionCounts[k] = (regionCounts[k] || 0) + 1;
    }
    const matches = base.filter(
      (r) =>
        (region === "pending" || region === "all" || classify(r) === region) &&
        eq(r.countryName, country) &&
        eq(r.stateName, state) &&
        eq(r.districtName, district) &&
        (!q ||
          [
            r.name,
            r.url,
            r.category,
            r.description,
            r.countryName,
            r.stateName,
            r.districtName,
          ].some((v) => v?.toLowerCase().includes(q.toLowerCase()))),
    );
    const unique = (values: (string | null)[]) =>
      [...new Set(values.filter((x): x is string => !!x))].sort();
    const tags =
      region === "pending"
        ? pending
        : linked.flatMap((r) => locations.get(domain(r.url)) || []);
    const byCountry = tags.filter((r) => eq(r.countryName, country));
    const totalPages = returnAll
      ? 1
      : Math.max(1, Math.ceil(matches.length / limit));
    const safePage = Math.min(page, totalPages);
    return NextResponse.json({
      sources: returnAll
        ? matches
        : matches.slice((safePage - 1) * limit, safePage * limit),
      totalSources: base.length,
      filteredTotal: matches.length,
      totalDistricts: districts.length,
      enabledSources: base.filter((r) => r.isEnabled).length,
      page: safePage,
      limit: returnAll ? matches.length : limit,
      totalPages,
      regionCounts,
      geoFacets: {
        countries: unique(tags.map((r) => r.countryName)),
        states: unique(byCountry.map((r) => r.stateName)),
        districts: unique(
          byCountry
            .filter((r) => eq(r.stateName, state))
            .map((r) => r.districtName),
        ),
      },
    });
  } catch (error) {
    console.error("Error fetching sources:", error);
    return safeServerError("Failed to fetch content sources.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireApiAuth({ permission: "settings:manage" });
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json().catch(() => null);
    const parsed = CreateSourceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid source name and URL are required." },
        { status: 400 },
      );
    }

    const urlCheck = validateExternalHttpUrl(parsed.data.url);
    if (!urlCheck.valid) {
      return NextResponse.json(
        { error: `Invalid source URL: ${urlCheck.reason}` },
        { status: 400 },
      );
    }

    const name = sanitizePlainText(parsed.data.name, 120);
    const url = urlCheck.url!;
    const reason = invalidPublisher(name, url);
    if (reason) return NextResponse.json({ error: reason }, { status: 400 });
    const { countryName, stateName, districtName } = parsed.data;
    if ((stateName && !countryName) || (districtName && !stateName))
      return NextResponse.json(
        { error: "Select the parent location first." },
        { status: 400 },
      );
    if (countryName) {
      const country = await prisma.geoCountry.findFirst({
        where: {
          isActive: true,
          name: { equals: countryName, mode: "insensitive" },
        },
      });
      if (!country)
        return NextResponse.json(
          { error: "Country is not in the registry." },
          { status: 400 },
        );
      parsed.data.countryName = country.name;
      if (country.iso2 === "IN" && stateName) {
        const state = await prisma.geoState.findFirst({
          where: {
            isActive: true,
            name: { equals: stateName, mode: "insensitive" },
          },
          include: { districts: { where: { isActive: true } } },
        });
        const district = state?.districts.find(
          (d) => d.name.toLowerCase() === districtName?.toLowerCase(),
        );
        if (!state || (districtName && !district))
          return NextResponse.json(
            { error: "Invalid Indian state or district pairing." },
            { status: 400 },
          );
        parsed.data.stateName = state.name;
        parsed.data.districtName = district?.name;
      }
    }
    const source = await prisma.$transaction(
      async (tx) => {
        const existing = await tx.contentSource.findMany({
          select: { url: true, name: true },
        });
        if (
          existing.some(
            (r) =>
              domain(r.url) === domain(url) ||
              sourceKey(r.name) === sourceKey(name),
          )
        )
          return null;
        return tx.contentSource.create({
          data: {
            name,
            url,
            sourceType: "NEWS_PORTAL",
            category: sanitizePlainText(
              parsed.data.category || "Publisher",
              120,
            ),
            description: parsed.data.description
              ? sanitizePlainText(parsed.data.description, 500)
              : null,
            countryName: parsed.data.countryName
              ? sanitizePlainText(parsed.data.countryName, 120)
              : null,
            stateName: parsed.data.stateName
              ? sanitizePlainText(parsed.data.stateName, 120)
              : null,
            districtName: parsed.data.districtName
              ? sanitizePlainText(parsed.data.districtName, 120)
              : null,
            isEnabled: true,
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
    if (!source)
      return NextResponse.json(
        { error: "Source name or domain already exists." },
        { status: 409 },
      );

    await logAuditEvent({
      userId: auth.user.id,
      action: "SOURCE_CREATE",
      entityType: "ContentSource",
      entityId: source.id,
      details: { name: source.name, url: source.url },
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ success: true, source }, { status: 201 });
  } catch (error) {
    console.error("Error adding content source:", error);
    return safeServerError("Failed to create content source.");
  }
}
