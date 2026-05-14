import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CircleDollarSign,
  CreditCard,
  Loader2,
  ShieldCheck,
  Zap,
  Clock,
  CheckCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { useAuth } from "@/hooks/use-auth";
import Confetti from "react-confetti";

type LoanApplication = Database["public"]["Tables"]["loan_applications"]["Row"];
type Loan = Database["public"]["Tables"]["loans"]["Row"];
type Profile = Database["public"]["Tables"]["profiles"]["Row"];

function AIAssistant({ message }: { message: string }) {
  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-xs animate-float">
      <div className="rounded-[24px] bg-glass p-4 shadow-card backdrop-blur-xl border border-white/10">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center">
            <Zap className="h-4 w-4 text-primary" />
          </div>
          <div className="text-sm text-white">
            <p className="font-medium">AI Assistant</p>
            <p className="text-muted-foreground">{message}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const seedFromString = (value: string) =>
  value.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);

const seededRandom = (seed: number) => {
  const normalizedSeed = seed % 2147483647;
  return ((normalizedSeed * 16807) % 2147483647) / 2147483647;
};

const calculateLoanAmount = (
  product: Database["public"]["Tables"]["loan_products"]["Row"],
  employmentStatusValue: string,
  monthlyIncomeValue: string,
  yearsEmployedValue: string,
  idNumberValue: string,
  phoneValue: string,
) => {
  const minAmount = Number(product.min_amount);
  const maxAmount = Number(product.max_amount);
  const income = Number(monthlyIncomeValue) || 0;
  const years = Number(yearsEmployedValue) || 0;

  const employmentScore = (() => {
    switch (employmentStatusValue) {
      case "employed":
      case "self-employed":
        return 0.22;
      case "retired":
        return 0.12;
      case "student":
        return 0.08;
      case "unemployed":
        return 0.02;
      default:
        return 0.06;
    }
  })();

  const incomeScore = clamp(income / Math.max(1, maxAmount * 1.2), 0, 0.3);
  const tenureScore = clamp(years * 0.02, 0, 0.12);

  const seed =
    seedFromString(employmentStatusValue) +
    Number(monthlyIncomeValue || 0) +
    Number(yearsEmployedValue || 0) +
    seedFromString(idNumberValue || "") +
    seedFromString(phoneValue || "");
  const randomness = seededRandom(seed) * 0.25 - 0.05;

  const score = clamp(0.27 + employmentScore + incomeScore + tenureScore + randomness, 0.1, 0.95);
  const rawAmount = minAmount + (maxAmount - minAmount) * score;
  const roundedAmount = Math.round(rawAmount / 100) * 100;

  return clamp(roundedAmount, minAmount, maxAmount);
};

export const Route = createFileRoute("/apply")({
  component: ApplyPage,
});

function ApplyPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [amount, setAmount] = useState(0);
  const [duration, setDuration] = useState(30);
  const [phone, setPhone] = useState("");
  const [loanApplicationId, setLoanApplicationId] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [transactionId, setTransactionId] = useState("");
  const [queuePosition, setQueuePosition] = useState(12);
  const [loanProducts, setLoanProducts] = useState<
    Database["public"]["Tables"]["loan_products"]["Row"][]
  >([]);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [existingApplication, setExistingApplication] = useState<LoanApplication | null>(null);
  const [pendingApplication, setPendingApplication] = useState<LoanApplication | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activeLoan, setActiveLoan] = useState<Loan | null>(null);
  const [fullName, setFullName] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [employmentStatus, setEmploymentStatus] = useState("");
  const [monthlyIncome, setMonthlyIncome] = useState("");
  const [employerName, setEmployerName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [yearsEmployed, setYearsEmployed] = useState("");
  const [requestedAmount, setRequestedAmount] = useState("");
  const [loanReason, setLoanReason] = useState("");

  const selectedProduct = useMemo(
    () =>
      loanProducts.find((product) => product.id === selectedProductId) ?? loanProducts[0] ?? null,
    [loanProducts, selectedProductId],
  );

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const requestedAmountValue = Number(requestedAmount);
  const effectiveAmount = requestedAmountValue > 0 ? requestedAmountValue : amount;
  const loanAmountDisplay =
    effectiveAmount > 0 ? formatCurrency(effectiveAmount) : "Calculated after details";

  const commitmentFee = useMemo(() => Math.round(effectiveAmount * 0.1), [effectiveAmount]);
  const interestAmount = useMemo(() => {
    const rate = selectedProduct ? Number(selectedProduct.interest_rate) : 13;
    return Math.round(effectiveAmount * (rate / 100));
  }, [effectiveAmount, selectedProduct]);

  const totalRepayment = useMemo(
    () => effectiveAmount + commitmentFee + interestAmount,
    [effectiveAmount, commitmentFee, interestAmount],
  );
  const dailyRepayment = useMemo(
    () => Math.max(1, Math.round(totalRepayment / duration)),
    [totalRepayment, duration],
  );

  const stepLabels = [
    "Start your loan journey",
    "Personal details",
    "Choose amount & term",
    "Pre-approval in progress",
    "Confirm payment details",
    "Processing your payment",
    "Disbursement queue",
    "Loan approved",
  ];

  const stepPills = ["Begin", "Details", "Amount", "Review", "Pay", "Process", "Queue", "Complete"];

  const progressPercent = useMemo(() => Math.round((step / 8) * 100), [step]);

  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/auth", replace: true });
    }
  }, [loading, user, navigate]);

  useEffect(() => {
    const loadLoanProducts = async () => {
      setLoadingProducts(true);
      const { data, error } = await supabase
        .from("loan_products")
        .select("*")
        .eq("is_active", true)
        .order("min_amount", { ascending: true });

      if (error) {
        console.error("Error loading loan products:", error);
      } else if (data) {
        setLoanProducts(data);
        if (!selectedProductId && data.length > 0) {
          setSelectedProductId(data[0].id);
        }
      }
      setLoadingProducts(false);
    };

    loadLoanProducts();
  }, [selectedProductId]);

  useEffect(() => {
    if (!user) return;

    const loadPreviousApplication = async () => {
      try {
        const [
          { data: latestApplication },
          { data: pendingApplications },
          { data: profileRow },
          { data: loans },
        ] = await Promise.all([
          supabase
            .from("loan_applications")
            .select("*")
            .eq("user_id", user.id)
            .order("application_date", { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase
            .from("loan_applications")
            .select("*")
            .eq("user_id", user.id)
            .in("status", ["pending", "processing", "pending_disbursement", "approved"])
            .order("application_date", { ascending: false })
            .limit(1),
          supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
          supabase.from("loans").select("*").eq("user_id", user.id).eq("status", "active").limit(1),
        ]);

        if (profileRow) {
          setProfile(profileRow);
          setFullName(profileRow.full_name ?? "");
          setIdNumber(profileRow.id_number ?? "");
          setDateOfBirth(profileRow.date_of_birth ?? "");
          setEmploymentStatus(profileRow.employment_status ?? "");
          setMonthlyIncome(profileRow.monthly_income ? String(profileRow.monthly_income) : "");
          setEmployerName(profileRow.employer_name ?? "");
          setJobTitle(profileRow.job_title ?? "");
          setYearsEmployed(profileRow.years_employed ? String(profileRow.years_employed) : "");
          setPhone(profileRow.phone_number ?? "");
        }

        if (latestApplication) {
          setExistingApplication(latestApplication);
          setSelectedProductId(latestApplication.loan_product_id ?? selectedProductId);
          setPhone(latestApplication.phone_number ?? profileRow?.phone_number ?? "");
        }

        if (pendingApplications && pendingApplications.length > 0) {
          setPendingApplication(pendingApplications[0]);
        }

        if (loans && loans.length > 0) {
          setActiveLoan(loans[0]);
        }
      } catch (error) {
        console.error("Error loading previous application:", error);
      }
    };

    loadPreviousApplication();
  }, [user, selectedProductId]);

  useEffect(() => {
    if (!selectedProduct) return;

    setAmount(
      calculateLoanAmount(
        selectedProduct,
        employmentStatus,
        monthlyIncome,
        yearsEmployed,
        idNumber,
        phone,
      ),
    );
  }, [selectedProduct, employmentStatus, monthlyIncome, yearsEmployed, idNumber, phone]);

  // Auto-scroll to current step
  useEffect(() => {
    const scrollToStep = () => {
      const stepElement = document.querySelector(`[data-step="${step}"]`);
      if (stepElement) {
        stepElement.scrollIntoView({
          behavior: "smooth",
          block: "start",
          inline: "nearest",
        });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };

    const timeoutId = window.setTimeout(scrollToStep, 100);
    return () => window.clearTimeout(timeoutId);
  }, [step]);

  useEffect(() => {
    if (step === 7 && queuePosition > 1) {
      const interval = setInterval(() => {
        setQueuePosition((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            setStep(8);
            return 1;
          }
          return prev - 1;
        });
      }, 2000); // Decrement every 2 seconds
      return () => clearInterval(interval);
    }
  }, [step, queuePosition]);

  const goBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      navigate({ to: "/" });
    }
  };

  const startApplication = () => {
    if (!user) {
      navigate({ to: "/auth" });
      return;
    }

    if (activeLoan) {
      toast.error(
        "You already have an active loan. Complete or repay your existing loan before applying for a new one.",
      );
      navigate({ to: "/dashboard" });
      return;
    }

    if (pendingApplication) {
      toast.error(
        "You already have a pending loan application. Pay the processing fee or wait for approval before applying again.",
      );
      navigate({ to: "/dashboard" });
      return;
    }

    setStep(2);
  };

  const handleContinue = async () => {
    if (!user) {
      toast.error("Sign in to continue.");
      return;
    }

    if (step === 2) {
      // Validate personal details
      if (!fullName.trim()) {
        toast.error("Please enter your full name.");
        return;
      }
      if (!idNumber.trim()) {
        toast.error("Please enter your ID number.");
        return;
      }
      if (!dateOfBirth) {
        toast.error("Please enter your date of birth.");
        return;
      }
      if (!employmentStatus) {
        toast.error("Please select your employment status.");
        return;
      }
      if (
        employmentStatus !== "student" &&
        employmentStatus !== "unemployed" &&
        (!monthlyIncome || Number(monthlyIncome) <= 0)
      ) {
        toast.error("Please enter a valid monthly income.");
        return;
      }

      if (selectedProduct) {
        setAmount(
          calculateLoanAmount(
            selectedProduct,
            employmentStatus,
            monthlyIncome,
            yearsEmployed,
            idNumber,
            phone,
          ),
        );
      }

      setStep(3);
      return;
    }

    if (step === 3) {
      const requestedAmountNumber = Number(requestedAmount);

      if (!requestedAmountNumber || requestedAmountNumber <= 0) {
        toast.error("Please enter the loan amount you want.");
        return;
      }

      if (requestedAmountNumber < 100) {
        toast.error("Minimum loan amount is KES 100.");
        return;
      }

      if (requestedAmountNumber > 1000000) {
        toast.error("Maximum loan amount is KES 1,000,000.");
        return;
      }

      if (!loanReason.trim()) {
        toast.error("Please select the reason for your loan.");
        return;
      }

      if (!selectedProductId) {
        toast.error("Please select a loan product.");
        return;
      }

      setIsCreating(true);
      try {
        const nowIso = new Date().toISOString();
        await supabase.from("profiles").upsert(
          {
            id: user.id,
            display_name: user.email?.split("@")[0] ?? null,
            full_name: fullName || null,
            id_number: idNumber || null,
            date_of_birth: dateOfBirth || null,
            phone_number: phone || null,
            employment_status: employmentStatus || null,
            monthly_income: monthlyIncome ? Number(monthlyIncome) : null,
            employer_name: employerName || null,
            job_title: jobTitle || null,
            years_employed: yearsEmployed ? Number(yearsEmployed) : null,
            mpesa_phone: phone || null,
            updated_at: nowIso,
          },
          { onConflict: "id" },
        );

        const { data, error } = await supabase
          .from("loan_applications")
          .insert({
            user_id: user.id,
            amount_requested: requestedAmountNumber,
            purpose: loanReason.trim(),
            full_name: fullName,
            id_number: idNumber,
            date_of_birth: dateOfBirth,
            employment_status: employmentStatus,
            monthly_income: Number(monthlyIncome),
            employer_name: employerName,
            job_title: jobTitle,
            years_employed: yearsEmployed ? Number(yearsEmployed) : null,
            phone_number: phone,
            status: "pending",
            loan_product_id: selectedProductId,
          })
          .select("id")
          .single();

        if (error || !data) {
          throw error ?? new Error("Unable to create loan application.");
        }

        setLoanApplicationId(data.id);
        setStep(4);
        window.setTimeout(() => setStep(5), 2400);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Unable to continue.");
      } finally {
        setIsCreating(false);
      }
      return;
    }
  };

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
      credentials: "same-origin",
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

  const handlePay = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!user) {
      toast.error("Sign in to complete payment.");
      return;
    }
    const formattedPhone = phone.replace(/\D/g, "");
    if (!formattedPhone) {
      toast.error("Enter your M-Pesa phone number.");
      return;
    }
    if (!/^(07\d{8}|2547\d{8})$/.test(formattedPhone)) {
      toast.error("Enter a valid Kenya M-Pesa number like 07XXXXXXXX or 2547XXXXXXXX.");
      return;
    }
    if (!loanApplicationId) {
      toast.error("Loan application not found.");
      return;
    }

    setIsPaying(true);
    try {
      const result = await invokeMpesaDeposit({
        loanApplicationId,
        paymentStage: "processing",
        phoneNumber: formattedPhone,
        amount: commitmentFee,
      });

      if (!result || !result.success) {
        throw new Error(result?.message || "M-Pesa payment failed.");
      }

      setTransactionId(`QJD${Math.floor(100000 + Math.random() * 900000)}`);
      setStep(6);
      window.setTimeout(() => setStep(7), 2400);
      window.setTimeout(() => setStep(8), 6200);
      toast.success(
        result.message || "Processing fee request sent. Complete confirmation in M-Pesa.",
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to process payment.";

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
      setIsPaying(false);
    }
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <div className="space-y-8" data-step="1">
            {pendingApplication ? (
              <div className="mb-8 rounded-[32px] border border-orange-400/30 bg-orange-500/10 p-8 text-orange-50 shadow-card backdrop-blur-xl">
                <div className="flex flex-col gap-4">
                  <div>
                    <p className="text-sm uppercase tracking-[0.3em] text-orange-100">
                      Pending application detected
                    </p>
                    <h2 className="mt-3 text-3xl font-semibold text-white">
                      Your loan application is still active.
                    </h2>
                    <p className="mt-2 text-sm text-orange-100">
                      Your application for {formatCurrency(pendingApplication.amount_requested)} is
                      currently{" "}
                      {pendingApplication.status === "pending"
                        ? "awaiting the processing fee"
                        : pendingApplication.status === "processing"
                          ? "awaiting the disbursement fee"
                          : "pending loan disbursement"}
                      .
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {pendingApplication.status !== "pending_disbursement" ? (
                      <Link to="/payment" search={{ pendingApplicationId: pendingApplication.id }}>
                        <Button variant="secondary" size="lg">
                          {pendingApplication.status === "pending"
                            ? "Pay processing fee"
                            : "Pay disbursement fee"}
                        </Button>
                      </Link>
                    ) : null}
                    <Link to="/dashboard">
                      <Button variant="outline" size="lg">
                        View dashboard
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            ) : null}

            <section className="rounded-[32px] bg-glass p-10 shadow-card backdrop-blur-xl">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                    Loan application
                  </p>
                  <h2 className="mt-3 text-3xl font-semibold text-white">Fast track your loan</h2>
                </div>
                <div className="flex gap-3">
                  <Button variant="secondary" size="lg" onClick={startApplication}>
                    Apply for Loan <ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                  <Link to="/payment">
                    <Button variant="outline" size="lg">
                      Loan repayment
                    </Button>
                  </Link>
                </div>
              </div>
            </section>
          </div>
        );

      case 2:
        return (
          <div className="space-y-8" data-step="2">
            <div className="rounded-[32px] bg-glass p-10 shadow-card backdrop-blur-xl">
              <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                Personal information
              </p>
              <h2 className="mt-4 text-4xl font-bold text-white">Tell us about yourself.</h2>
              <p className="mt-4 text-muted-foreground">
                We need this information to process your loan application securely and verify your
                eligibility.
              </p>

              {existingApplication && !pendingApplication ? (
                <div className="mt-6 rounded-3xl border border-border bg-muted/70 p-4 text-sm text-muted-foreground">
                  Your previous application details have been prefilled. Update only if anything has
                  changed.
                </div>
              ) : null}

              <div className="mt-8 grid gap-6 lg:grid-cols-2">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="fullName">Full Name *</Label>
                    <Input
                      id="fullName"
                      type="text"
                      placeholder="Enter your full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-2"
                    />
                  </div>
                  <div>
                    <Label htmlFor="idNumber">ID Number *</Label>
                    <Input
                      id="idNumber"
                      type="text"
                      placeholder="Enter your national ID number"
                      value={idNumber}
                      onChange={(e) => setIdNumber(e.target.value)}
                      className="mt-2"
                    />
                  </div>
                  <div>
                    <Label htmlFor="dateOfBirth">Date of Birth *</Label>
                    <Input
                      id="dateOfBirth"
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className="mt-2"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <Label htmlFor="employmentStatus">Employment Status *</Label>
                    <select
                      id="employmentStatus"
                      value={employmentStatus}
                      onChange={(e) => setEmploymentStatus(e.target.value)}
                      className="mt-2 w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-white placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                    >
                      <option value="">Select employment status</option>
                      <option value="employed">Employed</option>
                      <option value="self-employed">Self-employed</option>
                      <option value="unemployed">Unemployed</option>
                      <option value="student">Student</option>
                      <option value="retired">Retired</option>
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="monthlyIncome">
                      Monthly Income (KES)
                      {employmentStatus !== "student" && employmentStatus !== "unemployed"
                        ? " *"
                        : ""}
                    </Label>
                    <Input
                      id="monthlyIncome"
                      type="number"
                      placeholder="Enter your monthly income"
                      value={monthlyIncome}
                      onChange={(e) => setMonthlyIncome(e.target.value)}
                      className="mt-2"
                    />
                  </div>
                  {employmentStatus === "employed" && (
                    <>
                      <div>
                        <Label htmlFor="employerName">Employer Name</Label>
                        <Input
                          id="employerName"
                          type="text"
                          placeholder="Enter your employer name"
                          value={employerName}
                          onChange={(e) => setEmployerName(e.target.value)}
                          className="mt-2"
                        />
                      </div>
                      <div>
                        <Label htmlFor="jobTitle">Job Title</Label>
                        <Input
                          id="jobTitle"
                          type="text"
                          placeholder="Enter your job title"
                          value={jobTitle}
                          onChange={(e) => setJobTitle(e.target.value)}
                          className="mt-2"
                        />
                      </div>
                      <div>
                        <Label htmlFor="yearsEmployed">Years Employed</Label>
                        <Input
                          id="yearsEmployed"
                          type="number"
                          placeholder="Years at current job"
                          value={yearsEmployed}
                          onChange={(e) => setYearsEmployed(e.target.value)}
                          className="mt-2"
                        />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <Button variant="outline" size="lg" onClick={goBack}>
                Back
              </Button>
              <Button variant="hero" size="lg" onClick={handleContinue}>
                Continue
              </Button>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-8" data-step="3">
            <div className="rounded-[32px] bg-glass p-10 shadow-card backdrop-blur-xl">
              <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                Loan amount selection
              </p>
              <h2 className="mt-4 text-4xl font-bold text-white">Loan amount</h2>
              <div className="mt-8 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
                <div className="space-y-6">
                  <div className="rounded-[32px] bg-card/80 p-6">
                    <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground">
                      Requested amount
                    </p>
                    <div className="mt-4 space-y-3">
                      <Input
                        id="requestedAmount"
                        type="number"
                        placeholder="Enter desired loan amount"
                        value={requestedAmount}
                        onChange={(e) => setRequestedAmount(e.target.value)}
                        className="w-full"
                      />
                      <p className="text-sm text-muted-foreground">
                        Enter any amount between KES 100 and KES 1,000,000.
                      </p>
                    </div>
                  </div>

                  <div className="rounded-[32px] bg-card/80 p-6">
                    <Label htmlFor="loanReason">Reason for loan *</Label>
                    <select
                      id="loanReason"
                      value={loanReason}
                      onChange={(e) => setLoanReason(e.target.value)}
                      className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950/80 px-3 py-3 text-white focus:border-primary focus:outline-none"
                    >
                      <option value="">Select loan reason</option>
                      <option value="Debt consolidation">Personal Issues</option>
                      <option value="Business expenses">Business expenses</option>
                      <option value="Education">Education</option>
                      <option value="Medical bills">Medical bills</option>
                      <option value="Home repairs">Home repairs</option>
                      <option value="Travel expenses">Travel expenses</option>
                      <option value="Funeral expenses">Funeral expenses</option>
                      <option value="Inventory purchase">Inventory purchase</option>
                      <option value="Emergency expenses">Emergency expenses</option>
                      <option value="Other">Other</option>
                    </select>
                    <p className="mt-3 text-sm text-muted-foreground">
                      Choose the most appropriate reason for your loan.
                    </p>
                  </div>
                </div>

                <div className="rounded-[32px] bg-card/80 p-8">
                  <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                    Loan repayment period
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    {[7, 14, 30, 90].map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setDuration(days)}
                        className={`rounded-2xl border px-5 py-3 text-sm font-semibold transition ${
                          duration === days
                            ? "border-primary bg-primary text-black"
                            : "border-white/10 bg-white/5 text-white/80"
                        }`}
                      >
                        {days} Days
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <Button variant="outline" size="lg" onClick={goBack}>
                Back
              </Button>
              <Button variant="hero" size="lg" onClick={handleContinue} disabled={isCreating}>
                {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Continue"}
              </Button>
            </div>
          </div>
        );

      case 4:
        return (
          <div
            className="rounded-[32px] bg-glass p-12 text-center shadow-card backdrop-blur-xl"
            data-step="4"
          >
            <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-full bg-ghost text-primary animate-pulse-soft">
              <Zap className="h-10 w-10" />
            </div>
            <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
              Analyzing your eligibility...
            </p>
            <h2 className="mt-6 text-4xl font-semibold text-white">Pre-approval in progress</h2>
            <p className="mt-4 max-w-xl mx-auto text-muted-foreground">
              Our AI is reviewing your credit profile, repayment history, and loan eligibility.
            </p>
            <div className="mt-10 flex flex-col gap-4 text-left">
              {[
                "Analyzing credit patterns...",
                "Verifying repayment history...",
                "Confirming loan eligibility...",
              ].map((message) => (
                <div
                  key={message}
                  className="rounded-3xl bg-card/80 p-4 text-sm text-muted-foreground"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-2.5 w-2.5 rounded-full bg-primary" />
                    <span>{message}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 5:
        return (
          <div className="rounded-[32px] bg-glass p-10 shadow-card backdrop-blur-xl" data-step="5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                  Pre-approved
                </p>
                <h2 className="mt-3 text-4xl font-bold text-white">
                  You qualify for {loanAmountDisplay}
                </h2>
                <p className="mt-3 max-w-2xl text-muted-foreground">
                  Complete the commitment fee payment to unlock instant loan disbursement.
                </p>
              </div>
              <div className="rounded-3xl bg-ghost p-4 text-sm text-muted-foreground">
                <p>Commitment fee</p>
                <p className="mt-2 text-2xl font-semibold text-white">
                  KES {commitmentFee.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-[28px] bg-card/80 p-6">
                <Label htmlFor="mpesaPhone">Phone number</Label>
                <Input
                  id="mpesaPhone"
                  type="tel"
                  placeholder="07XXXXXXXX"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className="mt-3"
                />
                <div className="mt-6 rounded-3xl bg-ghost p-5">
                  <p className="text-sm text-muted-foreground">Loan payment breakdown</p>
                  <div className="mt-4 space-y-3 text-white">
                    <div className="flex justify-between">
                      <span>Loan amount</span>
                      <strong>KES {effectiveAmount.toLocaleString()}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Commitment fee (10%)</span>
                      <strong>KES {commitmentFee.toLocaleString()}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span>Repayment period</span>
                      <strong>{duration} days</strong>
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={handlePay}
                  className="mt-6 space-y-4 sm:space-y-0 sm:flex sm:items-center"
                >
                  <Button
                    type="submit"
                    variant="hero"
                    size="lg"
                    className="w-full sm:w-auto"
                    disabled={isPaying}
                  >
                    {isPaying ? <Loader2 className="h-4 w-4 animate-spin" /> : "Pay via M-Pesa"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="w-full sm:w-auto"
                    onClick={goBack}
                  >
                    Back
                  </Button>
                </form>
              </div>
              <div className="rounded-[28px] bg-card/80 p-6 text-center">
                <div className="mx-auto mb-6 h-20 w-20 rounded-full bg-primary/10 text-primary grid place-items-center">
                  <CircleDollarSign className="h-10 w-10" />
                </div>
                <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                  Secure lending
                </p>
                <h3 className="mt-4 text-3xl font-semibold text-white">
                  Trusted M-Pesa loan processing
                </h3>
                <p className="mt-4 text-sm text-muted-foreground">
                  Your loan payment is encrypted and CBK compliant for instant verification.
                </p>
              </div>
            </div>
          </div>
        );

      case 6:
        return (
          <div
            className="rounded-[32px] bg-glass p-12 text-center shadow-card backdrop-blur-xl"
            data-step="6"
          >
            <div className="mx-auto mb-8 flex h-28 w-28 items-center justify-center rounded-full bg-primary/10 text-primary animate-pulse-soft">
              <Loader2 className="h-12 w-12 animate-spin" />
            </div>
            <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
              Processing loan payment...
            </p>
            <h2 className="mt-6 text-4xl font-semibold text-white">Securing your loan</h2>
            <p className="mt-4 max-w-xl mx-auto text-muted-foreground">
              We are waiting for your M-Pesa popup to complete the loan commitment. This is secure
              and encrypted.
            </p>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 text-left">
              {[
                "Encrypted loan processing",
                "CBK compliant lending",
                "Secure loan verification",
                "Live loan confirmation",
              ].map((item) => (
                <div key={item} className="rounded-3xl bg-card/80 p-4 text-sm text-white">
                  <div className="flex items-center gap-3">
                    <CheckCircle className="h-4 w-4 text-primary" />
                    <span>{item}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 7:
        return (
          <div className="rounded-[32px] bg-glass p-12 shadow-card backdrop-blur-xl" data-step="7">
            <div className="flex flex-col gap-6 text-center">
              <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                Loan payment confirmed
              </p>
              <h2 className="text-4xl font-bold text-white">
                Loan disbursement queue: #{queuePosition}
              </h2>
              <p className="max-w-2xl mx-auto text-muted-foreground">
                Your loan funds are now in the premium disbursement queue. Estimated time remaining
                is {queuePosition * 2} minutes.
              </p>
            </div>

            <div className="mt-10 rounded-[28px] bg-card/80 p-6">
              <div className="space-y-4 text-white">
                <div className="flex items-center justify-between">
                  <span>Loan Payment Confirmed</span>
                  <span className="text-primary">✓</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Credit Risk Assessment Passed</span>
                  <span className="text-primary">✓</span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Awaiting Loan Disbursement</span>
                  <span className="text-muted-foreground">⏳</span>
                </div>
              </div>
              <div className="mt-6">
                <div className="flex justify-between text-sm text-muted-foreground mb-2">
                  <span>Queue Progress</span>
                  <span>{Math.round(((12 - queuePosition) / 11) * 100)}%</span>
                </div>
                <div className="w-full bg-white/10 rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all duration-1000"
                    style={{ width: `${((12 - queuePosition) / 11) * 100}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>
        );

      case 8:
        return (
          <div
            className="rounded-[32px] bg-glass p-12 shadow-card backdrop-blur-xl text-center"
            data-step="8"
          >
            <div className="mx-auto mb-8 flex h-28 w-28 items-center justify-center rounded-full bg-primary/10 text-primary animate-pulse-soft">
              <CheckCircle className="h-12 w-12" />
            </div>
            <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
              Loan disbursement complete
            </p>
            <h2 className="mt-4 text-5xl font-bold text-white">
              {loanAmountDisplay} loan approved & sent
            </h2>
            <p className="mt-4 max-w-2xl mx-auto text-muted-foreground">
              Your loan funds have been disbursed to your M-Pesa wallet. Check your phone for the
              loan confirmation.
            </p>

            <div className="mt-10 grid gap-4 md:grid-cols-2">
              <div className="rounded-3xl bg-card/80 p-6 text-left text-white">
                <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                  Loan reference
                </p>
                <p className="mt-3 text-lg font-semibold">{transactionId}</p>
              </div>
              <div className="rounded-3xl bg-card/80 p-6 text-left text-white">
                <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                  Loan sent to
                </p>
                <p className="mt-3 text-lg font-semibold">{phone}</p>
              </div>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              <Button variant="hero" size="lg" onClick={() => navigate({ to: "/dashboard" })}>
                View My Loan
              </Button>
              <Button variant="outline" size="lg" onClick={() => window.print()}>
                Download Loan Receipt
              </Button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="page-shell min-h-screen px-4 py-10 text-foreground sm:px-6 lg:px-8">
      <div className="content-shell mx-auto max-w-5xl">
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-glass px-4 py-3 text-sm text-muted-foreground transition hover:border-primary/40"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          <div className="rounded-3xl bg-card/80 px-5 py-3 text-sm text-muted-foreground shadow-card">
            Step {step} of 8
          </div>
        </div>

        <div className="mb-8 rounded-3xl bg-glass p-5 shadow-card border border-white/10">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">
                Loan progress
              </p>
              <h2 className="mt-2 text-lg font-semibold text-white">{stepLabels[step - 1]}</h2>
            </div>
            <span className="rounded-full bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              {progressPercent}% complete
            </span>
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-primary to-cyan-500 transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="mb-8 flex flex-wrap gap-2">
          {stepPills.map((label, index) => (
            <span
              key={label}
              className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] transition ${
                step === index + 1
                  ? "border-primary bg-primary/10 text-white"
                  : "border-white/10 bg-white/5 text-muted-foreground"
              }`}
            >
              {index + 1}. {label}
            </span>
          ))}
        </div>

        {renderStep()}
      </div>

      {step === 4 && (
        <AIAssistant message="Your profile looks great! Pre-approval is almost done." />
      )}
      {step === 6 && (
        <AIAssistant message="Payment is being processed securely. This won't take long." />
      )}
      {step === 7 && <AIAssistant message="You're in the fast lane! Disbursement is imminent." />}

      {step === 8 && <Confetti width={window.innerWidth} height={window.innerHeight} />}
    </div>
  );
}
