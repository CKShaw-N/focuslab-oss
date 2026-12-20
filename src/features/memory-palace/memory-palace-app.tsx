"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { useChildTrainingPermission } from "@/features/child-home/child-training-permission-context";
import { evaluateTrainingAccess } from "@/permissions";
import {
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
import { PalaceScenePhoto } from "./palace-scene-photo";
import { PalaceTutorial } from "./palace-tutorial";
import { reportTrainingEvent } from "@/features/training-coach";

interface RouteTemplate {
  readonly title: string;
  readonly label: string;
  readonly places: readonly { name: string; anchor?: { x: number; y: number } }[];
  readonly sceneId?: SceneId;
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
  function changeScene(value: string) {
    if (!draft) return;
    const next: Palace = {
      ...draft,
      // Anchors belong to one photo, so switching photos clears them.
      places: draft.places.map(({ name, content, association }) => ({
        name,
        content,
        association,
      })),
    };
    const chosen = findScene(value);
    if (chosen) next.sceneId = chosen.id;
    else delete next.sceneId;
    setDraft(next);
    setDirty(true);
  }
  function loadDemo() {
    if (!data) return;
    try {
      const existing = data.palaces.find((p) => p.id === DEMO_PALACE_ID);
      let demo = existing;
      if (!demo) {
        const next = savePalace(localStorage, createDemoPalace());
        setData(next);
        demo = next.palaces.find((p) => p.id === DEMO_PALACE_ID)!;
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
    <section className="palace-app" aria-labelledby="palace-title">
      <header>
        <div>
          <p>二维地点路线 · 联想与回忆</p>
          <h1 id="palace-title">记忆宫殿</h1>
        </div>
        <Link
          href="/child"
          onClick={(event) => {
            if (
              (dirty || active || (mode === "result" && !saved)) &&
              !window.confirm("离开会丢失未保存的编辑或本轮结果。确认返回学习首页？")
            )
              event.preventDefault();
          }}
        >
          返回学习首页
        </Link>
      </header>
      <p>
        选择熟悉的地点，把记忆内容与地点联系起来。结果由你自评，不是 AI
        评分。数据仅保存在此浏览器，请定期备份。
      </p>
      {error && (
        <p role="alert" ref={alertRef}>
          {error}
        </p>
      )}
      <p role="status">{notice}</p>
      {mode === "edit" && data && (
        <>
          <PalaceTutorial
            defaultOpen={data.palaces.length === 0}
            disabled={reading}
            onTryDemo={loadDemo}
          />
          <label>
            宫殿路线模板
            <select
              value={templateIndex}
              onChange={(event) => setTemplateIndex(Number(event.target.value))}
            >
              {routeTemplates.map((template, index) => (
                <option key={template.label} value={index}>
                  {template.label} · {template.places.length} 个地点
                </option>
              ))}
            </select>
          </label>
          <p>
            从熟悉的路线开始，可修改地点名称；填写每站记忆内容后保存即可训练。带照片的模板已标好定位点。
          </p>
          <div className="inline-actions">
            <Button
              onClick={() => {
                const template = routeTemplates[templateIndex]!;
                const value: Palace = {
                  id: crypto.randomUUID(),
                  revision: 0,
                  title: template.title,
                  ...(template.sceneId ? { sceneId: template.sceneId } : {}),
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
              新建宫殿
            </Button>
            <Button
              variant="secondary"
              disabled={dirty || reading}
              onClick={() => {
                try {
                  const raw = exportPalaces(loadPalaces(localStorage));
                  const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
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
              导出宫殿备份
            </Button>
          </div>
          <label>
            搜索宫殿或地点
            <input
              type="search"
              maxLength={80}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          {search.trim() && <p>找到 {matchingPalaces.length} 个宫殿；搜索不会改变当前编辑。</p>}
          <label>
            选择已保存宫殿
            <select
              disabled={dirty}
              value={draft?.revision ? draft.id : ""}
              onChange={(e) => {
                const value = data.palaces.find((p) => p.id === e.target.value);
                if (value) choose(value);
              }}
            >
              <option value="">请选择</option>
              {!!draft?.revision && !matchingPalaces.some((p) => p.id === draft.id) && (
                <option value={draft.id}>{draft.title}（当前选择）</option>
              )}
              {matchingPalaces.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            导入宫殿备份
            <input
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
            <div className="palace-panel">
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
        </>
      )}
      {draft && (
        <>
          <h2>{mode === "edit" ? "设计你的路线" : draft.title}</h2>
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
          {blocked && (
            <p role="alert">
              已达到训练时限或离开允许时段，请休息。已保存的宫殿不受影响，本轮未计入成绩。
            </p>
          )}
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
                房间照片
                <select value={draft.sceneId ?? ""} onChange={(e) => changeScene(e.target.value)}>
                  <option value="">不用照片</option>
                  {palaceScenes.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.title}
                    </option>
                  ))}
                </select>
              </label>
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
              <div className="inline-actions">
                <Button
                  variant="secondary"
                  disabled={draft.places.length >= 12}
                  onClick={() => {
                    setDraft({
                      ...draft,
                      places: [...draft.places, { name: "新地点", content: "", association: "" }],
                    });
                    setPlaceIndex(draft.places.length);
                    setDirty(true);
                  }}
                >
                  添加地点
                </Button>
                <Button
                  variant="secondary"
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
                  variant="danger"
                  disabled={draft.places.length <= 2}
                  onClick={() => {
                    if (!window.confirm("移除当前地点及其中的内容？保存前不会改变已存宫殿。"))
                      return;
                    setDraft({ ...draft, places: draft.places.filter((_, i) => i !== placeIndex) });
                    setPlaceIndex(0);
                    setDirty(true);
                  }}
                >
                  移除地点
                </Button>
                <Button onClick={persist}>保存宫殿</Button>
                <Button
                  variant="secondary"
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
                  variant="danger"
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
            <div className="palace-panel">
              <p>
                第 {placeIndex + 1}/{draft.places.length} 站 ·{" "}
                {Math.max(0, Math.floor((now - started) / 1000))} 秒
              </p>
              {scene && (
                <PalaceScenePhoto
                  scene={scene}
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
                  {scene && place.anchor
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
              <Button
                variant="ghost"
                onClick={() => {
                  if (window.confirm("结束本轮？未完成的自评不会保存。")) setMode("edit");
                }}
              >
                结束本轮
              </Button>
            </div>
          )}
          {mode === "result" && result && (
            <div className="palace-panel">
              <h3>回忆结果</h3>
              <p>
                自评记住 {ratings.filter(Boolean).length}/{ratings.length} 个地点
              </p>
              <ul>
                {draft.places.map((p, i) => (
                  <li key={i}>
                    {p.name}：{ratings[i] ? "记住了" : "还需巩固"}
                  </li>
                ))}
              </ul>
              {!saved && <Button onClick={() => saveRecord(result)}>重试保存</Button>}
              <Button
                disabled={!saved}
                onClick={() => {
                  setMode("edit");
                  setPlaceIndex(0);
                }}
              >
                返回路线
              </Button>
              <details>
                <summary>复制本轮结果</summary>
                <textarea
                  readOnly
                  aria-label="宫殿自评结果 JSON"
                  value={JSON.stringify(result, null, 2)}
                />
              </details>
            </div>
          )}
        </>
      )}
      {mode === "edit" && data && (
        <section className="palace-panel">
          <h2>最近自评记录</h2>
          {data.records.length ? (
            <ul>
              {data.records
                .slice(-10)
                .reverse()
                .map((r) => (
                  <li key={r.id}>
                    {r.title} · 记住 {r.recalled.filter(Boolean).length}/{r.recalled.length} ·{" "}
                    {new Date(r.completedAt).toLocaleString()}
                  </li>
                ))}
            </ul>
          ) : (
            <p>完成一次路线回忆后，可保存自评结果。</p>
          )}
        </section>
      )}
    </section>
  );
}
