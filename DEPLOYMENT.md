# 部署指南

## 环境变量

从 `.env.example` 创建 `.env`，只在服务器或密钥管理系统中填写真实值：

```text
DATABASE_URL=运行时连接，可使用 Supabase session pooler
DIRECT_URL=迁移连接，优先使用支持 IPv6 的 direct connection
FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN=false
SUPABASE_URL=Supabase 项目 HTTPS 地址
SUPABASE_ANON_KEY=Supabase 项目 anon key
SUPABASE_AUTH_REDIRECT_URL=https://你的正式域名/auth/reset
```

密码含特殊字符时必须进行 URL 百分号编码。以上变量都只能在服务端使用，禁止创建对应的 `NEXT_PUBLIC_*` 变量。正式环境必须保持本地监护人登录关闭，并在 Supabase Authentication 的 Redirect URLs 中登记同一个密码恢复地址。

在部署平台保存真实变量后执行严格自检。命令只输出字段名和检查结果，不输出密钥值：

```powershell
npm run release:check:production
```

创建发布候选版本前，先在已提交且干净的工作区检查交付结构：

```powershell
npm run release:candidate:check:strict
```

该命令检查发布所需脚本、文档、迁移、Git 环境文件边界和容器结构，不会读取密钥值，也不会自动部署。

## 原生 Node.js 部署

```powershell
npm ci
npm run release:check:production
npm run db:validate
npm run db:migrate:deploy
npm run db:seed
npm run build
npm run start
```

迁移必须在新应用实例接收流量前完成。种子命令是幂等的，只确保内置模块目录和安装状态存在，不创建真实家庭或儿童数据。

## Docker Compose

```powershell
Copy-Item docker.env.example docker.env
# 替换数据库密码、Supabase 地址、anon key 和正式密码恢复地址
docker compose --env-file docker.env config
docker compose --env-file docker.env build
docker compose --env-file docker.env up -d
docker compose --env-file docker.env --profile tools run --rm seed
```

Compose 会启动 PostgreSQL、先运行迁移，再启动非 root 的 Next.js standalone 容器。数据库数据保存在命名卷中。停止服务：

```powershell
docker compose --env-file docker.env down
```

除非已经完成并验证备份，不要使用 `down -v`。

## 健康检查

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

预期 HTTP 200，响应包含 `status: "ok"`、版本和 ISO 时间。容器健康检查也调用同一路由。

## Supabase

1. 使用距离主要用户最近的区域。
2. 为迁移创建独立、最小权限数据库角色。
3. 在部署平台配置 `DATABASE_URL` 和 `DIRECT_URL`，不要上传 `.env`。
4. 配置 `SUPABASE_URL`、`SUPABASE_ANON_KEY` 和 `/auth/reset` 正式回调，并加入 Supabase Redirect URLs 白名单。
5. 项目已使用 Supabase Auth 正式监护人账户；上线前执行生产环境自检，并确认本地监护人登录保持关闭。
6. 在独立测试数据库执行数据库集成测试。禁止对真实生产用户数据库运行 `test:db`。
7. 执行迁移、种子和应用健康检查，并根据部署边界评估 Supabase RLS。

## 发布与回滚

1. 备份数据库并记录迁移版本。
2. 在干净工作区运行 `npm run release:candidate:check:strict`、全部质量门禁与 `npm run release:check:production`。
3. 部署迁移，再部署同版本应用。
4. 检查健康、登录边界、儿童首页和至少一个训练流程。
5. 失败时回滚应用镜像。数据库回滚优先使用前向修复迁移；需要恢复备份时遵循 [备份与恢复指南](./BACKUP_AND_RESTORE.md)。

源码交付使用 `npm run package:source` 生成压缩包和 SHA256。压缩包排除依赖、构建产物、真实环境变量和临时设计文件。

正式部署前还必须按照 [发布签署指南](./RELEASE_SIGNOFF.md) 生成最终签署记录，并验证签署中的 Git 提交和源码制品 SHA256 与待部署内容完全一致。签署命令不会自动打标签、推送或部署。
