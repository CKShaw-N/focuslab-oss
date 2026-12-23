// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
import { importPalaceReply, parsePalaceReply } from "@/modules/memory-palace/palace";

export function PalaceReply({ id, text }: { id: string; text: string }) {
  const [preview, setPreview] = useState(false);
  const [saved, setSaved] = useState(false);
  const [status, setStatus] = useState("");
  let content;
  try {
    content = parsePalaceReply(text);
  } catch {
    return null;
  }
  return (
    <section aria-label="宫殿路线预览">
      <Button variant="secondary" onClick={() => setPreview(!preview)}>
        {preview ? "收起宫殿预览" : "预览记忆宫殿"}
      </Button>
      {preview && (
        <div>
          <h3>{content.title}</h3>
          <p>请核对地点顺序、记忆内容与联想。保存到当前浏览器后，可在儿童端编辑和训练。</p>
          <ol>
            {content.places.map((place, index) => (
              <li key={index}>
                <strong>{place.name}</strong>
                <p>{place.content}</p>
                <p>{place.association}</p>
              </li>
            ))}
          </ol>
          <Button
            disabled={saved}
            onClick={() => {
              if (!window.confirm("确认已核对路线与内容，创建本地记忆宫殿？")) return;
              try {
                importPalaceReply(localStorage, id, text);
                setSaved(true);
                setStatus("已创建记忆宫殿，返回儿童端后可选择并训练。");
              } catch {
                setStatus("未保存：请检查存储容量或数据冲突。原有宫殿未覆盖，回答仍保留。");
              }
            }}
          >
            {saved ? "宫殿已创建" : "确认创建记忆宫殿"}
          </Button>
        </div>
      )}
      {status && <p role="status">{status}</p>}
    </section>
  );
}
