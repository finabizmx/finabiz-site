export default {
  fetch(request, env) {
    if (new URL(request.url).pathname !== '/') {
      return new Response('Página no encontrada', { status: 404 });
    }

    let destination;
    try {
      destination = new URL(env.DEMO_DESTINATION);
    } catch {
      return new Response('Reenvío no configurado', { status: 503 });
    }
    if (destination.protocol !== 'https:'
        || destination.host !== 'claude.ai'
        || destination.username || destination.password
        || destination.search || destination.hash
        || !/^\/artifact\/[a-z\d_-]+$/i.test(destination.pathname)) {
      return new Response('Reenvío no configurado', { status: 503 });
    }

    return Response.redirect(destination.href, 302);
  },
};
