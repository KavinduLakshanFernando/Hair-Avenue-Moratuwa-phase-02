export default () => ({
  port: parseInt(process.env.PORT || '4000', 10),
  environment: process.env.NODE_ENV || 'development',
  database: {
    url: process.env.DATABASE_URL,
  },
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  },
  frontendUrl: process.env.FRONTEND_URL || process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'hair-avenue-access-secret-dev-2026-key',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'hair-avenue-refresh-secret-dev-2026-key',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  cashDrawer: {
    defaultOpeningAmount: parseFloat(process.env.CASH_DRAWER_DEFAULT_OPENING_AMOUNT || '50000'),
    currency: process.env.CASH_DRAWER_CURRENCY || 'LKR',
    timezone: process.env.CASH_DRAWER_TIMEZONE || 'Asia/Colombo',
    denominations: (process.env.CASH_DRAWER_DENOMINATIONS || '5000,2000,1000,500,100,50,20,10,5,2,1')
      .split(',')
      .map((d) => parseInt(d.trim(), 10))
      .filter((n) => Number.isFinite(n) && n > 0),
  },
  sms: {
    provider: (process.env.SMS_PROVIDER || 'none').toLowerCase(),
    invoiceIssuedEnabled: process.env.SMS_INVOICE_ISSUED_ENABLED !== 'false',
    smslenz: {
      baseUrl: process.env.SMSLENZ_BASE_URL || 'https://smslenz.lk',
      userId: process.env.SMSLENZ_USER_ID || '',
      apiKey: process.env.SMSLENZ_API_KEY || '',
      senderId: process.env.SMSLENZ_SENDER_ID || 'DARTCODES',
      connectionTimeoutMs: parseInt(process.env.SMSLENZ_CONNECTION_TIMEOUT_MS || '30000', 10),
      readTimeoutMs: parseInt(process.env.SMSLENZ_READ_TIMEOUT_MS || '30000', 10),
    },
  },
});

