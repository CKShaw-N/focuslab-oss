import { parentControlSnapshotSchema, type ParentControlSnapshot } from "@/permissions";

const CHILD_ACCESS_TIMEOUT_MS = 10_000;

export async function loadChildAccessSnapshot(): Promise<ParentControlSnapshot> {
  let response: Response;
  try {
    response = await fetch("/api/child-access", {
      cache: "no-store",
      signal:
        typeof AbortSignal.timeout === "function"
          ? AbortSignal.timeout(CHILD_ACCESS_TIMEOUT_MS)
          : null,
    });
  } catch {
    throw new Error("网络连接不稳定，暂时读取不到训练权限");
  }
  // Check the status before parsing: an error page is HTML, and its parse error means nothing to a child.
  if (!response.ok) throw new Error("无法读取儿童训练权限");
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("无法读取儿童训练权限");
  }
  return parentControlSnapshotSchema.parse(body);
}
