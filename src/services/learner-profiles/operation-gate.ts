// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/** In-memory lifetime only. Does not replace cross-tab coordination or authorization. */
export function createOperationGate() {
  let closed = false;
  let pending = 0;
  function run<T>(operation: () => T): T {
    if (closed) throw new Error("档案入口已关闭，请重新打开当前档案");
    pending++;
    let asynchronous = false;
    try {
      const result = operation();
      if (result instanceof Promise) {
        asynchronous = true;
        return result.finally(() => {
          pending--;
        }) as T;
      }
      return result;
    } finally {
      if (!asynchronous) pending--;
    }
  }
  return {
    run,
    pending: () => pending,
    // Revoke new operations immediately; already-started transactions keep their pinned target.
    invalidate: () => {
      closed = true;
    },
    close() {
      if (pending) throw new Error("档案仍有操作进行中，请等待保存或读取结束后再切换");
      closed = true;
    },
    wrap<T extends object>(target: T): T {
      // Bind methods to the real instance so repository private fields remain valid.
      return new Proxy(target, {
        get(object, property) {
          const value: unknown = Reflect.get(object, property);
          return typeof value === "function"
            ? (...args: unknown[]) => run(() => Reflect.apply(value, object, args))
            : value;
        },
      });
    },
  };
}
