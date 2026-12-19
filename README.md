# 美研题库

中文美容美发考试练习网站。采用 Next.js App Router、TypeScript 和 Tailwind CSS。页面在构建时静态预渲染，答题、计时和评分在浏览器中完成。无需账号、数据库、后端接口、外部 API 或环境变量。

## 本地开发

建议使用 Node.js 24 和 npm。在包含 `package.json` 的目录运行以下命令。

```sh
npm ci
npm run dev
```

打开 [本地网站](http://localhost:3000)。按 Ctrl+C 停止开发服务器。

## 题库与评分

- 根目录的 [cosmetology-zh.json](./cosmetology-zh.json) 包含 716 条记录。仅使用 `graded === true` 的 595 道题，共 13 个分类。
- 直接显示 `question` 和 `options`，保留原文、繁体字和选项顺序。题库有 2 道三选一题，其余可评分题为四选一。`answer` 从 1 起算，正确选项为 `options[answer - 1]`。
- 模拟考试从合格题目中随机抽取 110 道，限时 90 分钟。可改选、标记和跳题，交卷后显示答案。离开页面仍按原截止时间计时。关闭浏览器后超时，会在下次打开网站时自动交卷。
- 分类练习与错题重练不限时，选中后立即显示答案并锁定本题。题库有 45 道可评分题含中文 `note`，在反馈与答题详情中显示。没有原注的题只显示答案。
- 每题分值相同，百分制成绩按答对题数除以总题数再乘 100，四舍五入取整。未答题不得分。交卷后，答错的题会加入错题本，之后答对并提交可移出。成绩页可单独重练错题，切换到“未答”可练习未答题。
- 题库供补充练习，非官方试题。请另行核对现行考试大纲和当地规定。

## 进度与隐私

当前答题、错题本和最近 100 次提交记录保存在同一浏览器、同一站点的 `localStorage` 中，键名为 `meiyan:v1`。同时保留一份未提交进度，开始另一轮答题前会要求确认。建议一次只用一个标签页答题。清除站点数据会丢失记录，不同域名、设备和浏览器之间不会同步。客户端题库仅适合自测，使用开发者工具可以查看源数据。

## 测试与生产构建

```sh
npm run typecheck
npm test
npm run build
npm start
```

`npm test` 覆盖题库字段、选项顺序、抽题、计分、导航、标记、进度恢复、到时交卷及错题重练。`npm start` 用于本地预览生产版本。

完成构建后，可运行以下命令进行端到端测试。Playwright 会自行启动本地生产服务器，使用 3135 端口。

```sh
npx playwright install chromium
npm run test:e2e
```

如果已安装 Chrome，在 PowerShell 中也可直接执行以下命令。

```powershell
$env:PLAYWRIGHT_CHANNEL = "chrome"
npm run test:e2e
```

浏览器测试包括切换题目、刷新恢复、交卷前隐藏答案、模拟时钟到期、错题重练和历史记录。布局测试在 320、390、768 和 1440 像素宽的视口下运行，截图输出到 `test-results/`。

## 手动部署到 Vercel

1. 先在本地运行测试和 `npm run build`。将项目提交到自己的 Git 仓库并推送至 GitHub、GitLab 或 Bitbucket。请保留题库、`public/` 和 `package-lock.json`，忽略 `node_modules/`、`.next/` 和本地测试输出。
2. 登录 Vercel，打开[新建项目](https://vercel.com/new)，连接代码托管账号并导入仓库。
3. 将项目根目录设为包含 `package.json` 和题库的目录。确认框架为 Next.js，使用默认安装与输出设置，构建命令为 `npm run build`。无需添加环境变量。
4. 需要发布时点击 **Deploy**。构建完成后打开生成的网址，检查分类练习、考试计时、刷新恢复和交卷结果。线上域名有独立的本地进度。
5. Git 集成启用后，向关联分支推送提交也会触发部署。详见 [Vercel 控制台部署指南](https://vercel.com/docs/getting-started-with-vercel#deploy-from-the-dashboard)。

## 插画

首页插图与分类图标均为本地 WebP 文件。生成方式与完整提示词见[插画说明](./docs/artwork.md)。

## 许可证

本项目代码采用 [MIT 许可证](./LICENSE)。题库的原始资料及参考来源见 [cosmetology-zh.json](./cosmetology-zh.json)。
