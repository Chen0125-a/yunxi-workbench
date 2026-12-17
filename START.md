# 云汐工作台 · Windows x64

1. 把整个 ZIP 解压到自己的可写目录。不要在压缩包内双击运行。
2. 打开 `Yunxi.exe`。若系统缺少 Microsoft Edge WebView2 Runtime，请从 [Microsoft](https://developer.microsoft.com/microsoft-edge/webview2/) 获取 Evergreen Runtime。
3. 试试「提示词库 → 项目协作 → 从想法定范围」。填写占位符后复制，模板原文会保留。再去「工作流」新建画布，或从场景模板开始。
4. 库的侧栏可改名、排序、隐藏。删除分组会保留里面的记录。管理接入是可选的，使用 AI 前请阅读[权限说明](https://github.com/Chen0125-a/yunxi-workbench#ai-接入)。

## 保留数据

程序在所在目录创建 `数据` 和默认的 `知识库`。请勿把这个目录提交到 GitHub，或放入公开同步盘。记录含本机路径和正文，请像保管个人文档一样保管它。

升级前从托盘彻底退出云汐，并关闭相连的 MCP 进程。备份整个原目录和外部原件。把新包解压到空目录，复制已关闭的旧版的 `数据` 与默认 `知识库` 到新目录，保留自选目录与外部文件的位置。打开新版核对文档路径、画布和待审箱。若原配置保存绝对路径或 MCP 命令指向旧目录，还需要重新定位。确认以前不要删除旧目录。仅导出工作台记录不包含待审队列和外部原件。

[项目和更新](https://github.com/Chen0125-a/yunxi-workbench) · [反馈问题](https://github.com/Chen0125-a/yunxi-workbench/issues)
