# CI/CD & Release Guide — `adarsh-devx/weewlywall`

Fresh release and CI/CD runbook for **weewlywall** (`https://github.com/adarsh-devx/weewlywall`).

---

## 1. GitHub Workflows Overview

| Workflow | File | Trigger | What it does |
| --- | --- | --- | --- |
| **CI** | `.github/workflows/ci.yml` | Push / PR to `main` | Runs `cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets -- -D warnings`, and `cargo test --workspace` on `windows-latest`. |
| **Release** | `.github/workflows/release.yml` | Push tag matching `v*` | Builds static-CRT release binaries (`weewlywall.exe`, `weewlywall-tools.exe`), fetches & SHA-256 verifies pinned LGPL `libmpv-2.dll`, stages `LICENSE` + `THIRD_PARTY_NOTICES.txt`, builds `.msi` (WiX v5.0.2) + portable `.zip`, generates `SHA256SUMS.txt`, attests provenance (OIDC), and publishes the GitHub Release. |

---

## 2. Repository Permissions & Keys (Fresh Setup)

No legacy secrets or third-party API keys are required to ship releases on `adarsh-devx/weewlywall`.

1. **GitHub Actions Permissions**
   - Go to **Settings → Actions → General → Workflow permissions**
   - Select **Read and write permissions** (required so `release.yml` can publish GitHub Releases using the automatic `GITHUB_TOKEN`).
2. **Build Provenance Attestation (Automatic)**
   - Uses GitHub OIDC (`id-token: write`, `attestations: write`) via `actions/attest-build-provenance@v2`.
   - Zero manual signing keys needed.
3. **Optional: Windows Authenticode Code Signing**
   - If you later acquire a code-signing certificate (`.pfx`), store **new** repository secrets under **Settings → Secrets and variables → Actions**:
     - `WINDOWS_CERT_PFX` (base64-encoded `.pfx`)
     - `WINDOWS_CERT_PASSWORD`
   - Never reuse keys from any older fork or repository.

---

## 3. Publishing a New Release

1. **Bump version** (when releasing past `1.0.0`):
   - Update `[workspace.package].version` in `Cargo.toml`.
   - Run a quick check so `Cargo.lock` stays in sync with `--locked`:
     ```powershell
     cargo +stable-x86_64-pc-windows-msvc check --workspace
     ```
2. **Verify locally before tagging**:
   ```powershell
   cargo +stable-x86_64-pc-windows-msvc fmt --all -- --check
   cargo +stable-x86_64-pc-windows-msvc test -p weewlywall-video
   cargo +stable-x86_64-pc-windows-msvc check -p weewlywall-ui -p weewlywall-tools
   ```
3. **Write release notes**:
   - Create/update `docs/releases/vX.Y.Z.md`.
4. **Commit, tag, and push**:
   ```powershell
   git add -A
   git commit -m "chore(release): prepare v1.0.0"
   git push origin main

   git tag -a v1.0.0 -m "weewlywall v1.0.0"
   git push origin v1.0.0
   ```
5. **Confirm GitHub Actions**:
   - Watch **Actions → Release** finish on `windows-latest`.
   - Verify the published release at `https://github.com/adarsh-devx/weewlywall/releases` contains:
     - `weewlywall-vX.Y.Z-win64-setup.msi`
     - `weewlywall-vX.Y.Z-win64-portable.zip`
     - `SHA256SUMS.txt`

---

## 4. Local Release Build (Windows)

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-release.ps1 -Tag v1.0.0
```

Notes:
- Use the MSVC toolchain (`+stable-x86_64-pc-windows-msvc`).
- Requires **WiX Toolset v5.0.2** (`wix` CLI + `WixToolset.UI.wixext` + `WixToolset.Util.wixext`).
- Artifacts are written to `dist/`.

---

## 5. Pre-Release Checklist

- [ ] `ci.yml` passes cleanly on `main`.
- [ ] `LICENSE` and `THIRD_PARTY_NOTICES.txt` are up to date (both staged in `.msi` and `.zip`).
- [ ] `Cargo.toml` version matches the `v*` tag.
- [ ] Built-in updater in `crates/ui/src/updater.rs` points to `adarsh-devx/weewlywall`.
- [ ] Verify SHA-256 hashes in `SHA256SUMS.txt` after release upload.
- [ ] Fresh-install sanity test on Windows 10/11 (`.msi` install, launch, wallpaper apply, close-to-tray, uninstall).
