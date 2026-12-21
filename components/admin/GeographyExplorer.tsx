"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Region = { code: string; name: string };
type Result = {
  countries: Region[];
  states: Region[];
  districts: Region[];
  places: {
    id: string;
    name: string;
    kind: string;
    sub: string;
    alias: string;
  }[];
  stories: { id: string; title: string; status: string }[];
  total: number;
  limit: number;
};
const initial = {
  country: "IN",
  state: "",
  district: "",
  place: "",
  q: "",
  page: 0,
};
const field =
  "mt-1 block w-full rounded-lg border border-slate-200 bg-white p-2 text-sm font-normal text-slate-800 disabled:bg-slate-50";

export default function GeographyExplorer() {
  const [filters, set] = useState(initial);
  const [result, display] = useState<Result>();
  const [error, fail] = useState("");
  const [busy, loading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      ...filters,
      page: String(filters.page),
    });
    loading(true);
    fail("");
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/geo/places?" + params, {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!controller.signal.aborted) display(data);
      } catch (e) {
        if (!controller.signal.aborted)
          fail(e instanceof Error ? e.message : "Could not load locations");
      } finally {
        if (!controller.signal.aborted) loading(false);
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters]);
  const select = (
    key: "country" | "state" | "district",
    label: string,
    items: Region[] = [],
  ) => (
    <label className="min-w-0 text-xs font-semibold text-slate-600">
      {label}
      <select
        className={field}
        disabled={!items.length || busy}
        value={filters[key]}
        onChange={(e) => {
          const value = e.target.value;
          set({
            ...initial,
            country: filters.country,
            state: key === "district" ? filters.state : "",
            [key]: value,
          });
        }}
      >
        {key !== "country" && (
          <option value="">
            All {key === "state" ? "regions" : "districts"}
          </option>
        )}
        {items.map((item) => (
          <option key={item.code} value={item.code}>
            {item.name || "Unspecified"} ({item.code})
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm">
      <h2 className="font-serif text-lg font-bold">Locations &amp; news</h2>
      <p className="mt-1 text-xs text-slate-500">
        Choose a district to browse places. Unspecified means the directory has
        no name for that level.
      </p>
      <div className="my-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {select("country", "Country or territory", result?.countries)}
        {select("state", "State, UT or region", result?.states)}
        {select("district", "District or equivalent", result?.districts)}
        <label className="text-xs font-semibold text-slate-600">
          Find a place
          <input
            type="search"
            className={field}
            placeholder="Name or subdistrict"
            disabled={!filters.district}
            value={filters.q}
            onChange={(e) =>
              set({ ...filters, q: e.target.value, page: 0, place: "" })
            }
          />
        </label>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : busy ? (
        <p role="status" className="text-sm">
          Loading locations…
        </p>
      ) : (
        result && (
          <>
            {filters.district && (
              <div className="mb-4 rounded-xl bg-slate-50 p-3">
                <div className="mb-2 flex flex-wrap items-center gap-3 text-xs font-semibold">
                  <span>{result.total.toLocaleString("en-IN")} places</span>
                  <button
                    onClick={() => set({ ...filters, place: "" })}
                    className="mr-auto text-emerald-700"
                  >
                    All district news
                  </button>
                  <button
                    disabled={!filters.page}
                    className="disabled:opacity-40"
                    onClick={() =>
                      set({ ...filters, place: "", page: filters.page - 1 })
                    }
                  >
                    Previous
                  </button>
                  <span>
                    {filters.page + 1} /{" "}
                    {Math.max(1, Math.ceil(result.total / result.limit))}
                  </span>
                  <button
                    disabled={(filters.page + 1) * result.limit >= result.total}
                    className="disabled:opacity-40"
                    onClick={() =>
                      set({ ...filters, place: "", page: filters.page + 1 })
                    }
                  >
                    Next
                  </button>
                </div>
                <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                  {result.places.map((p) => (
                    <button
                      key={p.id}
                      aria-pressed={filters.place === p.id}
                      onClick={() => set({ ...filters, place: p.id })}
                      className="rounded-lg border border-slate-200 bg-white p-2 text-left text-sm aria-pressed:border-emerald-600 aria-pressed:bg-emerald-50"
                    >
                      {p.name}
                      <span className="block text-xs text-slate-500">
                        {[p.kind, p.sub, p.id].filter(Boolean).join(" · ")}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <h3 className="text-sm font-bold">Latest matching stories</h3>
            {!result.stories.length && (
              <p className="py-2 text-sm text-slate-500">
                No matching stories for this location.
              </p>
            )}
            <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
              {result.stories.map((a) => (
                <Link
                  key={a.id}
                  className="flex items-baseline justify-between gap-4 py-2 text-sm hover:text-emerald-700"
                  href={`/admin/articles/${a.id}/edit`}
                >
                  {a.title}
                  <span className="text-[10px] font-semibold text-slate-500">
                    {a.status}
                  </span>
                </Link>
              ))}
            </div>
          </>
        )
      )}
      <p className="mt-3 text-xs text-slate-500">
        Location data from{" "}
        <a
          className="underline"
          href="https://ramseraph.github.io/opendata/lgd/"
        >
          India LGD
        </a>{" "}
        and{" "}
        <a className="underline" href="https://www.geonames.org/">
          GeoNames
        </a>{" "}
        (
        <a
          className="underline"
          href="https://creativecommons.org/licenses/by/4.0/"
        >
          CC BY 4.0
        </a>
        ). Directory entries do not imply news coverage.
      </p>
    </section>
  );
}
