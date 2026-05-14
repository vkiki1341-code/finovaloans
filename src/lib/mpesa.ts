interface MpesaSTKPushRequest {
  phoneNumber: string;
  amount: number;
  accountReference: string;
  transactionDesc: string;
  callbackUrl: string;
}

interface MpesaSTKPushResponse {
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResponseCode: string;
  ResponseDescription: string;
  CustomerMessage: string;
}

import { supabase } from "@/integrations/supabase/client.server";

const normalizeEnv = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  return trimmed.replace(/^['"](.+)['"]$/, "$1");
};

interface MpesaAccessTokenResponse {
  access_token: string;
  expires_in: string;
}

interface MpesaConfig {
  baseUrl: string;
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  passkey: string;
}

let mpesaConfigCache: MpesaConfig | null = null;
let configLoadPromise: Promise<MpesaConfig> | null = null;

class MpesaService {
  private defaultBaseUrl =
    process.env.NODE_ENV === "production"
      ? "https://api.safaricom.co.ke"
      : "https://sandbox.safaricom.co.ke";

  private async loadConfig(): Promise<MpesaConfig> {
    if (mpesaConfigCache) return mpesaConfigCache;
    if (configLoadPromise) return configLoadPromise;

    configLoadPromise = this.fetchConfig();
    const config = await configLoadPromise;
    mpesaConfigCache = config;
    configLoadPromise = null;
    return config;
  }

  private async fetchConfig(): Promise<MpesaConfig> {
    const envValues = {
      baseUrl: normalizeEnv(process.env.MPESA_BASE_URL),
      consumerKey: normalizeEnv(process.env.MPESA_CONSUMER_KEY),
      consumerSecret: normalizeEnv(process.env.MPESA_CONSUMER_SECRET),
      shortcode: normalizeEnv(process.env.MPESA_SHORTCODE),
      passkey: normalizeEnv(process.env.Passkey) ?? normalizeEnv(process.env.MPESA_PASSKEY),
    };

    console.log("M-Pesa config load attempt:", {
      sourceEnv: "process.env (runtime)",
      hasBaseUrl: Boolean(envValues.baseUrl),
      hasConsumerKey: Boolean(envValues.consumerKey),
      hasConsumerSecret: Boolean(envValues.consumerSecret),
      hasShortcode: Boolean(envValues.shortcode),
      hasPasskey: Boolean(envValues.passkey),
    });

    if (!envValues.consumerKey) {
      console.debug(
        "M-Pesa env debug: Available MPESA/Passkey vars =",
        Object.keys(process.env)
          .filter((k) => k.includes("MPESA") || k === "Passkey")
          .map((k) => `${k}=${normalizeEnv(process.env[k])?.slice(0, 10)}...`),
      );
    }

    const shouldFetchFromDb =
      !envValues.consumerKey ||
      !envValues.consumerSecret ||
      !envValues.shortcode ||
      !envValues.passkey;

    const settings: Record<string, string> = {};

    if (shouldFetchFromDb) {
      console.log("M-Pesa: Env vars incomplete, attempting Supabase fallback");
      const { data, error } = await supabase
        .from("integration_settings")
        .select("key, value")
        .eq("service" as any, "mpesa")
        .in("key" as any, [
          "MPESA_BASE_URL",
          "MPESA_CONSUMER_KEY",
          "MPESA_CONSUMER_SECRET",
          "MPESA_SHORTCODE",
          "MPESA_PASSKEY",
          "Passkey",
        ]);

      if (error) {
        throw new Error(`Failed to load M-Pesa settings from Supabase: ${error.message}`);
      }

      console.log("M-Pesa Supabase fallback loaded", data?.length || 0, "settings");
      for (const row of data ?? []) {
        if (row && typeof row === "object" && "key" in row && "value" in row) {
          settings[row.key as string] = row.value as string;
        }
      }
    } else {
      console.log("M-Pesa: Using env vars (Supabase fallback not needed)");
    }

    const config: MpesaConfig = {
      baseUrl: envValues.baseUrl ?? settings.MPESA_BASE_URL ?? this.defaultBaseUrl,
      consumerKey: envValues.consumerKey ?? settings.MPESA_CONSUMER_KEY ?? "",
      consumerSecret: envValues.consumerSecret ?? settings.MPESA_CONSUMER_SECRET ?? "",
      shortcode: envValues.shortcode ?? settings.MPESA_SHORTCODE ?? "",
      passkey: envValues.passkey ?? settings.MPESA_PASSKEY ?? settings.Passkey ?? "",
    };

    const missing = [
      config.consumerKey ? null : "MPESA_CONSUMER_KEY",
      config.consumerSecret ? null : "MPESA_CONSUMER_SECRET",
      config.shortcode ? null : "MPESA_SHORTCODE",
      config.passkey ? null : "MPESA_PASSKEY",
    ].filter(Boolean) as string[];

    if (missing.length) {
      console.error("M-Pesa config is missing required values:", missing);
      throw new Error(
        `Missing M-Pesa configuration values: ${missing.join(", ")}. ` +
          "Store them in Supabase integration_settings for service=mpesa or set them as runtime environment variables.",
      );
    }

    console.log("M-Pesa config loaded successfully", {
      baseUrl: config.baseUrl.slice(0, 30),
      shortcode: config.shortcode,
      source: envValues.consumerKey ? "env" : "supabase",
    });

    return config;
  }

  private base64Encode(value: string) {
    if (typeof btoa === "function") {
      return btoa(value);
    }

    if (typeof Buffer !== "undefined") {
      return Buffer.from(value, "utf8").toString("base64");
    }

    throw new Error("Base64 encoding is not available in this environment.");
  }

  private async getAccessToken(): Promise<string> {
    const config = await this.loadConfig();
    const auth = this.base64Encode(`${config.consumerKey}:${config.consumerSecret}`);
    const url = `${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`;

    console.log("M-Pesa OAuth request:", {
      url: url.split("/oauth")[0] + "/oauth/...",
      authPrefix: auth.slice(0, 20) + "...",
      method: "GET",
    });

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Basic ${auth}`,
        Accept: "application/json",
      },
    });

    const responseText = await response.text();
    if (!response.ok) {
      console.error("M-Pesa OAuth failed:", {
        url: url.split("/oauth")[0] + "/oauth/...",
        status: response.status,
        statusText: response.statusText,
        responsePreview: responseText.slice(0, 200),
      });
    }
    if (!response.ok) {
      let errorMessage = responseText || response.statusText || "No response body";
      try {
        const parsed = JSON.parse(responseText);
        errorMessage = parsed.errorMessage ?? parsed.message ?? JSON.stringify(parsed);
      } catch {
        // ignore parse error
      }
      throw new Error(`Failed to get access token: ${response.status} ${errorMessage}`);
    }

    let data: MpesaAccessTokenResponse;
    try {
      data = JSON.parse(responseText) as MpesaAccessTokenResponse;
    } catch (error) {
      throw new Error(`Failed to parse access token response: ${responseText}`);
    }

    if (!data.access_token) {
      throw new Error(`No access token returned from M-Pesa: ${responseText}`);
    }

    return data.access_token;
  }

  private generateTimestamp(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const hour = String(now.getHours()).padStart(2, "0");
    const minute = String(now.getMinutes()).padStart(2, "0");
    const second = String(now.getSeconds()).padStart(2, "0");

    return `${year}${month}${day}${hour}${minute}${second}`;
  }

  private async generatePassword(): Promise<string> {
    const config = await this.loadConfig();
    const timestamp = this.generateTimestamp();
    return this.base64Encode(`${config.shortcode}${config.passkey}${timestamp}`);
  }

  private formatPhone(phoneNumber: string) {
    const cleaned = phoneNumber.replace(/[^0-9]/g, "");
    if (cleaned.startsWith("254")) return cleaned;
    if (cleaned.startsWith("0")) return `254${cleaned.slice(1)}`;
    return `254${cleaned}`;
  }

  async initiateSTKPush({
    phoneNumber,
    amount,
    accountReference,
    transactionDesc,
    callbackUrl,
  }: MpesaSTKPushRequest): Promise<MpesaSTKPushResponse> {
    const config = await this.loadConfig();
    const accessToken = await this.getAccessToken();
    const timestamp = this.generateTimestamp();
    const password = await this.generatePassword();

    const formattedPhone = this.formatPhone(phoneNumber);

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

    const responseText = await response.text();
    if (!response.ok) {
      let errorMessage = responseText || response.statusText || "No response body";
      try {
        const parsed = JSON.parse(responseText);
        errorMessage = parsed.errorMessage ?? parsed.message ?? JSON.stringify(parsed);
      } catch {
        // ignore parse error
      }
      throw new Error(`M-Pesa STK Push failed: ${response.status} ${errorMessage}`);
    }

    let data: MpesaSTKPushResponse;
    try {
      data = JSON.parse(responseText) as MpesaSTKPushResponse;
    } catch (error) {
      throw new Error(`Failed to parse STK Push response: ${responseText}`);
    }

    if (data.ResponseCode !== "0") {
      throw new Error(
        `M-Pesa STK Push failed: ${data.ResponseDescription || JSON.stringify(data)}`,
      );
    }

    return data;
  }

  async processDepositPayment(
    phoneNumber: string,
    amount: number,
    accountReference: string,
    transactionDesc: string,
    callbackUrl: string,
  ): Promise<{ success: boolean; checkoutRequestId?: string; message: string }> {
    try {
      const stkResponse = await this.initiateSTKPush({
        phoneNumber,
        amount,
        accountReference,
        transactionDesc,
        callbackUrl,
      });

      return {
        success: true,
        checkoutRequestId: stkResponse.CheckoutRequestID,
        message: stkResponse.CustomerMessage,
      };
    } catch (error) {
      console.error("M-Pesa deposit payment error:", error);
      return {
        success: false,
        message: error instanceof Error ? error.message : "Payment processing failed",
      };
    }
  }
}

export const mpesaService = new MpesaService();
