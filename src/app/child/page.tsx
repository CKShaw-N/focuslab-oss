import type { Metadata } from "next";

import { ChildHome } from "@/features/child-home";

export const metadata: Metadata = {
  title: "儿童学习首页",
};

export default function ChildPortalPage() {
  return <ChildHome />;
}
