// C-17A Explorer. Follow the published GitHub Pages build without forwarding visitor credentials.
const source = 'https://fiskhouseops.github.io/c17-explorer/';
const site = 'https://c17.fiskhouseops.com/';
const assets = new Set(['c17.bin', 'icon.svg', 'preview.jpg', 'tour.mp4', 'viewer.js', 'THREE-LICENSE.txt']);

export default {
  async fetch(request) {
    const method = request.method;
    if (method !== 'GET' && method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    const path = new URL(request.url).pathname;
    const home = path === '/' || path === '/index.html';
    if (!home && !(path.startsWith('/assets/') && assets.has(path.slice(8)))) {
      return new Response('Not found', { status: 404 });
    }
    const headers = new Headers();
    const range = request.headers.get('Range');
    if (!home && range) headers.set('Range', range);
    const response = await fetch(home ? source : source + path.slice(1), {
      method, headers, redirect: 'manual'
    });
    if (!home || !response.ok) return response;
    const html = method === 'HEAD' ? null : (await response.text()).replaceAll(source, site);
    return new Response(html, { headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=120',
      'X-Content-Type-Options': 'nosniff'
    } });
  }
};
