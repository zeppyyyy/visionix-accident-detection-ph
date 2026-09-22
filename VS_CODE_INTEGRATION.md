# Integrate Into Your Existing Visionix VS Code Project

This package is an overlay. Do not delete your frontend, backend, database, environment files, routes, or current UI components.

## Windows
```powershell
.\install_into_repo.ps1 -Target "C:\path\to\your\Visionix"
```

## macOS/Linux/Git Bash
```bash
./install_into_repo.sh /path/to/your/Visionix
```

If your project already contains `CLAUDE.md`, the installer preserves it and adds `CLAUDE_VISIONIX_INTEGRATION.md`.
If `.vscode` already exists, it is preserved so your current workspace settings are not overwritten.

Then run:
```bash
python tools/validate_visionix_claude_setup.py
```
Start with `prompts/00_BOOTSTRAP_EXISTING_PROJECT.md`.
