// Send the visitor straight to the current Mac installer.
//
// The .dmg filename carries the version (Buddy_0.4.37_universal.dmg), so there
// is no fixed URL to link to. Hardcoding one goes stale the moment a release
// ships. Instead we ask GitHub which release is current and redirect to it, so
// this link is correct forever with no maintenance.
//
// The redirect is cached at the edge, so a burst of visitors is one call to
// GitHub rather than hundreds — their unauthenticated limit is 60 an hour.

const REPO = 'whale/buddy';
const RELEASES_PAGE = `https://github.com/${REPO}/releases/latest`;
const WHO = { 'User-Agent': 'buddy-site' };

// The second way to find it, for when GitHub's API says no. That limit counts per address, and
// a host's address is shared with strangers. The releases page has no such limit: it forwards to
// the current version, and the filename follows from that. Only used if the file really exists.
async function fromReleasesPage() {
  const page = await fetch(RELEASES_PAGE, { headers: WHO, redirect: 'manual' });
  const version = /\/tag\/v([\d.]+)$/.exec(page.headers.get('location') || '')?.[1];
  if (!version) return null;
  const dmg = `https://github.com/${REPO}/releases/download/v${version}/Buddy_${version}_universal.dmg`;
  const file = await fetch(dmg, { method: 'HEAD', headers: WHO, redirect: 'manual' });
  return file.status === 302 ? dmg : null;
}

export default async function handler(_req, res) {
  let target = RELEASES_PAGE;

  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: { ...WHO, Accept: 'application/vnd.github+json' }
    });

    if (r.ok) {
      const release = await r.json();
      const dmg = (release.assets || []).find(a => a.name && a.name.toLowerCase().endsWith('.dmg'));
      if (dmg && dmg.browser_download_url) target = dmg.browser_download_url;
      else console.error('mac: no .dmg asset on', release.tag_name);
    } else {
      console.error('mac: GitHub returned', r.status);
      target = (await fromReleasesPage()) || RELEASES_PAGE;
    }
  } catch (err) {
    // Never a dead end. If the lookup fails the visitor still lands on the
    // releases page and can grab the file themselves.
    console.error('mac: release lookup failed', err);
  }

  // Only cache a real hit. Caching the fallback would strand everyone on the
  // releases page for the full window over one blip.
  res.setHeader(
    'Cache-Control',
    target === RELEASES_PAGE ? 'no-store' : 'public, s-maxage=600, stale-while-revalidate=3600'
  );
  res.setHeader('Location', target);
  return res.status(302).end();
}
