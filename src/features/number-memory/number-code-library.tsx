"use client";

import { useState } from "react";

import { Badge, Button, Card, CardBody, CardHeader, ConfirmDialog } from "@/components/ui";
import { formatNumberCode, type NumberCodeRepositorySnapshot } from "@/modules/number-memory";

import { NumberCodeEditor } from "./number-code-editor";
import { NumberCodeVisual } from "./number-code-visual";
import { NumberImageUpload } from "./number-image-upload";
import { NumberImageBackupPanel } from "./number-image-backup-panel";
import type { NumberCodeActions } from "./use-number-codes";

export interface NumberCodeLibraryProps {
  readonly actions: NumberCodeActions;
  readonly busy: boolean;
  readonly error?: string | null;
  readonly snapshot: NumberCodeRepositorySnapshot;
}

type RestoreTarget = "selected" | "all" | null;

export function NumberCodeLibrary({
  actions,
  busy,
  error = null,
  snapshot,
}: NumberCodeLibraryProps) {
  const [selectedNumber, setSelectedNumber] = useState(0);
  const [editing, setEditing] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<RestoreTarget>(null);
  const [importText, setImportText] = useState("");
  const [exportText, setExportText] = useState("");
  const selectedCode = snapshot.codes.find((code) => code.number === selectedNumber);

  if (!selectedCode) return null;

  return (
    <div className="number-code-library">
      <div className="number-code-library__workspace">
        <Card aria-label="数字编码列表" className="number-code-library__catalog">
          <CardHeader>
            <Badge tone="primary">0–99 编码表</Badge>
            <h2>选择一个数字查看编码</h2>
            <p>系统默认与用户自定义数据分开保存，随时可以安全恢复。</p>
          </CardHeader>
          <CardBody>
            <div className="number-code-library__grid-scroll">
              <div aria-label="0 到 99 数字编码" className="number-code-grid" role="group">
                {snapshot.codes.map((code) => (
                  <button
                    aria-label={`查看 ${formatNumberCode(code.number)} 编码`}
                    aria-pressed={code.number === selectedNumber}
                    className="number-code-grid__item"
                    data-custom={code.source === "custom"}
                    key={code.number}
                    type="button"
                    onClick={() => setSelectedNumber(code.number)}
                  >
                    {formatNumberCode(code.number)}
                  </button>
                ))}
              </div>
            </div>
          </CardBody>
        </Card>

        <Card
          aria-label="当前数字编码详情"
          className="number-code-library__detail-panel"
          data-number-code={formatNumberCode(selectedCode.number)}
        >
          <CardHeader>
            <div className="number-code-detail__title">
              <strong>{formatNumberCode(selectedCode.number)}</strong>
              <Badge tone={selectedCode.source === "custom" ? "success" : "neutral"}>
                {selectedCode.source === "custom" ? "自定义编码" : "系统默认"}
              </Badge>
            </div>
            <h2>{selectedCode.chinese}</h2>
            <p>{selectedCode.english}</p>
          </CardHeader>
          <CardBody>
            <div className="number-code-detail">
              <NumberCodeVisual
                number={selectedCode.number}
                alt={`${formatNumberCode(selectedCode.number)} ${selectedCode.chinese}`}
                imageSource={selectedCode.imageSource}
              />
              <div>
                <p>
                  <strong>动作：</strong>
                  {selectedCode.action}
                </p>
                <p>
                  <strong>故事：</strong>
                  {selectedCode.story}
                </p>
                <div className="inline-actions">
                  <Button onClick={() => setEditing(true)}>
                    编辑 {formatNumberCode(selectedCode.number)} 编码
                  </Button>
                  {selectedCode.source === "custom" ? (
                    <Button variant="secondary" onClick={() => setRestoreTarget("selected")}>
                      恢复这条默认编码
                    </Button>
                  ) : null}
                  {snapshot.overrides.length > 0 ? (
                    <Button variant="ghost" onClick={() => setRestoreTarget("all")}>
                      恢复全部默认编码
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      <NumberImageUpload key={selectedCode.number} number={selectedCode.number} />
      <NumberImageBackupPanel actions={actions} />

      <Card>
        <CardHeader>
          <h2>JSON 导入与导出</h2>
          <p>只迁移用户自定义编码；系统默认编码由当前版本提供。</p>
        </CardHeader>
        <CardBody>
          <div className="number-code-transfer">
            <label className="field">
              <span className="field__label">导入 JSON</span>
              <textarea
                className="input number-code-json"
                value={importText}
                onChange={(event) => setImportText(event.currentTarget.value)}
              />
            </label>
            <label className="field">
              <span className="field__label">导出 JSON</span>
              <textarea className="input number-code-json" readOnly value={exportText} />
            </label>
          </div>
          <div className="inline-actions">
            <Button
              disabled={busy || importText.trim().length === 0}
              variant="secondary"
              onClick={() => void actions.importJson(importText)}
            >
              导入并合并
            </Button>
            <Button
              variant="ghost"
              onClick={() =>
                void actions.exportJson().then((value) => {
                  if (value) setExportText(value);
                })
              }
            >
              生成导出 JSON
            </Button>
          </div>
        </CardBody>
      </Card>

      {editing ? (
        <NumberCodeEditor
          actions={actions}
          busy={busy}
          code={selectedCode}
          error={error}
          onClose={() => setEditing(false)}
        />
      ) : null}
      <ConfirmDialog
        confirmLabel={restoreTarget === "all" ? "恢复全部" : "恢复默认"}
        description={
          restoreTarget === "all"
            ? `将移除 ${snapshot.overrides.length} 条用户自定义文字覆盖，系统编码不会被删除。已上传的本地图片会保留。`
            : `${formatNumberCode(selectedCode.number)} 的文字编码将恢复为系统默认。已上传的本地图片会保留，可在下方单独移除。`
        }
        isOpen={restoreTarget !== null}
        title={restoreTarget === "all" ? "恢复全部默认编码？" : "恢复这条默认编码？"}
        onCancel={() => setRestoreTarget(null)}
        onConfirm={() => {
          const operation =
            restoreTarget === "all"
              ? actions.restoreAllDefaults()
              : actions.restoreDefault(selectedCode.number);
          void operation.then(() => setRestoreTarget(null));
        }}
      />
    </div>
  );
}
