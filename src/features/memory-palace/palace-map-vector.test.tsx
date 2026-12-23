// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { demoMapRoute } from "@/modules/memory-palace/map-route";

import { PalaceMap } from "./palace-map";

const maplibreGL = vi.hoisted(() => vi.fn());
vi.mock("@maplibre/maplibre-gl-leaflet", async () => {
  const L = (await import("leaflet")).default;
  maplibreGL.mockImplementation(() => L.layerGroup());
  return { maplibreGL };
});

describe("PalaceMap base map", () => {
  afterEach(() => vi.restoreAllMocks());

  it("uses the free OpenFreeMap vector style with its required credit when WebGL works", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      {} as unknown as RenderingContext,
    );
    const places = demoMapRoute.places.map((place) => ({ name: place.name, geo: place.geo }));
    const { container } = render(
      <PalaceMap initialView={demoMapRoute.view} places={places} activeIndex={0} mode="study" />,
    );
    await waitFor(() =>
      expect(maplibreGL).toHaveBeenCalledWith({
        style: "https://tiles.openfreemap.org/styles/liberty",
      }),
    );
    await waitFor(() =>
      expect(container.querySelector(".leaflet-control-attribution")?.textContent).toMatch(
        /OpenFreeMap.*OpenMapTiles.*OpenStreetMap/,
      ),
    );
    expect(container.querySelector("img.leaflet-tile")).toBeNull();
  });
});
