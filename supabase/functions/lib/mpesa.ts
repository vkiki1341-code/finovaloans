interface MpesaConfig {
  baseUrl: string;
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  passkey: string;
}

const defaultBaseUrl = "https://api.safaricom.co.ke";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const serviceHeaders = {
  apikey: SUPABASE_SERVICE_ROLE_KEY,
  Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
  "Content-Type": "application/json",
};

function base64Encode(value: string): string {
  if (typeof btoa === "function") {
    return btoa(value);
  }
  return new TextEncoder()
    .encode(value)
    .reduce((data, byte) => data + String.fromCharCode(byte), "");
}

function formatPhone(phoneNumber: string): string {
  const cleaned = phoneNumber.replace(/[^0-9]/g, "");
  if (cleaned.startsWith("254")) return cleaned;
  if (cleaned.startsWith("0")) return `254${cleaned.slice(1)}`;
  return `254${cleaned}`;
}

async function fetchIntegrationSettings(): Promise<Record<string, string>> {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return {};
  }

  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/integration_settings?service=eq.mpesa&select=key,value`,
    {
      method: "GET",
      headers: { ...serviceHeaders, Accept: "application/json" },
    },
  );

  if (!response.ok) {
    throw new Error(
      `Failed to load M-Pesa settings from Supabase: ${response.status} ${await response.text()}`,
    );
  }

  const rows = (await response.json()) as Array<{ key: string; value: string }>;
  return rows.reduce<Record<string, string>>((acc, row) => {
    acc[row.key] = row.value;
    return acc;
  }, {});
}

export async function loadMpesaConfig(): Promise<MpesaConfig> {
  const envValues = {
    baseUrl: Deno.env.get("MPESA_BASE_URL") ?? undefined,
    consumerKey: Deno.env.get("MPESA_CONSUMER_KEY") ?? undefined,
    consumerSecret: Deno.env.get("MPESA_CONSUMER_SECRET") ?? undefined,
    shortcode: Deno.env.get("MPESA_SHORTCODE") ?? undefined,
    passkey: Deno.env.get("MPESA_PASSKEY") ?? Deno.env.get("Passkey") ?? undefined,
  };

  let settings: Record<string, string> = {};
  const missing = Object.entries(envValues)
    .filter(([, value]) => !value)
    .map(([key]) => key.toUpperCase());

  if (missing.length > 0) {
    settings = await fetchIntegrationSettings();
  }

  const config: MpesaConfig = {
    baseUrl: envValues.baseUrl ?? settings.MPESA_BASE_URL ?? defaultBaseUrl,
    consumerKey: envValues.consumerKey ?? settings.MPESA_CONSUMER_KEY ?? "",
    consumerSecret: envValues.consumerSecret ?? settings.MPESA_CONSUMER_SECRET ?? "",
    shortcode: envValues.shortcode ?? settings.MPESA_SHORTCODE ?? "",
    passkey: envValues.passkey ?? settings.MPESA_PASSKEY ?? settings.Passkey ?? "",
  };

  const requiredKeys: Array<keyof MpesaConfig> = [
    "consumerKey",
    "consumerSecret",
    "shortcode",
    "passkey",
  ];

  const missingConfig = requiredKeys.filter((key) => !config[key]);
  if (missingConfig.length) {
    throw new Error(`Missing M-Pesa configuration: ${missingConfig.join(", ")}`);
  }

  return config;
}

export async function getAccessToken(config: MpesaConfig): Promise<string> {
  const auth = base64Encode(`${config.consumerKey}:${config.consumerSecret}`);
  const url = `${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`;

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Basic ${auth}`,
      Accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to get access token: ${response.status} ${await response.text()}`);
  }

  const data = await response.json();
  return data.access_token;
}

export function generateTimestamp(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hour = String(now.getHours()).padStart(2, "0");
  const minute = String(now.getMinutes()).padStart(2, "0");
  const second = String(now.getSeconds()).padStart(2, "0");
  return `${year}${month}${day}${hour}${minute}${second}`;
}

export async function initiateSTKPush({
  phoneNumber,
  amount,
  accountReference,
  transactionDesc,
  callbackUrl,
}: {
  phoneNumber: string;
  amount: number;
  accountReference: string;
  transactionDesc: string;
  callbackUrl: string;
}) {
  const config = await loadMpesaConfig();
  const accessToken = await getAccessToken(config);
  const timestamp = generateTimestamp();
  const password = base64Encode(`${config.shortcode}${config.passkey}${timestamp}`);
  const formattedPhone = formatPhone(phoneNumber);

  const payload = {
    BusinessShortCode: config.shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: "CustomerPayBillOnline",
    Amount: Math.round(amount),
    PartyA: formattedPhone,
    PartyB: config.shortcode,
    PhoneNumber: formattedPhone,
    CallBackURL: callbackUrl,
    AccountReference: accountReference,
    TransactionDesc: transactionDesc,
  };

  const response = await fetch(`${config.baseUrl}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`M-Pesa STK Push failed: ${response.status} ${await response.text()}`);
  }

  const data = await response.json();
  if (data.ResponseCode !== "0") {
    throw new Error(`M-Pesa STK Push failed: ${data.ResponseDescription}`);
  }

  return data;
}

export async function supabaseRestFetch(path: string, options: RequestInit = {}) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Missing Supabase URL or service role key for REST calls.");
  }

  const url = `${SUPABASE_URL}${path}`;
  const headers = new Headers({
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    Accept: "application/json",
    ...Object.fromEntries(options.headers ? new Headers(options.headers) : []),
  });

  return fetch(url, { ...options, headers });
}

export async function updateLoanApplication(
  loanApplicationId: string,
  update: Record<string, unknown>,
) {
  const response = await supabaseRestFetch(
    `/rest/v1/loan_applications?id=eq.${encodeURIComponent(loanApplicationId)}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(update),
    },
  );

  if (!response.ok) {
    throw new Error(
      `Failed to update loan application: ${response.status} ${await response.text()}`,
    );
  }
}

export async function updatePaymentByReceipt(
  accountReference: string,
  update: Record<string, unknown>,
) {
  const response = await supabaseRestFetch(
    `/rest/v1/payments?mpesa_receipt_number=eq.${encodeURIComponent(accountReference)}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(update),
    },
  );

  if (!response.ok) {
    throw new Error(`Failed to update payment: ${response.status} ${await response.text()}`);
  }
}
