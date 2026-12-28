# Buddy's page on Cloudflare

**How it runs.** Cloudflare Pages, project `buddy-site`. `cloudflare/build.sh` puts the page in `dist/`. `functions/api/` runs the same
`api/mac.js` and `api/signup.js` that Vercel runs. It needs no key and no storage.

**Publishing.** A merge to `main` runs `.github/workflows/publish.yml`. No key is kept here: GitHub vouches for the run, and a gate publishes it.
Until this project may publish, the run only builds, and says so. After publishing it looks at the real address like a stranger would, and puts
the earlier version back if something is wrong. Only the newest version of `main` is published. If a run failed, start "Publish" by hand on
`main`; repeating the old run is refused.

**Previews.** Every pull request gets its own link (`.github/workflows/preview.yml`). It's public, and it's the page only: the Mac link and
signing up don't work there.

**Going back.** One version back: run "Publish" by hand with `back_to`. Back to Vercel: point `buddy.whale.fyi` at `cname.vercel-dns.com`
again (DNS only). Vercel keeps publishing `main` as long as its project exists.

**What is different from Vercel**
- `/api/signups` isn't here. See below.
- Notes such as `/STATUS.md` are no longer on the web. They are still in this repository.
- Ghost turns away calls without a name, and Cloudflare doesn't send one by itself. So `api/signup.js` now does.

**On your own machine and on previews** signing up is refused, on both sides, so a try-out never mails a real person. Only the addresses
listed in `api/signup.js` can. A new address for the site goes on that list first.

## The older sign-up list

`api/signups.js` reads sign-ups that were stored at Vercel for nine hours on 2026-09-04 (pull requests 32 to 34). Since then every sign-up goes
to Ghost, and nothing writes there. **Proposal, not decided:** Whale gets one private copy, counted against the store, and no web address.
That can happen any time before the Vercel project goes: the list stays readable at the `vercel.app` address below. Nothing is deleted.

## The switch

1. Merge. Vercel publishes it too, as always. The run publishes to `buddy-site.pages.dev` and checks it.
2. Look at `buddy-site.pages.dev` on an iPhone, in Safari. The page is the same file, but only Chromium was checked.
3. Add `buddy.whale.fyi` to the Pages project and change its DNS record. This is the only live step. Then add its line to `CHECKS`.
4. Someone signs up with a real address and gets the mail. No check can do that part.
5. Before the Vercel project goes: Whale's yes to the proposal above, and the copy.

`buddy-site-three.vercel.app`, the address on this repository's GitHub page, works as long as the Vercel project does.
