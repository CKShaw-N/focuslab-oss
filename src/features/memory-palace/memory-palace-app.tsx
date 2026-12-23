// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Icon } from "@/components/ui";
import { FocusBar, SessionEnd, TrainingFold, TrainingPageHeader } from "@/components/training";
import { FocusSurface } from "@/features/training-focus/focus-surface";
import { useChildTrainingPermission } from "@/features/child-home/child-training-permission-context";
import { evaluateTrainingAccess } from "@/permissions";
import {
  createDemoMapPalace,
  createDemoPalace,
  exportPalaces,
  deletePalace,
  findPalaceProblem,
  loadPalaces,
  mergePalaces,
  PALACE_BACKUP_LIMIT,
  parsePalaceBackup,
  savePalace,
  savePalaceRecord,
  type Palace,
  type PalaceData,
  type PalaceRecord,
} from "@/modules/memory-palace/palace";
import {
  DEMO_PALACE_ID,
  findScene,
  palaceScenes,
  type SceneId,
} from "@/modules/memory-palace/scenes";
import {
  DEFAULT_MAP_VIEW,
  DEMO_MAP_PALACE_ID,
  MAP_ROUTE_TEMPLATE,
  searchPlaces,
  type GeoPoint,
  type PlaceSearchResult,
} from "@/modules/memory-palace/map-route";
import { PalaceMap } from "./palace-map";
import { PalaceScenePhoto } from "./palace-scene-photo";
import { PalaceTutorial } from "./palace-tutorial";
import { PalaceRouteIllustration } from "./palace-route-illustration";
import { PalaceTemplatePhoto } from "./palace-template-photo";
import { reportTrainingEvent } from "@/features/training-coach";

interface RouteTemplate {
  readonly title: string;
  readonly label: string;
  readonly places: readonly { name: string; anchor?: { x: number; y: number } }[];
  readonly sceneId?: SceneId;
  readonly map?: boolean;
}

const routeTemplates: readonly RouteTemplate[] = [
  ...[
    { title: "我的房间", places: ["门口", "书桌", "窗边"] },
    { title: "家的路线", places: ["玄关", "客厅沙发", "餐桌", "厨房", "卧室"] },
    { title: "校园路线", places: ["校门", "操场", "教室门", "课桌", "图书馆"] },
  ].map((template) => ({
    title: template.title,
    label: template.title,
    places: template.places.map((name) => ({ name })),
  })),
  {
    title: "街道路线",
    label: "街道路线（地图）",
    map: true,
    places: MAP_ROUTE_TEMPLATE.map((name) => ({ name })),
  },
  ...palaceScenes.map((scene) => ({
    title: `${scene.title}路线`,
    label: `${scene.title}（带照片）`,
    sceneId: scene.id,
    places: scene.anchors.map((anchor) => ({
      name: anchor.name,
      anchor: { x: anchor.x, y: anchor.y },
    })),
  })),
];

