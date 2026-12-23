// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it, vi } from "vitest";

import { createDemoMapPalace, palaceSchema } from "./palace";
import { demoMapRoute, resetSearchThrottle, roundGeo, searchPlaces } from "./map-route";

function jsonResponse(body: unknown, ok = true) {
  return { ok, status: ok ? 200 : 503, json: async () => body } as Response;
}

describe("street-map memory palace", () => {
  beforeEach(() => resetSearchThrottle());

  it("builds a valid demo route on public landmarks in walking order", () => {
    const demo = createDemoMapPalace();
    expect(demo.map).toEqual(demoMapRoute.view);
    expect(demo.places).toHaveLength(5);
    expect(demo.places.every((place) => place.geo)).toBe(true);
    // Walking up Queen Street from the harbour heads south.
    const lats = demo.places.map((place) => place.geo!.lat);
    expect([...lats].sort((a, b) => b - a)).toEqual(lats);
  });

  it("keeps a palace to one background and rejects impossible coordinates", () => {
    const demo = createDemoMapPalace();
    expect(palaceSchema.safeParse({ ...demo, sceneId: "kitchen" }).success).toBe(false);
    const broken = { ...demo.places[0]!, geo: { lat: 120, lng: 0 } };
    expect(palaceSchema.safeParse({ ...demo, places: [broken, demo.places[1]] }).success).toBe(
      false,
    );
    expect(palaceSchema.safeParse({ ...demo, map: { lat: 0, lng: 0, zoom: 40 } }).success).toBe(
      false,
    );
  });

  it("rounds stations to about ten centimetres", () => {
    expect(roundGeo({ lat: -36.123456789, lng: 174.987654321 })).toEqual({
      lat: -36.123457,
      lng: 174.987654,
    });
  });

  it("searches OpenStreetMap once per submit and returns named points", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse([
        { lat: "-36.8529053", lon: "174.7632385", display_name: "Auckland Town Hall", osm_id: 1 },
      ]),
    );
    const results = await searchPlaces("  奥克兰市政厅 ", fetchImpl as unknown as typeof fetch);
    expect(results).toEqual([{ name: "Auckland Town Hall", lat: -36.852905, lng: 174.763239 }]);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.origin).toBe("https://nominatim.openstreetmap.org");
    expect(url.searchParams.get("q")).toBe("奥克兰市政厅");
    expect(url.searchParams.get("format")).toBe("jsonv2");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(init.referrerPolicy).toBe("strict-origin-when-cross-origin");
    expect(await searchPlaces("   ", fetchImpl as unknown as typeof fetch)).toEqual([]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("answers a repeated search from the cache without asking OpenStreetMap again", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse([{ lat: "-36.85", lon: "174.76", display_name: "Aotea Square" }]),
    );
    const wait = vi.fn(async () => {});
    const first = await searchPlaces(
      "Aotea Square",
      fetchImpl as unknown as typeof fetch,
      Date.now,
      wait,
    );
    const again = await searchPlaces(
      " aotea   square ",
      fetchImpl as unknown as typeof fetch,
      Date.now,
      wait,
    );
    expect(again).toBe(first);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
  });

  it("waits so searches never go faster than one a second", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse([]));
    let clock = 10_000;
    const wait = vi.fn(async (ms: number) => {
      clock += ms;
    });
    await searchPlaces("a", fetchImpl as unknown as typeof fetch, () => clock, wait);
    clock += 200;
    await searchPlaces("b", fetchImpl as unknown as typeof fetch, () => clock, wait);
    expect(wait).toHaveBeenCalledTimes(1);
    expect(wait.mock.calls[0]![0]).toBe(900);
  });

  it("reports a failed search instead of returning nothing", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({}, false));
    await expect(searchPlaces("park", fetchImpl as unknown as typeof fetch)).rejects.toThrow(
      "search failed",
    );
  });
});
