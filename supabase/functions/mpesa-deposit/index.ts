import { initiateSTKPush } from "../lib/mpesa.ts";

const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
};

const corsHeaders = {
  ...jsonHeaders,
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST,OPTIONS",
  "access-control-allow-headers":
    "Content-Type, Authorization, apikey, x-client-info, x-supabase-auth",
  "access-control-max-age": "86400",
};

export default async function handler(request: Request) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  if (request.method !== "POST") {
    return new Response(JSON.stringify({ success: false, message: "Method not allowed" }), {
      status: 405,
      headers: corsHeaders,
    });
  }

  const body = await request.json();
  const { loanApplicationId, paymentReference, paymentStage, phoneNumber, amount } = body as {
    loanApplicationId?: string;
    paymentReference?: string;
    paymentStage?: "processing" | "disbursement";
    phoneNumber?: string;
    amount?: number;
  };

  if (!phoneNumber || typeof amount !== "number" || amount <= 0) {
    return new Response(JSON.stringify({ success: false, message: "Invalid payment payload." }), {
      status: 400,
      headers: corsHeaders,
    });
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
        headers: corsHeaders,
      },
    );
  }

  try {
    const url = new URL(request.url);
    const callbackUrl = Deno.env.get("MPESA_CALLBACK_URL") ?? `${url.origin}/mpesa-callback`;

    const stkResponse = await initiateSTKPush({
      phoneNumber,
      amount,
      accountReference,
      transactionDesc: paymentReference
        ? `Loan repayment payment for ${paymentReference}`
        : `Loan deposit payment for application ${loanApplicationId}`,
      callbackUrl,
    });

    return new Response(
      JSON.stringify({
        success: true,
        checkoutRequestId: stkResponse.CheckoutRequestID,
        message: stkResponse.CustomerMessage,
      }),
      { status: 200, headers: corsHeaders },
    );
  } catch (error) {
    console.error("M-Pesa deposit function error:", error);
    const message = error instanceof Error ? error.message : "Unable to initiate M-Pesa payment.";
    return new Response(JSON.stringify({ success: false, message }), {
      status: message.includes("configuration") || message.includes("auth") ? 400 : 500,
      headers: corsHeaders,
    });
  }
}
