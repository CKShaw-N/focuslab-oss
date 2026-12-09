# 测试指南

## 质量门禁

每次发布必须按顺序执行：

```powershell
npm ci
npm run release:check
npm run release:candidate:check
npm run lint
npm run typecheck
npm run test
npm run test:coverage
npm run build
npm run test:db
npm run test:e2e
npm run package:source
npm run release:signoff:draft
npm run release:signoff:verify
```

任一命令失败都不能声明发布完成。

## 测试层级

| 层级       | 命令                      | 重点                                       |
| ---------- | ------------------------- | ------------------------------------------ |
| 静态检查   | `lint`、`typecheck`       | 规范、严格类型、无警告                     |
| 单元测试   | `test`                    | Schema、引擎、选择器、Repository           |
| 组件测试   | `test`                    | 键盘、可访问名称、状态与错误               |
| 覆盖率     | `test:coverage`           | 防止关键分支无测试                         |
| 数据库集成 | `test:db`                 | 真实 PostgreSQL 约束、事务、归属和历史保留 |
| 端到端     | `test:e2e`                | 三端关键流程、权限、响应式和卸载           |
| 生产构建   | `build`                   | App Router、服务端/客户端边界和打包        |
| 发布自检   | `release:check`           | 数据库、正式认证配置和服务端密钥边界       |
| 候选结构   | `release:candidate:check` | 脚本、文件、迁移、环境文件和容器结构       |
| 发布签署   | `release:signoff:verify`  | 提交、源码制品 SHA256、迁移和签署证据      |

本机门禁使用 `npm run release:check`，允许 localhost 数据库和本机密码恢复回调。部署平台在注入正式密钥后必须额外执行：

```powershell
npm run release:check:production
```

严格模式会拒绝占位值、localhost、非 HTTPS 密码恢复地址、生产环境本地监护人登录和 `NEXT_PUBLIC_*` 密钥暴露。失败信息不会包含环境变量的实际值。

阶段开发期间可使用候选结构开发检查；准备创建发布候选标签前，必须先提交全部文件并运行严格检查：

```powershell
npm run release:candidate:check
# 提交后确认 git status 干净
npm run release:candidate:check:strict
```

严格候选检查会拒绝脏工作区，但不会自动提交、打标签、推送或部署。

发布签署草稿可在阶段开发中验证格式。最终签署只能在提交后执行，并要求显式确认生产环境、全部质量门禁、数据库、E2E、容器、备份和人工冒烟。完整命令与输出文件见 `RELEASE_SIGNOFF.md`。

## 数据库测试

`test:db` 使用 `DATABASE_URL`，会创建并清理测试夹具。只允许连接到明确可用于测试的数据库；禁止在真实生产用户数据库上运行破坏性测试。测试使用唯一标识隔离并验证：

- 家长不能读取其他家庭的儿童。
- 无效模块写入事务回滚。
- 模块卸载保留训练历史。
- 重复导入保持幂等。

## E2E

Playwright 配置会启动独立 Next.js 服务并使用 Chromium。为减少共享状态竞争，发布验收建议使用一个 worker：

```powershell
npm run test:e2e -- --workers=1
```

失败时优先查看 `test-results` 中的错误上下文和 trace。不要通过延长固定等待掩盖竞态；应等待可访问状态或明确响应。

## 手动验收矩阵

- 390×844、768×1024、1024×768、1366×768、1920×1080。
- 键盘 Tab、Enter、Space、Escape 和焦点恢复。
- 儿童、家长、管理员身份边界。
- 模块启停、排序、首页显示、卸载与历史保留。
- 无网络、损坏本地数据、无效 JSON、数据库不可用。
- `/api/health` 返回 200、`status: "ok"` 和正确版本。
