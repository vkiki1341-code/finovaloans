import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Loader2,
  ShieldCheck,
  Users,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  Search,
  ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import type { Database } from "@/integrations/supabase/types";

type LoanApplication = Database["public"]["Tables"]["loan_applications"]["Row"];

type LoanStats = {
  totalUsers: number;
  pendingApplications: number;
  activeLoans: number;
  pendingKyc: number;
};

type RecentApplication = Pick<
  LoanApplication,
  "id" | "user_id" | "full_name" | "amount_requested" | "status" | "application_date"
>;

type RecentKyc = {
  id: string;
  user_id: string;
  document_type: string;
  verification_status: string;
  created_at: string;
};

export const Route = createFileRoute("/almasi")({
  component: AlmasiPage,
});

function AlmasiPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [adminLoading, setAdminLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminProfile, setAdminProfile] = useState<{
    display_name?: string;
    role?: string;
    is_admin?: boolean;
  } | null>(null);
  const [stats, setStats] = useState<LoanStats>({
    totalUsers: 0,
    pendingApplications: 0,
    activeLoans: 0,
    pendingKyc: 0,
  });
  const [recentApplications, setRecentApplications] = useState<RecentApplication[]>([]);
  const [recentKyc, setRecentKyc] = useState<RecentKyc[]>([]);
  const [query, setQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<RecentApplication[]>([]);

  useEffect(() => {
    if (!loading && !user) {
      toast.error("Please sign in to access admin tools");
      navigate({ to: "/auth", replace: true });
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    const checkAdmin = async () => {
      setAdminLoading(true);
      try {
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("display_name, role, is_admin")
          .eq("id", user.id)
          .maybeSingle();

        if (error) {
          console.warn("Admin profile lookup error:", error.message);
        }

        const profileData = profile as {
          display_name?: string;
          role?: string;
          is_admin?: boolean;
        } | null;
        const isAdminUser = Boolean(
          profileData?.is_admin ||
          profileData?.role === "admin" ||
          profileData?.role === "super_admin" ||
          user.email?.toLowerCase().endsWith("@admin.com"),
        );
        setAdminProfile(profileData);
        setIsAdmin(isAdminUser);
      } catch (error) {
        console.error("Error checking admin role:", error);
      } finally {
        setAdminLoading(false);
      }
    };

    checkAdmin();
  }, [user]);

  useEffect(() => {
    if (!user || adminLoading) return;
    if (!isAdmin) {
      toast.error("Access denied: admin only");
      navigate({ to: "/dashboard", replace: true });
    }
  }, [user, adminLoading, isAdmin, navigate]);

  const fetchAdminMetrics = async () => {
    if (!user || !isAdmin) return;
    setRefreshing(true);
    try {
      const [
        usersCount,
        pendingAppsCount,
        activeLoansCount,
        pendingKycCount,
        applications,
        kycDocs,
      ] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase
          .from("loan_applications")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending"),
        supabase.from("loans").select("id", { count: "exact", head: true }).eq("status", "active"),
        supabase
          .from("identity_documents")
          .select("id", { count: "exact", head: true })
          .eq("verification_status", "pending"),
        supabase
          .from("loan_applications")
          .select("id,user_id,full_name,amount_requested,status,application_date")
          .order("application_date", { ascending: false })
          .limit(8),
        supabase
          .from("identity_documents")
          .select("id,user_id,document_type,verification_status,created_at")
          .order("created_at", { ascending: false })
          .limit(8),
      ]);

      setStats({
        totalUsers: usersCount.count ?? 0,
        pendingApplications: pendingAppsCount.count ?? 0,
        activeLoans: activeLoansCount.count ?? 0,
        pendingKyc: pendingKycCount.count ?? 0,
      });
      setRecentApplications(applications.data ?? []);
      const kycData = kycDocs.data;
      setRecentKyc(Array.isArray(kycData) ? kycData : []);
    } catch (error) {
      console.error("Error loading admin metrics:", error);
      toast.error("Failed to load admin dashboard");
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (isAdmin) fetchAdminMetrics();
  }, [isAdmin, fetchAdminMetrics]);

  const handleSearch = async () => {
    if (!query.trim() || !isAdmin) return;
    setRefreshing(true);
    try {
      const { data, error } = await supabase
        .from("loan_applications")
        .select("id,user_id,full_name,amount_requested,status,application_date")
        .ilike("full_name", `%${query}%`)
        .limit(10);

      if (error) throw error;
      setSearchResults(data ?? []);
    } catch (error) {
      console.error("Admin search error:", error);
      toast.error("Search failed");
    } finally {
      setRefreshing(false);
    }
  };

  const updateLoanApplicationStatus = async (id: string, status: "approved" | "rejected") => {
    if (!isAdmin) return;
    setActionLoading(true);
    try {
      const { error } = await supabase
        .from("loan_applications")
        .update({
          status,
          approval_date: status === "approved" ? new Date().toISOString() : null,
          rejection_reason: status === "rejected" ? "Manual admin review" : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);

      if (error) throw error;
      toast.success(`Application ${status}`);
      fetchAdminMetrics();
    } catch (error) {
      console.error("Application action error:", error);
      toast.error("Could not update application");
    } finally {
      setActionLoading(false);
    }
  };

  const triggerLoanDisbursement = async () => {
    if (!isAdmin) return;
    setActionLoading(true);
    try {
      const cronSecret = process.env.VITE_CRON_SECRET || "default-cron-secret";
      const response = await fetch("/api/disburse", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${cronSecret}`,
        },
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Disbursement failed");
      }

      toast.success(`Disbursement complete: ${result.count} applications processed`);
      fetchAdminMetrics();
    } catch (error) {
      console.error("Disbursement error:", error);
      toast.error(error instanceof Error ? error.message : "Disbursement failed");
    } finally {
      setActionLoading(false);
    }
  };

  const updateKycStatus = async (id: string, status: "verified" | "rejected") => {
    if (!isAdmin) return;
    setActionLoading(true);
    try {
      const { error } = await supabase
        .from("identity_documents")
        .update({ verification_status: status })
        .eq("id", id);

      if (error) throw error;
      toast.success(`KYC marked ${status}`);
      fetchAdminMetrics();
    } catch (error) {
      console.error("KYC action error:", error);
      toast.error("Could not update KYC status");
    } finally {
      setActionLoading(false);
    }
  };

  const adminHeading = useMemo(() => {
    if (adminLoading) return "Admin dashboard";
    if (!isAdmin) return "Access denied";
    return adminProfile?.display_name ? `Almasi — ${adminProfile.display_name}` : "Almasi Admin";
  }, [adminLoading, isAdmin, adminProfile]);

  if (loading || adminLoading) {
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
      <div className="mx-auto max-w-6xl px-6 py-10">
        <Link
          to="/dashboard"
          className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to dashboard
        </Link>

        <div className="mb-8 rounded-3xl border border-border bg-card/80 p-8 shadow-xl backdrop-blur-xl">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.24em] text-muted-foreground">
                Admin console
              </p>
              <h1 className="text-3xl font-bold tracking-tight">{adminHeading}</h1>
              <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                Exclusive admin tools for monitoring users, loan applications, KYC requests, and
                system activity.
              </p>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                variant="hero"
                onClick={fetchAdminMetrics}
                disabled={refreshing || actionLoading}
              >
                {refreshing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshIcon />}
                Refresh
              </Button>
              <Button
                variant="secondary"
                onClick={triggerLoanDisbursement}
                disabled={actionLoading || refreshing}
              >
                {actionLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                Process Disbursement
              </Button>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-3xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur-xl">
            <div className="flex items-center gap-3 text-primary">
              <Users className="h-5 w-5" />
              <p className="text-sm font-semibold">Total Users</p>
            </div>
            <p className="mt-4 text-4xl font-bold">{stats.totalUsers}</p>
            <p className="mt-2 text-sm text-muted-foreground">Registered borrowers and admins</p>
          </div>
          <div className="rounded-3xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur-xl">
            <div className="flex items-center gap-3 text-amber-500">
              <Clock className="h-5 w-5" />
              <p className="text-sm font-semibold">Pending Applications</p>
            </div>
            <p className="mt-4 text-4xl font-bold">{stats.pendingApplications}</p>
            <p className="mt-2 text-sm text-muted-foreground">Awaiting review or approval</p>
          </div>
          <div className="rounded-3xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur-xl">
            <div className="flex items-center gap-3 text-emerald-500">
              <ShieldCheck className="h-5 w-5" />
              <p className="text-sm font-semibold">Active Loans</p>
            </div>
            <p className="mt-4 text-4xl font-bold">{stats.activeLoans}</p>
            <p className="mt-2 text-sm text-muted-foreground">Currently disbursed loan accounts</p>
          </div>
          <div className="rounded-3xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur-xl">
            <div className="flex items-center gap-3 text-sky-500">
              <FileText className="h-5 w-5" />
              <p className="text-sm font-semibold">Pending KYC</p>
            </div>
            <p className="mt-4 text-4xl font-bold">{stats.pendingKyc}</p>
            <p className="mt-2 text-sm text-muted-foreground">Documents waiting verification</p>
          </div>
        </div>

        <div className="mt-10 grid gap-6 xl:grid-cols-[1.6fr,0.9fr]">
          <section className="rounded-3xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur-xl">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-foreground">Search loan applications</p>
                <p className="text-sm text-muted-foreground">
                  Find borrowers by name and review applications quickly.
                </p>
              </div>
              <Button variant="outline" onClick={handleSearch} disabled={!query || refreshing}>
                <Search className="mr-2 h-4 w-4" /> Search
              </Button>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Input
                placeholder="Search by name"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <Button variant="hero" onClick={handleSearch} disabled={!query || refreshing}>
                Go
              </Button>
            </div>
            <div className="mt-6 space-y-4">
              {(searchResults.length > 0 ? searchResults : recentApplications).map(
                (application) => (
                  <div
                    key={application.id}
                    className="rounded-3xl border border-border bg-muted p-4"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground">Application ID</p>
                        <p className="text-base font-semibold">{application.id}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground">Status</p>
                        <p className="font-semibold">{application.status}</p>
                      </div>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <p>
                        <span className="text-sm text-muted-foreground">Borrower:</span>{" "}
                        {application.full_name || application.user_id}
                      </p>
                      <p>
                        <span className="text-sm text-muted-foreground">Amount:</span> KES{" "}
                        {application.amount_requested.toLocaleString()}
                      </p>
                      <p>
                        <span className="text-sm text-muted-foreground">Applied:</span>{" "}
                        {new Date(application.application_date).toLocaleDateString("en-KE", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => updateLoanApplicationStatus(application.id, "approved")}
                        disabled={actionLoading}
                      >
                        <CheckCircle className="mr-2 h-4 w-4" /> Approve
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => updateLoanApplicationStatus(application.id, "rejected")}
                        disabled={actionLoading}
                      >
                        <XCircle className="mr-2 h-4 w-4" /> Reject
                      </Button>
                    </div>
                  </div>
                ),
              )}
            </div>
          </section>

          <aside className="space-y-6">
            <section className="rounded-3xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur-xl">
              <p className="text-sm font-semibold text-foreground">Latest KYC requests</p>
              <div className="mt-4 space-y-3">
                {recentKyc.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No recent KYC uploads.</p>
                ) : (
                  recentKyc.map((item) => (
                    <div key={item.id} className="rounded-3xl border border-border bg-muted p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold">{item.document_type}</p>
                          <p className="text-xs text-muted-foreground">{item.user_id}</p>
                        </div>
                        <span className="rounded-full bg-slate-500/10 px-2 py-1 text-xs font-semibold text-slate-200">
                          {item.verification_status}
                        </span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => updateKycStatus(item.id, "verified")}
                          disabled={actionLoading}
                        >
                          Verify
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => updateKycStatus(item.id, "rejected")}
                          disabled={actionLoading}
                        >
                          Reject
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="rounded-3xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur-xl">
              <p className="text-sm font-semibold text-foreground">Admin tools</p>
              <div className="mt-4 space-y-3 text-sm text-muted-foreground">
                <p>
                  Use this panel to manage borrowers, approve loan applications, and review KYC.
                </p>
                <p>
                  This page is exclusively for admins. If you do not have permission, you will be
                  redirected.
                </p>
              </div>
              <div className="mt-6 grid gap-2">
                <Link to="/settings">
                  <Button variant="outline" size="sm" className="w-full">
                    Review admin profile
                  </Button>
                </Link>
                <Link to="/dashboard">
                  <Button variant="outline" size="sm" className="w-full">
                    Return to user dashboard
                  </Button>
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}

function RefreshIcon() {
  return <ClipboardList className="h-4 w-4" />;
}
