# 族谱网站

当前仓库已经初始化为 Next.js 16 + Prisma + SQLite 的一体化项目骨架。

当前已完成功能：

1. 管理员登录与后台路由保护
2. 成员管理（新增、编辑、删除、搜索）
3. 关系管理（父子、母子、配偶，含防闭环校验）
4. 家谱树可视化（父系主线，支持节点详情与深度加载）
5. 资料管理（上传、绑定成员、检索、删除、文件访问）
6. 操作日志页面与日志 API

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

## 备份与部署

1. 执行备份：pnpm backup
2. 部署说明：docs/deployment.md
