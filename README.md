# Dianxiaoqi Extension

店小七 Chrome Manifest V3 插件版，基于 WXT、React、TypeScript 和 Ant Design。

## Environment

项目统一使用 Node.js 22 和 npm 10。使用 nvm 时可直接执行：

```bash
nvm use
npm ci
```

`package-lock.json` 是依赖安装的唯一事实来源。日常开发和 CI 都应使用 `npm ci`，避免因为宽松版本范围产生不可复现的构建结果。

## Development

```bash
npm test
npm run compile
npm run build
```

提交或发布前可以运行完整验证：

```bash
npm run verify
```

日常联调的热重载和正式构建的加载方式见 [扩展加载与更新](docs/ai_guides/extension-reload.md)。真实 Chrome 主流程验收步骤见 [Chrome 回归清单](docs/chrome-regression-checklist.md)。

## Release

```bash
npm run push
```

This validates and builds the extension locally, bumps the patch version with `npm version patch`, pushes the version commit and tag, then lets GitHub Actions build the zip package and publish a GitHub Release from the `v*` tag.
