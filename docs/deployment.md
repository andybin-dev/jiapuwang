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
- 首次初始化如需自动注入管理员账号，可运行：`RUN_DB_SEED=true docker compose up -d --build`（初始化后建议恢复为 `false`）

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
- AUTH_COOKIE_SECURE：是否强制设置登录 Cookie 为 Secure（默认按请求协议自动判断；如通过局域网 IP 以 http 访问，可设为 `false`；如在反代/HTTPS 场景下协议识别不正确，可设为 `true`）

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

## 5.1 常见问题（FAQ）

### 1) 使用局域网 IP 访问无法登录，但 localhost 正常

现象：在 `http://localhost:3000` 登录正常，但改用 `http://<局域网IP>:3000` 访问时，登录后仍会被跳回 `/login` 或提示未登录。

原因：浏览器会拒绝在 HTTP 连接下写入带 `Secure` 标记的 Cookie（某些浏览器对 `localhost` 有特殊处理，因此表现为 localhost 正常、IP 不正常）。

解决：

1. 局域网 **HTTP** 访问时，显式关闭 Secure Cookie：
- Compose：`AUTH_COOKIE_SECURE=false docker compose up -d --build`
- 直接运行：在 `docker run` 增加 `-e AUTH_COOKIE_SECURE="false"`

2. 如果你通过 **HTTPS 反向代理** 对外访问，但容器内是 HTTP：
- 确保反代传递 `X-Forwarded-Proto: https`（或标准 `Forwarded: proto=https`）
- 若协议识别仍不稳定，可显式设置：`AUTH_COOKIE_SECURE=true`

## 6. 生产建议

1. AUTH_SECRET 使用高强度随机字符串。
2. 将 uploads 与 SQLite 数据文件挂载到持久化卷。
3. 仅内网开放管理端，避免公网直接暴露。
4. 定期执行备份并验证恢复流程。

## 7. 镜像导出与离线分发

适用于无法直接访问镜像仓库，或需要将镜像交付到内网环境的场景。

1. 构建镜像
- 运行：docker build -t family-genealogy-site:latest .

2. 导出镜像为 tar 文件
- 运行：docker save -o family-genealogy-site_latest.tar family-genealogy-site:latest

3. 可选：压缩镜像文件（便于传输）
- 运行：gzip -f family-genealogy-site_latest.tar
- 压缩后文件名：family-genealogy-site_latest.tar.gz

4. 在目标机器导入镜像
- 未压缩 tar：docker load -i family-genealogy-site_latest.tar
- 已压缩 tar.gz：gunzip -c family-genealogy-site_latest.tar.gz | docker load

5. 校验镜像是否导入成功
- 运行：docker images | grep family-genealogy-site

6. 导入后启动容器（示例）
- Compose 方式：docker compose up -d
- 直接运行方式：docker run -d --name family-genealogy-site -p 3000:3000 family-genealogy-site:latest

## 8. 一键命令模板（推荐）

1. 本机构建并导出（自动使用日期标签）

```bash
APP_NAME="family-genealogy-site"
TAG="$(date +%Y%m%d-%H%M%S)"
IMAGE="${APP_NAME}:${TAG}"
ARCHIVE="${APP_NAME}_${TAG}.tar"

docker build -t "${IMAGE}" -t "${APP_NAME}:latest" . && \
docker save -o "${ARCHIVE}" "${IMAGE}" && \
gzip -f "${ARCHIVE}"

echo "导出完成: ${ARCHIVE}.gz"
```

2. 目标机一键导入（以 gz 文件为例）

```bash
ARCHIVE_GZ="family-genealogy-site_20260513-120000.tar.gz"
gunzip -c "${ARCHIVE_GZ}" | docker load
docker images | grep family-genealogy-site
```

3. 导入后直接运行（latest 标签）

```bash
docker run -d \
  --name family-genealogy-site \
  -p 3000:3000 \
  -e AUTH_SECRET="your-strong-secret" \
  -e DATA_DIR=/app/data \
  -e DB_FILE_PATH=/app/data/dev.db \
  -e UPLOAD_DIR=/app/data/uploads \
  -v "$(pwd)/data:/app/data" \
  family-genealogy-site:latest
```

## 9. 脚本化执行（仓库内置）

仓库已内置镜像导出与导入脚本，建议优先使用。

1. 导出镜像（默认会压缩）
- 运行：pnpm docker:export
- 默认输出目录：`releases/`

2. 指定标签导出
- 运行：TAG=20260513-120000 pnpm docker:export

3. 关闭压缩（导出 tar）
- 运行：COMPRESS=false pnpm docker:export

4. 导入镜像文件
- 运行：pnpm docker:import -- ./releases/family-genealogy-site_20260513-120000.tar.gz

5. 直接调用脚本（可选）
- 导出：sh scripts/export-image.sh
- 导入：sh scripts/import-image.sh ./releases/your-image.tar.gz
