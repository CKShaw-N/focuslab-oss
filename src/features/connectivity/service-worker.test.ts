// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

/** A same-origin response, as a browser reports it to a service worker. */
class BasicResponse extends Response {
  override get type(): ResponseType {
    return "basic";
  }

  override clone(): Response {
    const copy = super.clone();
    return new BasicResponse(copy.body, copy);
  }
}

/** Runs public/sw.js against an in-memory Cache API and a scripted network. */
function loadWorker(network: (url: string) => Response | Promise<Response>) {
  const stores = new Map<string, Map<string, Response>>();
  const keyOf = (request: Request | string) =>
    typeof request === "string" ? new URL(request, "https://app.test").href : request.url;
  const caches = {
    open: async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name)!;
      return {
        match: async (request: Request | string) => store.get(keyOf(request))?.clone(),
        put: async (request: Request | string, response: Response) => {
          store.set(keyOf(request), response);
        },
        keys: async () => [...store.keys()].map((url) => new Request(url)),
        delete: async (request: Request) => store.delete(request.url),
      };
    },
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
  };
  const listeners = new Map<string, (event: unknown) => void>();
  const self = {
    location: new URL("https://app.test/"),
    addEventListener: (type: string, listener: (event: unknown) => void) =>
      listeners.set(type, listener),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  };
  const fetchMock = vi.fn(async (input: Request | string) => {
    const response = await network(keyOf(input));
    return new BasicResponse(response.body, response);
  });
  const source = readFileSync(join(process.cwd(), "public/sw.js"), "utf8");
  new Function("self", "caches", "fetch", source)(self, caches, fetchMock);

  async function request(url: string, init: { mode?: string } = {}) {
    let answer: Promise<Response> | undefined;
    const waits: Promise<unknown>[] = [];
    const req = new Request(`https://app.test${url}`);
    Object.defineProperty(req, "mode", { value: init.mode ?? "cors" });
    listeners.get("fetch")!({
      request: req,
      respondWith: (value: Promise<Response>) => (answer = value),
      waitUntil: (value: Promise<unknown>) => waits.push(value),
    });
    await Promise.all(waits);
    return answer;
  }
  async function install() {
    const waits: Promise<unknown>[] = [];
    listeners.get("install")!({ waitUntil: (value: Promise<unknown>) => waits.push(value) });
    await Promise.all(waits);
  }
  return { request, install, stores, fetchMock };
}

const html = (body: string) =>
  new Response(body, { status: 200, headers: { "content-type": "text/html" } });

describe("offline service worker", () => {
  it("saves the child home and its built files on install", async () => {
    const worker = loadWorker((url) =>
      url.endsWith("/child")
        ? html('<script src="/_next/static/chunks/app.js"></script>')
        : new Response("js"),
    );
    await worker.install();
    expect([...worker.stores.get("focuslab-pages-v1")!.keys()]).toEqual(["https://app.test/child"]);
    expect([...worker.stores.get("focuslab-static-v1")!.keys()]).toEqual([
      "https://app.test/_next/static/chunks/app.js",
    ]);
  });

  it("serves a saved page, then the saved home, when the network is down", async () => {
    let online = true;
    const worker = loadWorker((url) => {
      if (!online) throw new TypeError("offline");
      return html(`page ${new URL(url).pathname}`);
    });
    await (await worker.request("/child", { mode: "navigate" }))!.text();
    await (await worker.request("/child/notebook", { mode: "navigate" }))!.text();
    online = false;
    expect(await (await worker.request("/child/notebook", { mode: "navigate" }))!.text()).toBe(
      "page /child/notebook",
    );
    expect(await (await worker.request("/child/tasks", { mode: "navigate" }))!.text()).toBe(
      "page /child",
    );
  });

  it("never saves guardian pages or server answers", async () => {
    const worker = loadWorker(() => html("private"));
    await (await worker.request("/parent", { mode: "navigate" }))!.text();
    expect(worker.stores.get("focuslab-pages-v1")?.size ?? 0).toBe(0);
    expect(await worker.request("/api/child-access")).toBeUndefined();
  });

  it("answers built files from the saved copy without asking the network again", async () => {
    const worker = loadWorker(() => new Response("chunk"));
    await (await worker.request("/_next/static/chunks/a.js"))!.text();
    await (await worker.request("/_next/static/chunks/a.js"))!.text();
    expect(worker.fetchMock).toHaveBeenCalledTimes(1);
  });
});
