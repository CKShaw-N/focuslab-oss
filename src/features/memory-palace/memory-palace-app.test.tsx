// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadPalaces, PALACE_KEY } from "@/modules/memory-palace/palace";
import { DEMO_PALACE_ID } from "@/modules/memory-palace/scenes";

import { resetSearchThrottle } from "@/modules/memory-palace/map-route";

import { MemoryPalaceApp } from "./memory-palace-app";

// Leaflet needs a real browser; a stand-in shows what the app passes to the map.
vi.mock("./palace-map", () => ({
  PalaceMap: (props: {
    mode: string;
    activeIndex: number;
    places: { name: string; geo?: { lat: number; lng: number } }[];
    onPlace?: (point: { lat: number; lng: number }) => void;
  }) => (
    <div data-testid="palace-map" data-mode={props.mode} data-active={props.activeIndex}>
      {props.places.map((place, index) =>
        place.geo ? (
          <span key={index}>{`地图站点 ${index + 1}：${place.geo.lat},${place.geo.lng}`}</span>
        ) : null,
      )}
      {props.onPlace && (
        <button type="button" onClick={() => props.onPlace!({ lat: -36.85, lng: 174.76 })}>
          点地图
        </button>
      )}
    </div>
  ),
}));

describe("MemoryPalaceApp", () => {
  beforeEach(() => localStorage.clear());

  it("opens a new palace on its own screen and comes back to a clean list", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<MemoryPalaceApp />);
    await user.click(await screen.findByRole("button", { name: "新建宫殿" }));

    expect(screen.getByRole("heading", { name: "新建宫殿", level: 2 })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "宫殿路线模板" })).not.toBeInTheDocument();
    expect(screen.queryByRole("searchbox", { name: "搜索宫殿或地点" })).not.toBeInTheDocument();

    // Unsaved edits ask before leaving; saying no keeps the editor open.
    await user.click(screen.getByRole("button", { name: "返回宫殿列表" }));
    expect(confirm).toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "宫殿名称" })).toBeInTheDocument();

    confirm.mockReturnValue(true);
    await user.click(screen.getByRole("button", { name: "返回宫殿列表" }));
    expect(await screen.findByRole("region", { name: "宫殿路线模板" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "宫殿名称" })).not.toBeInTheDocument();
    confirm.mockRestore();
  });
  afterEach(() => vi.restoreAllMocks());

  async function finishDemoRound(user: ReturnType<typeof userEvent.setup>) {
    render(<MemoryPalaceApp />);
    const tutorial = await screen.findByRole("region", { name: "新手演示：3 分钟学会记忆宫殿" });
    await user.click(within(tutorial).getByRole("button", { name: "开始演示" }));
    await user.click(within(tutorial).getByRole("button", { name: "4" }));
    await user.click(within(tutorial).getByRole("button", { name: "用示范宫殿练一次" }));
    await user.click(screen.getByRole("button", { name: "开始记忆" }));
    for (let i = 0; i < 6; i++) await user.click(screen.getByRole("button", { name: "下一地点" }));
    await user.click(screen.getByRole("button", { name: "开始回忆" }));
    for (let i = 0; i < 7; i++) {
      await user.click(screen.getByRole("button", { name: "揭晓内容" }));
      await user.click(screen.getByRole("button", { name: i === 2 ? "还需巩固" : "我记住了" }));
    }
  }

  it("saves a finished round automatically so the child can go straight back", async () => {
    const user = userEvent.setup();
    await finishDemoRound(user);
    expect(screen.getByText("自评记住 6/7 个地点")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("本轮自评记录已自动保存");
    expect(loadPalaces(localStorage).records).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "重试保存" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "返回路线" })).toBeEnabled();
  });

  it("keeps the round and offers a retry when the automatic save fails", async () => {
    const user = userEvent.setup();
    const realSetItem = Storage.prototype.setItem;
    let failNext = false;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      key: string,
      value: string,
    ) {
      if (failNext) {
        failNext = false;
        throw new Error("quota");
      }
      realSetItem.call(this, key, value);
    });
    render(<MemoryPalaceApp />);
    const tutorial = await screen.findByRole("region", { name: "新手演示：3 分钟学会记忆宫殿" });
    await user.click(within(tutorial).getByRole("button", { name: "开始演示" }));
    await user.click(within(tutorial).getByRole("button", { name: "4" }));
    await user.click(within(tutorial).getByRole("button", { name: "用示范宫殿练一次" }));
    await user.click(screen.getByRole("button", { name: "开始记忆" }));
    for (let i = 0; i < 6; i++) await user.click(screen.getByRole("button", { name: "下一地点" }));
    await user.click(screen.getByRole("button", { name: "开始回忆" }));
    for (let i = 0; i < 7; i++) {
      await user.click(screen.getByRole("button", { name: "揭晓内容" }));
      failNext = i === 6;
      await user.click(screen.getByRole("button", { name: "我记住了" }));
    }
    expect(screen.getByRole("alert")).toHaveTextContent("自动保存失败");
    expect(screen.getByRole("button", { name: "返回路线" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "重试保存" }));
    expect(screen.getByRole("status")).toHaveTextContent("本轮自评记录已自动保存");
    expect(loadPalaces(localStorage).records).toHaveLength(1);
    expect(screen.getByRole("button", { name: "返回路线" })).toBeEnabled();
  });

  it("walks a new child through the tutorial and the demo palace on a room photo", async () => {
    const user = userEvent.setup();
    render(<MemoryPalaceApp />);
    const tutorial = await screen.findByRole("region", { name: "新手演示：3 分钟学会记忆宫殿" });
    await user.click(within(tutorial).getByRole("button", { name: "开始演示" }));
    expect(within(tutorial).getByText("第 1 步：选一个你很熟悉的房间")).toBeInTheDocument();
    for (let step = 0; step < 3; step++) {
      await user.click(within(tutorial).getByRole("button", { name: "下一步" }));
    }
    expect(within(tutorial).getByText("第 4 步：闭眼走一遍，再回忆")).toBeInTheDocument();
    await user.click(within(tutorial).getByRole("button", { name: "用示范宫殿练一次" }));

    expect(screen.getByRole("status")).toHaveTextContent("示范宫殿已保存");
    const saved = loadPalaces(localStorage).palaces;
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ id: DEMO_PALACE_ID, sceneId: "living-room", revision: 1 });
    expect(saved[0]!.places.every((place) => place.anchor)).toBe(true);

    await user.click(screen.getByRole("button", { name: "开始记忆" }));
    expect(screen.getByRole("img", { name: "第 1 站：沙发" })).toBeInTheDocument();
    expect(screen.getByText("苹果")).toBeInTheDocument();
    for (let i = 0; i < 6; i++) await user.click(screen.getByRole("button", { name: "下一地点" }));
    await user.click(screen.getByRole("button", { name: "开始回忆" }));
    expect(screen.queryByText("苹果")).not.toBeInTheDocument();
    expect(screen.getByText(/看看照片上亮起的位置/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "揭晓内容" }));
    expect(screen.getByText("苹果")).toBeInTheDocument();
  });

  it("reuses the demo palace instead of adding a second copy", async () => {
    const user = userEvent.setup();
    render(<MemoryPalaceApp />);
    const tutorial = await screen.findByRole("region", { name: "新手演示：3 分钟学会记忆宫殿" });
    await user.click(within(tutorial).getByRole("button", { name: "开始演示" }));
    await user.click(within(tutorial).getByRole("button", { name: "4" }));
    await user.click(within(tutorial).getByRole("button", { name: "用示范宫殿练一次" }));
    // The demo opens on its own screen; going back shows the list and the tutorial again.
    await user.click(screen.getByRole("button", { name: "返回宫殿列表" }));
    const again = await screen.findByRole("region", { name: "新手演示：3 分钟学会记忆宫殿" });
    await user.click(within(again).getByRole("button", { name: "开始演示" }));
    await user.click(within(again).getByRole("button", { name: "4" }));
    await user.click(within(again).getByRole("button", { name: "用示范宫殿练一次" }));
    expect(screen.getByRole("status")).toHaveTextContent("已打开示范宫殿");
    expect(loadPalaces(localStorage).palaces).toHaveLength(1);
  });

  it("creates a photo palace, lets the child move a place on the photo, and names the gap on save", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      PALACE_KEY,
      JSON.stringify({ schemaVersion: 1, palaces: [], records: [] }),
    );
    render(<MemoryPalaceApp />);
    await user.click(await screen.findByRole("radio", { name: /教室（带照片）/ }));
    await user.click(screen.getByRole("button", { name: "新建宫殿" }));
    expect(screen.getByRole("textbox", { name: "宫殿名称" })).toHaveValue("教室路线");
    expect(screen.getByLabelText("房间照片或街道地图")).toHaveValue("classroom");

    await user.click(screen.getByRole("button", { name: "第 4 站：黑板" }));
    expect(screen.getByRole("heading", { name: "地点 4" })).toBeInTheDocument();
    const frame = screen.getByRole("img", { name: /教室/ }).parentElement!;
    frame.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect;
    fireEvent.click(frame, { clientX: 50, clientY: 25 });
    await user.click(screen.getByRole("button", { name: "第 4 站：黑板" }));
    expect(screen.getByRole("button", { name: "第 4 站：黑板" })).toHaveStyle({
      left: "25%",
      top: "25%",
    });

    await user.click(screen.getByRole("button", { name: "保存宫殿" }));
    expect(screen.getByRole("alert")).toHaveTextContent("第 1 站「第一张课桌」还没有填写记忆内容");
    expect(screen.getByRole("heading", { name: "地点 1" })).toBeInTheDocument();
  });

  it("clears photo anchors when the child switches to another photo or none", async () => {
    const user = userEvent.setup();
    render(<MemoryPalaceApp />);
    await user.click(await screen.findByRole("radio", { name: /卧室（带照片）/ }));
    await user.click(screen.getByRole("button", { name: "新建宫殿" }));
    expect(screen.getAllByRole("button", { name: /^第 \d 站/ })).toHaveLength(7);
    await user.selectOptions(screen.getByLabelText("房间照片或街道地图"), "kitchen");
    expect(screen.queryAllByRole("button", { name: /^第 \d 站/ })).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "冰箱" }));
    expect(screen.getByRole("textbox", { name: "地点名称" })).toHaveValue("冰箱");
    expect(screen.getAllByRole("button", { name: /^第 \d 站/ })).toHaveLength(1);
    await user.selectOptions(screen.getByLabelText("房间照片或街道地图"), "");
    expect(screen.queryByRole("group", { name: "照片里的物品" })).not.toBeInTheDocument();
  });

  it("builds a street-map palace: search a public place, tap the map, practise in route order", async () => {
    const user = userEvent.setup();
    resetSearchThrottle();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => [{ lat: "-36.85", lon: "174.76", display_name: "Aotea Square" }],
      })),
    );
    try {
      render(<MemoryPalaceApp />);
      await user.click(await screen.findByRole("radio", { name: /街道路线（地图）/ }));
      await user.click(screen.getByRole("button", { name: "新建宫殿" }));
      expect(screen.getByLabelText("房间照片或街道地图")).toHaveValue("map");
      expect(screen.getByText(/请不要搜索或标出自己家的地址/)).toBeInTheDocument();

      await user.type(screen.getByRole("searchbox", { name: "搜索公共地点" }), "Aotea");
      await user.click(screen.getByRole("button", { name: "搜索" }));
      await user.click(await screen.findByRole("button", { name: "Aotea Square" }));

      const names = ["铅笔", "尺子", "水壶", "雨伞", "书包"];
      for (const [index, word] of names.entries()) {
        await user.click(
          screen.getByRole("list", { name: "地点路线" }).querySelectorAll("button")[index]!,
        );
        await user.click(screen.getByRole("button", { name: "点地图" }));
        await user.type(screen.getByRole("textbox", { name: "记忆内容" }), word);
      }
      expect(screen.getAllByText(/^地图站点/)).toHaveLength(5);
      await user.click(screen.getByRole("button", { name: "保存宫殿" }));
      const saved = loadPalaces(localStorage).palaces[0]!;
      expect(saved.map).toEqual({ lat: -36.85, lng: 174.76, zoom: 17 });
      expect(saved.places[0]!.geo).toEqual({ lat: -36.85, lng: 174.76 });

      await user.click(screen.getByRole("button", { name: "开始记忆" }));
      expect(screen.getByTestId("palace-map")).toHaveAttribute("data-mode", "study");
      for (let i = 0; i < 4; i++)
        await user.click(screen.getByRole("button", { name: "下一地点" }));
      await user.click(screen.getByRole("button", { name: "开始回忆" }));
      expect(screen.getByTestId("palace-map")).toHaveAttribute("data-mode", "recall");
      expect(screen.getByTestId("palace-map")).toHaveAttribute("data-active", "0");
      expect(screen.getByText(/看看地图上亮起的位置/)).toBeInTheDocument();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("loads the street demo from the tutorial and switching to a photo clears map points", async () => {
    const user = userEvent.setup();
    render(<MemoryPalaceApp />);
    const tutorial = await screen.findByRole("region", { name: "新手演示：3 分钟学会记忆宫殿" });
    await user.click(within(tutorial).getByRole("button", { name: "开始演示" }));
    await user.click(within(tutorial).getByRole("button", { name: "4" }));
    await user.click(within(tutorial).getByRole("button", { name: "试试街道地图示范" }));
    expect(screen.getByRole("textbox", { name: "宫殿名称" })).toHaveValue(
      "示范：奥克兰皇后街上学用品",
    );
    expect(screen.getAllByText(/^地图站点/)).toHaveLength(5);
    await user.selectOptions(screen.getByLabelText("房间照片或街道地图"), "classroom");
    expect(screen.queryByTestId("palace-map")).not.toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: /^第 \d 站/ })).toHaveLength(0);
  });
});
