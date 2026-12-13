const providers = {
  greenapi: {
    name: 'Green API',
    site: 'green-api.com',
    configured(env) {
      return !!(env.GREENAPI_ID && env.GREENAPI_TOKEN);
    },
    async check(env, number) {
      const baseUrl = env.GREENAPI_URL || 'https://api.green-api.com';
      const resp = await fetch(
        `${baseUrl}/waInstance${env.GREENAPI_ID}/checkWhatsapp/${env.GREENAPI_TOKEN}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phoneNumber: parseInt(number, 10) }),
        }
      );
      if (!resp.ok) throw new Error(`Green API ${resp.status}`);
      const data = await resp.json();
      return { exists: data.existsWhatsapp === true };
    },
  },

  waapi: {
    name: 'WaAPI',
    site: 'waapi.app',
    configured(env) {
      return !!(env.WAAPI_INSTANCE_ID && env.WAAPI_TOKEN);
    },
    async check(env, number) {
      const resp = await fetch(
        `https://waapi.app/api/v1/instances/${env.WAAPI_INSTANCE_ID}/client/action/check-exists`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.WAAPI_TOKEN}`,
          },
          body: JSON.stringify({ chatId: `${number}@c.us` }),
        }
      );
      if (!resp.ok) throw new Error(`WaAPI ${resp.status}`);
      const data = await resp.json();
      return { exists: !!(data.data && data.data.result && data.data.result.exists) };
    },
  },

  maytapi: {
    name: 'Maytapi',
    site: 'maytapi.com',
    configured(env) {
      return !!(env.MAYTAPI_PRODUCT_ID && env.MAYTAPI_PHONE_ID && env.MAYTAPI_TOKEN);
    },
    async check(env, number) {
      const resp = await fetch(
        `https://api.maytapi.com/api/${env.MAYTAPI_PRODUCT_ID}/${env.MAYTAPI_PHONE_ID}/checkNumberStatus`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-maytapi-key': env.MAYTAPI_TOKEN,
          },
          body: JSON.stringify({ number: `${number}` }),
        }
      );
      if (!resp.ok) throw new Error(`Maytapi ${resp.status}`);
      const data = await resp.json();
      return { exists: data.canReceiveMessage === true || data.numberExists === true };
    },
  },
};

function getProvider(env) {
  const name = (env.WA_PROVIDER || '').toLowerCase();
  if (name && providers[name] && providers[name].configured(env)) {
    return providers[name];
  }
  for (const prov of Object.values(providers)) {
    if (prov.configured(env)) return prov;
  }
  return null;
}

function normalise(raw, defaultCode) {
  let digits = String(raw).replace(/\D/g, '');
  if (!digits) return null;
  if (defaultCode && digits.length <= 10) {
    digits = defaultCode + digits;
  }
  return digits;
}

export async function onRequest(context) {
  context.data.providers = providers;
  context.data.getProvider = () => getProvider(context.env);
  context.data.normalise = (raw) => normalise(raw, context.env.DEFAULT_COUNTRY_CODE || '');
  return await context.next();
}
