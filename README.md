# Momentum

Momentum 是一个 local-first 的专注工作台：记下待办、把下一步直接交给专注计时，并用日历保存每日专注、生活打卡、照片和日结。数据只存在当前浏览器中。

单段专注时长为 30–240 分钟；片段名称由使用者自由填写，并可在记录页事后修改。

当前视觉版本：`0.6.0 / Observatory`。完整迭代记录见 [CHANGELOG.md](./CHANGELOG.md)，视觉系统说明见 [docs/visual-system-v0.5.md](./docs/visual-system-v0.5.md)。

## Local Development

```bash
npm install
npm run dev
```

Build and verify:

```bash
npm test
npm run test:coverage
npm run build
```

开发服务默认位于 `http://127.0.0.1:5173/` 或 Vite 输出的本机地址。

## Keyboard workflow

- `⌘K` / `Ctrl+K`：打开快捷操作。
- `⌥1`–`⌥6`：切换专注、待办、日历、规则、音乐和记录。
- Header tabs 聚焦后使用 `←` / `→`：切换相邻页面。
- 命令面板内使用 `↑` / `↓`、`Enter` 与 `Esc`；备份也从这里进入。

## Data Privacy

Momentum has no backend. Data is stored in the current browser's `localStorage`. Use the in-app JSON export before changing devices, clearing browser data, or switching browsers. The eight-character fingerprint shown in Backup and the bottom status rail changes whenever the validated local state changes.

## GitHub Pages

This repo includes `.github/workflows/deploy.yml`. To publish:

1. Push the repository to GitHub.
2. Open `Settings` -> `Pages` in the GitHub repository.
3. Under `Build and deployment`, set `Source` to `GitHub Actions`.
4. Push to `main` or run `Deploy GitHub Pages` manually from the `Actions` tab.

The Vite base path is derived from `GITHUB_REPOSITORY`, so project pages like `https://USER.github.io/Momentum/` work after deployment.

If the workflow fails at `Configure Pages` with `Get Pages site failed` / `Not Found`, Pages has not been enabled for the repository yet. Complete steps 2-3 above once, then rerun the workflow. The Node 20 deprecation message is an action-runtime warning; the workflow uses Node 24-compatible action versions.
