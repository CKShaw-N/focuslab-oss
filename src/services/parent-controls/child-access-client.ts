import { parentControlSnapshotSchema, type ParentControlSnapshot } from "@/permissions";

export async function loadChildAccessSnapshot(): Promise<ParentControlSnapshot> {
  const response = await fetch("/api/child-access", { cache: "no-store" });
  const body: unknown = await response.json();
  if (!response.ok) throw new Error("无法读取儿童训练权限");
  return parentControlSnapshotSchema.parse(body);
}
