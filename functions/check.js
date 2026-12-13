export async function onRequestPost({ request, data, env }) {
  const provider = data.getProvider();
  if (!provider) {
    return Response.json(
      { error: 'No API provider configured.' },
      { status: 503 }
    );
  }

  const body = await request.json();
  const numbers = Array.isArray(body.numbers) ? body.numbers : [];

  if (numbers.length === 0) {
    return Response.json({ error: 'No numbers received.' }, { status: 400 });
  }
  if (numbers.length > 500) {
    return Response.json({ error: 'Maximum 500 numbers per batch.' }, { status: 400 });
  }

  const delayMs = parseInt(env.CHECK_DELAY_MS || '1500', 10);
  const results = [];

  for (let i = 0; i < numbers.length; i++) {
    const raw = numbers[i];
    const digits = data.normalise(raw);

    if (!digits) {
      results.push({ input: raw, number: '', hasWhatsApp: false, note: 'invalid' });
      continue;
    }

    try {
      const { exists } = await provider.check(env, digits);
      results.push({ input: raw, number: digits, hasWhatsApp: exists, note: '' });
    } catch (err) {
      results.push({ input: raw, number: digits, hasWhatsApp: false, note: 'error' });
    }

    if (i < numbers.length - 1) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }

  return Response.json({ results });
}
