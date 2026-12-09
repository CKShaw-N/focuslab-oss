# FocusLab 架构

## 设计目标

FocusLab 将稳定平台能力与可演进训练模块分离。页面不维护模块清单；模块入口由注册表和 Repository 快照生成。所有外部输入先经过 Zod，业务层依赖 Repository 接口而非具体存储。

## 分层

```mermaid
flowchart TD
  UI["App Router 页面与 React 组件"] --> Feature["features：交互与用例编排"]
  Feature --> Domain["modules / module-system / permissions：领域逻辑与类型"]
  Feature --> Repo["Repository 接口"]
  Repo --> Local["浏览器本地实现"]
  Repo --> Postgres["Prisma / PostgreSQL 实现"]
  Postgres --> DB["PostgreSQL / Supabase"]
```

| 层         | 目录                       | 责任                                              |
| ---------- | -------------------------- | ------------------------------------------------- |
| 路由与布局 | `src/app`                  | 儿童、家长、管理端布局，API 路由，错误、加载、404 |
| 基础组件   | `src/components`           | 可访问 UI、导航和布局组件                         |
| 功能编排   | `src/features`             | 页面状态、交互、Repository 调用                   |
| 训练领域   | `src/modules`              | 纯逻辑、Manifest、Schema、训练引擎                |
| 模块平台   | `src/module-system`        | 模块类型、注册、筛选、Repository 协议             |
| 权限       | `src/permissions`          | 角色、授权、时间和训练限制判定                    |
| 服务       | `src/services`             | Repository 的浏览器、HTTP、PostgreSQL 实现        |
| 数据库     | `src/database`             | Prisma Client、迁移、导入、种子和错误映射         |
| 校验与类型 | `src/schemas`、`src/types` | 跨域 Schema 与共享类型                            |

## 模块发现与渲染

`src/modules/catalog.ts` 汇总静态 Manifest；模块注册表负责元数据和配置。儿童首页读取 Repository 快照后，通过选择器生成入口，首页不硬编码功能卡片。

`src/features/module-content-registry.tsx` 是可执行 React 内容的静态映射。静态映射是安全边界：后台配置可以启停和排序已发布模块，但不能向浏览器注入或执行远程代码。添加新训练模块时，必须同时注册 Manifest 和受审查的渲染器。

## 数据与持久化

Repository 是存储切换边界：

- 本地实现用于当前浏览器内的训练和开发验收。
- PostgreSQL 实现用于模块与家长控制的持久化。
- Prisma Schema 使用外键 `Restrict`、软删除字段和不可变训练历史。
- 模块“卸载”更新 `ModuleInstallation.status`，不会级联删除训练数据。
- 本地数据导入使用来源指纹和回执保证幂等；导入成功也不会自动删除浏览器原数据。

## 权限边界

权限判定由 `src/permissions` 和服务端 API 共同执行，不能只依赖隐藏按钮。家长只能访问归属自己的儿童档案；儿童不能访问家长或管理路由；模块启停、家长授权、训练尺寸、模式、时间窗口和用量都会参与最终判定。

当前模拟身份服务只用于开发。生产环境必须用可信服务端会话替代，同时保留现有角色与归属校验。

## 外部输入

URL 参数、API 请求、Repository 数据、环境变量、本地存储、导入 JSON、模块配置和发布脚本参数均应在边界处用 Zod 校验。内部代码不使用 `any`；未知数据使用 `unknown`，校验后再进入领域层。

## 故障与可观测性

- App Router 提供根级加载、错误和 404 状态。
- API 使用统一安全响应头和结构化错误。
- `/api/health` 返回经 Zod 校验的版本、状态和时间。
- 操作日志保留模块配置审计摘要；生产环境应将应用日志接入集中式日志平台，且不得记录口令、连接串或儿童敏感信息。

## 已知架构债务

- 所有客户端调用尚未切换至 PostgreSQL Repository。
- 正式认证和数据库行级安全尚未落地。
- 少数复杂但内聚的文件较大；在行为测试覆盖下按用例拆分比一次性重构风险更低。
