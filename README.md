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

## Docker 打包与运行

1. 构建镜像
- 运行：docker build -t family-genealogy-site:latest .

2. 启动容器（推荐使用 compose）
- 运行：docker compose up -d --build
- 首次初始化（注入默认管理员账号）可运行：RUN_DB_SEED=true docker compose up -d --build

3. 直接运行容器（不使用 compose）
- 运行：docker run -d \
  --name family-genealogy-site \
  -p 3000:3000 \
  -e AUTH_SECRET="your-strong-secret" \
  -e AUTH_COOKIE_SECURE="false" \
  -e DATA_DIR=/app/data \
  -e DB_FILE_PATH=/app/data/dev.db \
  -e UPLOAD_DIR=/app/data/uploads \
  -v "$(pwd)/data:/app/data" \
  family-genealogy-site:latest

## 环境变量建议

1. 必填
- AUTH_SECRET：登录会话签名密钥。

2. 数据存储（推荐保留默认）
- DATA_DIR：默认 `./data`（容器内建议 `/app/data`）。
- DB_FILE_PATH：数据库文件路径，默认 `./data/dev.db`。
- DATABASE_URL：可直接覆盖 Prisma 数据源；留空时会自动使用 `file:${DB_FILE_PATH}`。
- UPLOAD_DIR：上传文件目录，默认 `./data/uploads`。

3. 启动行为
- RUN_DB_MIGRATIONS：默认 `true`，容器启动时执行 `prisma migrate deploy`。
- RUN_DB_SEED：默认 `false`，仅首次初始化时建议设为 `true`。

4. 其他可选
- PORT：默认 `3000`。
- SEED_ADMIN_USERNAME / SEED_ADMIN_PASSWORD：种子管理员账号密码。
- AUTH_COOKIE_SECURE：是否给登录 Cookie 添加 Secure 标记（默认自动按请求协议判断；若通过局域网 IP 使用 http 访问，可设置为 `false`）。

## 备份与部署

1. 执行备份：pnpm backup
2. 部署说明：docs/deployment.md
