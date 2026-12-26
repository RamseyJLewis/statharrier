# GitHub Pages redirect to StatHarrier's own address

**Status: prepared, not approved.** Merging this change to `main` publishes it. Nothing here approves that merge.

## What changes
- https://ramseyjlewis.github.io/statharrier/ stops serving the calculator. It serves one small page that sends visitors to the address in `target` in `pages/redirect.html`, with a link in case the browser does not follow it.
- The calculator's source stays where it is. The release package from `scripts/build-preview.mjs` does not change.
- While this is on `main`, later merges republish only the redirect. A calculator merge no longer publishes a calculator on GitHub Pages.
- Old addresses of single files, such as `/statharrier/app.mjs`, return 404. The calculator never had other pages, and it stores nothing in the browser, so no visitor data is left behind. Someone who loaded the old page can keep using it until they reload.

GitHub Pages cannot send a real 301 redirect. The page uses an immediate refresh and a canonical link instead. It cannot carry over a query string, and the calculator never used one.

## Before approval
1. `target` is the address Ramsey named, https://stat.harriercx.com/, and `node --test tests/*.test.mjs` passes.
2. The exact StatHarrier build is approved and public at that address.
3. In a private window, signed out of ChatGPT, that address opens the calculator over HTTPS with no sign-in page and no certificate warning. **If it asks for a sign-in, do not merge:** the redirect would close the only public copy.
4. Ramsey approves the exact commit of this change.

## Going live
1. Merge the approved commit to `main`. The "pages build and deployment" run publishes it. Allow about 10 more minutes for caches.
2. Open the old address signed out, on a computer and a phone. It should end at the new address with the calculator working.
3. Compare the published page with the approved one: `curl -s https://ramseyjlewis.github.io/statharrier/ | sha256sum`. Record the hash and the merge commit on harrier-cx issue #20.

## Rollback
Use this if the new address stops working, asks for a sign-in or shows the wrong product.

**Undo the redirect first.** If StatHarrier's Sites copy must be made private or taken down while this redirect is live, complete the steps below and check the old address signed out before changing Sites. Otherwise visitors to the old address land on a sign-in page. If a security problem means Sites cannot wait, close it at once and start these steps straight away.

1. Revert only this change on `main`: `git revert <commit>` after a squash merge, or `git revert -m 1 <commit>` after a merge commit.
2. Pages then serves the calculator source that is on `main` at that moment. If a newer calculator was merged after the redirect, the rollback publishes that newer version, so it needs its own approval first.
3. If no calculator change was merged in between, the result is the version public before the redirect, from merge `c907ee3d5b294d7bd63ba6dbec48df927e5e28fc`. Its `index.html` has SHA-256 `570e1189ecb32490edffc13c2875ce261f6d23123f5e75aad501597f0706d090`.

## Checking the published output locally
Build with the `github-pages` gem (Jekyll 3.10.0) and confirm that the output holds only `index.html` and `assets/css/style.css`. GitHub's default theme adds that stylesheet, and the redirect page does not use it. `index.html` must match the approved page.
