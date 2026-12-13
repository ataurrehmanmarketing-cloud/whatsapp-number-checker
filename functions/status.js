export async function onRequestGet({ data, env }) {
  const provider = data.getProvider();
  const allProviders = Object.entries(data.providers).map(([key, p]) => ({
    id: key,
    name: p.name,
    site: p.site,
    configured: p.configured(env),
  }));

  return Response.json({
    ready: !!provider,
    provider: provider ? provider.name : null,
    providers: allProviders,
  });
}
