// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/**
 * Street-map memory palaces: stations are points along real streets.
 *
 * The base map is OpenFreeMap (free, no key, commercial use allowed, no request limits,
 * but no uptime guarantee), drawn with MapLibre inside Leaflet. Devices without WebGL fall
 * back to OpenStreetMap's raster tiles. Place search uses OpenStreetMap's Nominatim, which
 * allows at most one request a second, no search-as-you-type and requires caching. Every
 * provider is a NEXT_PUBLIC_* setting, so it can be swapped without code changes.
 * The app never asks for the device's location: children search for or pan to a public
 * place and tap to drop stations.
 */
import { z } from "zod";

export interface GeoPoint {
  readonly lat: number;
  readonly lng: number;
}
export interface MapView extends GeoPoint {
  readonly zoom: number;
}

export const geoPointSchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
  })
  .strict();
export const mapViewSchema = geoPointSchema
  .extend({ zoom: z.number().int().min(2).max(19) })
  .strict();

const OSM_LINK =
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> 贡献者';
const DEFAULT_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const DEFAULT_STYLE_ATTRIBUTION = `<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a>，数据 &copy; ${OSM_LINK}`;
const DEFAULT_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const DEFAULT_TILE_ATTRIBUTION = `&copy; ${OSM_LINK}`;
const DEFAULT_GEOCODER_URL = "https://nominatim.openstreetmap.org/search";

export const mapConfig = {
  /** Vector style (MapLibre). Set NEXT_PUBLIC_MAP_STYLE_URL to "none" to use raster tiles only. */
  styleUrl: process.env.NEXT_PUBLIC_MAP_STYLE_URL || DEFAULT_STYLE_URL,
  styleAttribution: process.env.NEXT_PUBLIC_MAP_STYLE_ATTRIBUTION || DEFAULT_STYLE_ATTRIBUTION,
  /** Raster tiles: used when the vector style is off or the device has no WebGL. */
  tileUrl: process.env.NEXT_PUBLIC_MAP_TILE_URL || DEFAULT_TILE_URL,
  tileAttribution: process.env.NEXT_PUBLIC_MAP_ATTRIBUTION || DEFAULT_TILE_ATTRIBUTION,
  geocoderUrl: process.env.NEXT_PUBLIC_GEOCODER_URL || DEFAULT_GEOCODER_URL,
  maxZoom: 19,
} as const;

/** Six decimals is about 10 cm: plenty for a station, and keeps saved data small. */
export function roundGeo(point: GeoPoint): GeoPoint {
  return {
    lat: Math.round(point.lat * 1e6) / 1e6,
    lng: Math.round(point.lng * 1e6) / 1e6,
  };
}

export interface PlaceSearchResult extends GeoPoint {
  readonly name: string;
}

const searchResponseSchema = z.array(
  z.object({ lat: z.string(), lon: z.string(), display_name: z.string() }).loose(),
);

let lastSearchAt = 0;
/** Nominatim allows at most one request a second and no search-as-you-type. */
const SEARCH_INTERVAL_MS = 1100;
/** Nominatim requires results to be cached by the client; repeat searches never leave the device. */
const searchCache = new Map<string, PlaceSearchResult[]>();
const SEARCH_CACHE_LIMIT = 50;

export async function searchPlaces(
  query: string,
  fetchImpl: typeof fetch = fetch,
  now: () => number = Date.now,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((done) => setTimeout(done, ms)),
): Promise<PlaceSearchResult[]> {
  const text = query.trim().replace(/\s+/g, " ").slice(0, 120);
  if (!text) return [];
  const cacheKey = text.toLocaleLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;
  const gap = now() - lastSearchAt;
  if (gap < SEARCH_INTERVAL_MS) await wait(SEARCH_INTERVAL_MS - gap);
  lastSearchAt = now();
  const url = new URL(mapConfig.geocoderUrl);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "5");
  url.searchParams.set("accept-language", "zh-CN,en");
  url.searchParams.set("q", text);
  const response = await fetchImpl(url, {
    headers: { Accept: "application/json" },
    // The app sends no referrer by default; OSM asks to know which site is calling.
    referrerPolicy: "strict-origin-when-cross-origin",
  });
  if (!response.ok) throw new Error(`search failed: ${response.status}`);
  const results = searchResponseSchema
    .parse(await response.json())
    .map((entry) => ({
      name: entry.display_name.slice(0, 200),
      ...roundGeo({ lat: Number(entry.lat), lng: Number(entry.lon) }),
    }))
    .filter((entry) => Number.isFinite(entry.lat) && Number.isFinite(entry.lng));
  if (searchCache.size >= SEARCH_CACHE_LIMIT) {
    searchCache.delete(searchCache.keys().next().value!);
  }
  searchCache.set(cacheKey, results);
  return results;
}

/** Only for tests: forget the last search time and cached results. */
export function resetSearchThrottle() {
  lastSearchAt = 0;
  searchCache.clear();
}

/** Where a new street palace opens before the child searches: the demo street. */
export const DEFAULT_MAP_VIEW: MapView = { lat: -36.8495, lng: 174.7645, zoom: 16 };

export const MAP_ROUTE_TEMPLATE = ["起点", "第 2 站", "第 3 站", "第 4 站", "终点"] as const;

/** Fixed id so loading the street demo twice reuses the same palace. */
export const DEMO_MAP_PALACE_ID = "2b7e4f1c-9d3a-4c8e-b5f6-0a1d2e3f4a5b";

/**
 * Walking up Queen Street, Auckland, from the harbour: public landmarks only.
 * Coordinates looked up in OpenStreetMap (Nominatim) on 2026-12-21.
 */
export const demoMapRoute = {
  title: "示范：奥克兰皇后街上学用品",
  view: { lat: -36.8497, lng: 174.7645, zoom: 16 },
  places: [
    {
      name: "Te Komititanga 广场",
      geo: { lat: -36.843934, lng: 174.766982 },
      content: "铅笔",
      association: "广场中间立着一支比路灯还高的铅笔，鸽子排队站在笔尖上。",
    },
    {
      name: "Vulcan Lane 路口",
      geo: { lat: -36.8471, lng: 174.766 },
      content: "尺子",
      association: "小巷口横着一把巨大的尺子，路人要一格一格跳过去。",
    },
    {
      name: "The Civic 剧院",
      geo: { lat: -36.851091, lng: 174.763804 },
      content: "水壶",
      association: "剧院舞台上的主角是一个会唱歌的水壶，一唱就喷出水柱。",
    },
    {
      name: "奥克兰市政厅",
      geo: { lat: -36.852905, lng: 174.763239 },
      content: "雨伞",
      association: "市政厅的钟楼撑开了一把彩虹雨伞，挡住了整条街的雨。",
    },
    {
      name: "Myers Park 公园",
      geo: { lat: -36.855601, lng: 174.760843 },
      content: "书包",
      association: "公园草地上一个书包在荡秋千，越荡越高，课本都飞出来了。",
    },
  ],
} as const;