export function MemoryPalaceApp() {
  const policy = useChildTrainingPermission();
  const [data, setData] = useState<PalaceData | null>(null);
  const [draft, setDraft] = useState<Palace | null>(null);
  const [dirty, setDirty] = useState(false);
  const [search, setSearch] = useState("");
  const [placeIndex, setPlaceIndex] = useState(0);
  const [mode, setMode] = useState<"edit" | "study" | "recall" | "result">("edit");
  const [revealed, setRevealed] = useState(false);
  const [ratings, setRatings] = useState<boolean[]>([]);
  const [result, setResult] = useState<PalaceRecord | null>(null);
  const [saved, setSaved] = useState(false);
  const [started, setStarted] = useState(0);
  const [now, setNow] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState<PalaceData | null>(null);
  const [reading, setReading] = useState(false);
  const [templateIndex, setTemplateIndex] = useState(0);
  const alertRef = useRef<HTMLParagraphElement>(null);
  const active = mode === "study" || mode === "recall";
  const place = draft?.places[placeIndex];
  const scene = findScene(draft?.sceneId);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState<PlaceSearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [mapFocus, setMapFocus] = useState<{ lat: number; lng: number; key: number } | null>(null);
  const matchingPalaces =
    data?.palaces.filter((p) =>
      `${p.title}\n${p.places.map((entry) => entry.name).join("\n")}`
        .toLocaleLowerCase()
        .includes(search.trim().toLocaleLowerCase()),
    ) ?? [];
  useEffect(() => {
    let mounted = true;
    void Promise.resolve()
      .then(() => loadPalaces(localStorage))
      .then((value) => {
        if (mounted) setData(value);
      })
      .catch(() => {
        if (mounted) setError("无法读取宫殿数据，已保留原数据。请勿清除浏览器存储。");
      });
    return () => {
      mounted = false;
    };
  }, []);
  useEffect(() => {
    // The alert sits above a long editor, so bring it into view when it changes.
    if (error) alertRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [error]);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  useEffect(() => {
    if (!dirty && !active && !(mode === "result" && !saved)) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, active, mode, saved]);
  function allowed(time: number) {
    if (!policy) return true;
    const elapsed = active ? Math.max(0, (time - started) / 1000) : 0;
    const used =
      data?.records
        .filter((r) => new Date(r.completedAt).toDateString() === new Date(time).toDateString())
        .reduce((sum, r) => sum + r.seconds, 0) ?? 0;
    return (
      elapsed < policy.sessionMinutes * 60 &&
      evaluateTrainingAccess(policy, {
        moduleId: "memory-palace",
        nowMs: time,
        usedTodayMinutes: (used + elapsed) / 60,
      }).allowed
    );
  }
  const blocked = active && !allowed(now);
  const editorOpen = draft !== null;
  const closingEditor = useRef(false);

  function resetEditor() {
    setDraft(null);
    setDirty(false);
    setPlaceIndex(0);
    setMode("edit");
    setResult(null);
    setPending(null);
    setError("");
  }

  function closeEditor() {
    if (dirty && !window.confirm("修改还没保存，确定回到宫殿列表？没保存的部分会丢掉。")) return;
    resetEditor();
    window.scrollTo?.({ top: 0 });
    // Take back the history entry added when the editor opened.
    if (window.history.state?.palaceEditor) {
      closingEditor.current = true;
      window.history.back();
    }
  }

  // The editor is its own screen: opening it adds a history entry, so the
  // browser's back button returns to the palace list.
  useEffect(() => {
    if (!editorOpen) return undefined;
    if (!window.history.state?.palaceEditor) {
      window.history.pushState({ ...window.history.state, palaceEditor: true }, "");
    }
    window.scrollTo?.({ top: 0 });
    return undefined;
  }, [editorOpen]);

  useEffect(() => {
    const onPop = () => {
      if (closingEditor.current) {
        closingEditor.current = false;
        return;
      }
      if (!editorOpen) return;
      if (
        (dirty || active) &&
        !window.confirm("修改还没保存，确定回到宫殿列表？没保存的部分会丢掉。")
      ) {
        window.history.pushState({ ...window.history.state, palaceEditor: true }, "");
        return;
      }
      resetEditor();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [editorOpen, dirty, active]);

  function choose(value: Palace) {
    if (dirty && !window.confirm("放弃当前未保存的编辑？")) return false;
    setDraft(structuredClone(value));
    setPlaceIndex(0);
    setDirty(false);
    setPending(null);
    setError("");
    setNotice("");
    return true;
  }
  function changePlace(field: "name" | "content" | "association", value: string) {
    if (!draft) return;
    setDraft({
      ...draft,
      places: draft.places.map((p, i) => (i === placeIndex ? { ...p, [field]: value } : p)),
    });
    setDirty(true);
  }
  function changeAnchor(anchor: { x: number; y: number } | undefined, name?: string) {
    if (!draft) return;
    setDraft({
      ...draft,
      places: draft.places.map((p, i) => {
        if (i !== placeIndex) return p;
        const next = { ...p, name: name ?? p.name };
        if (anchor) next.anchor = anchor;
        else delete next.anchor;
        return next;
      }),
    });
    setDirty(true);
  }
  function changeGeo(point: GeoPoint | undefined) {
    if (!draft) return;
    setDraft({
      ...draft,
      places: draft.places.map((p, i) => {
        if (i !== placeIndex) return p;
        const next = { ...p };
        if (point) next.geo = point;
        else delete next.geo;
        return next;
      }),
    });
    setDirty(true);
  }
  function changeScene(value: string) {
    if (!draft) return;
    const next: Palace = {
      ...draft,
      // Positions belong to one photo or map, so switching background clears them.
      places: draft.places.map(({ name, content, association }) => ({
        name,
        content,
        association,
      })),
    };
    delete next.sceneId;
    delete next.map;
    const chosen = findScene(value);
    if (chosen) next.sceneId = chosen.id;
    else if (value === "map") next.map = { ...DEFAULT_MAP_VIEW };
    setDraft(next);
    setSearchResults(null);
    setDirty(true);
  }
  async function runSearch() {
    if (!draft?.map || searching || !searchText.trim()) return;
    setSearching(true);
    try {
      setSearchResults(await searchPlaces(searchText));
    } catch {
      setSearchResults(null);
      setError("地图搜索暂时不可用，可以直接拖动和缩放地图找到地方。当前编辑仍保留。");
    } finally {
      setSearching(false);
    }
  }
  function loadDemo(kind: "room" | "map" = "room") {
    if (!data) return;
    const demoId = kind === "map" ? DEMO_MAP_PALACE_ID : DEMO_PALACE_ID;
    try {
      const existing = data.palaces.find((p) => p.id === demoId);
      let demo = existing;
      if (!demo) {
        const next = savePalace(
          localStorage,
          kind === "map" ? createDemoMapPalace() : createDemoPalace(),
        );
        setData(next);
        demo = next.palaces.find((p) => p.id === demoId)!;
      }
      if (!choose(demo)) return;
      setNotice(
        existing
          ? "已打开示范宫殿。点“开始记忆”，按顺序走一遍。"
          : "示范宫殿已保存。点“开始记忆”，按顺序走一遍。",
      );
    } catch {
      setError("示范宫殿载入失败，可能是存储空间不足或宫殿已达 30 个上限。原数据未改变。");
    }
  }
  function persist() {
    if (!draft) return;
    const problem = findPalaceProblem(draft);
    if (problem) {
      if (problem.placeIndex !== undefined) setPlaceIndex(problem.placeIndex);
      setError(`还不能保存：${problem.message}当前编辑仍保留。`);
      return;
    }
    try {
      const next = savePalace(localStorage, draft);
      setData(next);
      setDraft(next.palaces.find((p) => p.id === draft.id)!);
      setDirty(false);
      setError("");
      setNotice("宫殿已保存");
    } catch {
      setError(
        "保存失败，请填写标题和每个地点的名称、记忆内容，或检查数据冲突与空间。当前编辑仍保留。",
      );
    }
  }
  function start() {
    if (!draft || dirty) return;
    if (!allowed(Date.now())) {
      setError("当前不允许训练，请检查家长时段与时长设置。");
      return;
    }
    setPlaceIndex(0);
    setStarted(Date.now());
    setNow(Date.now());
    setMode("study");
    reportTrainingEvent({ moduleId: "memory-palace", type: "round-start" });
    setRatings([]);
    setResult(null);
    setSaved(false);
    setRevealed(false);
    setError("");
  }
  function rate(recalled: boolean) {
    if (!draft || !revealed || !allowed(Date.now())) return;
    const next = [...ratings, recalled];
    setRatings(next);
    reportTrainingEvent({
      moduleId: "memory-palace",
      type: "answer",
      correct: recalled,
      waitsForChild: false,
    });
    setRevealed(false);
    if (placeIndex + 1 < draft.places.length) setPlaceIndex(placeIndex + 1);
    else {
      const finished: PalaceRecord = {
        id: crypto.randomUUID(),
        palaceId: draft.id,
        title: draft.title,
        completedAt: new Date().toISOString(),
        seconds: Math.min(86400, Math.max(0, Math.floor((Date.now() - started) / 1000))),
        recalled: next,
      };
      setResult(finished);
      setMode("result");
      reportTrainingEvent({ moduleId: "memory-palace", type: "round-end" });
      // Save straight away so a finished round is never lost to a forgotten button.
      saveRecord(finished);
    }
  }
  function saveRecord(record: PalaceRecord) {
    try {
      setData(savePalaceRecord(localStorage, record));
      setSaved(true);
      setNotice("本轮自评记录已自动保存");
      setError("");
    } catch {
      setSaved(false);
      setError("自动保存失败，本轮结果仍保留。请点“重试保存”，或复制下方结果备份。");
    }
  }
  return (
    <section className="palace-app training-page" aria-labelledby="palace-title">
      <TrainingPageHeader
        description="选择熟悉的地点，把要记的内容和地点联系起来。结果由你自己评，不是 AI 评分。"
        eyebrow="二维地点路线 · 联想与回忆"
        icon="castle-turret"
        onBack={(event) => {
          if (
            (dirty || active || (mode === "result" && !saved)) &&
            !window.confirm("离开会丢失未保存的编辑或本轮结果。确认返回学习首页？")
          )
            event.preventDefault();
        }}
        hidden={Boolean(draft)}
        title="记忆宫殿"
        {...(draft ? {} : { titleId: "palace-title" })}
      />
      {draft ? (
        <h1 className="sr-only" id="palace-title">
          记忆宫殿
        </h1>
      ) : null}
      {error && (
        <p role="alert" ref={alertRef}>
          {error}
        </p>
      )}
      <p role="status">{notice}</p>
      <div className="palace-home">
        <div className="palace-home__main">
          {mode === "edit" && data && !draft && (
            <>
              <div className="palace-toolbar">
                <label className="training-search palace-toolbar__search">
                  <span className="sr-only">搜索宫殿或地点</span>
                  <Icon name="magnifying-glass" />
                  <input
                    className="input"
                    type="search"
                    maxLength={80}
                    placeholder="搜索宫殿或地点…"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </label>
                <Button
                  variant="secondary"
                  className="palace-toolbar__export"
                  disabled={dirty || reading}
                  onClick={() => {
                    try {
                      const raw = exportPalaces(loadPalaces(localStorage));
                      const url = URL.createObjectURL(
                        new Blob([raw], { type: "application/json" }),
                      );
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "focuslab-memory-palace.json";
                      a.click();
                      setTimeout(() => URL.revokeObjectURL(url), 1000);
                      setNotice("已发起备份下载，请确认保存文件。");
                    } catch {
                      setError("备份失败，请保留当前数据并重试。");
                    }
                  }}
                >
                  <Icon name="download-simple" />
                  导出宫殿备份
                </Button>
              </div>
              {search.trim() && (
                <p className="palace-muted">
                  找到 {matchingPalaces.length} 个宫殿；搜索不会改变当前编辑。
                </p>
              )}
              <PalaceTutorial
                disabled={reading}
                onTryDemo={() => loadDemo("room")}
                onTryMapDemo={() => loadDemo("map")}
              />
              <section className="palace-template" aria-label="宫殿路线模板">
                <h2 className="palace-section-title">选一条路线开始</h2>
                <div className="palace-template__card">
                  <div className="palace-template__body">
                    <h3>
                      {routeTemplates[templateIndex]!.title} ·{" "}
                      {routeTemplates[templateIndex]!.places.length} 个地点
                    </h3>
                    <p>
                      从熟悉的路线开始，地点名称可以改。填好每站要记的内容并保存，就能开始训练。
                    </p>
                    <div className="palace-template__actions">
                      <Button
                        size="lg"
                        onClick={() => {
                          const template = routeTemplates[templateIndex]!;
                          const value: Palace = {
                            id: crypto.randomUUID(),
                            revision: 0,
                            title: template.title,
                            ...(template.sceneId ? { sceneId: template.sceneId } : {}),
                            ...(template.map ? { map: { ...DEFAULT_MAP_VIEW } } : {}),
                            places: template.places.map((entry) => ({
                              name: entry.name,
                              content: "",
                              association: "",
                              ...(entry.anchor ? { anchor: { ...entry.anchor } } : {}),
                            })),
                          };
                          if (choose(value)) setDirty(true);
                        }}
                      >
                        <Icon name="plus" />
                        新建宫殿
                      </Button>
                    </div>
                  </div>
                  <div className="palace-template__art">
                    {routeTemplates[templateIndex]!.sceneId ? (
                      <PalaceTemplatePhoto sceneId={routeTemplates[templateIndex]!.sceneId!} />
                    ) : (
                      <PalaceRouteIllustration
                        places={routeTemplates[templateIndex]!.places.map((entry) => entry.name)}
                      />
                    )}
                  </div>
                </div>
                <div className="palace-template-picker" role="radiogroup" aria-label="换一条路线">
                  {routeTemplates.map((template, index) => (
                    <label
                      className="palace-template-option"
                      data-selected={index === templateIndex ? "true" : undefined}
                      key={template.label}
                    >
                      <input
                        type="radio"
                        name="palace-template"
                        checked={index === templateIndex}
                        onChange={() => setTemplateIndex(index)}
                      />
                      <span className="palace-template-option__icon" aria-hidden="true">
                        <Icon name={template.sceneId ? "image" : "map-trifold"} />
                      </span>
                      <span className="palace-template-option__text">
                        <strong>{template.label}</strong>
                        <span>{template.places.length} 个地点</span>
                      </span>
                    </label>
                  ))}
                </div>
              </section>
              <section className="palace-saved" aria-label="已保存的宫殿">
                <div className="palace-saved__head">
                  <h2 className="palace-section-title">我的宫殿</h2>
                  {data.palaces.length > 0 ? (
                    <span className="palace-muted">已保存 {data.palaces.length} 个</span>
                  ) : null}
                </div>
                {matchingPalaces.length > 0 ? (
                  <ul className="palace-saved__cards">
                    {matchingPalaces.map((p) => {
                      const last = data.records.findLast((record) => record.palaceId === p.id);
                      return (
                        <li key={p.id}>
                          <button type="button" disabled={dirty} onClick={() => choose(p)}>
                            <strong>{p.title}</strong>
                            <span>
                              {p.places.length} 个地点 ·{" "}
                              {last
                                ? `上次训练 ${new Date(last.completedAt).toLocaleDateString()}`
                                : "还没训练"}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="palace-empty-line">
                    {data.palaces.length > 0
                      ? "没有找到符合的宫殿。"
                      : "还没有宫殿。选一条路线，点“新建宫殿”就能开始。"}
                  </p>
                )}
              </section>
            </>
          )}
          {draft && (
            <>
              <div className="palace-editor-bar">
                <Button variant="secondary" disabled={active} onClick={closeEditor}>
                  <Icon name="arrow-left" />
                  返回宫殿列表
                </Button>
                <span className="palace-editor-bar__state">
                  {dirty ? "修改还没保存" : draft.revision ? "已保存" : "还没保存"}
                </span>
              </div>
              <h2 className="palace-editor-title">
                {mode === "edit" ? (draft.revision ? "编辑宫殿" : "新建宫殿") : draft.title}
              </h2>
              <ol className="palace-map" aria-label="地点路线">
                {draft.places.map((p, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      disabled={mode !== "edit"}
                      aria-current={i === placeIndex ? "step" : undefined}
                      onClick={() => setPlaceIndex(i)}
                    >
                      <span className="palace-pixel" aria-hidden="true">
                        {i + 1}
                      </span>
                      <span>{p.name || "未命名地点"}</span>
                      <small>{i + 1 < draft.places.length ? "下一站 →" : "终点"}</small>
                    </button>
                  </li>
                ))}
              </ol>
              {mode === "edit" && place && (
                <div className="palace-panel">
                  <label>
                    宫殿名称
                    <input
                      maxLength={80}
                      value={draft.title}
                      onChange={(e) => {
                        setDraft({ ...draft, title: e.target.value });
                        setDirty(true);
                      }}
                    />
                  </label>
                  <label>
                    房间照片或街道地图
                    <select
                      value={draft.map ? "map" : (draft.sceneId ?? "")}
                      onChange={(e) => changeScene(e.target.value)}
                    >
                      <option value="">不用图片</option>
                      {palaceScenes.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.title}（照片）
                        </option>
                      ))}
                      <option value="map">街道地图</option>
                    </select>
                  </label>
                  {draft.map && (
                    <>
                      <p className="palace-map-privacy">
                        选一条熟悉的街道，比如上学路上的学校、公园、图书馆、商店。请不要搜索或标出自己家的地址。搜索的文字会发给
                        OpenStreetMap；本功能不会读取设备位置。
                      </p>
                      <form
                        className="palace-map-search"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void runSearch();
                        }}
                      >
                        <label>
                          搜索公共地点
                          <input
                            type="search"
                            maxLength={120}
                            value={searchText}
                            placeholder="例如：奥克兰市政厅、人民公园"
                            onChange={(e) => setSearchText(e.target.value)}
                          />
                        </label>
                        <Button type="submit" disabled={searching || !searchText.trim()}>
                          {searching ? "搜索中…" : "搜索"}
                        </Button>
                      </form>
                      {searchResults && (
                        <div className="palace-anchor-picks" role="group" aria-label="搜索结果">
                          {searchResults.length === 0 && (
                            <p>没有找到，换个说法试试，或直接拖动地图。</p>
                          )}
                          {searchResults.map((result) => (
                            <Button
                              key={`${result.lat},${result.lng}`}
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setMapFocus({ lat: result.lat, lng: result.lng, key: Date.now() });
                                setDraft({
                                  ...draft,
                                  map: { lat: result.lat, lng: result.lng, zoom: 17 },
                                });
                                setDirty(true);
                                setSearchResults(null);
                              }}
                            >
                              {result.name}
                            </Button>
                          ))}
                          <p className="palace-map-privacy">
                            搜索结果来自 OpenStreetMap（Nominatim），数据 &copy; OpenStreetMap
                            贡献者。
                          </p>
                        </div>
                      )}
                      <p>在地图上点一下，把第 {placeIndex + 1} 站放在那里；点数字可切换站点。</p>
                      <PalaceMap
                        initialView={draft.map}
                        places={draft.places}
                        activeIndex={placeIndex}
                        mode="edit"
                        focus={mapFocus}
                        onPlace={(point) => changeGeo(point)}
                        onSelect={setPlaceIndex}
                      />
                      <div className="inline-actions">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={!place.geo}
                          onClick={() => changeGeo(undefined)}
                        >
                          清除本站在地图上的位置
                        </Button>
                      </div>
                    </>
                  )}
                  {scene && (
                    <>
                      <p>
                        点一下照片，把第 {placeIndex + 1}{" "}
                        站放在那里；或直接选照片里的物品。点圆圈可切换站点。
                      </p>
                      <PalaceScenePhoto
                        scene={scene}
                        places={draft.places}
                        activeIndex={placeIndex}
                        mode="edit"
                        onPlace={(anchor) => changeAnchor(anchor)}
                        onSelect={setPlaceIndex}
                      />
                      <div className="palace-anchor-picks" role="group" aria-label="照片里的物品">
                        {scene.anchors.map((anchor) => (
                          <Button
                            key={anchor.name}
                            size="sm"
                            variant={place.name === anchor.name ? "primary" : "secondary"}
                            onClick={() => changeAnchor({ x: anchor.x, y: anchor.y }, anchor.name)}
                          >
                            {anchor.name}
                          </Button>
                        ))}
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={!place.anchor}
                          onClick={() => changeAnchor(undefined)}
                        >
                          清除本站定位
                        </Button>
                      </div>
                    </>
                  )}
                  <h3>地点 {placeIndex + 1}</h3>
                  <label>
                    地点名称
                    <input
                      maxLength={60}
                      value={place.name}
                      onChange={(e) => changePlace("name", e.target.value)}
                    />
                  </label>
                  <label>
                    记忆内容
                    <textarea
                      maxLength={1000}
                      value={place.content}
                      onChange={(e) => changePlace("content", e.target.value)}
                    />
                  </label>
                  <label>
                    联想画面（可选）
                    <textarea
                      maxLength={1000}
                      value={place.association}
                      onChange={(e) => changePlace("association", e.target.value)}
                      placeholder="例如：门口站着一只抱着苹果的大象"
                    />
                  </label>
                  <div className="inline-actions palace-place-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={draft.places.length >= 12}
                      onClick={() => {
                        setDraft({
                          ...draft,
                          places: [
                            ...draft.places,
                            { name: "新地点", content: "", association: "" },
                          ],
                        });
                        setPlaceIndex(draft.places.length);
                        setDirty(true);
                      }}
                    >
                      添加地点
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={placeIndex === 0}
                      onClick={() => {
                        const places = [...draft.places];
                        [places[placeIndex - 1], places[placeIndex]] = [
                          places[placeIndex]!,
                          places[placeIndex - 1]!,
                        ];
                        setDraft({ ...draft, places });
                        setPlaceIndex(placeIndex - 1);
                        setDirty(true);
                      }}
                    >
                      地点前移
                    </Button>
                    <Button
                      variant="quiet"
                      size="sm"
                      disabled={draft.places.length <= 2}
                      onClick={() => {
                        if (!window.confirm("移除当前地点及其中的内容？保存前不会改变已存宫殿。"))
                          return;
                        setDraft({
                          ...draft,
                          places: draft.places.filter((_, i) => i !== placeIndex),
                        });
                        setPlaceIndex(0);
                        setDirty(true);
                      }}
                    >
                      移除地点
                    </Button>
                  </div>
                  <div className="inline-actions palace-editor-actions">
                    <Button onClick={persist}>保存宫殿</Button>
                    <Button
                      variant="quiet"
                      disabled={!dirty}
                      onClick={() => {
                        if (!window.confirm("放弃当前未保存的编辑？已保存内容不会删除。")) return;
                        try {
                          const latest = loadPalaces(localStorage);
                          setData(latest);
                          setDraft(latest.palaces.find((p) => p.id === draft.id) ?? null);
                          setDirty(false);
                          setPlaceIndex(0);
                          setPending(null);
                          setError("");
                          setNotice("已放弃未保存的编辑，并重新读取已保存内容。");
                        } catch {
                          setError("无法读取已保存内容，当前编辑仍保留。请先复制编辑备份。");
                        }
                      }}
                    >
                      放弃未保存编辑
                    </Button>
                    <Button disabled={dirty || !draft.revision} onClick={start}>
                      开始记忆
                    </Button>
                    <Button
                      className="palace-editor-actions__delete"
                      variant="quiet"
                      disabled={dirty || !draft.revision || reading}
                      onClick={() => {
                        if (
                          !window.confirm(
                            `永久删除“${draft.title}”？历史自评记录保留。此操作没有回收站，建议先导出宫殿备份。`,
                          )
                        )
                          return;
                        try {
                          setData(deletePalace(localStorage, draft));
                          setDraft(null);
                          setPlaceIndex(0);
                          setPending(null);
                          setError("");
                          setNotice("宫殿已删除，历史自评记录已保留。可从备份重新导入宫殿。");
                        } catch {
                          setError(
                            "删除失败：宫殿可能在其他页面发生变化，或存储不可用。原数据未覆盖，请保留编辑并重新加载后确认。",
                          );
                        }
                      }}
                    >
                      删除当前宫殿
                    </Button>
                  </div>
                  <p>{dirty ? "有未保存的编辑，请先保存再训练。" : "已保存，可以开始训练。"}</p>
                  <details>
                    <summary>复制当前编辑备份</summary>
                    <textarea
                      aria-label="当前宫殿编辑 JSON"
                      readOnly
                      value={JSON.stringify(draft, null, 2)}
                    />
                  </details>
                </div>
              )}
              {active && place && (
                <FocusSurface className="palace-focus" label="记忆宫殿专注训练">
                  <FocusBar
                    summary={
                      <>
                        <span className="focus-bar__key">
                          第{" "}
                          <strong>
                            {placeIndex + 1}/{draft.places.length}
                          </strong>{" "}
                          站
                        </span>
                        <span>{mode === "study" ? "先记住" : "再回忆"}</span>
                      </>
                    }
                    title={draft.title || "记忆宫殿"}
                  >
                    <Button
                      variant="secondary"
                      onClick={() => {
                        if (window.confirm("结束本轮？未完成的自评不会保存。")) setMode("edit");
                      }}
                    >
                      结束本轮
                    </Button>
                  </FocusBar>
                  {blocked && (
                    <p className="language-focus__alert" role="alert">
                      已达到训练时限或离开允许时段，请休息。本轮未计入成绩。
                    </p>
                  )}
                  <div className="palace-panel focus-surface__stage" data-stage={mode}>
                    {scene && (
                      <PalaceScenePhoto
                        scene={scene}
                        places={draft.places}
                        activeIndex={placeIndex}
                        mode={mode}
                      />
                    )}
                    {draft.map && (
                      <PalaceMap
                        initialView={
                          place.geo
                            ? { ...place.geo, zoom: Math.max(draft.map.zoom, 17) }
                            : draft.map
                        }
                        places={draft.places}
                        activeIndex={placeIndex}
                        mode={mode}
                      />
                    )}
                    <h3>{place.name}</h3>
                    {mode === "study" || revealed ? (
                      <>
                        <p className="palace-text">{place.content}</p>
                        <p className="palace-text">{place.association}</p>
                      </>
                    ) : (
                      <p>
                        {draft.map && place.geo
                          ? "看看地图上亮起的位置：这里放了什么？先在心里回答，再揭晓。"
                          : scene && place.anchor
                            ? "看看照片上亮起的位置：这里放了什么？先在心里回答，再揭晓。"
                            : "闭上眼回想：这个地点放了什么？先在心里回答，再揭晓。"}
                      </p>
                    )}
                    {mode === "study" ? (
                      <Button
                        disabled={blocked}
                        onClick={() => {
                          if (!allowed(Date.now())) return;
                          if (placeIndex + 1 < draft.places.length) setPlaceIndex(placeIndex + 1);
                          else {
                            setPlaceIndex(0);
                            setMode("recall");
                          }
                        }}
                      >
                        {placeIndex + 1 < draft.places.length ? "下一地点" : "开始回忆"}
                      </Button>
                    ) : !revealed ? (
                      <Button
                        disabled={blocked}
                        onClick={() => {
                          if (allowed(Date.now())) setRevealed(true);
                        }}
                      >
                        揭晓内容
                      </Button>
                    ) : (
                      <div className="inline-actions">
                        <Button disabled={blocked} onClick={() => rate(true)}>
                          我记住了
                        </Button>
                        <Button variant="secondary" disabled={blocked} onClick={() => rate(false)}>
                          还需巩固
                        </Button>
                      </div>
                    )}
                  </div>
                </FocusSurface>
              )}
              {mode === "result" && result && (
                <SessionEnd
                  againDisabled={!saved}
                  details={
                    <div className="palace-result-details">
                      <ul>
                        {draft.places.map((p, i) => (
                          <li key={i}>
                            {p.name}：{ratings[i] ? "记住了" : "还需巩固"}
                          </li>
                        ))}
                      </ul>
                      <details>
                        <summary>复制本轮结果</summary>
                        <textarea
                          readOnly
                          aria-label="宫殿自评结果 JSON"
                          value={JSON.stringify(result, null, 2)}
                        />
                      </details>
                    </div>
                  }
                  extraAction={
                    <>
                      {!saved && (
                        <Button size="sm" variant="quiet" onClick={() => saveRecord(result)}>
                          重试保存
                        </Button>
                      )}
                      <Button
                        disabled={!saved}
                        size="sm"
                        variant="quiet"
                        onClick={() => {
                          setMode("edit");
                          setPlaceIndex(0);
                        }}
                      >
                        返回路线
                      </Button>
                    </>
                  }
                  highlight={
                    <>
                      <span>
                        自评记住 {ratings.filter(Boolean).length}/{ratings.length} 个地点
                      </span>
                      {ratings.every(Boolean) ? "，一个不落！" : "，再走一遍会记得更牢。"}
                    </>
                  }
                  onAgain={start}
                  titleId="palace-result-title"
                />
              )}
            </>
          )}
        </div>
        {mode === "edit" && data && !draft && (
          <aside className="palace-side" aria-label="记录与备份">
            <TrainingFold
              className="palace-records"
              hint={data.records.length ? `${data.records.length} 次` : "还没有"}
              icon="clipboard-text"
              title="最近自评记录"
            >
              {data.records.length ? (
                <ul className="palace-timeline">
                  {data.records
                    .slice(-10)
                    .reverse()
                    .map((r) => (
                      <li key={r.id}>
                        <strong>{r.title}</strong>
                        <span>
                          记住 {r.recalled.filter(Boolean).length}/{r.recalled.length} ·{" "}
                          {new Date(r.completedAt).toLocaleString()}
                        </span>
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="training-card__lead">
                  完成一次路线回忆后，自评结果会自动保存在这里。
                </p>
              )}
            </TrainingFold>
            <TrainingFold
              className="palace-backup"
              hint="导入、导出"
              icon="hard-drives"
              open={Boolean(pending)}
              title="备份与数据安全"
            >
              <label className="palace-dropzone">
                <span className="palace-dropzone__title">导入宫殿备份</span>
                <Icon name="upload-simple" size="lg" />
                <span>
                  <span className="palace-dropzone__link">选择文件</span>{" "}
                  或把备份文件拖到这里（.json）
                </span>
                <input
                  className="palace-dropzone__input"
                  type="file"
                  accept=".json,application/json"
                  disabled={dirty || reading}
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    setPending(null);
                    if (!file) return;
                    setReading(true);
                    try {
                      if (file.size > PALACE_BACKUP_LIMIT) throw new Error("size");
                      setPending(parsePalaceBackup(await file.text()));
                      setError("");
                    } catch {
                      setError("备份无效或超过 8MB，未修改原数据。");
                    } finally {
                      setReading(false);
                    }
                  }}
                />
              </label>
              {pending && (
                <div className="palace-pending">
                  <p>
                    备份含 {pending.palaces.length} 个宫殿、{pending.records.length}{" "}
                    条记录。同编号保留本地版本。
                  </p>
                  <Button
                    onClick={() => {
                      try {
                        setData(mergePalaces(localStorage, pending));
                        setPending(null);
                        setNotice("备份已合并，原有同编号数据未覆盖。");
                      } catch {
                        setError("合并失败，可能已超过容量或数据异常；未覆盖原数据。");
                      }
                    }}
                  >
                    确认合并备份
                  </Button>
                  <Button variant="ghost" onClick={() => setPending(null)}>
                    取消导入
                  </Button>
                </div>
              )}
              <p className="palace-warning">
                <Icon name="warning-circle" />
                所有数据都保存在当前浏览器里，清理浏览器数据会丢失，请定期导出备份。
              </p>
            </TrainingFold>
          </aside>
        )}
      </div>
    </section>
  );
}
