<div align="center">

# 云汐工作台 · Yunxi Workbench

**从第一句想法到最后一次交付，在一张画布上看清项目是怎么做出来的。**

A local-first workspace for Windows. Trace ideas, prompts, assets and decisions across versions.

[**下载 Windows 便携版**](https://github.com/Chen0125-a/yunxi-workbench/releases/latest) · [快速开始](#快速开始) · [AI 接入](#ai-接入) · [English](README.en.md)

![Windows x64](https://img.shields.io/badge/Windows-x64-1556b8) ![Storage](https://img.shields.io/badge/SQLite-local-117463) ![License](https://img.shields.io/badge/license-MIT-403a82)

</div>

![云汐工作台首页，左边是项目、资料和工作流入口，右边可以速记](docs/home.png)

上个月交出去的短片，这周要改片头。**分镜用的是哪版提示词？哪段旁白配了这张图？上次为什么把镜头缩短？**

云汐把这些答案放回对应的制作步骤。做视频、写软件、整理研究笔记时，你可以从上一次的成果接着做，也可以把整个过程讲给下一位接手的人。

## 先看一个项目

用一支 30 秒的《海边书店》短片做例子。先确定叙事节奏，再分别做分镜和声音。两条线在第一版短片汇合，后面接着优化片头、导出和复看。

![海边书店的清晨，分镜和声音两条分支汇合成第一版短片](docs/canvas.png)

| 想做的事 | 在云汐里怎么做 |
| --- | --- |
| 看懂一个项目 | 从项目中心打开工作流。点击节点查看原始提示词、做法、改动和产出。缩放比例由你控制。 |
| 找回当时的素材 | 在画布上添加图片或视频，连到使用它的步骤。素材有独立节点，可以直接查看或播放。 |
| 准备下一版 | 从上版成果接着画，在同一张画布上保留不同功能分支。可以把建模、视频、文案等模板接入当前流程。 |
| 换一个 AI 继续 | 复制项目交接说明。接入本地 MCP 后，AI 能查询已授权的记录，提交修改建议，等你在桌面审核。 |

## 快速开始

适用于 **Windows 10/11 x64**，当前界面为简体中文。基础功能可离线使用，无需注册、API Key 或独立安装 Node.js。

1. 在 [Releases](https://github.com/Chen0125-a/yunxi-workbench/releases/latest) 下载文件名以 `win-x64.zip` 结尾的便携包。完整解压到一个可写目录，运行 **`Yunxi.exe`**。
2. 打开 **提示词库 → 项目协作 → 从想法定范围**。把项目填成「海边书店短片」，使用者填成「第一次来店的读者」。复制后可直接交给 AI，原模板保留。
3. 打开 **工作流 → 场景模板**，选视频制作方向，按需要取用步骤。也可以新建一张空白画布从自己的想法开始。

如果窗口无法打开，先检查 [WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) 和 .NET Framework 4.8。当前便携包未做代码签名。请从本仓库下载，并将 `Get-FileHash .\Yunxi-2.15.1-win-x64.zip` 输出的 SHA-256 与同一发布页的 `SHA256SUMS.txt` 对照。

## 先按用途找，再决定怎么用

| 提示词库 | 技能库 |
| --- | --- |
| ![按使用场景找提示词](docs/prompts.png) | ![在技能库中拖动模型，了解 Three.js 的用途](docs/skills.png) |
| 选用途、填空、复制。原文、来源和模板版本可以回看。 | 选场景看效果。试着拖动 Three.js 建筑模型，再把合适的工具名称复制给 AI。 |

### 忘了网站名，也能按用途找

想给短片找配乐？在「资源库 → 资源网站」里搜「节奏」或「情绪」。网站按用途分组，每张卡片都显示图标、名称、域名和一句话说明。点卡片打开网页，点「详情」修改分类和用途。

![按用途浏览界面设计、视频制作和开发工具网站](docs/websites.png)

图中使用虚构网站。添加自己的网址后，可以从浏览器导出的收藏夹 HTML 补充图标。匹配在本机完成，无图标时显示彩色缩写。具体步骤见[使用说明](START.md#整理常用网站)。

**用自己的分类。** 提示词库、资源库、知识库、技能库和工作流都有「自定义侧栏」。场景、分类或文件夹可以改名和排序。删除分组时保留里面的记录。固定入口可以隐藏和恢复。

<details>
<summary>查看侧栏管理界面和各个库的分工</summary>

![自定义侧栏，可以调整使用场景、分类和快捷入口](docs/sidebar.png)

- **知识库**用多级文件夹整理文档。整理库内分组不会移动磁盘原件。
- **资源库**将素材和网站分开。素材按系列、文件类型或项目查找，网站按分类和用途查找。
- **便签**接住临时思路，项目中心保存交接信息、引用与版本。
- **技能库**展示工具和设计术语的用途。示例不会替你安装 Blender、插件或其他软件。

</details>

## AI 接入

没有 AI 客户端也能使用云汐。需要连接时，打开设置中的 AI 接入页，按客户端选择 JSON 或 TOML，复制本机生成的配置并重新连接。项目交接说明负责告诉 AI 做什么，MCP 配置负责建立连接。

![本机应用和 MCP 的权限与审核路径](docs/how-it-works.svg)

| 接入方式 | 可以做什么 | 边界 |
| --- | --- | --- |
| 默认只读 | `search_skills` 检索你主动共享的技能 | 初装共享列表为空。分享前检查备注与来源路径。 |
| 手动开启管理 | `search_records` 查授权范围内的记录，`prepare_project` 核对项目，`propose_record` 提交建议 | 查询可能返回正文和本机路径。修改经桌面批准后写入，支持批量审核和撤销最近一次批准。 |

连接走本机标准输入输出，无需对外监听端口。**授予管理权限后，客户端可在审批前读取记录。** 如果客户端连接云端模型，返回的文字可能被发送给其服务商。只连接可信客户端，使用完可关闭管理权限。详见 [安全说明](SECURITY.md)。

**AI 已提交，项目还没更新？** 到「设置 → 待审箱」核对建议。批准后，云汐才会更新记录。如果参考图或视频改了位置，可以重新选文件，也可以先保留说明和连线，稍后在「项目构成」补上。缺少成片等必需文件时，仍可单独批准其他通过检查的建议。[查看操作步骤](START.md#处理待审项目)

## 数据与升级

- 记录保存在程序目录的 `数据/云汐.sqlite`，默认文档目录是 `知识库/`。SQLite 文件未加密。外部文件的引用依赖原路径。
- 升级前退出工作台和 MCP 进程，备份整个目录及外部原件。将新版解压到空目录，再复制已经关闭的旧库数据。记录导出不含完整待审队列或文件原件。详见 [备份与升级](START.md#保留数据)。
- 首次使用会创建 4 条示例提示词、11 个工作流模板和 13 个技能示例。截图中的书店项目是为演示创建的虚构项目。公开包不带个人资料、历史项目、私人媒体和预装的外部 Skill。

## 从源码运行

在 Windows x64 上准备 Git、PowerShell 和 .NET Framework 4.8。首次构建从 Microsoft NuGet 和 Node.js 官网下载固定版本并核对 SHA-256。请先阅读 [第三方许可](THIRD_PARTY.md)。

```powershell
git clone https://github.com/Chen0125-a/yunxi-workbench.git
Set-Location yunxi-workbench
.\build.ps1
Expand-Archive -LiteralPath .\dist\Yunxi-2.15.1-win-x64.zip -DestinationPath .\dist\first-run
.\dist\first-run\Yunxi.exe
```

| 目录 | 职责 |
| --- | --- |
| [host](host) | C# WinForms 窗口、托盘、WebView2 与本机文件操作 |
| [ui](ui) | JavaScript 界面、可编辑画布、场景与各资料库 |
| [server](server) | Node.js 子进程、SQLite、MCP、审核队列及恢复 |
| [tests](tests) | 临时数据测试、回归检查和桌面截图验证 |

**2.15.1 的检查范围**　在 Windows x64 上用 Node.js 24.15.0 跑过后端与 MCP、审核与撤销、缺失文件与重复提交、文档树、侧栏、提示词和资源网站七组检查。另用独立 WebView2 窗口检查首页、模板、画布、提示词、技能预览、资源网站及侧栏。没有覆盖所有 Windows 版本、显卡驱动和媒体编码。当前仅提供 x64 构建。

## 参与项目

发现问题时，请附操作步骤、预期结果、软件版本和经脱敏的截图。请勿附上自己的数据库。欢迎提交小范围的修复或改进，见 [贡献指南](CONTRIBUTING.md) 和 [版本记录](CHANGELOG.md)。

云汐自有代码采用 [MIT](LICENSE) 许可证。图标、Three.js、WebView2 和 Node.js 各自的许可与归属见 [第三方说明](THIRD_PARTY.md)。
