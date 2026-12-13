const express = require('express');
const path = require('path');

try { require('dotenv').config(); } catch (e) {}

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ---- API Providers ----
// Each provider checks a single number and returns { exists: true/false }

const providers = {

  greenapi: {
    name: 'Green API',
    site: 'green-api.com',
    configured() {
      return !!(process.env.GREENAPI_ID && process.env.GREENAPI_TOKEN);
    },
    async check(number) {
      const id = process.env.GREENAPI_ID;
      const token = process.env.GREENAPI_TOKEN;
      const baseUrl = process.env.GREENAPI_URL || 'https://api.green-api.com';
      const resp = await fetch(
        `${baseUrl}/waInstance${id}/checkWhatsapp/${token}`,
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
    configured() {
      return !!(process.env.WAAPI_INSTANCE_ID && process.env.WAAPI_TOKEN);
    },
    async check(number) {
      const instanceId = process.env.WAAPI_INSTANCE_ID;
      const token = process.env.WAAPI_TOKEN;
      const resp = await fetch(
        `https://waapi.app/api/v1/instances/${instanceId}/client/action/check-exists`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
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
    configured() {
      return !!(process.env.MAYTAPI_PRODUCT_ID && process.env.MAYTAPI_PHONE_ID && process.env.MAYTAPI_TOKEN);
    },
    async check(number) {
      const productId = process.env.MAYTAPI_PRODUCT_ID;
      const phoneId = process.env.MAYTAPI_PHONE_ID;
      const token = process.env.MAYTAPI_TOKEN;
      const resp = await fetch(
        `https://api.maytapi.com/api/${productId}/${phoneId}/checkNumberStatus`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-maytapi-key': token,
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

// Pick the active provider
function getProvider() {
  const name = (process.env.WA_PROVIDER || '').toLowerCase();
  if (name && providers[name] && providers[name].configured()) {
    return providers[name];
  }
  for (const prov of Object.values(providers)) {
    if (prov.configured()) return prov;
  }
  return null;
}

// ---- Helpers ----
const DEFAULT_COUNTRY_CODE = process.env.DEFAULT_COUNTRY_CODE || '';

function normalise(raw) {
  let digits = String(raw).replace(/\D/g, '');
  if (!digits) return null;
  if (DEFAULT_COUNTRY_CODE && digits.length <= 10) {
    digits = DEFAULT_COUNTRY_CODE + digits;
  }
  return digits;
}

// ---- Routes ----

// System status - which provider is active
app.get('/status', (_req, res) => {
  const provider = getProvider();
  const allProviders = Object.entries(providers).map(([key, p]) => ({
    id: key,
    name: p.name,
    site: p.site,
    configured: p.configured(),
  }));

  res.json({
    ready: !!provider,
    provider: provider ? provider.name : null,
    providers: allProviders,
  });
});

// Check a single number (used by the web UI for real-time results)
app.post('/check-single', async (req, res) => {
  const provider = getProvider();
  if (!provider) {
    return res.status(503).json({ error: 'No API provider configured. Set up your .env file.' });
  }

  const raw = req.body.number;
  const digits = normalise(raw);
  if (!digits) {
    return res.json({ input: raw, number: '', hasWhatsApp: false, note: 'invalid' });
  }

  try {
    const { exists } = await provider.check(digits);
    res.json({ input: raw, number: digits, hasWhatsApp: exists, note: '' });
  } catch (err) {
    console.error(`Error checking ${digits}:`, err.message);
    res.json({ input: raw, number: digits, hasWhatsApp: false, note: 'error' });
  }
});

// Batch check (for programmatic / API use)
app.post('/check', async (req, res) => {
  const provider = getProvider();
  if (!provider) {
    return res.status(503).json({ error: 'No API provider configured.' });
  }

  const numbers = Array.isArray(req.body.numbers) ? req.body.numbers : [];
  if (numbers.length === 0) {
    return res.status(400).json({ error: 'No numbers received.' });
  }
  if (numbers.length > 500) {
    return res.status(400).json({ error: 'Maximum 500 numbers per batch.' });
  }

  const delayMs = parseInt(process.env.CHECK_DELAY_MS, 10) || 1500;
  const results = [];

  for (let i = 0; i < numbers.length; i++) {
    const raw = numbers[i];
    const digits = normalise(raw);
    if (!digits) {
      results.push({ input: raw, number: '', hasWhatsApp: false, note: 'invalid' });
      continue;
    }
    try {
      const { exists } = await provider.check(digits);
      results.push({ input: raw, number: digits, hasWhatsApp: exists, note: '' });
    } catch (err) {
      console.error(`Error checking ${digits}:`, err.message);
      results.push({ input: raw, number: digits, hasWhatsApp: false, note: 'error' });
    }
    if (i < numbers.length - 1) {
      await new Promise(r => setTimeout(r, delayMs));
    }
  }

  res.json({ results });
});

// ---- Start ----
app.listen(PORT, () => {
  const provider = getProvider();
  console.log(`\n  WhatsApp Number Checker`);
  console.log(`  http://localhost:${PORT}\n`);
  if (provider) {
    console.log(`  API Provider: ${provider.name} (${provider.site})`);
  } else {
    console.log('  WARNING: No API provider configured!');
    console.log('  Create a .env file with your API credentials.');
    console.log('  See .env.example for options.\n');
  }
});
