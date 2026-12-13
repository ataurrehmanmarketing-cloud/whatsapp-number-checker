# WhatsApp Number Checker v2.0

API-based WhatsApp number checker. No QR scanning, no WhatsApp login needed.
Your customers/clients can directly check numbers from the web interface.

## How it works

Instead of logging into WhatsApp Web (old method), this tool uses
WhatsApp API providers to check numbers. You set up API credentials
once, and anyone with access to the tool can check numbers instantly.

## Supported API Providers

| Provider   | Free Tier | Website              |
|------------|-----------|----------------------|
| Green API  | Yes       | https://green-api.com |
| WaAPI      | Trial     | https://waapi.app     |
| Maytapi    | Trial     | https://maytapi.com   |

You only need ONE provider. Green API is recommended (has a free tier).

## Setup

### 1. Install Node.js
Download from https://nodejs.org (version 18 or newer).

### 2. Install dependencies

```bash
cd whatsapp-number-checker
npm install
```

### 3. Get API credentials

**Green API (recommended - free):**
1. Go to https://green-api.com and sign up
2. Create an instance in your dashboard
3. Copy your **Instance ID** and **API Token**

### 4. Create .env file

Copy `.env.example` to `.env` and fill in your credentials:

```
GREENAPI_ID=1234567890
GREENAPI_TOKEN=your-token-here
```

### 5. Start the server

```bash
npm start
```

Open http://localhost:3000 in your browser. That's it!

## Usage

1. Paste phone numbers (one per line, with country code)
2. Click "Check Numbers"
3. Results appear in real-time, one by one
4. Copy results or export as CSV

## Configuration (.env)

```env
# Choose provider (auto-detected if only one is configured)
WA_PROVIDER=greenapi

# Provider credentials (fill in one set)
GREENAPI_ID=your-instance-id
GREENAPI_TOKEN=your-api-token

# Optional
DEFAULT_COUNTRY_CODE=92     # auto-prepend to short numbers
CHECK_DELAY_MS=1500         # delay between API calls (ms)
PORT=3000                   # server port
```

## API Usage (programmatic)

Check a single number:
```bash
curl -X POST http://localhost:3000/check-single \
  -H "Content-Type: application/json" \
  -d '{"number": "923001234567"}'
```

Check a batch:
```bash
curl -X POST http://localhost:3000/check \
  -H "Content-Type: application/json" \
  -d '{"numbers": ["923001234567", "14155550100"]}'
```

## Files

- `server.js` - Backend server with multi-provider support
- `public/index.html` - Modern web interface
- `.env.example` - Configuration template
- `.env` - Your credentials (create this, not in git)
