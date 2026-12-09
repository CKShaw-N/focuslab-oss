import type { Metadata } from "next";
import Link from "next/link";

import { ChildHome } from "@/features/child-home";

export const metadata: Metadata = {
  title: "儿童学习首页",
};

export default function ChildPortalPage() {
  return (
    <>
      <Link className="button button--secondary button--md" href="/child/tasks">
        待办清单
      </Link>
      <Link className="button button--secondary button--md" href="/child/notebook">
        专注笔记本
      </Link>
      <ChildHome />
    </>
  );
}
