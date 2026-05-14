import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, Lock, Loader2, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

const searchSchema = z.object({
  access_token: z.string().optional(),
  refresh_token: z.string().optional(),
  type: z.string().optional(),
});

export const Route = createFileRoute("/reset-password")({
  validateSearch: searchSchema,
  component: ResetPasswordPage,
});

const passwordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters").max(72),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

function ResetPasswordPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [passwordReset, setPasswordReset] = useState(false);

  useEffect(() => {
    // If user is already logged in, redirect to dashboard
    if (!authLoading && user) {
      navigate({ to: "/dashboard" });
      return;
    }

    // Handle the password reset session from the email link
    if (search.access_token && search.refresh_token && search.type === "recovery") {
      supabase.auth
        .setSession({
          access_token: search.access_token,
          refresh_token: search.refresh_token,
        })
        .then(({ error }) => {
          if (error) {
            toast.error("Invalid or expired reset link. Please request a new one.");
            navigate({ to: "/forgot-password" });
          }
        });
    }
  }, [user, authLoading, search, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = passwordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: parsed.data.password,
      });

      if (error) throw error;

      setPasswordReset(true);
      toast.success("Password updated successfully! You can now sign in with your new password.");

      // Redirect to sign in after a delay
      setTimeout(() => {
        navigate({ to: "/auth" });
      }, 3000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (passwordReset) {
    return (
      <div
        className="flex min-h-screen items-center justify-center px-4 py-12"
        style={{ background: "var(--gradient-hero)" }}
      >
        <div className="w-full max-w-md">
          <div
            className="rounded-3xl border border-border bg-card/80 p-8 text-center backdrop-blur-xl"
            style={{ boxShadow: "var(--shadow-glow)" }}
          >
            <div className="mb-6 flex justify-center">
              <div
                className="flex h-16 w-16 items-center justify-center rounded-2xl"
                style={{ background: "var(--gradient-primary)" }}
              >
                <CheckCircle className="h-8 w-8 text-primary-foreground" />
              </div>
            </div>

            <h1 className="text-2xl font-bold tracking-tight mb-4">Password updated!</h1>
            <p className="text-sm text-muted-foreground mb-6">
              Your password has been successfully reset. You can now sign in with your new password.
            </p>

            <p className="text-xs text-muted-foreground">Redirecting to sign in page...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex min-h-screen items-center justify-center px-4 py-12"
      style={{ background: "var(--gradient-hero)" }}
    >
      <div className="w-full max-w-md">
        <Link
          to="/auth"
          className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>

        <div
          className="rounded-3xl border border-border bg-card/80 p-8 backdrop-blur-xl"
          style={{ boxShadow: "var(--shadow-glow)" }}
        >
          <div className="mb-8 flex flex-col items-center text-center">
            <div
              className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl"
              style={{ background: "var(--gradient-primary)" }}
            >
              <Lock className="h-6 w-6 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Set new password</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Enter your new password below. Make sure it's strong and secure.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="password">New password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm new password</Label>
              <Input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm your password"
                autoComplete="new-password"
                required
              />
            </div>

            <Button type="submit" variant="hero" size="lg" className="w-full" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Update password
            </Button>
          </form>

          <div className="mt-6 rounded-3xl border border-border bg-muted/50 p-5 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Password requirements</p>
            <ul className="mt-2 space-y-1 text-xs">
              <li>• At least 8 characters long</li>
              <li>• Mix of letters, numbers, and symbols recommended</li>
              <li>• Different from your previous passwords</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
