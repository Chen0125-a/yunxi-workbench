# Third-party software

Yunxi's own source code is available under the [MIT license](LICENSE). These components retain their own terms.

| Component | Use | License and attribution |
| --- | --- | --- |
| [Lucide](https://github.com/lucide-icons/lucide) | Interface icons in `ui/icons.js` | [ISC and Feather MIT notice](ui/Lucide-LICENSE.txt) |
| [Three.js](https://github.com/mrdoob/three.js) | Bundled renderer in `ui/three-studio.js` for the interactive skill preview | [MIT](ui/Three-LICENSE.txt) |
| [Node.js](https://nodejs.org/dist/v24.15.0/) 24.15.0 x64 | Local service, SQLite and MCP | The Windows archive includes `runtime/Node-LICENSE.txt` from the upstream distribution, including its third-party notices. |
| [Microsoft.Web.WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2903.40) 1.0.2903.40 | WebView2 SDK assemblies and loader embedded in the Windows executable | `WebView2-LICENSE.txt` and `WebView2-NOTICE.txt` are copied from the official SDK package into the archive. |

The Microsoft Edge WebView2 Runtime and the Windows .NET Framework are system prerequisites. The runtime installer is not bundled. Mentions of tools in the skill examples do not install those products or grant licenses to them.
