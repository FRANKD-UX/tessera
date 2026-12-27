# Tessera 0.1.0 publication commands — completed

Frank accepted the final distribution qualification and authorized this exact set. The commands below were executed on 2026-12-27; see the [public verification record](../handoffs/TESSERA-0.1.0-PUBLICATION.md). Retained for history: do not rerun to replace published assets. No marketplace entry was created, and `main` was not merged.

The prepared `v0.1.0` tag identifies the sources built into the package (`0b443b3ebbf4a28b36746bee3e792488aa91c94f`). The later branch commits carry the distribution evidence. Existing acceptance tags are independent and are never moved. Use the following verified asset files and prepared release description:

```sh
set -e
cd ~/RiderProjects/tessera
dist=/tmp/opencode/tessera-v0.1.0-final/distribution
repo=FRANKD-UX/tessera
test "$(git rev-parse 'v0.1.0^{}')" = 0b443b3ebbf4a28b36746bee3e792488aa91c94f
cmp "$dist/SHA256SUMS" fixtures/release/0.1.0/SHA256SUMS
(cd "$dist" && sha256sum -c SHA256SUMS)
git push origin refs/tags/v0.1.0
gh release create v0.1.0 --repo "$repo" --verify-tag --title 'Tessera 0.1.0' \
  --notes-file "$dist/RELEASE-DESCRIPTION.md" \
  "$dist/tessera-plugin-0.1.0.tar" "$dist/tessera-aether-0.1.0.tar" "$dist/SHA256SUMS"
gh repo edit "$repo" --homepage "https://github.com/$repo/tree/v0.1.0#quick-start" \
  --add-topic penpot,react,typescript,vite
```

The About description already describes the Penpot-to-React pipeline accurately. Set the homepage only after the versioned documentation exists, so it resolves. Verify the resulting release links, download assets and compare SHA-256. Marketplace listing or deployment is separate and requires authorization.
