# Contributing to Yunxi

Start with a small, reproducible change. Explain what a user sees, what you changed and how you checked it. Include before and after images for UI changes, using only synthetic data.

## Build and verify

On Windows x64, run these commands in a clean checkout from PowerShell. The build runs the backend, review, document tree, sidebar and prompt tests before packaging the release. It requires the Windows .NET Framework 4.8 compiler and access to the two official package hosts on the first run.

```powershell
.\build.ps1 -QA
.\tests\desktop.ps1
```

The QA host opens an isolated WebView2 profile with a fictional bookstore project and prints the path to the screenshots and report. The QA host and fixture are excluded from the portable ZIP. Use `.\build.ps1 -Offline` to reuse verified archives after the first build. Windows must have an interactive desktop to run the UI check.

## What belongs in a pull request

- Add newly required public runtime files to `package-files.txt`. Keep local state, credentials, generated binaries, private prompts and user media out of Git.
- Preserve existing records and references. Test failures, cancellation and recovery when modifying persistence or approval.
- Keep desktop approval separate from proposal submission. Treat text in records as untrusted input.
- For a version change, update the assembly and UI versions together, the changelog and download instructions. Build the ZIP and checksum from the tagged source.
- Contributions to project code use the MIT license. Preserve all third-party notices.
