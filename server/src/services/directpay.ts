// DirectPay Philippines Payment Gateway Service
// Sandbox Environment Integration

interface DirectPayConfig {
  baseUrl: string;
  username: string;
  password: string;
  merchantId: string;
  merchantKey: string;
}

interface AuthSession {
  csrfToken: string;
  bearerToken: string;
  cookies: string;
}

const config: DirectPayConfig = {
  baseUrl: process.env.DIRECTPAY_BASE_URL || '',
  username: process.env.DIRECTPAY_USERNAME || '',
  password: process.env.DIRECTPAY_PASSWORD || '',
  merchantId: process.env.DIRECTPAY_MERCHANT_ID || '',
  merchantKey: process.env.DIRECTPAY_MERCHANT_KEY || '',
};

// Step 1: Get CSRF Token
export async function getCsrfToken(): Promise<{ token: string; cookies: string }> {
  const response = await fetch(`${config.baseUrl}/csrf_token`);
  
  if (!response.ok) {
    throw new Error(`Failed to get CSRF token: ${response.status}`);
  }
  
  const cookies = response.headers.get('set-cookie') || '';
  const data = await response.json() as any;
  
  return {
    token: data.csrf_token,
    cookies: cookies,
  };
}

// Step 2: Login to get Bearer Token
export async function login(csrfToken: string, cookies: string): Promise<AuthSession> {
  const response = await fetch(`${config.baseUrl}/create/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-TOKEN': csrfToken,
      'Cookie': cookies,
    },
    body: JSON.stringify({
      username: config.username,
      password: config.password,
    }),
  });

  if (!response.ok) {
    throw new Error(`Login failed: ${response.status}`);
  }

  const data = await response.json() as any;
  const newCookies = response.headers.get('set-cookie') || cookies;

  return {
    csrfToken,
    bearerToken: data.token,
    cookies: newCookies,
  };
}

// Step 3: Create Cash-in Transaction
export interface CreatePaymentInput {
  amount: number;
  merchantReference: string;
  webhookUrl?: string;
  redirectUrl?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
}

export interface PaymentResponse {
  transactionId: string;
  paymentUrl: string;
  status: string;
  amount: number;
  merchantReference: string;
  createdAt: string;
}

export async function createCashIn(
  session: AuthSession,
  input: CreatePaymentInput
): Promise<PaymentResponse> {
  const response = await fetch(`${config.baseUrl}/pay_cashin`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session.bearerToken}`,
      'Cookie': session.cookies,
    },
    body: JSON.stringify({
      amount: input.amount,
      merchantpaymentreferences: input.merchantReference,
      webhook: input.webhookUrl,
      redirectUrl: input.redirectUrl,
      customer_name: input.customerName,
      customer_email: input.customerEmail,
      customer_phone: input.customerPhone,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(`Payment creation failed: ${response.status} - ${JSON.stringify(errorData)}`);
  }

  const data = await response.json() as any;

  return {
    transactionId: data.transaction_id,
    paymentUrl: data.payment_url,
    status: data.status,
    amount: data.amount,
    merchantReference: data.merchant_reference,
    createdAt: data.created_at,
  };
}

// Step 4: Check Transaction Status
export interface TransactionStatus {
  transactionId: string;
  merchantReference: string;
  amount: number;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'expired' | 'cancelled';
  paymentMethod?: string;
  customerDetails?: {
    name?: string;
    phone?: string;
    email?: string;
  };
  createdAt: string;
  completedAt?: string;
}

export async function getTransactionStatus(
  session: AuthSession,
  transactionId: string
): Promise<TransactionStatus> {
  const response = await fetch(
    `${config.baseUrl}/cashin_transactions_status/${transactionId}`,
    {
      headers: {
        'Authorization': `Bearer ${session.bearerToken}`,
        'Cookie': session.cookies,
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Failed to get transaction status: ${response.status}`);
  }

  const data = await response.json() as any;

  return {
    transactionId: data.transaction_id,
    merchantReference: data.merchant_reference,
    amount: data.amount,
    status: data.status,
    paymentMethod: data.payment_method,
    customerDetails: data.customer_details,
    createdAt: data.created_at,
    completedAt: data.completed_at,
  };
}

// Step 5: Get User/Merchant Info
export interface MerchantInfo {
  username: string;
  merchantId: string;
  merchantName: string;
  balance: number;
  currency: string;
  status: string;
}

export async function getMerchantInfo(session: AuthSession): Promise<MerchantInfo> {
  const response = await fetch(`${config.baseUrl}/user/info`, {
    headers: {
      'Authorization': `Bearer ${session.bearerToken}`,
      'Cookie': session.cookies,
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to get merchant info: ${response.status}`);
  }

  const data = await response.json() as any;

  return {
    username: data.username,
    merchantId: data.merchant_id,
    merchantName: data.merchant_name,
    balance: data.balance,
    currency: data.currency,
    status: data.status,
  };
}

// Full authentication flow
export async function authenticate(): Promise<AuthSession> {
  const { token, cookies } = await getCsrfToken();
  return await login(token, cookies);
}

// Webhook payload interface
export interface WebhookPayload {
  event: 'payment.completed' | 'payment.failed' | 'payment.expired' | 'payment.cancelled';
  transactionId: string;
  merchantReference: string;
  amount: number;
  status: string;
  paymentMethod?: string;
  timestamp: string;
}

export { config };
