# Publishing Awake

Work on `development`. Merge reviewed release changes into `main`; successful main CI triggers Marketplace publishing automatically. This replaces the earlier manual-release setup. The new trigger takes effect after `publish.yml` is merged into `main`.

Local packages live in ignored `artifacts/`: `awake-preview.vsix` for previews and `awake.vsix` for complete release candidates. No Marketplace publication has been performed yet.

## First-release setup

1. Confirm publisher ownership and availability of `purkayasta.awake` in the [Marketplace publisher portal](https://marketplace.visualstudio.com/manage). The identity is still provisional; do not silently rename it.
2. Complete the manual platform checks and authorized audits in [VERIFICATION.md](VERIFICATION.md) before merging the first release.
3. The GitHub `marketplace` environment accepts deployments from `main` only. It has no required reviewers, so release jobs can run automatically.
4. Configure Marketplace Trusted Publishing for repository `purkayasta/awake`, workflow `publish.yml`, environment `marketplace`. It uses short-lived OIDC credentials, not a stored publishing token. See [official instructions](https://code.visualstudio.com/api/working-with-extensions/publishing-extension#publish-with-github-actions-and-trusted-publishing).

The public [repository](https://github.com/purkayasta/awake) and its About description are configured. Marketplace trust and identity have not been verified.

## Release flow

1. Make changes on `development`, update CHANGELOG and bump `package.json` and the lockfile version when releasing a new version.
2. Let **Check and package** pass and review its `awake-vsix` artifact. It contains both Windows architectures.
3. Merge into `main`. CI runs again on the merged revision.
4. **Publish main release** runs only after successful main push CI from this repository. It checks out that exact revision and publishes that run's VSIX without rebuilding it. An already published version is skipped.
5. Verify the Marketplace listing, README, icon and installation after publication.

Development pushes, pull requests, failed CI and tags do not publish. No GitHub Release is created automatically. The workflow needs `actions: read` to download the artifact and `id-token: write` for Marketplace authentication.

CI rewrites README links and images using the manifest's repository metadata. The native Windows helper is not code-signed by this workflow; Marketplace publication is not Authenticode signing.
