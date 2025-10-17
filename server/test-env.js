// Quick test to verify .env is loading correctly
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env
dotenv.config({ path: join(__dirname, '.env') });

console.log('=== Environment Variables Test ===');
console.log('PORT:', process.env.PORT);
console.log('STACKAI_API_KEY:', process.env.STACKAI_API_KEY ? `${process.env.STACKAI_API_KEY.substring(0, 10)}...` : 'NOT SET');
console.log('STACKAI_WORKFLOW_ID:', process.env.STACKAI_WORKFLOW_ID || 'NOT SET');
console.log('WEB_APP_URL:', process.env.WEB_APP_URL || 'NOT SET');
console.log('===================================');

if (!process.env.STACKAI_API_KEY) {
  console.error('❌ STACKAI_API_KEY is not set!');
} else {
  console.log('✅ STACKAI_API_KEY is set');
}

if (!process.env.STACKAI_WORKFLOW_ID) {
  console.error('❌ STACKAI_WORKFLOW_ID is not set!');
} else {
  console.log('✅ STACKAI_WORKFLOW_ID is set');
}
