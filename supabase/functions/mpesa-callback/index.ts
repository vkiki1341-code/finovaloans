import { updateLoanApplication, updatePaymentByReceipt } from "../lib/mpesa.ts";

const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
};

export default async function handler(request: Request) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...jsonHeaders,
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "POST,OPTIONS",
        "access-control-allow-headers": "Content-Type, Authorization",
      },
    });
  }

  if (request.method !== "POST") {
    return new Response(JSON.stringify({ success: false, message: "Method not allowed" }), {
      status: 405,
      headers: jsonHeaders,
    });
  }

  try {
    const payload = await request.json();
    const callback = payload?.Body?.stkCallback;

    if (!callback) {
      console.error("M-Pesa callback missing stkCallback", payload);
      return new Response(
        JSON.stringify({ success: false, message: "Invalid callback payload." }),
        {
          status: 400,
          headers: jsonHeaders,
        },
      );
    }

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

    if (!accountReference) {
      throw new Error("Missing account reference in M-Pesa callback.");
    }

    if (accountReference.startsWith("LOAN_PROCESSING_")) {
      const loanApplicationId = accountReference.replace("LOAN_PROCESSING_", "");
      await updateLoanApplication(loanApplicationId, {
        status: status === "completed" ? "processing" : "cancelled",
        updated_at: new Date().toISOString(),
      });
    } else if (accountReference.startsWith("LOAN_DISBURSE_")) {
      const loanApplicationId = accountReference.replace("LOAN_DISBURSE_", "");
      await updateLoanApplication(loanApplicationId, {
        status: status === "completed" ? "pending_disbursement" : "cancelled",
        updated_at: new Date().toISOString(),
      });
    } else if (accountReference.startsWith("LOAN_")) {
      const loanApplicationId = accountReference.replace("LOAN_", "");
      await updateLoanApplication(loanApplicationId, {
        status: status === "completed" ? "processing" : "cancelled",
        updated_at: new Date().toISOString(),
      });
    } else {
      await updatePaymentByReceipt(accountReference, {
        status,
        mpesa_receipt_number: mpesaReceiptNumber || accountReference,
        updated_at: new Date().toISOString(),
      });
    }

    console.log("M-Pesa callback received", payload);
    return new Response(JSON.stringify({ success: true, status: "received" }), {
      status: 200,
      headers: jsonHeaders,
    });
  } catch (error) {
    console.error("M-Pesa callback function error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        message: error instanceof Error ? error.message : "Callback processing failed.",
      }),
      {
        status: 500,
        headers: jsonHeaders,
      },
    );
  }
}
