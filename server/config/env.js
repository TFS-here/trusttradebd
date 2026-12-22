const dotenv = require('dotenv');
dotenv.config();

const parseBooleanEnv = (value) => {
  const normalized = String(value || '').trim().toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes';
};

const vercelHost = String(
  process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || ''
)
  .trim()
  .replace(/^https?:\/\//i, '')
  .replace(/\/+$/, '');
const inferredVercelUrl = vercelHost ? `https://${vercelHost}` : '';
const isSandboxGateway =
  parseBooleanEnv(process.env.SSLC_IS_SANDBOX) ||
  parseBooleanEnv(process.env.SSLCOMMERZ_IS_SANDBOX);
const isTestEnv = (process.env.NODE_ENV || 'development') === 'test';
const isVercelEnv = Boolean(process.env.VERCEL);

const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT, 10) || 5000,
  
  // Database
  MONGO_URI: process.env.MONGO_URI || 'mongodb://localhost:27017/trusttrade_bd',
  
  // Authentication / JWT
  JWT_SECRET: process.env.JWT_SECRET || 'dev_secret_key_change_in_production_min_32_chars',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  
  // Client & Server URLs
  CLIENT_URL: String(process.env.CLIENT_URL || '').trim() || inferredVercelUrl || 'http://localhost:3000',
  API_URL: String(process.env.API_URL || '').trim() || inferredVercelUrl || 'http://localhost:5000',
  
  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
  RATE_LIMIT_MAX: parseInt(process.env.RATE_LIMIT_MAX, 10) || 100,
  
  // SSLCommerz Payment Gateway
  SSLC: {
    STORE_ID: String(process.env.SSLC_STORE_ID || '').trim(),
    STORE_PASSWD: String(process.env.SSLC_STORE_PASSWD || '').trim(),
    IS_SANDBOX: isSandboxGateway,
    DEMO_MODE:
      process.env.SSLC_DEMO_MODE !== undefined
        ? isSandboxGateway && parseBooleanEnv(process.env.SSLC_DEMO_MODE)
        : isSandboxGateway && isVercelEnv && !isTestEnv,
    DEMO_FALLBACK:
      process.env.SSLC_DEMO_FALLBACK !== undefined
        ? isSandboxGateway && parseBooleanEnv(process.env.SSLC_DEMO_FALLBACK)
        : isSandboxGateway && !isTestEnv,
  },
  
  // Pathao Courier
  PATHAO: {
    BASE_URL: process.env.PATHAO_BASE_URL || 'https://api-hermes.pathao.com',
    CLIENT_ID: process.env.PATHAO_CLIENT_ID || '',
    CLIENT_SECRET: process.env.PATHAO_CLIENT_SECRET || '',
    USERNAME: process.env.PATHAO_USERNAME || '',
    PASSWORD: process.env.PATHAO_PASSWORD || '',
    STORE_ID: process.env.PATHAO_STORE_ID || '',
  },
  
  // Cloudinary
  CLOUDINARY: {
    CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME || '',
    API_KEY: process.env.CLOUDINARY_API_KEY || '',
    API_SECRET: process.env.CLOUDINARY_API_SECRET || '',
  },
  
  // Admin Seeder
  ADMIN_SEED: {
    EMAIL: process.env.ADMIN_SEED_EMAIL || 'admin@trusttrade.bd',
    PASSWORD: process.env.ADMIN_SEED_PASSWORD || '',
    NAME: process.env.ADMIN_SEED_NAME || 'Super Admin',
  },
};

const INSECURE_JWT_PLACEHOLDERS = new Set([
  'dev_secret_key_change_in_production_min_32_chars',
  'replace_with_long_random_string_minimum_32_chars',
]);

// Validate critical variables in production
if (env.NODE_ENV === 'production') {
  const critical = ['MONGO_URI', 'JWT_SECRET'];
  const missing = critical.filter((k) => !process.env[k]);
  if (missing.length > 0) {
    console.error(`🚨 Fatal: Missing required production environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }

  const secret = String(process.env.JWT_SECRET || '').trim();
  if (secret.length < 32 || INSECURE_JWT_PLACEHOLDERS.has(secret)) {
    console.error('🚨 Fatal: JWT_SECRET must be a strong unique secret of at least 32 characters in production.');
    process.exit(1);
  }
}

module.exports = env;
