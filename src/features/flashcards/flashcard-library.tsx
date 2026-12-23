// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useState, type FormEvent } from "react";

import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Icon,
  Input,
  Modal,
} from "@/components/ui";
import {
  type Flashcard,
  type FlashcardDeck,
  type FlashcardRepositorySnapshot,
} from "@/modules/flashcards";

import { FlashcardImage } from "./flashcard-image";
import type { FlashcardActions } from "./use-flashcards";

interface DeleteTarget {
  readonly id: string;
  readonly kind: "deck" | "card";
  readonly name: string;
}

type CardEditor =
  | { readonly mode: "create"; readonly deckId: string }
  | { readonly mode: "edit"; readonly card: Flashcard };

function textValue(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function nullableTextValue(formData: FormData, name: string): string | null {
  const value = textValue(formData, name).trim();
  return value.length === 0 ? null : value;
}

function cardDraftFromForm(form: HTMLFormElement, deckId: string) {
  const formData = new FormData(form);
  const tags = textValue(formData, "tags")
    .split(/[,，、]/)
    .map((tag) => tag.trim())
    .filter((tag, index, all) => tag.length > 0 && all.indexOf(tag) === index);
  return {
    deckId,
    frontText: textValue(formData, "frontText"),
    backText: textValue(formData, "backText"),
    imageUrl: nullableTextValue(formData, "imageUrl"),
    pronunciationText: nullableTextValue(formData, "pronunciationText"),
    exampleSentence: nullableTextValue(formData, "exampleSentence"),
    mnemonicHint: nullableTextValue(formData, "mnemonicHint"),
    tags,
  };
}

interface DeckEditorProps {
  readonly actions: FlashcardActions;
  readonly busy: boolean;
  readonly deck: FlashcardDeck;
  readonly error: string | null;
  readonly onClose: () => void;
}

function DeckEditor({ actions, busy, deck, error, onClose }: DeckEditorProps) {
  return (
    <Modal isOpen title="编辑卡片组" onClose={onClose}>
      <form
        className="flashcard-form"
        onSubmit={(event) => {
          event.preventDefault();
          const formData = new FormData(event.currentTarget);
          void actions
            .updateDeck({
              id: deck.id,
              title: textValue(formData, "title"),
              description: textValue(formData, "description"),
            })
            .then((saved) => {
              if (saved) onClose();
            });
        }}
      >
        <Input defaultValue={deck.title} label="卡片组名称" name="title" />
        <label className="field">
          <span className="field__label">说明</span>
          <textarea
            className="input flashcard-textarea"
            defaultValue={deck.description}
            maxLength={300}
            name="description"
          />
        </label>
        {error ? (
          <p className="flashcard-message flashcard-message--error" role="alert">
            {error}
          </p>
        ) : null}
        <Button disabled={busy} isLoading={busy} type="submit">
          保存修改
        </Button>
      </form>
    </Modal>
  );
}

interface CardEditorModalProps {
  readonly actions: FlashcardActions;
  readonly busy: boolean;
  readonly editor: CardEditor;
  readonly error: string | null;
  readonly onClose: () => void;
}

function CardEditorModal({ actions, busy, editor, error, onClose }: CardEditorModalProps) {
  const card = editor.mode === "edit" ? editor.card : null;
  const deckId = editor.mode === "create" ? editor.deckId : editor.card.deckId;
  return (
    <Modal
      description="图片只接受 HTTPS 地址或 /assets/ 下的本地资源。多个标签用逗号分隔。"
      isOpen
      title={card ? "编辑卡片" : "新建卡片"}
      onClose={onClose}
    >
      <form
        className="flashcard-form"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          const draft = cardDraftFromForm(event.currentTarget, deckId);
          const operation = card
            ? actions.updateCard({ ...draft, id: card.id })
            : actions.createCard(draft);
          void operation.then((saved) => {
            if (saved) onClose();
          });
        }}
      >
        <label className="field">
          <span className="field__label">正面文字</span>
          <textarea
            className="input flashcard-textarea"
            defaultValue={card?.frontText ?? ""}
            maxLength={1_000}
            name="frontText"
            required
          />
        </label>
        <label className="field">
          <span className="field__label">背面文字</span>
          <textarea
            className="input flashcard-textarea"
            defaultValue={card?.backText ?? ""}
            maxLength={2_000}
            name="backText"
            required
          />
        </label>
        <Input
          defaultValue={card?.imageUrl ?? ""}
          label="图片 URL"
          name="imageUrl"
          placeholder="https://… 或 /assets/…"
        />
        <Input
          defaultValue={card?.pronunciationText ?? ""}
          label="发音文本"
          maxLength={500}
          name="pronunciationText"
        />
        <Input
          defaultValue={card?.exampleSentence ?? ""}
          label="例句"
          maxLength={500}
          name="exampleSentence"
        />
        <Input
          defaultValue={card?.mnemonicHint ?? ""}
          label="联想提示"
          maxLength={500}
          name="mnemonicHint"
        />
        <Input
          defaultValue={card?.tags.join(", ") ?? ""}
          label="标签"
          name="tags"
          placeholder="英语, 水果"
        />
        {error ? (
          <p className="flashcard-message flashcard-message--error" role="alert">
            {error}
          </p>
        ) : null}
        <Button disabled={busy} isLoading={busy} type="submit">
          {card ? "保存卡片" : "创建卡片"}
        </Button>
      </form>
    </Modal>
  );
}

