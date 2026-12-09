# 备份与恢复

## 目标

建议生产环境至少每日自动备份，重要发布和迁移前额外创建一次备份。初始目标可设为 RPO 24 小时、RTO 4 小时，并根据真实业务要求收紧。

## 需要保护的内容

- PostgreSQL 数据、Schema 和迁移历史。
- 部署平台中的环境变量与密钥配置。
- 对象存储中的卡片图片或其他文件（如后续启用）。
- 与发布版本对应的源码包和 SHA256。

不要把数据库备份、`.env` 或连接串提交到 Git。

## PostgreSQL 逻辑备份

在已安全配置 `DATABASE_URL` 的受控终端中：

```powershell
pg_dump --format=custom --no-owner --no-acl --file=focuslab.backup $env:DATABASE_URL
Get-FileHash focuslab.backup -Algorithm SHA256
```

备份应加密保存到独立区域，并定期执行恢复演练。Supabase 托管备份策略和保留期取决于当前套餐，应在控制台确认。

## 恢复流程

1. 暂停写入并记录故障时间。
2. 创建全新的隔离 PostgreSQL 实例，不要直接覆盖生产。
3. 校验备份 SHA256。
4. 恢复：

```powershell
pg_restore --clean --if-exists --no-owner --no-acl --dbname=$env:RESTORE_DATABASE_URL focuslab.backup
```

5. 将测试环境连接到恢复实例。
6. 运行 `npm run db:validate`、`npm run test:db` 和关键只读检查。
7. 验证用户与儿童归属、模块安装状态、训练历史、复习记录、任务和迁移回执。
8. 经负责人批准后再切换生产连接。

## 验证历史保留

恢复后必须抽查已卸载模块仍有关联 `TrainingSession`、`TrainingEvent` 和复习数据；不要通过删除外键约束来解决恢复错误。

## 浏览器本地数据

当前部分功能仍使用浏览器 Repository。数据库备份不包含这些数据。用户清理浏览器数据前，应先完成带回执的服务端导入；即使导入成功，也应给用户明确确认和恢复窗口，而不是自动删除本地历史。
