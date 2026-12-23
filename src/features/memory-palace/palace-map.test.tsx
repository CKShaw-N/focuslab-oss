// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { demoMapRoute } from "@/modules/memory-palace/map-route";

import { PalaceMap } from "./palace-map";

const places = demoMapRoute.places.map((place) => ({ name: place.name, geo: place.geo }));

describe("PalaceMap", () => {
  it("draws numbered stations and the route with OpenStreetMap tiles and attribution", async () => {
    const { container } = render(
      <PalaceMap initialView={demoMapRoute.view} places={places} activeIndex={1} mode="edit" />,
    );
    await waitFor(() => expect(container.querySelectorAll(".palace-map-marker")).toHaveLength(5));
    expect(
      screen.getByTitle("第 2 站：Vulcan Lane 路口").querySelector("[data-active]"),
    ).not.toBeNull();
    expect(
      container.querySelector("path.leaflet-interactive, .leaflet-overlay-pane svg"),
    ).not.toBeNull();
    expect(
      container.querySelector('img.leaflet-tile[src^="https://tile.openstreetmap.org/"]'),
    ).not.toBeNull();
    expect(container.querySelector(".leaflet-control-attribution")?.textContent).toContain(
      "OpenStreetMap",
    );
    expect(screen.getByRole("application", { name: /点一下地图/ })).toBeInTheDocument();
  });

  it("only lets stations be picked while editing", async () => {
    const onSelect = vi.fn();
    const { container } = render(
      <PalaceMap
        initialView={demoMapRoute.view}
        places={places}
        activeIndex={0}
        mode="recall"
        onSelect={onSelect}
      />,
    );
    await waitFor(() => expect(container.querySelectorAll(".palace-map-marker")).toHaveLength(5));
    expect(container.querySelector(".leaflet-marker-icon.leaflet-interactive")).toBeNull();
    expect(screen.getByText("本功能不会读取设备位置。", { exact: false })).toBeInTheDocument();
  });
});
