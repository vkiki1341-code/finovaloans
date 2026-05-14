import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { mpesaService } from "./lib/mpesa";
import { supabaseAdmin } from "./integrations/supabase/client.server";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

type MpesaCallback = {
  AccountReference?: string;
  CallbackMetadata?: {
    Item?: Array<{ Name: string; Value: string }>;
  };
  ResultCode?: number;
};

const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
};

const mpesaCorsHeaders = {
  ...jsonHeaders,
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST,OPTIONS",
  "access-control-allow-headers": "Content-Type",
};

function getDefaultCallbackUrl(request: Request, url: URL): string {
  const host = request.headers.get("host");
  if (!host) {
    return "https://cyswqdjohczomibojrnm.supabase.co/functions/v1/mpesa-callback";
  }

  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const protocol = forwardedProto || url.protocol.replace(":", "") || "https";
  const lowerHost = host.toLowerCase();

  if (
    lowerHost.includes("localhost") ||
    lowerHost.startsWith("127.") ||
    lowerHost.startsWith("192.168.")
  ) {
    return `http://${host}/api/mpesa/callback`;
  }

  return `${protocol === "http" ? "https" : protocol}://${host}/api/mpesa/callback`;
}

async function handleDisbursementCron(request: Request): Promise<Response> {
  // Verify cron secret
  const cronSecret = request.headers.get("authorization");
  const expectedSecret = process.env.CRON_SECRET || "default-cron-secret";

  if (cronSecret !== `Bearer ${expectedSecret}`) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: jsonHeaders,
    });
  }

  try {
    // Fetch all approved applications
    const { data: approvedApps, error: fetchError } = await supabaseAdmin
      .from("loan_applications")
      .select("*")
      .eq("status", "approved")
      .is("disbursed_at", null)
      .limit(100);

    if (fetchError) {
      throw new Error(`Failed to fetch approved applications: ${fetchError.message}`);
    }

    if (!approvedApps || approvedApps.length === 0) {
      return new Response(JSON.stringify({ message: "No applications to disburse", count: 0 }), {
        status: 200,
        headers: jsonHeaders,
      });
    }

    const results = [];
    
    for (const app of approvedApps) {
      try {
        // Calculate loan amounts
        const principal = Number(app.amount_requested);
        const product = await supabaseAdmin
          .from("loan_products")
          .select("interest_rate, term_days")
          .eq("id", app.loan_product_id)
          .single();

        if (product.error || !product.data) {
          throw new Error(`Failed to fetch loan product: ${product.error?.message}`);
        }

        const interestRate = Number(product.data.interest_rate);
        const termDays = product.data.term_days;
        const interestAmount = Math.round((principal * interestRate) / 100);
        const totalAmount = principal + interestAmount;
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + termDays);

        // Check if loan already exists for this application
        const { data: existingLoan } = await supabaseAdmin
          .from("loans")
          .select("id")
          .eq("application_id", app.id)
          .maybeSingle();

        if (existingLoan) {
          // Loan already exists, skip this application
          results.push({
          applicationId: app.id,
          loanId: existingLoan.id,
          amount: principal,
          status: "skipped",
          message: "Loan already exists",
        });
          continue;
        }

        // Update application status first
        const { error: updateError } = await supabaseAdmin
          .from("loan_applications")
          .update({
            status: "active",
            approval_date: new Date().toISOString(),
            disbursed_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", app.id);

        if (updateError) {
          throw new Error(`Failed to update application: ${updateError.message}`);
        }

        // Create loan record
        const { data: loanData, error: loanError } = await supabaseAdmin
          .from("loans")
          .insert({
            application_id: app.id,
            user_id: app.user_id,
            loan_product_id: app.loan_product_id,
            principal_amount: principal,
            interest_rate: interestRate,
            term_days: termDays,
            total_amount: totalAmount,
            outstanding_balance: totalAmount,
            status: "active",
            disbursement_date: new Date().toISOString(),
            due_date: dueDate.toISOString(),
            mpesa_phone: app.phone_number || "",
          })
          .select("id")
          .single();

        if (loanError || !loanData) {
          // If loan creation fails, revert the application status
          await supabaseAdmin
            .from("loan_applications")
            .update({
              status: "approved",
              approval_date: null,
              disbursed_at: null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", app.id);
          
          throw new Error(`Failed to create loan: ${loanError?.message}`);
        }

        results.push({
          applicationId: app.id,
          loanId: loanData.id,
          amount: principal,
          status: "success",
        });
      } catch (err) {
        results.push({
          applicationId: app.id,
          status: "failed",
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }

    return new Response(
      JSON.stringify({
        message: "Disbursement processing complete",
        count: approvedApps.length,
        results,
      }),
      {
        status: 200,
        headers: jsonHeaders,
      }
    );
  } catch (error) {
    console.error("Disbursement cron error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Disbursement processing failed",
      }),
      {
        status: 500,
        headers: jsonHeaders,
      }
    );
  }
}

async function handleMpesaApi(request: Request, url: URL): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: mpesaCorsHeaders,
    });
  }

  if (url.pathname === "/api/mpesa/deposit" && request.method === "POST") {
    try {
      const body: {
        loanApplicationId?: string;
        paymentReference?: string;
        paymentStage?: "processing" | "disbursement";
        phoneNumber?: string;
        amount?: number;
      } = await request.json();

      const { phoneNumber, amount, paymentReference, loanApplicationId, paymentStage } = body;

      if (!phoneNumber || typeof amount !== "number" || amount <= 0) {
        return new Response(
          JSON.stringify({ success: false, message: "Invalid deposit payload." }),
          {
            status: 400,
            headers: jsonHeaders,
          },
        );
      }

      const accountReference = paymentReference
        ? `PAYMENT_${paymentReference}`
        : loanApplicationId
          ? paymentStage === "processing"
            ? `LOAN_PROCESSING_${loanApplicationId}`
            : paymentStage === "disbursement"
              ? `LOAN_DISBURSE_${loanApplicationId}`
              : `LOAN_${loanApplicationId}`
          : undefined;

      if (!accountReference) {
        return new Response(
          JSON.stringify({ success: false, message: "Missing payment or application reference." }),
          {
            status: 400,
            headers: jsonHeaders,
          },
        );
      }

      const callbackUrl = process.env.MPESA_CALLBACK_URL || getDefaultCallbackUrl(request, url);

      const isProductionMpesa =
        (process.env.MPESA_BASE_URL ?? "").includes("api.safaricom.co.ke") ||
        process.env.NODE_ENV === "production";

      if (isProductionMpesa && callbackUrl.startsWith("http://")) {
        return new Response(
          JSON.stringify({
            success: false,
            message:
              "Production M-Pesa requires a public HTTPS MPESA_CALLBACK_URL. Set MPESA_CALLBACK_URL to a reachable https:// URL.",
          }),
          {
            status: 400,
            headers: jsonHeaders,
          },
        );
      }

      const result = await mpesaService.processDepositPayment(
        phoneNumber,
        amount,
        accountReference,
        paymentReference
          ? `Loan repayment payment for ${paymentReference}`
          : `Loan deposit payment for application ${loanApplicationId}`,
        callbackUrl,
      );

      return new Response(JSON.stringify(result), {
        status: result.success ? 200 : 400,
        headers: mpesaCorsHeaders,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Unable to initiate M-Pesa payment.";
      console.error("M-Pesa deposit endpoint error:", {
        message: errorMessage,
        stack: error instanceof Error ? error.stack : undefined,
        url: request.url,
        nodeEnv: process.env.NODE_ENV,
        hasMpesaBaseUrl: Boolean(process.env.MPESA_BASE_URL?.trim()),
        hasMpesaConsumerKey: Boolean(process.env.MPESA_CONSUMER_KEY?.trim()),
        hasMpesaConsumerSecret: Boolean(process.env.MPESA_CONSUMER_SECRET?.trim()),
        hasMpesaShortcode: Boolean(process.env.MPESA_SHORTCODE?.trim()),
        hasMpesaPasskey: Boolean(process.env.Passkey?.trim() || process.env.MPESA_PASSKEY?.trim()),
        hasMpesaCallbackUrl: Boolean(process.env.MPESA_CALLBACK_URL?.trim()),
      });

      // Distinguish configuration errors from other M-Pesa errors
      let statusCode = 400;
      let userMessage = errorMessage;

      if (errorMessage.includes("Missing M-Pesa configuration")) {
        userMessage =
          "M-Pesa is not configured on this server. " +
          "For Vercel deployment, set: MPESA_BASE_URL, MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_SHORTCODE, MPESA_PASSKEY. " +
          "Alternatively, populate the integration_settings table in Supabase.";
      } else if (errorMessage.includes("Failed to load M-Pesa settings from Supabase")) {
        userMessage =
          "Could not load M-Pesa configuration from database. Ensure Supabase is properly configured and accessible.";
        statusCode = 500;
      }

      return new Response(JSON.stringify({ success: false, message: userMessage }), {
        status: statusCode,
        headers: mpesaCorsHeaders,
      });
    }
  }

  if (url.pathname === "/api/mpesa/callback" && request.method === "POST") {
    try {
      const bodyText = await request.text();
      let payload: unknown;
      try {
        payload = JSON.parse(bodyText);
      } catch {
        payload = bodyText;
      }

      const callback = (payload as { Body?: { stkCallback?: MpesaCallback } })?.Body?.stkCallback;
      if (callback) {
        const accountReference =
          callback.AccountReference ||
          callback?.CallbackMetadata?.Item?.find(
            (item: { Name: string; Value: string }) => item.Name === "AccountReference",
          )?.Value;
        const mpesaReceiptNumber = callback?.CallbackMetadata?.Item?.find(
          (item: { Name: string; Value: string }) => item.Name === "MpesaReceiptNumber",
        )?.Value;
        const resultCode = Number(callback.ResultCode);
        const status = resultCode === 0 ? "completed" : "failed";

        if (accountReference) {
          if (accountReference.startsWith("LOAN_PROCESSING_")) {
            const loanApplicationId = accountReference.replace("LOAN_PROCESSING_", "");
            await supabaseAdmin
              .from("loan_applications")
              .update({
                status: status === "completed" ? "processing" : "cancelled",
                updated_at: new Date().toISOString(),
              })
              .eq("id", loanApplicationId);
          } else if (accountReference.startsWith("LOAN_DISBURSE_")) {
            const loanApplicationId = accountReference.replace("LOAN_DISBURSE_", "");
            await supabaseAdmin
              .from("loan_applications")
              .update({
                status: status === "completed" ? "pending_disbursement" : "cancelled",
                updated_at: new Date().toISOString(),
              })
              .eq("id", loanApplicationId);
          } else if (accountReference.startsWith("LOAN_")) {
            const loanApplicationId = accountReference.replace("LOAN_", "");
            await supabaseAdmin
              .from("loan_applications")
              .update({
                status: status === "completed" ? "processing" : "cancelled",
                updated_at: new Date().toISOString(),
              })
              .eq("id", loanApplicationId);
          } else {
            await supabaseAdmin
              .from("payments")
              .update({
                status,
                mpesa_receipt_number: mpesaReceiptNumber || accountReference,
                updated_at: new Date().toISOString(),
              })
              .eq("mpesa_receipt_number", accountReference);
          }
        }
      }

      console.log("M-Pesa callback received:", payload);
      return new Response(JSON.stringify({ status: "received" }), {
        status: 200,
        headers: mpesaCorsHeaders,
      });
    } catch (error) {
      console.error("M-Pesa callback error:", error);
      return new Response(JSON.stringify({ status: "error" }), {
        status: 500,
        headers: mpesaCorsHeaders,
      });
    }
  }

  return new Response(JSON.stringify({ error: "Not found" }), {
    status: 404,
    headers: mpesaCorsHeaders,
  });
}

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m as { default?: ServerEntry }).default ?? (m as unknown as ServerEntry),
    );
  }
  return serverEntryPromise;
}

function brandedErrorResponse(): Response {
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isCatastrophicSsrErrorBody(body: string, responseStatus: number): boolean {
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return false;
  }

  if (!payload || Array.isArray(payload) || typeof payload !== "object") {
    return false;
  }

  const fields = payload as Record<string, unknown>;
  const expectedKeys = new Set(["message", "status", "unhandled"]);
  if (!Object.keys(fields).every((key) => expectedKeys.has(key))) {
    return false;
  }

  return (
    fields.unhandled === true &&
    fields.message === "HTTPError" &&
    (fields.status === undefined || fields.status === responseStatus)
  );
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isCatastrophicSsrErrorBody(body, response.status)) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return brandedErrorResponse();
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const url = new URL(request.url);
      
      if (url.pathname === "/api/disburse" && request.method === "POST") {
        return await handleDisbursementCron(request);
      }
      
      if (url.pathname.startsWith("/api/mpesa")) {
        return await handleMpesaApi(request, url);
      }

      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return brandedErrorResponse();
    }
  },
};
