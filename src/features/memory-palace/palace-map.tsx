// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import "leaflet/dist/leaflet.css";
import "maplibre-gl/dist/maplibre-gl.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";
import {
  mapConfig,
  roundGeo,
  type GeoPoint,
  type MapView,
} from "@/modules/memory-palace/map-route";

export interface PalaceMapProps {
  readonly initialView: MapView;
  readonly places: readonly { name: string; geo?: GeoPoint | undefined }[];
  readonly activeIndex: number;
  /** edit: tap the map to place the current station; study/recall: read only, follows the station. */
  readonly mode: "edit" | "study" | "recall";
  /** Bump `key` to fly somewhere new, for example a search result. */
  readonly focus?: { readonly lat: number; readonly lng: number; readonly key: number } | null;
  readonly onPlace?: (point: GeoPoint) => void;
  readonly onSelect?: (index: number) => void;
}

function addRasterTiles(L: typeof Leaflet, map: Leaflet.Map) {
  L.tileLayer(mapConfig.tileUrl, {
    maxZoom: mapConfig.maxZoom,
    attribution: mapConfig.tileAttribution,
    // The site sends no referrer by default; OSM's tile policy asks for one.
    referrerPolicy: "strict-origin-when-cross-origin",
  }).addTo(map);
}

function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * OpenFreeMap vector style via MapLibre; raster OSM tiles where WebGL is missing or the
 * style is switched off. Resolves true when it had to fall back.
 */
async function addBaseLayer(L: typeof Leaflet, map: Leaflet.Map): Promise<boolean> {
  if (mapConfig.styleUrl === "none") {
    addRasterTiles(L, map);
    return false;
  }
  if (!supportsWebGL()) {
    addRasterTiles(L, map);
    return true;
  }
  try {
    const { maplibreGL } = await import("@maplibre/maplibre-gl-leaflet");
    // MapLibre throws while adding the layer when the device has no WebGL.
    const layer = maplibreGL({ style: mapConfig.styleUrl });
    // Leaflet's attribution control reads this option; OpenFreeMap requires the credit.
    (layer.options as { attribution?: string }).attribution = mapConfig.styleAttribution;
    layer.addTo(map);
    return false;
  } catch {
    addRasterTiles(L, map);
    return true;
  }
}

export function PalaceMap({
  initialView,
  places,
  activeIndex,
  mode,
  focus,
  onPlace,
  onSelect,
}: PalaceMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const leafletRef = useRef<typeof Leaflet | null>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const layerRef = useRef<Leaflet.LayerGroup | null>(null);
  const fittedRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [rasterFallback, setRasterFallback] = useState(false);
  // Keep the latest callbacks and mode without rebuilding the map.
  const latest = useRef({ mode, onPlace, onSelect });
  useEffect(() => {
    latest.current = { mode, onPlace, onSelect };
  });
  const initial = useRef(initialView);

  useEffect(() => {
    let cancelled = false;
    void import("leaflet")
      .then((module) => {
        const L = (module as { default?: typeof Leaflet }).default ?? (module as typeof Leaflet);
        if (cancelled || !containerRef.current) return;
        const view = initial.current;
        const map = L.map(containerRef.current, { zoomControl: true }).setView(
          [view.lat, view.lng],
          view.zoom,
        );
        void addBaseLayer(L, map).then((fallback) => {
          if (!cancelled && fallback) setRasterFallback(true);
        });
        map.on("click", (event: Leaflet.LeafletMouseEvent) => {
          if (latest.current.mode !== "edit") return;
          latest.current.onPlace?.(roundGeo({ lat: event.latlng.lat, lng: event.latlng.lng }));
        });
        leafletRef.current = L;
        mapRef.current = map;
        layerRef.current = L.layerGroup().addTo(map);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      try {
        mapRef.current?.remove();
      } catch {
        // A half-started vector layer can fail to tear down; the page is leaving anyway.
      }
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // Redraw the route: a dashed line in station order plus numbered markers.
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!ready || !L || !map || !layer) return;
    layer.clearLayers();
    const points = places
      .map((place, index) => ({ place, index }))
      .filter((entry): entry is { place: typeof entry.place & { geo: GeoPoint }; index: number } =>
        Boolean(entry.place.geo),
      );
    if (points.length > 1) {
      L.polyline(
        points.map(({ place }) => [place.geo.lat, place.geo.lng] as [number, number]),
        { color: "#c4ff00", weight: 5, opacity: 0.9, dashArray: "8 10" },
      ).addTo(layer);
    }
    for (const { place, index } of points) {
      const active = index === activeIndex;
      const label = `第 ${index + 1} 站：${place.name || "未命名地点"}`;
      const marker = L.marker([place.geo.lat, place.geo.lng], {
        icon: L.divIcon({
          className: "palace-map-marker",
          html: `<span class="palace-marker"${active ? " data-active" : ""}>${index + 1}</span>`,
          iconSize: [44, 44],
          iconAnchor: [22, 22],
        }),
        title: label,
        alt: label,
        keyboard: mode === "edit",
        interactive: mode === "edit",
        zIndexOffset: active ? 1000 : 0,
        opacity: mode === "edit" || active ? 1 : 0.55,
      });
      marker.on("click", () => latest.current.onSelect?.(index));
      marker.addTo(layer);
    }
    if (mode !== "edit") {
      const current = places[activeIndex]?.geo;
      if (current) map.setView([current.lat, current.lng], Math.max(map.getZoom(), 17));
    } else if (!fittedRef.current && points.length > 0) {
      fittedRef.current = true;
      map.fitBounds(L.latLngBounds(points.map(({ place }) => [place.geo.lat, place.geo.lng])), {
        padding: [48, 48],
        maxZoom: 17,
      });
    }
  }, [ready, places, activeIndex, mode]);

  useEffect(() => {
    if (ready && focus) mapRef.current?.setView([focus.lat, focus.lng], 17);
  }, [ready, focus]);

  return (
    <figure className="palace-scene palace-street-map" data-mode={mode}>
      <div
        ref={containerRef}
        className="palace-map-frame"
        role="application"
        aria-label={
          mode === "edit" ? "街道地图：点一下地图，放置当前站点" : "街道地图：当前站点已亮起"
        }
      />
      {failed && <p>地图没有加载出来，请检查网络后重新打开。站点和内容不受影响。</p>}
      {rasterFallback && (
        <p className="palace-map-privacy">这台设备不支持矢量地图，已换成简单地图。</p>
      )}
      <figcaption>地图数据来自 OpenStreetMap 贡献者（ODbL）。本功能不会读取设备位置。</figcaption>
    </figure>
  );
}
