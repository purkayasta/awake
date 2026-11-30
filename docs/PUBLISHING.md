# Publishing Awake

Local packages are written to `artifacts/`: `awake-preview.vsix` for previews and `awake.vsix` for complete release candidates. The directory is ignored by version control.

No publication has been performed. The name Awake, package `awake`, and ID `purkayasta.awake` are provisional. Earlier official Marketplace searches were inconclusive; absence from search is not proof of availability.

## Before the first release

1. In the [official Marketplace publisher portal](https://marketplace.visualstudio.com/manage), confirm ownership/availability of the publisher and the extension identity. Do not silently change the agreed identity.
2. Use the public [purkayasta/awake repository](https://github.com/purkayasta/awake). The manifest points to its source, issues and README. Set the repository About description to: **One shared toggle to keep your computer awake. Let the screen lock; let your work continue.**
3. Complete the platform checks in VERIFICATION.md and the user-authorized audits. Review the source of both helpers and the exact VSIX contents. Update VERIFICATION.md and CHANGELOG.
4. The GitHub `marketplace` environment is configured to require approval from `purkayasta` and accept deployments from `main` only. The workflow can be started and approved by the same owner. Keep these rules when changing release access; protect the default branch and workflows as appropriate.
5. Add a Marketplace Trusted Publishing policy for the exact repository owner, repository, workflow `publish.yml`, and environment `marketplace`. This uses short-lived OIDC credentials rather than a repository PAT. See [official instructions](https://code.visualstudio.com/api/working-with-extensions/publishing-extension#publish-with-github-actions-and-trusted-publishing).
6. Bump the version for subsequent releases and push to the default branch. **Check and package** must finish successfully for that push. Download and install its `awake-vsix` artifact for review before publishing. Review both embedded PE architectures and confirm that no development files/secrets ship.

## Release

1. Open the repository's **Actions** tab and select **Publish approved release**.
2. Click **Run workflow**, select the default branch, and enter the verified extension ID (`purkayasta.awake` if unchanged).
3. Approve the `marketplace` environment deployment when required reviewers are configured.
4. The workflow checks the identity, downloads the successful default-branch push CI artifact for the exact source revision, checks release metadata and publishes that VSIX to the Marketplace using short-lived OIDC credentials.

Pushes, pull requests and tags never trigger this workflow. CI only checks and packages; publishing requires the manual action above. GitHub Releases are not created automatically either.

CI rewrites README links/images to the real repository once repository metadata is set. Before that, CI creates only a review artifact with local links; the publish job rejects missing release metadata.

It does not rebuild a different artifact during publication. No push, tag, or pull request automatically publishes. The workflow needs `actions: read` to fetch the artifact and `id-token: write` only in the environment-gated publish job.

After publishing, verify the official listing, version, icon, README, platform requirements and installation in VS Code. Record the published version in CHANGELOG.md. Subsequent updates use a new version and the same review flow.

The native executable is not code-signed by this repository's workflow. Record any signing requirement from the intended distribution environment; never claim Microsoft Marketplace publication is Authenticode signing of the helper.
