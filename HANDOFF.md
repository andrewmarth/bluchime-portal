# Handoff: BluChime portal

Last updated 2026-12-31. **Live since 2026-12-31** at https://bluchi.me. The old address, https://portal.andrewmarth.com (repo `andrew-marth-portal`), only shows the "We have moved" page; make every change here.

## What's here

- **Portal (front end):** static HTML/JS pages for GitHub Pages at https://bluchi.me, from `main`. Shared styles are in `bluchime.css`.
- **Portal API:** a Node 22 function (`api/`, entry point `portalApi`) on Cloud Run: service `portal-api`, project `bamboo-research-511821-j2`, region `us-west1`. `firebase-config.js` holds its address. roadhouseservers.com and az-ho.me use it too.
- **Data:** Firestore, project `andrew-marth-portal` (Google doesn't rename projects). Browsers can't reach it directly; everything goes through the API. `firestore/LAYOUT.md` lists every collection and field.
- **BluChimeSign:** our build of Documenso at https://sign.bluchi.me. See `bluchimesign/README.md`.
- **Wholesale extractor:** a separate Cloud Run service in `wholesale-extractor/`. It reads deal emails and writes them to Firestore.
- **Coming soon page:** https://bluchime.com, repo `bluchime-website`.

## How to ship

Only with Andrew's OK, every time. The API goes first, from a clean copy of the commit, then the pages:

```powershell
git worktree add --detach "$SP/deploy" HEAD -q
gcloud.cmd run deploy portal-api --source "$SP\deploy\api" --function portalApi --base-image nodejs22 --region us-west1 --project bamboo-research-511821-j2 --quiet
git worktree remove "$SP/deploy" --force
git push origin main
```

Don't pass `--allow-unauthenticated` or `--no-allow-unauthenticated`: the second would remove the public access Andrew turned on in the console.

## House rules

- Tests never change live data. Never submit real forms to live Zapier. BluChimeSign never sends email.
- Andrew does these himself: secret values, access grants, making services public, and signing in (Google Cloud, GitHub, Squarespace).
- No browser-native dropdowns, date pickers, checkboxes or radios: use `inputs.js`.

## Launch list

Signing works from only one address at a time, so nobody can sign between steps 7 and 11. Pick a quiet hour, with nobody in the middle of signing, and do 7 to 11 together.

**Ahead of time (clients see no change)**

1. [x] Maps key: `bluchi.me/*` is allowed (Google Cloud, project `bamboo-research-511821-j2`), 2026-12-30.
2. [x] Phone sign-in: `bluchi.me` is an authorized domain (Firebase, project `andrew-marth-portal`), 2026-12-30. Its browser key isn't limited to certain sites, so it needs nothing.
3. [x] `sign.bluchi.me`: bluchi.me is verified with Google (keep its TXT record at Squarespace), the domain is mapped to the `documenso` service, and the CNAME `sign` points to `ghs.googlehosted.com`, 2026-12-30. It opens with its certificate, and shows the old MarthSign lookup page until the switch.
4. [x] BluChimeSign: rebuilt, tested privately and loaded with no traffic as revision `documenso-00025-5kw`, 2026-12-30. It's image `marthsign:v2.21.1-bluchime`, built from exactly `bluchimesign.patch` (change the patch and this step starts over), with `NEXT_PUBLIC_WEBAPP_URL` on `https://sign.bluchi.me`, `NEXT_PRIVATE_SIGNING_REASON` on "Signed with BluChimeSign", and the new seal (version 4 of the secret `documenso-signing-cert`, made with `bluchimesign/new-seal.ps1`; the live revision stays on version 3).
5. [x] `bluchi.me`: GitHub Pages is on for this repo and Squarespace's "GitHub Pages" preset holds the records, 2026-12-30. HTTPS is enforced since 2026-12-31. The certificate sat at "authorization_created" for 21 hours; clearing and setting the domain again didn't help. Making `www.bluchi.me` the custom domain got it in 12 minutes, and it stayed when `bluchi.me` was set back (enforce HTTPS again after that). **A push to `main` shows on bluchi.me in about a minute.**
6. [x] What was live before the switch, to go back to: the `portal-api` revision (`portal-api-00165-k24`), the `documenso` revision (`documenso-00033-mug`), and the old repo's commit (`055f0a0`).

**The switch (done 2026-12-31, 12:13 to 12:28 PM)**

7. [x] BluChimeSign: `documenso-00025-5kw` has all traffic and the `marthsign` tag. How: give `documenso-00025-5kw` a temporary tag and open its address first (its first start takes about 50 seconds; check `/api/health` says ok), then move all traffic and the `marthsign` tag to it and take the temporary tag off.
8. [x] The API from this repo: `portal-api-00166-8mt`, uploaded with `--no-traffic` first and switched in the same minute as step 7 (`update-traffic --to-latest`, so later deploys go live by themselves again).
9. [x] On bluchi.me: sign in, and open the home page, a Buyer, a Seller and a Flip page, and a map.
10. [x] Send a test document and sign it inside the portal with a real text code. Check the signed PDF, the certificate and the lookup page.
11. [x] Old address (`cc3dce9`): bring the old repo's branch `moved-to-bluchime` into its `main` and push. Check that an old signing link and an old home link land on the right page here.

**Right after**

12. [ ] Turn on the Agent role on Andrew's own account (show him what will be saved first).
13. [ ] On a real iPhone and Android phone: install BluChime from bluchi.me, sign in, and open a texted link.
14. [ ] Clients with the old app on their phone delete it and add the new one, and everyone signs in again once: sign-ins don't carry over to a new address.
15. [ ] Take `portal.andrewmarth.com/*` off the Maps key and out of the API's `ORIGINS`, and change the address in az-ho.me's README. Keep the domain itself: old links go through it.

**To go back:** move `portal-api` and `documenso` to the revisions from step 6, and revert the old repo's moved page.

## Before a second agent joins

Contracts, the Your Agent card, some messages and the ready-made texts still name Andrew for everyone. His broker should also approve the footer's wording.
