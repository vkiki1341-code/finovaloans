import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  LogOut,
  CreditCard,
  Send,
  PiggyBank,
  Plus,
  Loader2,
  Settings,
  TrendingUp,
  ShieldCheck,
  Zap,
  Clock,
  CheckCircle,
  AlertCircle,
  DollarSign,
  Calendar,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type Loan = Database["public"]["Tables"]["loans"]["Row"];
type Payment = Database["public"]["Tables"]["payments"]["Row"];
type LoanApplication = Database["public"]["Tables"]["loan_applications"]["Row"];
type CreditScore = Database["public"]["Tables"]["credit_scores"]["Row"];
type LoanProduct = Database["public"]["Tables"]["loan_products"]["Row"];

export const Route = createFileRoute("/dashboard")({
  component: Dashboard,
});

function Dashboard() {
  const { user, loading, signOut } = useAuth();
  const navigate = useNavigate();

  // Redirect to auth if not authenticated
  useEffect(() => {
    if (!loading && !user) {
      navigate({ to: "/auth", replace: true });
    }
  }, [user, loading, navigate]);

  // State for real data
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [activeLoans, setActiveLoans] = useState<Loan[]>([]);
  const [recentPayments, setRecentPayments] = useState<Payment[]>([]);
  const [loanApplications, setLoanApplications] = useState<LoanApplication[]>([]);
  const [creditScore, setCreditScore] = useState<CreditScore | null>(null);
  const [loanProducts, setLoanProducts] = useState<LoanProduct[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const pendingApplication = loanApplications.find(
    (application) => application.status === "pending",
  );
  const processingApplication = loanApplications.find(
    (application) =>
      (application.status === "processing" || application.status === "pending_disbursement") &&
      activeLoans.length === 0,
  );
  const applicationToShow = pendingApplication || processingApplication;
  const pendingFee =
    applicationToShow && applicationToShow.status === "pending"
      ? Math.round(applicationToShow.amount_requested * 0.1)
      : 0;
  const disbursementFee =
    applicationToShow && applicationToShow.status === "processing"
      ? Math.round(applicationToShow.amount_requested * 0.1)
      : 0;

  useEffect(() => {
    if (!user) return;

    const fetchUserData = async () => {
      try {
        setDataLoading(true);

        // Fetch display name
        const { data: profile } = await supabase
          .from("profiles")
          .select("display_name")
          .eq("id", user.id)
          .maybeSingle();

        setDisplayName(profile?.display_name ?? null);

        // Fetch active loans
        const { data: loans } = await supabase
          .from("loans")
          .select("*")
          .eq("user_id", user.id)
          .eq("status", "active")
          .order("created_at", { ascending: false });

        setActiveLoans(loans || []);

        // Fetch recent payments (last 5)
        const { data: payments } = await supabase
          .from("payments")
          .select("*")
          .eq("user_id", user.id)
          .order("payment_date", { ascending: false })
          .limit(5);

        setRecentPayments(payments || []);

        // Fetch loan applications waiting for payment, processing, or approved
        const { data: applications } = await supabase
          .from("loan_applications")
          .select("*")
          .eq("user_id", user.id)
          .in("status", ["pending", "processing", "pending_disbursement", "approved", "active"])
          .order("application_date", { ascending: false });

        setLoanApplications(applications || []);

        // Fetch credit score
        const { data: score } = await supabase
          .from("credit_scores")
          .select("*")
          .eq("user_id", user.id)
          .order("calculated_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        setCreditScore(score);

        // Fetch loan products
        const { data: products } = await supabase
          .from("loan_products")
          .select("*")
          .eq("is_active", true)
          .order("min_amount", { ascending: true });

        setLoanProducts(products || []);
      } catch (error) {
        console.error("Error fetching user data:", error);
        toast.error("Failed to load dashboard data");
      } finally {
        setDataLoading(false);
      }
    };

    fetchUserData();
  }, [user]);

  const handleSignOut = async () => {
    await signOut();
    toast.success("Signed out");
    navigate({ to: "/" });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-KE", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  const getDaysUntilDue = (dueDate: string) => {
    const today = new Date();
    const due = new Date(dueDate);
    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const getRiskLevelColor = (level: string) => {
    switch (level) {
      case "low":
        return "text-green-600";
      case "medium":
        return "text-yellow-600";
      case "high":
        return "text-orange-600";
      case "very_high":
        return "text-red-600";
      default:
        return "text-gray-600";
    }
  };

  if (loading || dataLoading) {
    return (
      <div
        className="flex min-h-screen items-center justify-center"
        style={{ background: "var(--gradient-hero)" }}
      >
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen text-foreground" style={{ background: "var(--gradient-hero)" }}>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl"
            style={{ background: "var(--gradient-primary)" }}
          >
            <CreditCard className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="text-lg font-semibold tracking-tight">Finova Loans</span>
        </div>
        <div className="flex items-center gap-1">
          {user ? (
            <>
              <Link to="/settings">
                <Button variant="ghost">
                  <Settings className="h-4 w-4" /> Settings
                </Button>
              </Link>
              <Button variant="ghost" onClick={handleSignOut}>
                <LogOut className="h-4 w-4" /> Sign out
              </Button>
            </>
          ) : (
            <>
              <Link to="/auth">
                <Button variant="ghost">Sign in</Button>
              </Link>
              <Link to="/auth" search={{ mode: "signup" }}>
                <Button variant="hero">Apply Now</Button>
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pt-8 pb-24">
        <div className="mb-12">
          <p className="text-sm text-muted-foreground">
            {user ? "Welcome back," : "Welcome to Finova Loans"}
          </p>
          <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
            {user ? (displayName ?? user.email?.split("@")[0]) : "Get the loan you need"}
          </h1>
          <p className="mt-2 text-lg text-muted-foreground">
            {user
              ? "Manage your loans and track your repayment progress."
              : "Instant M-Pesa loans with fast approval and flexible terms."}
          </p>
        </div>

        {user ? (
          /* Authenticated User Dashboard */
          <>
            {/* Active Loan Status */}
            {activeLoans.length > 0 ? (
              <div
                className="mb-8 rounded-3xl border border-border p-8 backdrop-blur-xl"
                style={{
                  background: "var(--gradient-primary)",
                  boxShadow: "var(--shadow-glow)",
                }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-primary-foreground/80">
                      Active Loan Balance
                    </p>
                    <p className="mt-2 text-5xl font-bold tracking-tight text-primary-foreground">
                      {formatCurrency(activeLoans[0].outstanding_balance)}
                    </p>
                    <p className="mt-1 text-sm text-primary-foreground/70">
                      Due in {Math.max(0, getDaysUntilDue(activeLoans[0].due_date))} days • Next
                      loan payment:{" "}
                      {formatCurrency(Math.min(activeLoans[0].outstanding_balance, 5000))}
                    </p>
                  </div>
                  <div className="hidden sm:flex">
                    <div
                      className="flex h-16 w-16 items-center justify-center rounded-2xl"
                      style={{ background: "rgba(255, 255, 255, 0.1)" }}
                    >
                      <CreditCard className="h-8 w-8 text-primary-foreground" />
                    </div>
                  </div>
                </div>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link to="/payment">
                    <Button variant="secondary" size="lg" className="backdrop-blur-sm">
                      <Send className="h-4 w-4" /> Pay Loan
                    </Button>
                  </Link>
                  <Button variant="secondary" size="lg" className="backdrop-blur-sm">
                    <Clock className="h-4 w-4" /> Extend Loan Term
                  </Button>
                </div>
              </div>
            ) : applicationToShow ? (
              <div
                className="mb-8 rounded-3xl border border-border p-8 backdrop-blur-xl"
                style={{
                  background: "var(--gradient-primary)",
                  boxShadow: "var(--shadow-glow)",
                }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-primary-foreground/80">
                      Pending loan application
                    </p>
                    <p className="mt-2 text-3xl font-bold tracking-tight text-primary-foreground">
                      {formatCurrency(applicationToShow.amount_requested)}
                    </p>
                    <p className="mt-1 text-sm text-primary-foreground/70">
                      Status:{" "}
                      {applicationToShow.status === "pending"
                        ? "Awaiting processing fee"
                        : applicationToShow.status === "processing"
                          ? "Awaiting disbursement fee"
                          : "Pending disbursement"}
                    </p>
                  </div>
                  <div className="hidden sm:flex">
                    <div
                      className="flex h-16 w-16 items-center justify-center rounded-2xl"
                      style={{ background: "rgba(255, 255, 255, 0.1)" }}
                    >
                      <Clock className="h-8 w-8 text-primary-foreground" />
                    </div>
                  </div>
                </div>
                <div className="mt-8 space-y-4">
                  <p className="text-sm text-primary-foreground/80">
                    {applicationToShow.status === "pending"
                      ? "Your application is waiting for the processing fee. Pay the fee below to move to the next stage."
                      : applicationToShow.status === "processing"
                        ? "Your application has paid the processing fee and is waiting for the disbursement fee. Pay the fee below to move it into the disbursement queue."
                        : "Your application has cleared all fees and is now pending disbursement. We will notify you once the funds are released."}
                  </p>
                  {applicationToShow.status === "pending" ? (
                    <>
                      <p className="text-sm text-primary-foreground/80">
                        Processing fee: {formatCurrency(pendingFee)}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-3">
                        <Link to="/payment" search={{ pendingApplicationId: applicationToShow.id }}>
                          <Button variant="secondary" size="lg" className="backdrop-blur-sm">
                            <DollarSign className="h-4 w-4" /> Pay processing fee
                          </Button>
                        </Link>
                        <Link to="/payment" search={{ pendingApplicationId: applicationToShow.id }}>
                          <Button variant="outline" size="lg" className="backdrop-blur-sm">
                            View application
                          </Button>
                        </Link>
                      </div>
                    </>
                  ) : applicationToShow.status === "processing" ? (
                    <>
                      <p className="text-sm text-primary-foreground/80">
                        Disbursement fee: {formatCurrency(disbursementFee)}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-3">
                        <Link to="/payment" search={{ pendingApplicationId: applicationToShow.id }}>
                          <Button variant="secondary" size="lg" className="backdrop-blur-sm">
                            <DollarSign className="h-4 w-4" /> Pay disbursement fee
                          </Button>
                        </Link>
                        <Link to="/payment" search={{ pendingApplicationId: applicationToShow.id }}>
                          <Button variant="outline" size="lg" className="backdrop-blur-sm">
                            View application
                          </Button>
                        </Link>
                      </div>
                    </>
                  ) : (
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Link to="/dashboard">
                        <Button variant="secondary" size="lg" className="backdrop-blur-sm">
                          View dashboard
                        </Button>
                      </Link>
                      <Link to="/payment" search={{ pendingApplicationId: applicationToShow.id }}>
                        <Button variant="outline" size="lg" className="backdrop-blur-sm">
                          View application
                        </Button>
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div
                className="mb-8 rounded-3xl border border-border p-8 backdrop-blur-xl"
                style={{
                  background: "var(--gradient-primary)",
                  boxShadow: "var(--shadow-glow)",
                }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-primary-foreground/80">
                      Ready to Apply for Loan
                    </p>
                    <p className="mt-2 text-3xl font-bold tracking-tight text-primary-foreground">
                      Get Started Today
                    </p>
                    <p className="mt-1 text-sm text-primary-foreground/70">
                      Apply for your first loan and get funds in minutes
                    </p>
                  </div>
                  <div className="hidden sm:flex">
                    <div
                      className="flex h-16 w-16 items-center justify-center rounded-2xl"
                      style={{ background: "rgba(255, 255, 255, 0.1)" }}
                    >
                      <Zap className="h-8 w-8 text-primary-foreground" />
                    </div>
                  </div>
                </div>
                <div className="mt-8">
                  <Link to="/apply">
                    <Button variant="secondary" size="lg" className="backdrop-blur-sm">
                      <Plus className="h-4 w-4" /> Apply for a Loan
                    </Button>
                  </Link>
                </div>
              </div>
            )}

            {/* Quick Stats */}
            <div className="mb-8 grid gap-4 md:grid-cols-3">
              <div className="flex h-full flex-col justify-between rounded-2xl border border-border bg-card/60 p-6 backdrop-blur">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{ background: "var(--gradient-primary)" }}
                  >
                    <DollarSign className="h-5 w-5 text-primary-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Total Loan Amount</p>
                    <p className="text-2xl font-bold">
                      {formatCurrency(
                        activeLoans.reduce((sum, loan) => sum + loan.principal_amount, 0) +
                          loanApplications
                            .filter((app) => app.status === "approved")
                            .reduce((sum, app) => sum + (app.amount_approved || 0), 0),
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex h-full flex-col justify-between rounded-2xl border border-border bg-card/60 p-6 backdrop-blur">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{ background: "var(--gradient-primary)" }}
                  >
                    <Target className="h-5 w-5 text-primary-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Credit Score</p>
                    <p className="text-2xl font-bold">
                      {creditScore ? creditScore.score : "Not available"}
                    </p>
                    {creditScore && (
                      <p className={`text-xs ${getRiskLevelColor(creditScore.risk_level)}`}>
                        {creditScore.risk_level.replace("_", " ").toUpperCase()}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex h-full flex-col justify-between rounded-2xl border border-border bg-card/60 p-6 backdrop-blur">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{ background: "var(--gradient-primary)" }}
                  >
                    <Calendar className="h-5 w-5 text-primary-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">
                      Active Loan Accounts
                    </p>
                    <p className="text-2xl font-bold">{activeLoans.length}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent Activity */}
            <div className="rounded-2xl border border-border bg-card/60 p-6 backdrop-blur">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-lg"
                    style={{ background: "var(--gradient-primary)" }}
                  >
                    <CheckCircle className="h-4 w-4 text-primary-foreground" />
                  </div>
                  <h3 className="font-semibold">Recent Loan Activity</h3>
                </div>
                <Button variant="ghost" size="sm">
                  View all
                </Button>
              </div>

              {recentPayments.length > 0 ? (
                <div className="space-y-4">
                  {recentPayments.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex items-center gap-4 p-3 rounded-lg bg-muted/50"
                    >
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-green-100">
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium">Loan Payment {payment.status}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatCurrency(payment.amount)} • {formatDate(payment.payment_date)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div
                    className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl"
                    style={{ background: "var(--muted)" }}
                  >
                    <Zap className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h4 className="mb-2 text-lg font-semibold">No activity yet</h4>
                  <p className="text-sm text-muted-foreground max-w-sm">
                    Your loan payments and applications will appear here once you start using Finova
                    Loans.
                  </p>
                  <div className="mt-6 flex gap-3">
                    <Link to="/apply">
                      <Button variant="outline" size="sm">
                        <Plus className="h-4 w-4" /> Apply for Loan
                      </Button>
                    </Link>
                    <Link to="/payment">
                      <Button variant="outline" size="sm">
                        <Send className="h-4 w-4" /> Make Loan Payment
                      </Button>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          /* Unauthenticated User Dashboard */
          <>
            {/* Loan Application CTA */}
            <div
              className="mb-8 rounded-3xl border border-border p-8 backdrop-blur-xl"
              style={{
                background: "var(--gradient-primary)",
                boxShadow: "var(--shadow-glow)",
              }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-primary-foreground/80">
                    Get Started Today
                  </p>
                  <p className="mt-2 text-3xl font-bold tracking-tight text-primary-foreground md:text-4xl">
                    Apply for Your Loan
                  </p>
                  <p className="mt-1 text-sm text-primary-foreground/70">
                    Instant approval • Funds in minutes • No collateral required
                  </p>
                </div>
                <div className="hidden sm:flex">
                  <div
                    className="flex h-16 w-16 items-center justify-center rounded-2xl"
                    style={{ background: "rgba(255, 255, 255, 0.1)" }}
                  >
                    <Zap className="h-8 w-8 text-primary-foreground" />
                  </div>
                </div>
              </div>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/auth" search={{ mode: "signup" }}>
                  <Button variant="secondary" size="lg" className="backdrop-blur-sm">
                    <Plus className="h-4 w-4" /> Apply Now
                  </Button>
                </Link>
                <Button variant="secondary" size="lg" className="backdrop-blur-sm">
                  <Clock className="h-4 w-4" /> Check Eligibility
                </Button>
              </div>
            </div>

            {/* Loan Options */}
            <div className="mb-8">
              <h2 className="mb-6 text-2xl font-bold tracking-tight">Loan Options</h2>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="group rounded-2xl border border-border bg-card/60 p-6 backdrop-blur transition-all hover:bg-card/80 hover:shadow-lg">
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl transition-all group-hover:scale-110"
                      style={{ background: "var(--gradient-primary)" }}
                    >
                      <Zap className="h-5 w-5 text-primary-foreground" />
                    </div>
                    <h3 className="font-semibold">Emergency Loan</h3>
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">
                    KSh 1,000 - KSh 10,000 for urgent needs. Fast approval in minutes.
                  </p>
                  <div className="text-xs text-muted-foreground mb-3">
                    Interest: 3% per month • Term: Up to 30 days
                  </div>
                  <Link to="/auth" search={{ mode: "signup" }}>
                    <Button variant="outline" size="sm" className="w-full">
                      Apply Now
                    </Button>
                  </Link>
                </div>

                <div className="group rounded-2xl border border-border bg-card/60 p-6 backdrop-blur transition-all hover:bg-card/80 hover:shadow-lg">
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl transition-all group-hover:scale-110"
                      style={{ background: "var(--gradient-primary)" }}
                    >
                      <PiggyBank className="h-5 w-5 text-primary-foreground" />
                    </div>
                    <h3 className="font-semibold">Personal Loan</h3>
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">
                    KSh 5,000 - KSh 50,000 for personal expenses and investments.
                  </p>
                  <div className="text-xs text-muted-foreground mb-3">
                    Interest: 2.5% per month • Term: Up to 90 days
                  </div>
                  <Link to="/auth" search={{ mode: "signup" }}>
                    <Button variant="outline" size="sm" className="w-full">
                      Apply Now
                    </Button>
                  </Link>
                </div>

                <div className="group rounded-2xl border border-border bg-card/60 p-6 backdrop-blur transition-all hover:bg-card/80 hover:shadow-lg">
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl transition-all group-hover:scale-110"
                      style={{ background: "var(--gradient-primary)" }}
                    >
                      <TrendingUp className="h-5 w-5 text-primary-foreground" />
                    </div>
                    <h3 className="font-semibold">Business Loan</h3>
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">
                    KSh 10,000 - KSh 100,000 to grow your business and increase revenue.
                  </p>
                  <div className="text-xs text-muted-foreground mb-3">
                    Interest: 2% per month • Term: Up to 180 days
                  </div>
                  <Link to="/auth" search={{ mode: "signup" }}>
                    <Button variant="outline" size="sm" className="w-full">
                      Apply Now
                    </Button>
                  </Link>
                </div>
              </div>
            </div>

            {/* Why Choose Us */}
            <div className="rounded-2xl border border-border bg-card/60 p-6 backdrop-blur">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-lg"
                    style={{ background: "var(--gradient-primary)" }}
                  >
                    <ShieldCheck className="h-4 w-4 text-primary-foreground" />
                  </div>
                  <h3 className="font-semibold">Why Choose Finova Loans?</h3>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium">Licensed by Central Bank of Kenya</p>
                    <p className="text-xs text-muted-foreground">
                      Fully regulated and compliant with Kenyan lending laws
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium">Direct M-Pesa Integration</p>
                    <p className="text-xs text-muted-foreground">
                      Receive funds instantly to your M-Pesa account
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium">No Hidden Fees</p>
                    <p className="text-xs text-muted-foreground">
                      Transparent pricing with clear interest rates
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium">Flexible Repayment</p>
                    <p className="text-xs text-muted-foreground">
                      Pay back when you can, with no penalties
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Security Notice */}
        <div className="mt-6 rounded-2xl border border-border bg-card/60 p-6 backdrop-blur">
          <div className="flex items-start gap-3">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg mt-0.5"
              style={{ background: "var(--gradient-primary)" }}
            >
              <ShieldCheck className="h-4 w-4 text-primary-foreground" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold mb-1">Your data is secure</h3>
              <p className="text-sm text-muted-foreground">
                Finova Loans is licensed and regulated by the Central Bank of Kenya. Your personal
                information and loan data are protected with bank-grade security and encryption.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
