import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, CreditCard, ShieldCheck, Zap, Clock, CheckCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type LoanProduct = Database["public"]["Tables"]["loan_products"]["Row"];

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [loanProducts, setLoanProducts] = useState<LoanProduct[]>([]);

  useEffect(() => {
    if (!loading && user) {
      toast.success("Welcome back to Finova Loans.");
      navigate({ to: "/dashboard", replace: true });
    }

    const fetchLoanProducts = async () => {
      const { data, error } = await supabase
        .from("loan_products")
        .select("*")
        .eq("is_active", true)
        .order("min_amount", { ascending: true });

      if (!error && data) {
        setLoanProducts(data);
      }
    };

    fetchLoanProducts();
  }, [user, loading, navigate]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      minimumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div
      className="min-h-screen overflow-hidden text-foreground"
      style={{ background: "var(--gradient-hero)" }}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(0,212,138,0.18),transparent_28%),radial-gradient(circle_at_20%_25%,rgba(91,140,255,0.18),transparent_24%)]" />
      <div className="relative z-10 mx-auto max-w-6xl px-6 py-8">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-[32px] bg-glass px-6 py-6 shadow-card backdrop-blur-xl transition-all">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-[0_20px_80px_-30px_rgba(0,212,138,0.45)]">
              <CreditCard className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                Finova Loans
              </p>
              <p className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Premium Personal Loans
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link to="/auth">
              <Button variant="outline">Sign in</Button>
            </Link>
            <Link to="/auth" search={{ mode: "signup" }}>
              <Button variant="hero">Apply now</Button>
            </Link>
          </div>
        </header>

        <main className="space-y-10">
          <section className="rounded-[40px] bg-glass p-10 shadow-card glow-ring backdrop-blur-xl">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                  Good evening{user ? `, ${user.email?.split("@")[0]}` : ""} 👋
                </p>
                <h1 className="mt-4 text-5xl font-bold tracking-tight text-white sm:text-6xl">
                  Get approved for a personal loan in minutes.
                </h1>
                <p className="mt-5 max-w-xl text-lg leading-8 text-muted-foreground">
                  Apply for instant personal loans with fast approval, competitive rates, and direct
                  disbursement to your M-Pesa account. No collateral required.
                </p>
              </div>

              <div className="rounded-[36px] bg-ghost border border-white/10 p-8 text-center text-white shadow-lg">
                <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                  Loan amounts available
                </p>
                <p className="mt-5 text-5xl font-bold text-white text-glow">KES 1,000 - 250,000</p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Apply now and get approved in minutes.
                </p>
              </div>
            </div>
          </section>

          <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-[36px] bg-glass p-8 shadow-card backdrop-blur-xl">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                    Why choose Finova Loans
                  </p>
                  <h2 className="mt-3 text-3xl font-semibold text-white">
                    Fast, secure personal loans
                  </h2>
                </div>
                <div className="rounded-3xl bg-white/10 px-4 py-3 text-sm text-muted-foreground">
                  CBK licensed
                </div>
              </div>

              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                {[
                  "No collateral required",
                  "Direct M-Pesa disbursement",
                  "Central Bank of Kenya licensed",
                  "Flexible repayment terms",
                ].map((item) => (
                  <div
                    key={item}
                    className="rounded-3xl bg-card/80 p-5 text-sm text-muted-foreground"
                  >
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[36px] bg-card/90 p-8 shadow-card backdrop-blur-xl">
              <div className="flex items-center gap-4">
                <div className="rounded-3xl bg-primary/15 p-3 text-primary">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm uppercase tracking-[0.3em] text-muted-foreground">
                    Secure & transparent
                  </p>
                  <p className="mt-2 text-xl font-semibold text-white">
                    Your loan application is protected.
                  </p>
                </div>
              </div>
              <div className="mt-8 space-y-4">
                <div className="rounded-3xl bg-ghost p-5 border border-white/10">
                  <p className="text-sm text-muted-foreground">
                    Bank-grade security with end-to-end encryption.
                  </p>
                </div>
                <div className="rounded-3xl bg-ghost p-5 border border-white/10">
                  <p className="text-sm text-muted-foreground">
                    Real-time application status and instant notifications.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="grid gap-6 md:grid-cols-3">
            {loanProducts.length > 0
              ? loanProducts.slice(0, 3).map((product) => (
                  <div
                    key={product.id}
                    className="rounded-[32px] bg-card/90 p-7 shadow-card border border-white/10 backdrop-blur-xl"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-3xl bg-gradient-to-br from-primary to-secondary text-primary-foreground">
                        <CreditCard className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-lg font-semibold text-white">{product.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {product.term_days} day loan term
                        </p>
                      </div>
                    </div>
                    <p className="mt-6 text-3xl font-semibold text-white">
                      {formatCurrency(product.min_amount)} - {formatCurrency(product.max_amount)}
                    </p>
                    <div className="mt-6 text-sm text-muted-foreground">
                      Apply for loans from KES {formatCurrency(product.min_amount)} to{" "}
                      {formatCurrency(product.max_amount)} with {product.interest_rate}% monthly
                      interest.
                    </div>
                    <Link to="/auth" search={{ mode: "signup" }}>
                      <Button variant="outline" size="sm" className="mt-6 w-full">
                        Apply Now
                      </Button>
                    </Link>
                  </div>
                ))
              : [
                  { title: "Quick Loan", subtitle: "KES 1,000 - 10,000", icon: Zap },
                  { title: "Smart Loan", subtitle: "KES 5,000 - 50,000", icon: Clock },
                  { title: "Growth Loan", subtitle: "KES 10,000 - 100,000", icon: ShieldCheck },
                ].map((product, index) => (
                  <div
                    key={index}
                    className="rounded-[32px] bg-card/90 p-7 shadow-card border border-white/10 backdrop-blur-xl"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-3xl bg-gradient-to-br from-primary to-secondary text-primary-foreground">
                        <product.icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-lg font-semibold text-white">{product.title}</p>
                        <p className="text-sm text-muted-foreground">{product.subtitle}</p>
                      </div>
                    </div>
                    <div className="mt-6 text-sm text-muted-foreground">
                      Quick approval, competitive rates, flexible repayment terms.
                    </div>
                    <Link to="/auth" search={{ mode: "signup" }}>
                      <Button variant="outline" size="sm" className="mt-6 w-full">
                        Apply Now
                      </Button>
                    </Link>
                  </div>
                ))}
          </section>
        </main>
      </div>
    </div>
  );
}
