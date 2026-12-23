// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/**
 * Built-in room photos for the memory palace.
 *
 * Every photo is CC0 (public domain dedication) from Wikimedia Commons, so the
 * open-source copy of FocusLab may ship and modify them. Sources and authors are
 * listed in public/assets/memory-palace/CREDITS.md. Anchor positions are
 * percentages of the photo width and height, so they stay put at any size.
 */

export interface SceneAnchor {
  readonly name: string;
  readonly x: number;
  readonly y: number;
}

export interface PalaceScene {
  readonly id: SceneId;
  readonly title: string;
  readonly image: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  readonly anchors: readonly SceneAnchor[];
  readonly credit: {
    readonly author: string;
    readonly source: string;
    readonly license: "CC0 1.0";
  };
}

export const SCENE_IDS = ["living-room", "bedroom", "kitchen", "classroom"] as const;
export type SceneId = (typeof SCENE_IDS)[number];

export const palaceScenes: readonly PalaceScene[] = [
  {
    id: "living-room",
    title: "客厅",
    image: "/assets/memory-palace/living-room.webp",
    width: 1192,
    height: 992,
    alt: "明亮的客厅：白色沙发、圆茶几、毛绒地毯、单人沙发、落地灯、墙上的三幅画和吊灯",
    anchors: [
      { name: "沙发", x: 28, y: 64 },
      { name: "圆茶几", x: 45, y: 73 },
      { name: "白色地毯", x: 40, y: 92 },
      { name: "单人沙发", x: 86, y: 73 },
      { name: "落地灯", x: 70, y: 40 },
      { name: "墙上的画", x: 44, y: 39 },
      { name: "吊灯", x: 45, y: 11 },
    ],
    credit: {
      author: "Pixabay 用户（经 Wikimedia Commons 上传）",
      source:
        "https://commons.wikimedia.org/wiki/File:Living_Room_Interior_Designer_-_Picker_Online.jpg",
      license: "CC0 1.0",
    },
  },
  {
    id: "bedroom",
    title: "卧室",
    image: "/assets/memory-palace/bedroom.webp",
    width: 1200,
    height: 900,
    alt: "双人卧室：门边的镜子、两张单人床、墙上的画、圆壁灯、通往草地的玻璃门、书桌和黑色书包",
    anchors: [
      { name: "门边的镜子", x: 94, y: 30 },
      { name: "靠门的床", x: 24, y: 68 },
      { name: "墙上的画", x: 23, y: 25 },
      { name: "圆壁灯", x: 40, y: 21 },
      { name: "玻璃门", x: 63, y: 35 },
      { name: "书桌", x: 74, y: 48 },
      { name: "黑色书包", x: 72, y: 74 },
    ],
    credit: {
      author: "Profpcde",
      source:
        "https://commons.wikimedia.org/wiki/File:Twin_room_in_a_German_youth_hostel_with_single_beds_and_wardrobe_A.jpg",
      license: "CC0 1.0",
    },
  },
  {
    id: "kitchen",
    title: "厨房",
    image: "/assets/memory-palace/kitchen.webp",
    width: 1200,
    height: 675,
    alt: "白色橱柜的厨房：不锈钢冰箱、窗户、水槽、微波炉、弧形台面和木头横梁",
    anchors: [
      { name: "冰箱", x: 22, y: 58 },
      { name: "窗户", x: 46, y: 42 },
      { name: "水槽", x: 46, y: 66 },
      { name: "微波炉", x: 76, y: 46 },
      { name: "弧形台面", x: 72, y: 80 },
      { name: "木头横梁", x: 50, y: 10 },
    ],
    credit: {
      author: "Wikideas1",
      source: "https://commons.wikimedia.org/wiki/File:V-Ray_Kitchen_render.jpg",
      license: "CC0 1.0",
    },
  },
  {
    id: "classroom",
    title: "教室",
    image: "/assets/memory-palace/classroom.webp",
    width: 1200,
    height: 900,
    alt: "教室：一排排课桌、窗户、电视、黑板、讲台、挂钟和蓝色水桶",
    anchors: [
      { name: "第一张课桌", x: 27, y: 85 },
      { name: "窗户", x: 7, y: 35 },
      { name: "电视", x: 23.5, y: 30 },
      { name: "黑板", x: 56, y: 40 },
      { name: "讲台", x: 52, y: 56 },
      { name: "挂钟", x: 82.5, y: 27.5 },
      { name: "蓝色水桶", x: 93.5, y: 57 },
    ],
    credit: {
      author: "Darklanlan",
      source: "https://commons.wikimedia.org/wiki/File:Classroom2.jpg",
      license: "CC0 1.0",
    },
  },
];

export function findScene(id: string | undefined): PalaceScene | undefined {
  return palaceScenes.find((scene) => scene.id === id);
}

/** Fixed id so loading the demo twice reuses the same palace instead of piling up copies. */
export const DEMO_PALACE_ID = "6f1d2c3b-4a5e-4f60-9a7b-8c9d0e1f2a3b";

/** A shopping list placed around the living room: the worked example in the tutorial. */
export const demoPalaceContent = {
  title: "示范：客厅购物清单",
  sceneId: "living-room" as const,
  places: [
    { content: "苹果", association: "沙发上坐着一个巨大的红苹果，正在看电视。" },
    { content: "牛奶", association: "圆茶几变成了一个牛奶池，杯子都在里面游泳。" },
    { content: "面包", association: "白色地毯其实是一片软软的大面包，踩上去会弹起来。" },
    { content: "鸡蛋", association: "单人沙发上有一只鸡蛋在孵小鸡，叽叽叫个不停。" },
    { content: "香蕉", association: "落地灯的灯罩被换成了一串香蕉，发出黄色的光。" },
    { content: "番茄", association: "墙上的三幅画里，番茄在排队跳水，溅得满墙都是汁。" },
    { content: "饼干", association: "吊灯上挂满了饼干，一开灯就哗啦啦往下掉。" },
  ],
} as const;
