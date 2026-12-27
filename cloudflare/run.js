// Runs a function from api/ on Cloudflare. Those are written the way Vercel wants them, with an
// answer to fill in; this hands them the parts they use. One copy of the code for both sides,
// so going back is only an address change.
export const run = (handler) => async ({ request }) => {
  // What Vercel adds to every answer by itself.
  const headers = new Headers({
    'Cache-Control': 'public, max-age=0, must-revalidate',
    'Strict-Transport-Security': 'max-age=63072000'
  });
  let status = 200;
  let body = null;
  const res = {
    setHeader: (name, value) => headers.set(name, value),
    status: (code) => ((status = code), res),
    json: (data) => {
      headers.set('Content-Type', 'application/json; charset=utf-8');
      body = JSON.stringify(data);
    },
    end: () => {}
  };
  const { host } = new URL(request.url);
  await handler({ method: request.method, headers: { host }, body: await request.text() }, res);
  return new Response(body, { status, headers });
};
