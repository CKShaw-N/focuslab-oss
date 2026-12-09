# 模块开发指南

## 原则

新训练功能必须作为模块接入，不得在首页写死入口。模块配置、训练设置和输入均要有明确 TypeScript 类型与 Zod Schema。模块被停用或卸载后，历史数据仍须可查询。

## 建议结构

```text
src/modules/<module-id>/
  constants.ts
  manifest.ts
  schemas.ts
  types.ts
  engine.ts
  *.test.ts

src/features/<module-id>/
  <module>-app.tsx
  use-<module>.ts
  *.test.tsx

src/services/<module-id>/
  <repository-implementation>.ts
  <repository-implementation>.test.ts
```

## 接入步骤

1. 选择稳定、唯一、URL 安全的模块 ID；发布后不要改名。
2. 在 `src/modules/<module-id>/manifest.ts` 声明名称、版本、路由、类别、年龄、设备、权限、可配置和可卸载属性。
3. 使用 `src/module-system/schemas.ts` 校验 Manifest，并加入 `src/modules/catalog.ts`。
4. 为模块设置、会话、导入数据和 Repository Envelope 定义 Zod Schema；由 Schema 推导类型，避免重复声明。
5. 将纯训练逻辑放在 `src/modules`，React 交互放在 `src/features`，存储放在 `src/services`。
6. 在 `src/features/module-content-registry.tsx` 增加经过代码审查的渲染器。不要从后台或数据库加载可执行组件路径。
7. 如需持久化，先定义 Repository 接口，再实现本地或 PostgreSQL 适配器。UI 不得直接读写 `localStorage` 或 Prisma。
8. 通过模块系统和权限引擎生成首页入口、访问许可和后台状态。
9. 添加领域、组件、Repository、权限、E2E 测试，并更新本文件和对应阶段维护文档。

## 不变量

- Manifest 与所有外部配置必须通过 Zod。
- 禁止 `any`；边界未知值使用 `unknown`。
- 模块列表、首页入口和排序来自配置快照。
- 卸载只改变安装状态，不物理删除训练、任务、复习或审计记录。
- API 必须重新验证角色、归属和请求体；客户端判断不是授权。
- 设置升级要提供向后兼容默认值或显式迁移。
- 历史会话保存当时的设置快照，不能被新设置改写。

## 测试清单

- Manifest 合法且 ID 唯一。
- Schema 接受合法输入并拒绝未知、越界或恶意输入。
- 训练引擎在边界值和固定随机源下可重复。
- Repository 可恢复损坏数据，写入失败不会覆盖有效快照。
- 启停、排序、首页显示和卸载不破坏其他模块。
- 家长拒绝授权后，直接访问模块路由仍被服务端边界拦截。
- 键盘、屏幕阅读器名称、焦点和响应式布局可用。
- `lint`、`typecheck`、`test`、`test:coverage`、`build`、`test:e2e` 全部通过。

## 版本升级

Manifest 的 `version` 表示已发布模块代码版本。数据结构升级使用独立 Schema 版本和迁移，不要仅依赖 Manifest 版本。迁移必须幂等、可测试、可回滚，并先备份生产数据。
