# 族谱网站部署说明

## 1. 环境要求

1. Node.js 20+
2. pnpm 10+
3. 可写入磁盘目录（用于 SQLite 与 uploads）

## 2. 首次部署步骤

1. 安装依赖
- 运行：pnpm install

2. 配置环境变量
- 复制 .env.example 到本地环境文件
- 重点检查：AUTH_SECRET

3. 初始化数据库
- 运行：pnpm db:migrate --name init
- 运行：pnpm db:seed

4. 构建与启动
- 运行：pnpm build
- 运行：pnpm start

## 3. 常见运维操作

1. 备份数据
- 运行：pnpm backup
- 备份目录：backups/时间戳

2. 查看日志
- 打开后台日志页面 /logs
- 或调用 API /api/logs

3. 检查构建状态
- 运行：pnpm lint
- 运行：pnpm build

## 4. 生产建议

1. AUTH_SECRET 使用高强度随机字符串。
2. 将 uploads 与 SQLite 数据文件挂载到持久化卷。
3. 仅内网开放管理端，避免公网直接暴露。
4. 定期执行备份并验证恢复流程。
