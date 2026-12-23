// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useState } from "react";
import { Button, Icon } from "@/components/ui";
import { demoPalaceContent, findScene } from "@/modules/memory-palace/scenes";
import { PalaceScenePhoto } from "./palace-scene-photo";

const scene = findScene(demoPalaceContent.sceneId)!;
const demoPlaces = scene.anchors.map((anchor) => ({
  name: anchor.name,
  anchor: { x: anchor.x, y: anchor.y },
}));

const steps = [
  {
    title: "第 1 步：选一个你很熟悉的房间",
    body: "记忆宫殿就是“把要记的东西放进熟悉的地方”。闭上眼也能走一遍的地方最好，比如你家客厅、卧室或教室。下面先用这张客厅照片练习。",
  },
  {
    title: "第 2 步：按固定顺序找定位点",
    body: "从左到右、从下到上，挑出几个一眼就能认出的物品当“站点”，并记住顺序：沙发 → 圆茶几 → 地毯 → 单人沙发 → 落地灯 → 墙上的画 → 吊灯。以后每次都按这个顺序走。",
  },
  {
    title: "第 3 步：把要记的东西“放”到站点上",
    body: "要记购物清单：苹果、牛奶、面包、鸡蛋、香蕉、番茄、饼干。每一站配一个夸张、好笑、会动的画面，画面越奇怪越容易记住。",
  },
  {
    title: "第 4 步：闭眼走一遍，再回忆",
    body: "先按顺序看一遍每站的画面，然后只看照片上亮起的位置，想一想那里放了什么，再点“揭晓内容”自己打分。记不住的站，下次把画面编得更夸张。",
  },
] as const;

export interface PalaceTutorialProps {
  readonly disabled: boolean;
  readonly onTryDemo: () => void;
  readonly onTryMapDemo?: () => void;
}

export function PalaceTutorial({ disabled, onTryDemo, onTryMapDemo }: PalaceTutorialProps) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const current = steps[step]!;
  const visibleCount = step === 0 ? 0 : scene.anchors.length;
  const activeIndex = step === 2 ? 0 : step === 3 ? 3 : -1;
  return (
    <section className="palace-tutorial" aria-labelledby="palace-tutorial-title">
      <div className="palace-tutorial-head">
        <span className="palace-tutorial-head__icon" aria-hidden="true">
          <Icon name="play" weight="fill" />
        </span>
        <div>
          <h2 id="palace-tutorial-title">新手演示：3 分钟学会记忆宫殿</h2>
          <p>第一次玩？跟着 4 步看一遍，再用示范宫殿练一次。</p>
        </div>
        <Button variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "收起演示" : "开始演示"}
        </Button>
      </div>
      {open && (
        <div className="palace-tutorial-body">
          <ol className="palace-tutorial-steps" aria-label="演示步骤">
            {steps.map((entry, index) => (
              <li key={entry.title}>
                <button
                  type="button"
                  aria-current={index === step ? "step" : undefined}
                  onClick={() => setStep(index)}
                >
                  {index + 1}
                </button>
              </li>
            ))}
          </ol>
          <h3>{current.title}</h3>
          <p>{current.body}</p>
          <PalaceScenePhoto
            scene={scene}
            places={demoPlaces}
            activeIndex={activeIndex}
            mode="demo"
            visibleCount={visibleCount}
          />
          {step === 2 && (
            <ul className="palace-tutorial-examples">
              {demoPalaceContent.places.map((place, index) => (
                <li key={place.content}>
                  <strong>
                    {index + 1}. {scene.anchors[index]!.name} → {place.content}
                  </strong>
                  ：{place.association}
                </li>
              ))}
            </ul>
          )}
          {step === 3 && (
            <p className="palace-text">
              例子：照片上第 4 站“单人沙发”亮了，你想起“鸡蛋在孵小鸡”，答案就是鸡蛋。
            </p>
          )}
          <div className="inline-actions">
            <Button variant="secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>
              上一步
            </Button>
            {step + 1 < steps.length ? (
              <Button onClick={() => setStep(step + 1)}>下一步</Button>
            ) : (
              <>
                <Button disabled={disabled} onClick={onTryDemo}>
                  用示范宫殿练一次
                </Button>
                {onTryMapDemo && (
                  <Button variant="secondary" disabled={disabled} onClick={onTryMapDemo}>
                    试试街道地图示范
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
