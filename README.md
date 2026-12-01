# Dela SYSU

面向中山大学校园场景的独立桌面工作台，基于 [Chang-Yo/Dela v3.1.0](https://github.com/Chang-Yo/Dela/releases/tag/v3.1.0)，上游提交 `9db8242d3bee9f7628ca6869b8e7687a09a7afd4`。原作者、贡献者与第三方声明随源码保留。中大版由社区维护者独立运营。

## 桌面工作台

- 本地项目、笔记、文件预览、AI 对话、搜索、待办、邮件、终端、SSH 项目、Skills 与 MCP 沿用 Dela 的通用模块。
- 中大校园提供常用校内网站和雨课堂、课堂派、批改网入口。中大学生邮件作为通用 IMAP/SMTP 的连接预设。
- 中大课表在本机识别教务 Word 网格，支持 Word、带文字的 PDF、ICS 和 JSON。课表独立保存，个人安排使用待办。
- 我的课程关联本地工作台项目，可以按课程管理待办。文献阅读提供 PDF 书架、批注、翻译和阅读位置。便签可置顶、设颜色、关联项目或复制为 Markdown。
- 逸友区连接独立的社区服务。公开资料可浏览、搜索和下载。发布需要连接本人的中大邮箱并完成社区验证码验证。
- 账号空间支持用同一邮箱登录现有同步服务，使用账号模型与资料库，并同步对话、学习记录、阅读位置和批注。可在账号设置中选择复制本版工作台的数据，离线修改记录在联网后同步。

## 代码组织

通用内核在 `src/core`，桌面功能在 `src/modules`，中大专属功能在 `src/sysu`。模块在自己的 `contract.ts` 与 `data/schema.ts` 声明主进程接口和数据表，渲染端经 preload 调用契约。主进程和渲染端分别从 `src/app/modules.ts`、`src/app/views.ts` 读取清单。模块之间经公开入口协作，表由归属模块读写。

`src/sjtu` 保留上游学校模块与其测试作参考。本版启动时注册中大模块。增加新的校园服务时，沿用独立模块和通用模块的注册口。架构规则和通用开发流程见 [贡献指南](CONTRIBUTING.md)。

## 开发与 Windows 打包

使用 Node.js 24.22.1、pnpm 12.3.4 和 Git for Windows。开发环境运行以下命令。

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

完整校验使用 `pnpm check`。Windows 的 shell 与任务测试需要包含 cat、seq、sleep 的 Git for Windows。只打包本地测试安装器时使用 `pnpm package:dist --win --x64`。

Windows 安装名为 Dela-SYSU-v3，数据位于 `%APPDATA%\Dela-SYSU-v3`，默认工作目录位于「文档/Dela-SYSU-v3」。由各功能导入已有资料，旧安装的数据继续保存在旧版目录。

[部署与发布方案](docs/DEPLOYMENT-SYSU.md) · [使用条款](docs/terms.md) · [隐私条款](docs/privacy.md) · [GPL 许可](LICENSE)

## 本仓库

Dela 中大版桌面端（Electron）。构建：`pnpm install` 后 `pnpm build`；打包：`pnpm package:dist`。GPL-3.0-or-later。

## 官网

https://delasysu.netlify.app

