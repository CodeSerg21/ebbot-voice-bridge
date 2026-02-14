/**
 * Purchases a Swedish Twilio number and configures voice webhooks.
 * Usage: npx tsx scripts/setup-twilio.ts
 *
 * Requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, PUBLIC_URL in .env
 */
import twilio from 'twilio';
import { config } from '../src/config.js';

const client = twilio(config.TWILIO_ACCOUNT_SID, config.TWILIO_AUTH_TOKEN);

async function setup() {
  console.log('Searching for available Swedish numbers...');

  const available = await client.availablePhoneNumbers('SE')
    .local.list({ limit: 5, voiceEnabled: true });

  if (available.length === 0) {
    console.log('No SE numbers available. Trying US...');
    const usNumbers = await client.availablePhoneNumbers('US')
      .local.list({ limit: 5, voiceEnabled: true });

    if (usNumbers.length === 0) {
      console.error('No numbers found. Check your Twilio account.');
      process.exit(1);
    }
    available.push(...usNumbers);
  }

  console.log(`Found ${available.length} numbers. Purchasing ${available[0].phoneNumber}...`);

  const purchased = await client.incomingPhoneNumbers.create({
    phoneNumber: available[0].phoneNumber,
    voiceUrl: `${config.PUBLIC_URL}/voice/incoming`,
    voiceMethod: 'POST',
    statusCallback: `${config.PUBLIC_URL}/voice/status`,
    statusCallbackMethod: 'POST',
  });

  console.log(`Purchased: ${purchased.phoneNumber} (SID: ${purchased.sid})`);
  console.log(`Voice URL: ${config.PUBLIC_URL}/voice/incoming`);
  console.log(`Status URL: ${config.PUBLIC_URL}/voice/status`);
  console.log('\nAdd this to your .env:');
  console.log(`TWILIO_PHONE_NUMBER=${purchased.phoneNumber}`);
}

setup().catch(console.error);
