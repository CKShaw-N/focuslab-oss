// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, useRef, useState } from "react";
import { FocusBar } from "@/components/training";
import { Button } from "@/components/ui";
import {
  choicesFor,
  clipMedia,
  listeningAnswerMatches,
  movieClips,
  movieSourceFor,
  type ClipMedia,
  type MovieClip,
} from "@/modules/language-learning/movie-clips";
import type { LanguageRecord } from "@/modules/language-learning/learning";

export type ListeningMode = "choose" | "type";
type Attempt = LanguageRecord["attempts"][number];

export interface MovieListeningProps {
  readonly indexes: readonly number[];
  readonly mode: ListeningMode;
  readonly seconds: number;
  /** True once parent time limits stop the round; checked again every second. */
  readonly blocked: boolean;
  readonly onFinish: (attempts: Attempt[]) => void;
  readonly onQuit: () => void;
}

export function ClipCredit({ clip }: { readonly clip: MovieClip }) {
  const source = movieSourceFor(clip);
  return (
    <p className="movie-credit">
      片段出自《
      <a href={source.pageUrl} target="_blank" rel="noopener noreferrer" lang="en">
        {source.title}
      </a>
      》（{source.year}） · <span lang="en">{source.author}</span> ·{" "}
      <a href={source.licenceUrl} target="_blank" rel="noopener noreferrer">
        {source.licence}
      </a>{" "}
      · 来自 Wikimedia Commons · 已剪成短片段
    </p>
  );
}

function sameMedia(currentSrc: string, media: ClipMedia) {
  if (!currentSrc) return false;
  const strip = (value: string) => value.split("#")[0] ?? value;
  return strip(currentSrc) === new URL(strip(media.src), window.location.href).href;
}

