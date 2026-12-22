import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { mentionsDistrict } from "@/lib/geo/story-coverage";
import { requireApiAuth } from "@/lib/security/api-helpers";

export const dynamic = "force-dynamic";
type Region = { code: string; name: string };
type Place = {
  id: string;
  area: string;
  name: string;
  kind: string;
  sub: string;
  alias: string;
};
const invalid = () =>
  NextResponse.json({ error: "Invalid location" }, { status: 400 });
const limit = 30;

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth({
    roles: ["SUPER_ADMIN", "EDITOR", "ADMIN"],
  });
  if (auth.errorResponse) return auth.errorResponse;
  const params = req.nextUrl.searchParams;
  const country = params.get("country") || "IN";
  const state = params.get("state") || "";
  const district = params.get("district") || "";
  const id = params.get("place") || "";
  const q = (params.get("q") || "").trim().slice(0, 80);
  const page = Number(params.get("page") || 0);
  if (!Number.isSafeInteger(page) || page < 0 || page > 200000)
    return invalid();
  try {
    const { DatabaseSync } = process.getBuiltinModule("node:sqlite")!;
    const db = new DatabaseSync(
      process.env.PLACE_DIRECTORY_PATH ||
        path.join(process.cwd(), "backups", "geo-world", "places.sqlite"),
      { readOnly: true },
    );
    try {
      const countries = db
        .prepare(
          "SELECT * FROM countries WHERE code NOT IN ('CS','AN') ORDER BY name",
        )
        .all() as Region[];
      const states = db
        .prepare(
          "SELECT code,name FROM states WHERE country=? ORDER BY name,code",
        )
        .all(country) as Region[];
      const districts = db
        .prepare("SELECT code,name FROM areas WHERE state=? ORDER BY name,code")
        .all(state) as Region[];
      const region = states.find((s) => s.code === state);
      const area = districts.find((d) => d.code === district);
      if (
        !countries.some((c) => c.code === country) ||
        (state && !region) ||
        (district && !area)
      )
        return invalid();
      const place = id
        ? (db
            .prepare("SELECT * FROM places WHERE id=? AND area=?")
            .get(id, district) as Place | undefined)
        : undefined;
      if (id && !place) return invalid();

      const search =
        "area=? AND (?='' OR instr(lower(name),lower(?)) OR instr(lower(alias),lower(?)) OR instr(lower(sub),lower(?)))";
      const args = [district, q, q, q, q];
      const total = Number(
        db
          .prepare("SELECT count(*) AS n FROM places WHERE " + search)
          .get(...args)?.n,
      );
      const places = db
        .prepare(
          "SELECT * FROM places WHERE " +
            search +
            " ORDER BY name COLLATE NOCASE,id LIMIT ? OFFSET ?",
        )
        .all(...args, limit, page * limit);
      // LGD codes are stable across spelling changes. Overseas legacy rows sometimes store a city as district.
      const india =
        area && country === "IN"
          ? await prisma.geoDistrict.findUnique({
              where: { lgdCode: area.code.split(".")[2] },
              select: {
                name: true,
                state: { select: { name: true } },
                aliases: true,
                majorCities: true,
              },
            })
          : null;
      const stateName = india?.state.name || region?.name;
      const districtName = india?.name || area?.name;
      const scope = [districtName, country !== "IN" && place?.name].filter(
        (v): v is string => !!v,
      );
      const rows =
        (region && !stateName) || (area && !scope.length)
          ? []
          : await prisma.article.findMany({
              where: {
                countryCode: country,
                isDeleted: false,
                relevanceStatus: "RELEVANT",
                OR: [
                  {
                    status: { in: ["DRAFT", "PENDING_APPROVAL", "SCHEDULED"] },
                  },
                  { status: "PUBLISHED", publicationDate: { lte: new Date() } },
                ],
                ...(stateName
                  ? { stateName: { equals: stateName, mode: "insensitive" } }
                  : {}),
                ...(scope.length
                  ? { districtName: { in: scope, mode: "insensitive" } }
                  : {}),
              },
              select: {
                id: true,
                title: true,
                status: true,
                originalSourceTitle: true,
                originalSourceContent: true,
                sourceUrl: true,
                districtName: true,
              },
              orderBy: { updatedDate: "desc" },
              ...(!area ? { take: 12 } : {}),
            });
      const aliases = [india?.aliases, india?.majorCities].flatMap((raw) => {
        try {
          const list = JSON.parse(raw || "[]");
          return Array.isArray(list)
            ? list.filter((x) => typeof x === "string")
            : [];
        } catch {
          return [];
        }
      });
      const stories = rows
        .filter((row) => {
          if (!area) return true;
          const text = [
            row.originalSourceTitle,
            row.originalSourceContent,
            row.sourceUrl?.split("?")[0],
          ].join(" ");
          if (
            !row.districtName ||
            !mentionsDistrict(text, stateName || "", row.districtName, aliases)
          )
            return false;
          if (!place) return true;
          const name = place.name.replace(
            /^Municipal (Council|Corporation) (of )?/i,
            "",
          );
          return (
            name.length >= 3 &&
            mentionsDistrict(text, stateName || "", name, [place.alias || ""])
          );
        })
        .slice(0, 12)
        .map(({ id, title, status }) => ({ id, title, status }));
      return NextResponse.json(
        { countries, states, districts, places, total, limit, stories },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    } finally {
      db.close();
    }
  } catch (err) {
    console.warn("SQLite place directory unavailable, falling back to PostgreSQL geo tables:", err);
    try {
      const [geoCountries, geoStates, geoDistricts, fallbackStories] = await Promise.all([
        prisma.geoCountry.findMany({
          orderBy: { name: "asc" },
          select: { iso2: true, name: true },
        }),
        country.toUpperCase() === "IN"
          ? prisma.geoState.findMany({
              orderBy: { name: "asc" },
              select: { id: true, name: true },
            })
          : Promise.resolve([]),
        country.toUpperCase() === "IN" && state
          ? prisma.geoDistrict.findMany({
              where: {
                OR: [{ stateId: state }, { state: { name: state } }],
              },
              orderBy: { name: "asc" },
              select: { id: true, name: true },
            })
          : Promise.resolve([]),
        prisma.article.findMany({
          where: {
            isDeleted: false,
            status: { not: "ARCHIVED" },
            ...(country ? { countryCode: country.toUpperCase() } : {}),
            ...(state ? { stateName: state } : {}),
            ...(district ? { districtName: district } : {}),
            ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
          },
          take: 12,
          orderBy: { publicationDate: "desc" },
          select: { id: true, title: true, status: true },
        }),
      ]);

      return NextResponse.json(
        {
          countries: geoCountries.map((c) => ({ code: c.iso2, name: c.name })),
          states: geoStates.map((s) => ({ code: s.id, name: s.name })),
          districts: geoDistricts.map((d) => ({ code: d.id, name: d.name })),
          places: [],
          total: 0,
          limit,
          stories: fallbackStories,
        },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    } catch (pgErr) {
      console.error("PostgreSQL geo fallback failed", pgErr);
      return NextResponse.json(
        { error: "Place directory unavailable." },
        { status: 503 },
      );
    }
  }
}
