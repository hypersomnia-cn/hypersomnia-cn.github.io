# 中枢嗜睡疾病中文资料库 - 网站代码仓库 (`hypersomnia-cn.github.io`)

[![Website CI](https://github.com/hypersomnia-cn/hypersomnia-cn.github.io/actions/workflows/check.yml/badge.svg)](https://github.com/hypersomnia-cn/hypersomnia-cn.github.io/actions/workflows/check.yml)
[![Pages Deployment](https://github.com/hypersomnia-cn/hypersomnia-cn.github.io/actions/workflows/publish.yml/badge.svg)](https://github.com/hypersomnia-cn/hypersomnia-cn.github.io/actions/workflows/publish.yml)
[![Live Site](https://img.shields.io/badge/Live-hypersomnia--cn.github.io-blue)](https://hypersomnia-cn.github.io)

[中枢嗜睡疾病中文资料库](https://hypersomnia-cn.github.io) 的前端工程，基于 Next.js 16 (Static Export)、React 19、TypeScript、Tailwind CSS、next-intl 与 Unified / Remark 构建，静态导出后部署于 GitHub Pages。

词条与量表数据存放在独立的 [content](https://github.com/hypersomnia-cn/content) 仓库中。

## 参与贡献

- **内容修改**（词条、量表、文章）：请前往 [hypersomnia-cn/content](https://github.com/hypersomnia-cn/content)
- **功能改进或 Bug 修复**：欢迎在本仓库提交 Issue 或 Pull Request，本地调试可参考下方说明

## 本地开发

环境要求：`Node.js >= 22.12.0`、`pnpm 11.25.0`。

默认读取同级目录下的 `content/` 仓库：

```text
Projects/
├── content/
└── webside/
```

若内容仓库位于其他路径，可复制 `.env.example` 为 `.env.local` 并设置 `IH_CONTENT_DIR`。

```powershell
pnpm install --frozen-lockfile
pnpm dev      # 本地开发预览 (http://127.0.0.1:3000)
pnpm build    # 校验内容并静态导出至 out/
pnpm preview  # 预览构建产物 (http://127.0.0.1:4173/)
```

## 检查与测试

- `pnpm check`：运行内容校验、工程检查、类型检查与单元测试
- `pnpm format:check` / `pnpm format`：检查或修复代码格式
- `pnpm test:e2e`：运行 Playwright 端到端测试（首次需执行 `pnpm exec playwright install chromium`）

可选环境变量：

- 使用本地 Edge 运行 E2E：`$env:PLAYWRIGHT_CHANNEL = 'msedge'`
- 测试子路径部署：在 `build` / `preview` 前设置 `$env:NEXT_PUBLIC_BASE_PATH = '/webside'`

## 许可证

本项目代码采用 [MIT License](./LICENSE) 开源。