export interface FlashcardLibraryProps {
  readonly actions: FlashcardActions;
  readonly busy: boolean;
  readonly error?: string | null;
  readonly snapshot: FlashcardRepositorySnapshot;
}

export function FlashcardLibrary({ actions, busy, error = null, snapshot }: FlashcardLibraryProps) {
  const activeDecks = snapshot.decks.filter((deck) => deck.deletedAt === null);
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [editingDeck, setEditingDeck] = useState<FlashcardDeck | null>(null);
  const [cardEditor, setCardEditor] = useState<CardEditor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [importText, setImportText] = useState("");
  const [importMessage, setImportMessage] = useState("");
  const [exportText, setExportText] = useState("");
  const selectedDeck =
    activeDecks.find((deck) => deck.id === selectedDeckId) ?? activeDecks[0] ?? null;
  const activeCards = selectedDeck
    ? snapshot.cards.filter((card) => card.deckId === selectedDeck.id && card.deletedAt === null)
    : [];

  const createDeck = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    void actions
      .createDeck({
        title: textValue(formData, "title"),
        description: textValue(formData, "description"),
      })
      .then((saved) => {
        if (saved) form.reset();
      });
  };

  return (
    <div className="flashcard-library">
      <Card>
        <CardHeader>
          <Badge tone="primary">卡片组</Badge>
          <h2>创建学习主题</h2>
        </CardHeader>
        <CardBody>
          <form className="flashcard-deck-create" onSubmit={createDeck}>
            <Input label="卡片组名称" maxLength={80} name="title" required />
            <Input label="简短说明" maxLength={300} name="description" />
            <Button disabled={busy} isLoading={busy} type="submit">
              创建卡片组
            </Button>
          </form>
        </CardBody>
      </Card>

      {activeDecks.length === 0 ? (
        <EmptyState description="创建卡片组后即可添加正反面卡片。" title="还没有卡片组" />
      ) : (
        <div className="flashcard-library__workspace">
          <aside aria-label="卡片组列表" className="flashcard-deck-list">
            {activeDecks.map((deck) => (
              <div
                className="flashcard-deck-item"
                data-selected={deck.id === selectedDeck?.id}
                key={deck.id}
              >
                <button type="button" onClick={() => setSelectedDeckId(deck.id)}>
                  <strong>{deck.title}</strong>
                  <span>
                    {
                      snapshot.cards.filter(
                        (card) => card.deckId === deck.id && card.deletedAt === null,
                      ).length
                    }{" "}
                    张
                  </span>
                </button>
                <div className="inline-actions">
                  <Button size="sm" variant="ghost" onClick={() => setEditingDeck(deck)}>
                    编辑
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDeleteTarget({ id: deck.id, kind: "deck", name: deck.title })}
                  >
                    删除
                  </Button>
                </div>
              </div>
            ))}
          </aside>

          {selectedDeck ? (
            <section aria-labelledby="selected-deck-title" className="flashcard-card-list">
              <div className="flashcard-section-header">
                <div>
                  <h2 id="selected-deck-title">{selectedDeck.title}</h2>
                  <p>{selectedDeck.description}</p>
                </div>
                <Button onClick={() => setCardEditor({ mode: "create", deckId: selectedDeck.id })}>
                  新建卡片
                </Button>
              </div>
              {activeCards.length === 0 ? (
                <EmptyState
                  description="添加第一张卡片后，它会立即进入今日复习队列。"
                  title="这个卡片组还是空的"
                />
              ) : (
                activeCards.map((card) => (
                  <Card data-card-id={card.id} key={card.id}>
                    <CardBody>
                      <div className="flashcard-library-card">
                        <FlashcardImage alt={`${card.frontText}的图片`} imageUrl={card.imageUrl} />
                        <div>
                          <Badge>熟悉度 {card.familiarity}/5</Badge>
                          <h3>{card.frontText}</h3>
                          <p>{card.backText}</p>
                          {card.tags.length > 0 ? <small>{card.tags.join(" · ")}</small> : null}
                        </div>
                        <div className="inline-actions">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setCardEditor({ mode: "edit", card })}
                          >
                            编辑
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              setDeleteTarget({ id: card.id, kind: "card", name: card.frontText })
                            }
                          >
                            删除
                          </Button>
                        </div>
                      </div>
                    </CardBody>
                  </Card>
                ))
              )}
            </section>
          ) : null}
        </div>
      )}

      <details className="backup-drawer training-card">
        <summary>
          <span>
            <strong>备份与迁移</strong>
            <span>卡片只存在这台设备上。换设备或清理浏览器前，先导出一份。</span>
          </span>
          <Icon name="arrow-down" />
        </summary>
        <section aria-label="JSON 导入与导出" className="backup-drawer__section">
          <h3>用 JSON 文本导入或导出卡片</h3>
          <p>导入时会合并，本机较新的进度不会被覆盖。</p>
          <div className="flashcard-transfer-grid">
            <label className="field">
              <span className="field__label">导入 JSON</span>
              <textarea
                className="input flashcard-json"
                value={importText}
                onChange={(event) => setImportText(event.currentTarget.value)}
              />
            </label>
            <label className="field">
              <span className="field__label">导出 JSON</span>
              <textarea className="input flashcard-json" readOnly value={exportText} />
            </label>
          </div>
          {importMessage ? (
            <p className="flashcard-message" role="status">
              {importMessage}
            </p>
          ) : null}
          <div className="inline-actions">
            <Button
              disabled={busy || importText.trim().length === 0}
              variant="secondary"
              onClick={() => {
                setImportMessage("");
                void actions.importJson(importText).then((imported) => {
                  if (!imported) return;
                  setImportText("");
                  setImportMessage("已导入并合并。本机较新的进度和已删除的内容都保留不变。");
                });
              }}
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
        </section>
      </details>

      {editingDeck ? (
        <DeckEditor
          actions={actions}
          busy={busy}
          deck={editingDeck}
          error={error}
          onClose={() => setEditingDeck(null)}
        />
      ) : null}
      {cardEditor ? (
        <CardEditorModal
          actions={actions}
          busy={busy}
          editor={cardEditor}
          error={error}
          onClose={() => setCardEditor(null)}
        />
      ) : null}
      <ConfirmDialog
        confirmLabel="确认删除"
        description={
          deleteTarget?.kind === "deck"
            ? `“${deleteTarget.name}”及其中卡片会从学习界面隐藏，已有复习记录会保留。`
            : `“${deleteTarget?.name ?? "这张卡片"}”会从学习界面隐藏，已有复习记录会保留。`
        }
        isOpen={deleteTarget !== null}
        title={deleteTarget?.kind === "deck" ? "删除卡片组？" : "删除卡片？"}
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const operation =
            deleteTarget.kind === "deck"
              ? actions.deleteDeck(deleteTarget.id)
              : actions.deleteCard(deleteTarget.id);
          // Close the dialog either way so a failure message on the page is not hidden behind it.
          void operation.then(() => setDeleteTarget(null));
        }}
      />
    </div>
  );
}
