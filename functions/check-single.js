export async function onRequestPost({ request, data, env }) {
  const provider = data.getProvider();
  if (!provider) {
    return Response.json(
      { error: 'No API provider configured.' },
      { status: 503 }
    );
  }

  const body = await request.json();
  const raw = body.number;
  const digits = data.normalise(raw);

  if (!digits) {
    return Response.json({ input: raw, number: '', hasWhatsApp: false, note: 'invalid' });
  }

  try {
    const { exists } = await provider.check(env, digits);
    return Response.json({ input: raw, number: digits, hasWhatsApp: exists, note: '' });
  } catch (err) {
    return Response.json({ input: raw, number: digits, hasWhatsApp: false, note: 'error' });
  }
}
