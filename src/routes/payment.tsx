import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { ArrowLeft, CreditCard, Loader2, CheckCircle, Clock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Loan = Database["public"]["Tables"]["loans"]["Row"];
type Payment = Database["public"]["Tables"]["payments"]["Row"];
type LoanApplication = Database["public"]["Tables"]["loan_applications"]["Row"];

const searchSchema = z.object({
  pendingApplicationId: z.string().optional(),
});

export const Route = createFileRoute("/payment")({
  validateSearch: searchSchema,
  component: PaymentPage,
});

function PaymentPage() {
  const search = Route.useSearch();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [activeLoan, setActiveLoan] = useState<Loan | null>(null);
  const [pendingApplication, setPendingApplication] = useState<LoanApplication | null>(null);
  const [recentPayments, setRecentPayments] = useState<Payment[]>([]);
  const [loadingLoan, setLoadingLoan] = useState(true);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [mpesaNumber, setMpesaNumber] = useState("");
  const [processing, setProcessing] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [initialPaymentStage, setInitialPaymentStage] = useState<"pending" | "processing" | null>(
    null,
  );
  const [pollCount, setPollCount] = useState(0);

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/auth", replace: true });
    }
  }, [user, loading, navigate]);

  const fetchLoanData = useCallback(async () => {
    if (!user) return;

    setLoadingLoan(true);
    const [
      { data: loans, error: loanError },
      { data: payments, error: paymentError },
      { data: application, error: applicationError },
    ] = await Promise.all([
      supabase
        .from("loans")
        .select("*")
        .eq("user_id", user.id)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1),
      supabase
        .from("payments")
        .select("*")
        .eq("user_id", user.id)
        .order("payment_date", { ascending: false })
        .limit(5),
      search.pendingApplicationId
        ? supabase
            .from("loan_applications")
            .select("*")
            .eq("id", search.pendingApplicationId)
            .eq("user_id", user.id)
            .maybeSingle()
        : supabase
            .from("loan_applications")
            .select("*")
            .eq("user_id", user.id)
            .in("status", ["pending", "processing", "pending_disbursement"])
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
    ]);

    if (loanError) {
      console.error("Error loading active loan:", loanError);
      toast.error("Could not load your loan information.");
    } else if (loans && loans.length > 0) {
      setActiveLoan(loans[0]);
      setPaymentAmount(
        String(
          Number(loans[0].outstanding_balance) > 0 ? Number(loans[0].outstanding_balance) / 3 : 0,
        ),
      );
    }
    if (paymentError) {
      console.error("Error loading payments:", paymentError);
    } else if (payments) {
      setRecentPayments(payments);
    }

    if (!applicationError && application) {
      setPendingApplication(application);
      const nextFeeAmount =
        application.status === "pending" || application.status === "processing"
          ? Math.round(application.amount_requested * 0.1)
          : 0;
      setPaymentAmount(String(nextFeeAmount));
      if (application.status !== initialPaymentStage) {
        setInitialPaymentStage(null);
        setPollCount(0);
      }
    }

    setLoadingLoan(false);
  }, [search.pendingApplicationId, user, initialPaymentStage]);

  useEffect(() => {
    if (!user) return;
    fetchLoanData();
  }, [user, fetchLoanData]);

  const totalDue = useMemo(
    () => (activeLoan ? Number(activeLoan.outstanding_balance) : 0),
    [activeLoan],
  );
  const nextDue = useMemo(
    () => (activeLoan ? Math.max(500, Math.round(Number(activeLoan.outstanding_balance) / 3)) : 0),
    [activeLoan],
  );
  const progress = useMemo(
    () =>
      activeLoan
        ? Math.min(
            100,
            Math.round(
              ((Number(activeLoan.total_amount) - Number(activeLoan.outstanding_balance)) /
                Number(activeLoan.total_amount)) *
                100,
            ),
          )
        : 0,
    [activeLoan],
  );

  const pendingFee = useMemo(
    () =>
      pendingApplication?.status === "pending"
        ? Math.round(pendingApplication.amount_requested * 0.1)
        : 0,
    [pendingApplication],
  );

  const disbursementFee = useMemo(
    () =>
      pendingApplication?.status === "processing"
        ? Math.round(pendingApplication.amount_requested * 0.1)
        : 0,
    [pendingApplication],
  );

  const isPendingPayment = Boolean(pendingApplication?.status === "pending" && !activeLoan);
  const isDisbursementPayment = Boolean(pendingApplication?.status === "processing" && !activeLoan);
  const isPendingDisbursement = Boolean(
    pendingApplication?.status === "pending_disbursement" && !activeLoan,
  );

  const paymentSectionTitle = (() => {
    if (isPendingPayment) return "Pay processing fee";
    if (isDisbursementPayment) return "Pay disbursement fee";
    if (isPendingDisbursement) return "Pending loan disbursement";
    return "Make loan repayment";
  })();

  const paymentSectionDescription = (() => {
    if (isPendingPayment)
      return `Complete your pending application by paying the processing fee of KES ${pendingFee.toLocaleString()}.`;
    if (isDisbursementPayment)
      return `Your application has cleared the processing fee. Pay the disbursement fee of KES ${disbursementFee.toLocaleString()} to move it to pending loan disbursement.`;
    if (isPendingDisbursement)
      return "Your loan application has cleared all fees and is now queued for disbursement. We will update you once the funds are released.";
    return "Enter the amount you want to repay and submit to proceed with M-Pesa.";
  })();

  const feeCardTitle = isPendingPayment ? "Processing fee due" : "Disbursement fee due";
  const feeCardDescription = isPendingPayment
    ? `Your pending loan application requires a processing fee of KES ${pendingFee.toLocaleString()}. Complete this payment to move to the next stage.`
    : `Your application has cleared the processing fee. Pay the disbursement fee of KES ${disbursementFee.toLocaleString()} to move it into pending loan disbursement.`;
  const feeButtonText = isPendingPayment ? "Pay processing fee" : "Pay disbursement fee";
  const completedMessage = isPendingPayment
    ? "Processing fee request sent. Please complete the transaction in your M-Pesa menu."
    : "Disbursement fee request sent. Please complete the transaction in your M-Pesa menu.";

  const invokeMpesaDeposit = async (payload: {
    loanApplicationId?: string;
    paymentReference?: string;
    paymentStage?: "processing" | "disbursement";
    phoneNumber: string;
    amount: number;
  }) => {
    const body = JSON.stringify(payload);

    const parseResponse = (data: unknown) => {
      const rawResult = data instanceof Uint8Array ? new TextDecoder().decode(data) : data;
      return typeof rawResult === "string" ? JSON.parse(rawResult) : rawResult;
    };

    const response = await fetch("/api/mpesa/deposit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });

    const text = await response.text();
    const parsed = parseResponse(text);

    if (!response.ok) {
      throw new Error(parsed?.message || `M-Pesa request failed with status ${response.status}`);
    }

    if (!parsed?.success) {
      throw new Error(parsed?.message || "M-Pesa payment initiation failed.");
    }

    return parsed;
  };

  const handlePay = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) {
      toast.error("Sign in to complete the payment.");
      return;
    }

    const amount = Number(paymentAmount);
    if (!amount || amount <= 0) {
      toast.error("Enter a valid payment amount.");
      return;
    }

    if (isPendingDisbursement) {
      toast.error(
        "Your application is already queued for disbursement. Please check your dashboard.",
      );
      return;
    }

    if (isDisbursementPayment) {
      if (amount !== disbursementFee) {
        toast.error(`The disbursement fee is exactly KES ${disbursementFee}.`);
        return;
      }
    } else if (isPendingPayment) {
      if (amount !== pendingFee) {
        toast.error(`The processing fee is exactly KES ${pendingFee}.`);
        return;
      }
    } else {
      if (!activeLoan) {
        toast.error("No active loan found. Apply first to start repayments.");
        return;
      }

      if (amount > Number(activeLoan.outstanding_balance)) {
        toast.error("Payment cannot exceed outstanding balance.");
        return;
      }
    }

    if (!mpesaNumber.trim()) {
      toast.error("Enter your M-Pesa phone number.");
      return;
    }

    const formattedPhone = mpesaNumber.replace(/\D/g, "");
    if (!/^(0[17]\d{8}|254[17]\d{8})$/.test(formattedPhone)) {
      toast.error(
        "Enter a valid Kenya phone number like 07XXXXXXXX, 01XXXXXXXX, 2547XXXXXXXX, or 2541XXXXXXXX.",
      );
      return;
    }

    setProcessing(true);
    try {
      if (isPendingPayment || isDisbursementPayment) {
        const result = await invokeMpesaDeposit({
          loanApplicationId: pendingApplication?.id,
          paymentStage: isPendingPayment ? "processing" : "disbursement",
          phoneNumber: formattedPhone,
          amount,
        });

        if (!result || !result.success) {
          throw new Error(result?.message || "M-Pesa payment failed.");
        }

        setCompleted(true);
        setInitialPaymentStage(isPendingPayment ? "pending" : "processing");
        setPollCount(0);
        toast.success(
          result.message ||
            (isPendingPayment
              ? "Processing fee request sent. Complete confirmation in M-Pesa."
              : "Disbursement fee request sent. Complete confirmation in M-Pesa."),
        );
        await fetchLoanData();
      } else {
        const paymentReference = `PAYMENT-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
        const storedReference = `PAYMENT_${paymentReference}`;
        const { error: createError } = await supabase.from("payments").insert([
          {
            loan_id: activeLoan!.id,
            user_id: user.id,
            amount,
            payment_method: "mpesa",
            mpesa_receipt_number: storedReference,
            status: "pending",
          },
        ]);

        if (createError) throw createError;

        const result = await invokeMpesaDeposit({
          paymentReference,
          phoneNumber: formattedPhone,
          amount,
        });

        if (!result || !result.success) {
          throw new Error(result?.message || "M-Pesa payment failed.");
        }

        setCompleted(true);
        toast.success(result.message || "Payment request sent. Complete confirmation in M-Pesa.");
      }

      const { data: payments, error: paymentError } = await supabase
        .from("payments")
        .select("*")
        .eq("user_id", user.id)
        .order("payment_date", { ascending: false })
        .limit(5);
      if (paymentError) console.error(paymentError);
      if (payments) setRecentPayments(payments);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to process payment.";

      // Provide helpful error messages for common issues
      let userMessage = message;
      if (
        message.includes("configuration") ||
        message.includes("auth") ||
        message.includes("Failed to get access token")
      ) {
        userMessage =
          "M-Pesa integration is not configured. Please contact support or check the payment settings.";
      } else if (message.includes("Invalid") || message.includes("valid")) {
        userMessage = `Please check your payment details: ${message}`;
      }

      toast.error(userMessage);
      console.error("Payment error:", message);
    } finally {
      setProcessing(false);
    }
  };

  useEffect(() => {
    if (!initialPaymentStage || !pendingApplication?.id) return;
    if (pendingApplication.status !== initialPaymentStage) {
      setInitialPaymentStage(null);
      return;
    }
    if (pollCount >= 5) return;

    const interval = window.setInterval(async () => {
      await fetchLoanData();
      setPollCount((count) => count + 1);
    }, 3000);

    return () => window.clearInterval(interval);
  }, [
    initialPaymentStage,
    pendingApplication?.id,
    pendingApplication?.status,
    pollCount,
    fetchLoanData,
  ]);

  return (
    <div className="page-shell min-h-screen px-4 py-10 text-foreground sm:px-6 lg:px-8">
      <div className="content-shell mx-auto max-w-6xl">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to home
        </Link>

        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-3xl border border-border bg-card/80 p-8 shadow-2xl shadow-black/10 backdrop-blur-xl">
            <div className="flex flex-col gap-6">
              <div className="rounded-3xl border border-border bg-slate-950/90 p-6">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-300">Current status</p>
                    <p className="mt-2 text-2xl font-bold text-white">
                      {pendingApplication
                        ? pendingApplication.status === "pending"
                          ? "Processing fee due"
                          : pendingApplication.status === "processing"
                            ? "Disbursement fee due"
                            : "Awaiting disbursement"
                        : activeLoan
                          ? "Active loan"
                          : "Apply for a loan"}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-900/80 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-200">
                    {pendingApplication
                      ? pendingApplication.status === "pending"
                        ? "Application"
                        : pendingApplication.status === "processing"
                          ? "Fees"
                          : "Queued"
                      : activeLoan
                        ? "Loan"
                        : "Start"}
                  </div>
                </div>
                <div className="mt-6 space-y-4 text-sm text-slate-300">
                  {pendingApplication ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">Requested amount</span>
                        <span className="text-right font-semibold text-white">
                          KES {Number(pendingApplication.amount_requested).toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">Processing fee</span>
                        <span className="font-semibold text-white">
                          KES {pendingFee.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">Disbursement fee</span>
                        <span className="font-semibold text-white">
                          KES {disbursementFee.toLocaleString()}
                        </span>
                      </div>
                    </>
                  ) : activeLoan ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">Outstanding balance</span>
                        <span className="font-semibold text-white">
                          KES {Number(activeLoan.outstanding_balance).toLocaleString()}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">Next minimum payment</span>
                        <span className="font-semibold text-white">
                          KES {nextDue.toLocaleString()}
                        </span>
                      </div>
                      <div className="rounded-3xl border border-slate-800 bg-slate-950/80 p-4">
                        <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-[0.18em] text-slate-500">
                          <span>Repayment progress</span>
                          <span>{progress}%</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                          <div
                            className="h-full rounded-full bg-emerald-400"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="text-slate-300">
                      You can start your loan journey by submitting an application and paying the
                      required processing fee.
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-3xl border border-border bg-slate-950/90 p-6">
                <div className="flex items-center gap-3 text-sm text-slate-300">
                  <ShieldCheck className="h-5 w-5 text-emerald-300" />
                  <p className="font-semibold text-white">Fee flow</p>
                </div>
                <ul className="mt-4 space-y-3 text-sm text-slate-300">
                  <li className="rounded-2xl bg-slate-900/80 p-4">
                    <p className="font-semibold text-white">1. Pay processing fee</p>
                    <p className="mt-1 text-slate-400">
                      This is the first fee for new loan applications and must be paid before
                      disbursement.
                    </p>
                  </li>
                  <li className="rounded-2xl bg-slate-900/80 p-4">
                    <p className="font-semibold text-white">2. Pay disbursement fee</p>
                    <p className="mt-1 text-slate-400">
                      After processing fee confirmation, the system will move you to the
                      disbursement fee stage.
                    </p>
                  </li>
                  <li className="rounded-2xl bg-slate-900/80 p-4">
                    <p className="font-semibold text-white">3. Receive funds</p>
                    <p className="mt-1 text-slate-400">
                      Once both fees are confirmed, your loan enters the disbursement queue.
                    </p>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-card/80 p-8 shadow-2xl shadow-black/10 backdrop-blur-xl">
            <h2 className="text-xl font-semibold">{paymentSectionTitle}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{paymentSectionDescription}</p>

            {isPendingPayment || isDisbursementPayment ? (
              <>
                <div className="mt-8 rounded-3xl border border-border bg-amber-500/10 p-6 text-sm text-amber-100">
                  <p className="font-semibold text-amber-200">{feeCardTitle}</p>
                  <p className="mt-2 text-foreground">{feeCardDescription}</p>
                </div>

                <form onSubmit={handlePay} className="mt-8 space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="paymentAmount">{feeButtonText} amount</Label>
                    <Input id="paymentAmount" type="number" value={paymentAmount} disabled />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="mpesaNumber">M-Pesa phone number</Label>
                    <Input
                      id="mpesaNumber"
                      type="tel"
                      value={mpesaNumber}
                      onChange={(event) => setMpesaNumber(event.target.value)}
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Make sure this matches your registered M-Pesa number for hassle-free payment.
                    </p>
                  </div>

                  <Button
                    type="submit"
                    variant="hero"
                    size="lg"
                    className="w-full"
                    disabled={processing}
                  >
                    {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : feeButtonText}
                  </Button>

                  {completed && (
                    <div className="rounded-3xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm text-emerald-100">
                      {completedMessage}
                    </div>
                  )}
                </form>
              </>
            ) : isPendingDisbursement ? (
              <div className="mt-8 rounded-3xl border border-border bg-emerald-500/10 p-6 text-sm text-emerald-100">
                <p className="font-semibold text-emerald-200">Loan disbursement queued</p>
                <p className="mt-2 text-foreground">
                  Your application has paid all required fees and is now pending loan disbursement.
                  Check your dashboard for the latest updates.
                </p>
                <Link to="/dashboard">
                  <Button variant="outline" size="lg" className="mt-4">
                    View dashboard
                  </Button>
                </Link>
              </div>
            ) : !activeLoan ? (
              <div className="mt-8 rounded-3xl border border-border bg-amber-500/10 p-6 text-sm text-amber-100">
                <p className="font-semibold text-amber-200">No active loan found</p>
                <p className="mt-2 text-foreground">
                  You don't have any active loans yet. Apply for a loan to get fast access to Finova
                  Loans financing.
                </p>
                <Link to="/apply">
                  <Button variant="outline" size="sm" className="mt-4">
                    Apply for a loan
                  </Button>
                </Link>
              </div>
            ) : (
              <>
                <form onSubmit={handlePay} className="mt-8 space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="paymentAmount">Loan repayment amount</Label>
                    <Input
                      id="paymentAmount"
                      type="number"
                      min={100}
                      max={totalDue}
                      value={paymentAmount}
                      onChange={(event) => setPaymentAmount(event.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="mpesaNumber">M-Pesa phone number</Label>
                    <Input
                      id="mpesaNumber"
                      type="tel"
                      value={mpesaNumber}
                      onChange={(event) => setMpesaNumber(event.target.value)}
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Make sure this matches your registered M-Pesa number for hassle-free loan
                      repayment.
                    </p>
                  </div>

                  <Button
                    type="submit"
                    variant="hero"
                    size="lg"
                    className="w-full"
                    disabled={processing}
                  >
                    {processing ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Pay loan with M-Pesa"
                    )}
                  </Button>

                  {completed && (
                    <div className="rounded-3xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm text-emerald-100">
                      Loan repayment request sent. Please complete the transaction in your M-Pesa
                      menu.
                    </div>
                  )}
                </form>

                <div className="mt-8 rounded-3xl border border-border bg-card/70 p-5">
                  <p className="text-sm font-semibold text-foreground">Recent loan payments</p>
                  <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
                    {recentPayments.length > 0 ? (
                      recentPayments.map((payment) => (
                        <li key={payment.id} className="rounded-2xl bg-muted/50 p-4">
                          KSh {Number(payment.amount).toLocaleString()} •{" "}
                          {new Date(payment.payment_date).toLocaleDateString("en-KE")} •{" "}
                          {payment.status}
                        </li>
                      ))
                    ) : (
                      <li className="rounded-2xl bg-muted/50 p-4">
                        No recent loan payments available yet.
                      </li>
                    )}
                  </ul>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
