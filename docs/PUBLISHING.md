# Publishing Code Awake

Work on `development`. Merge reviewed release changes into `main`; successful main CI triggers Marketplace publishing automatically. This replaces the earlier manual-release setup. The trigger takes effect after `publish.yml` is merged into `main`; merging a release can therefore publish automatically.

Local packages live in ignored `artifacts/`: `awake-preview.vsix` for previews and `awake.vsix` for complete release candidates. No Marketplace publication has been performed yet.

## First-release setup

1. Confirm publisher ownership and availability of `pritompurkayasta.awake` in the [Marketplace publisher portal](https://marketplace.visualstudio.com/manage).
2. Complete the manual platform checks and authorized audits in [VERIFICATION.md](VERIFICATION.md) before merging the first release.
3. Verified on 2026-11-30: the GitHub `marketplace` environment has a single `main` branch deployment policy and no required-reviewer rule, so release jobs can run automatically.
4. Configure Marketplace Trusted Publishing for repository `purkayasta/awake`, workflow `publish.yml`, environment `marketplace`. It uses short-lived OIDC credentials, not a stored publishing token. See [official instructions](https://code.visualstudio.com/api/working-with-extensions/publishing-extension#publish-with-github-actions-and-trusted-publishing).

The public [repository](https://github.com/purkayasta/awake) and its About description are configured. Marketplace trust and identity have not been verified.

## Release flow

1. Make changes on `development`, update CHANGELOG and bump `package.json` and the lockfile version when releasing a new version.
2. Let **Check and package** pass and review its `awake-vsix` artifact. It contains both Windows architectures.
3. Merge into `main`. CI runs again on the merged revision.
4. **Publish main release** runs only after successful main push CI from this repository. It checks out that exact revision and publishes that run's VSIX without rebuilding it. An already published version is skipped.
5. After Marketplace publishing succeeds, the same job creates GitHub Release `v<version>` at the exact CI revision, attaches that run's `awake.vsix`, and publishes the release with generated notes. A new release stays in draft until upload succeeds. Reruns finish missing uploads and skip existing assets without replacing them.
6. Verify the Marketplace listing, README, icon, GitHub Release download and installation after publication.

Development pushes, pull requests, failed CI and tags do not publish. Failed Marketplace publishing also prevents GitHub Release creation. The workflow needs `actions: read` to download the artifact, `id-token: write` for Marketplace authentication, and job-scoped `contents: write` to create the release/tag and upload the VSIX.

The first main publication attempt ([run 46523321732](https://github.com/purkayasta/awake/actions/runs/46523321732)) failed during OIDC exchange because vsce 4.0.0 omitted the Marketplace API version. The development fix pins vsce 4.1.0, whose exchange includes `api-version=7.2-preview.1`. A later publish attempt reported that the display name `Awake` was taken, so the next candidate uses `Code Awake` while retaining extension ID `pritompurkayasta.awake`. Live authentication and name acceptance still need a successful main publish run.

CI rewrites README links and images using the manifest's repository metadata. The native Windows helper is not code-signed by this workflow; Marketplace publication is not Authenticode signing.

## 0.1.0 release preparation — 2026-11-30

The local candidate, installed-package host test and host test of the final extracted VSIX pass; all 24 Node tests pass outside the socket-restricted sandbox. The refreshed `npm audit --omit=optional` reports zero vulnerabilities. Both packaged helpers match the successful baseline CI artifact. See [VERIFICATION.md](VERIFICATION.md) for revision scope and evidence.

Keep version `0.1.0` marked unreleased until publication. No version bump is needed for this first, unpublished release. Do not merge into `main` until these gates are closed:

- [ ] Resolve the requested closed-lid feature scope before release; current backends do not provide a general lid-sleep override.
- [ ] Successful CI for the final reviewed development revision and artifact inspection.
- [ ] Manual platform matrix, including locked-screen behavior with a meaningful idle-sleep configuration, Windows ARM64, GNOME/KDE and Windows Modern Standby.
- [ ] Resource measurements and remaining security validation, including Windows cross-user pipe isolation.
- [ ] Confirm ownership of publisher `pritompurkayasta` and availability of extension ID `pritompurkayasta.awake` in the Marketplace portal.
- [ ] Verify Marketplace-side OIDC trust for this repository, workflow and environment.

After those checks, merge the reviewed release to `main`, watch that revision's CI and automatic publish job, and verify a clean Marketplace installation. Record the resulting run, artifact/version and listing evidence here. No merge, push or publication was performed during this local preparation.
