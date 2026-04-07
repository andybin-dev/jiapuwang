# 族谱网站

当前仓库已经初始化为 Next.js 16 + Prisma + SQLite 的一体化项目骨架。

## 本地启动

1. 安装依赖：`pnpm install`
2. 准备环境变量：复制 `.env.example` 为本地环境文件并填写 `AUTH_SECRET`
3. 生成数据库迁移：`pnpm db:migrate --name init`
4. 执行种子数据：`pnpm db:seed`
5. 启动开发环境：`pnpm dev`

## 默认管理员账号

- 账号：`admin`
- 密码：`ChangeMe123!`

首次登录后应尽快修改。
