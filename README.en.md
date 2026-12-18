# Yunxi Workbench

**Pick up an AI-assisted project where you left it.** Keep the prompt, input files, decisions and output of each step on one editable canvas. A branch can represent a feature, a shot or a revision.

[Download for Windows x64](https://github.com/Chen0125-a/yunxi-workbench/releases/latest) · [简体中文](README.md) · [License](LICENSE)

![A short film project in Yunxi, with parallel storyboard and audio branches](docs/canvas.png)

## Try it

The interface is currently in Simplified Chinese. Extract the entire Windows x64 ZIP to a writable folder. Launch `Yunxi.exe`. It needs .NET Framework 4.8 and the [WebView2 Evergreen Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). The ZIP includes Node.js. No account or API key is required. The executable is unsigned. Compare its ZIP hash with the release checksum.

- **工作流** opens the project canvas. Start with a scene template or a blank canvas. Connect steps, images and videos and continue from the previous version.
- **提示词库** opens reusable prompts. Fill in a template for one task without changing the original.
- **技能库** shows tools by use case, with interactive demos for selected concepts. These examples do not install third-party tools.
- **自定义侧栏** lets you rename, reorder and hide sidebar entries.

## Find a site by what it does

Go to **资源库 → 资源网站** to group websites by purpose. Search the descriptions, names, domains or tags. Select a card to open the site, or choose **详情** to edit it. Projects and workflows can link to the same record.

![Sample sites grouped by purpose](docs/websites.png)

The screenshot uses fictional data. After adding sites, select **从收藏夹补充图标** to match embedded PNG icons from a browser bookmark export. The app reads the file locally and uses a colored abbreviation for sites without a matching icon. This action only updates icons.

## Data and AI

Records live in the unencrypted SQLite file `数据/云汐.sqlite` next to the executable. Keep the app in a private writable folder. Before updating, exit the app and MCP clients, back up your entire folder and external files, unpack the new version into a separate folder and copy over the closed data and document directories. Recheck file paths and MCP configuration.

MCP is optional. The default interface searches only explicitly shared skills. Management access can return record text and paths to a trusted client. Write proposals require desktop approval. A remote model may receive data sent by your client. Review [security](SECURITY.md) before enabling it.

A submitted suggestion stays in the inbox until you approve it. If a reference image or video has moved, you can locate it again or keep the note and workflow links for later. Required deliverables must be present. You can approve the unaffected items separately and undo the most recent approval.

## Development

Clone the repository and run `.\build.ps1` in PowerShell on Windows x64. The script verifies the two pinned downloads, builds the native host, runs seven checks and creates the portable ZIP in `dist`. See [contributing](CONTRIBUTING.md) for desktop tests.

The project's own source is MIT licensed. [Third-party notices](THIRD_PARTY.md) apply separately.
