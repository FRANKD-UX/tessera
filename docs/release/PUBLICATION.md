# Tessera 0.1.0 publication commands — on hold

Run only after Frank records the final distribution decision and authorizes publication of this exact set. The branch contains qualification evidence; no GitHub Release or marketplace entry has been created. Do not merge `main` as part of these commands.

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
