import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";

type LoanApplication = Database["public"]["Tables"]["loan_applications"]["Row"];
type LoanProduct = Database["public"]["Tables"]["loan_products"]["Row"];

export interface DisbursementResult {
  applicationId: string;
  loanId?: string;
  amount: number;
  status: "success" | "failed";
  error?: string;
}

/**
 * Process loan disbursement for approved applications
 * Creates loan records and updates application status to active
 */
export async function processPendingDisbursements(): Promise<DisbursementResult[]> {
  // Fetch all approved applications that haven't been disbursed yet
  const { data: approvedApps, error: fetchError } = await supabaseAdmin
    .from("loan_applications")
    .select("*")
    .eq("status", "approved")
    .limit(100);

  if (fetchError) {
    throw new Error(`Failed to fetch approved applications: ${fetchError.message}`);
  }

  if (!approvedApps || approvedApps.length === 0) {
    return [];
  }

  const results: DisbursementResult[] = [];

  for (const app of approvedApps) {
    try {
      const result = await disburseApplication(app);
      results.push(result);
    } catch (err) {
      results.push({
        applicationId: app.id,
        amount: Number(app.amount_requested),
        status: "failed",
        error: err instanceof Error ? err.message : "Unknown error during disbursement",
      });
    }
  }

  return results;
}

/**
 * Disburse a single approved application
 */
async function disburseApplication(app: LoanApplication): Promise<DisbursementResult> {
  // Fetch loan product details
  const { data: product, error: productError } = await supabaseAdmin
    .from("loan_products")
    .select("interest_rate, term_days")
    .eq("id", app.loan_product_id)
    .single();

  if (productError || !product) {
    throw new Error(`Failed to fetch loan product: ${productError?.message}`);
  }

  // Calculate loan amounts
  const principal = Number(app.amount_requested);
  const interestRate = Number(product.interest_rate);
  const termDays = product.term_days;
  const interestAmount = Math.round((principal * interestRate) / 100);
  const totalAmount = principal + interestAmount;

  // Calculate due date
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + termDays);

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
    throw new Error(`Failed to create loan: ${loanError?.message}`);
  }

  // Update application status to reflect disbursement
  const { error: updateError } = await supabaseAdmin
    .from("loan_applications")
    .update({
      status: "active",
      approval_date: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", app.id);

  if (updateError) {
    throw new Error(`Failed to update application: ${updateError.message}`);
  }

  return {
    applicationId: app.id,
    loanId: loanData.id,
    amount: principal,
    status: "success",
  };
}

/**
 * Get the status message for an application
 */
export function getApplicationStatusMessage(status: string): string {
  const messages: Record<string, string> = {
    pending: "Waiting for processing fee payment",
    processing: "Processing fee paid. Ready for disbursement fee.",
    pending_disbursement: "Queued for admin approval and disbursement",
    approved: "Approved - pending automatic disbursement",
    active: "Loan active - make regular repayments",
    rejected: "Application rejected",
    cancelled: "Application cancelled",
  };
  return messages[status] || status;
}

/**
 * Check if application is awaiting user action
 */
export function isApplicationAwaitingUserAction(status: string): boolean {
  return ["pending", "processing"].includes(status);
}

/**
 * Check if application is in a terminal state
 */
export function isApplicationTerminal(status: string): boolean {
  return ["rejected", "cancelled"].includes(status);
}
