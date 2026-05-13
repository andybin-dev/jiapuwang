# 族谱网站部署说明

## 1. 环境要求

1. Node.js 20+
2. pnpm 10+
3. 可写入磁盘目录（用于 SQLite 与 uploads）

## 2. 首次部署步骤（Node 方式）

1. 安装依赖
- 运行：pnpm install

2. 配置环境变量
- 复制 .env.example 到本地环境文件
- 必填：AUTH_SECRET
- 可选覆盖：DATABASE_URL（SQLite 场景通常不需要）

3. 初始化数据库
- 运行：pnpm db:migrate --name init
- 运行：pnpm db:seed

4. 构建与启动
- 运行：pnpm build
- 运行：pnpm start

## 3. Docker 部署（推荐）

1. 构建镜像
- 运行：docker build -t family-genealogy-site:latest .

2. 使用 Compose 启动
- 运行：docker compose up -d --build
- 默认将宿主机 `./data` 挂载到容器 `/app/data`，用于持久化 SQLite 与上传文件。

3. 数据库路径配置入口
- 优先级：DATABASE_URL > DB_FILE_PATH > DATA_DIR
- 当 DATABASE_URL 未设置时，启动脚本自动设置：`DATABASE_URL=file:${DB_FILE_PATH}`
- 默认值：
  - DATA_DIR=/app/data（容器内）
  - DB_FILE_PATH=/app/data/dev.db
  - UPLOAD_DIR=/app/data/uploads

4. 首次初始化建议
- 保持 `RUN_DB_MIGRATIONS=true`（默认）
- 如需自动注入管理员初始账号，临时设置 `RUN_DB_SEED=true`，初始化后建议改回 `false`

## 4. 环境变量清单

1. 必填
- AUTH_SECRET：JWT 签名密钥。

2. 数据与持久化
- DATABASE_URL：Prisma 连接字符串（可选，显式覆盖）
- DB_FILE_PATH：SQLite 文件路径（默认 /app/data/dev.db）
- DATA_DIR：数据根目录（默认 /app/data）
- UPLOAD_DIR：上传目录（默认 /app/data/uploads）

3. 启动行为
- RUN_DB_MIGRATIONS：是否启动时执行 prisma migrate deploy（默认 true）
- RUN_DB_SEED：是否启动时执行 prisma db seed（默认 false）

4. 其他
- PORT：服务端口（默认 3000）
- SEED_ADMIN_USERNAME：种子管理员用户名（默认 admin）
- SEED_ADMIN_PASSWORD：种子管理员密码（默认 ChangeMe123!）

## 5. 常见运维操作

1. 备份数据
- 运行：pnpm backup
- 备份目录：backups/时间戳

2. 查看日志
- 打开后台日志页面 /logs
- 或调用 API /api/logs

3. 检查构建状态
- 运行：pnpm lint
- 运行：pnpm build

## 6. 生产建议

1. AUTH_SECRET 使用高强度随机字符串。
2. 将 uploads 与 SQLite 数据文件挂载到持久化卷。
3. 仅内网开放管理端，避免公网直接暴露。
4. 定期执行备份并验证恢复流程。