export function MovieListening({ indexes, mode, blocked, onFinish, onQuit }: MovieListeningProps) {
  const [position, setPosition] = useState(0);
  const [choices] = useState(() => indexes.map((index) => choicesFor(index)));
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<boolean | null>(null);
  const [playError, setPlayError] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [played, setPlayed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const stopAt = useRef<number | null>(null);
  const answerRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const clipIndex = indexes[position] ?? 0;
  const clip = movieClips[clipIndex] ?? movieClips[0];
  const media = clipMedia(clip);

  useEffect(() => {
    if (feedback !== null) nextRef.current?.focus();
    else if (mode === "type") answerRef.current?.focus();
  }, [position, feedback, mode]);

  // Stop on the frame the line ends. timeupdate only fires about four times a second,
  // which can let the start of the next line slip through.
  const frame = useRef<number | null>(null);
  function stopWatching() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }
  function watch() {
    const video = videoRef.current;
    if (!video || stopAt.current === null) return;
    if (video.currentTime >= stopAt.current) {
      video.pause();
      stopAt.current = null;
      setPlaying(false);
      stopWatching();
      return;
    }
    frame.current = requestAnimationFrame(watch);
  }
  useEffect(() => stopWatching, []);

  async function play(rate = 1) {
    const video = videoRef.current;
    if (!video || blocked) return;
    const active = media.find((entry) => sameMedia(video.currentSrc, entry)) ?? media[0];
    setPlayError(false);
    stopWatching();
    try {
      video.pause();
      video.playbackRate = rate;
      stopAt.current = active.end;
      if (Math.abs(video.currentTime - active.start) > 0.05) {
        // Wait for the seek so the clip never starts with a frame from somewhere else.
        const seeked = new Promise<void>((resolve) =>
          video.addEventListener("seeked", () => resolve(), { once: true }),
        );
        video.currentTime = active.start;
        await Promise.race([seeked, new Promise((resolve) => setTimeout(resolve, 3000))]);
      }
      await video.play();
      setPlaying(true);
      setPlayed(true);
      frame.current = requestAnimationFrame(watch);
    } catch {
      stopAt.current = null;
      setPlaying(false);
      setPlayError(true);
    }
  }

  function record(value: string, correct: boolean) {
    if (feedback !== null || blocked) return;
    videoRef.current?.pause();
    stopWatching();
    setAttempts([...attempts, { itemIndex: clipIndex, answer: value.slice(0, 200), correct }]);
    setFeedback(correct);
  }

  function next() {
    if (feedback === null || blocked) return;
    if (position + 1 < indexes.length) {
      setPosition(position + 1);
      setAnswer("");
      setFeedback(null);
      setPlayError(false);
      setPlaying(false);
      setPlayed(false);
    } else onFinish(attempts);
  }

  return (
    <>
      <FocusBar
        summary={
          <span className="focus-bar__key">
            <strong>
              {position + 1}/{indexes.length}
            </strong>
          </span>
        }
        title="电影片段听力"
      >
        <Button variant="secondary" onClick={onQuit}>
          结束本轮练习
        </Button>
      </FocusBar>
      <div className="language-panel focus-surface__stage" data-stage="movie">
        <h2>听一听，这句英文说的是什么？</h2>
        <div className="movie-stage">
          <video
            key={clip.id}
            ref={videoRef}
            className="movie-video"
            preload="metadata"
            playsInline
            aria-label="电影片段"
            onTimeUpdate={(event) => {
              // Backup for when animation frames are paused, e.g. a hidden tab.
              const video = event.currentTarget;
              if (stopAt.current !== null && video.currentTime >= stopAt.current) {
                video.pause();
                stopAt.current = null;
                setPlaying(false);
              }
            }}
            onPause={() => setPlaying(false)}
          >
            {media.map((entry, index) => (
              <source
                key={entry.src}
                src={entry.src}
                type={entry.type}
                onError={index === media.length - 1 ? () => setPlayError(true) : undefined}
              />
            ))}
          </video>
        </div>
        <div className="inline-actions">
          <Button disabled={blocked || playing} onClick={() => void play()}>
            {played ? "再看一遍" : "播放片段"}
          </Button>
          <Button variant="secondary" disabled={blocked || playing} onClick={() => void play(0.75)}>
            慢速再听
          </Button>
        </div>
        {playError && (
          <p role="alert">
            这段暂时播放不了，可能是网络连不上 Wikimedia
            Commons，或这台设备不支持这种视频格式。可以稍后再试，或跳过这一题。
            {feedback === null && (
              <Button variant="ghost" size="sm" onClick={() => record("", false)}>
                跳过这一题
              </Button>
            )}
          </p>
        )}
        <ClipCredit clip={clip} />
        {feedback === null &&
          (mode === "choose" ? (
            <div className="movie-choices" role="group" aria-label="选出你听到的话">
              {(choices[position] ?? []).map((choice) => (
                <Button
                  key={choice}
                  variant="secondary"
                  lang="en"
                  disabled={blocked}
                  onClick={() => record(choice, listeningAnswerMatches(choice, clip))}
                >
                  {choice}
                </Button>
              ))}
            </div>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (answer.trim()) record(answer.trim(), listeningAnswerMatches(answer, clip));
              }}
            >
              <label>
                你听到的话
                <input
                  ref={answerRef}
                  lang="en"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={200}
                  value={answer}
                  disabled={blocked}
                  onChange={(event) => setAnswer(event.target.value)}
                />
              </label>
              <Button type="submit" disabled={blocked || !answer.trim()}>
                检查答案
              </Button>
            </form>
          ))}
        {feedback !== null && (
          <div role="status">
            <p>{feedback ? "听对了" : "再听一遍试试"}</p>
            <p>
              原句：<strong lang="en">{clip.transcript}</strong>
            </p>
            <p>意思：{clip.meaning}</p>
            {mode === "type" && <p>大小写、标点和撇号不影响评分。</p>}
            <Button ref={nextRef} disabled={blocked} onClick={next}>
              {position + 1 < indexes.length ? "下一段" : "查看结果"}
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
