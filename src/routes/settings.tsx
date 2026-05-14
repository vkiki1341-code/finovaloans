import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, Loader2, User, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/settings")({
  component: SettingsPage,
});

const profileSchema = z.object({
  displayName: z.string().trim().min(1, "Display name is required").max(60),
});

function SettingsPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const identityDocuments = supabase as any;
  const [displayName, setDisplayName] = useState("");
  const [fullName, setFullName] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [address, setAddress] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [employmentStatus, setEmploymentStatus] = useState("");
  const [monthlyIncome, setMonthlyIncome] = useState("");
  const [employerName, setEmployerName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [yearsEmployed, setYearsEmployed] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [savedDisplayName, setSavedDisplayName] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [saving, setSaving] = useState(false);
  const [avatarsBucketAvailable, setAvatarsBucketAvailable] = useState(true);
  const [verificationStatus, setVerificationStatus] = useState<
    "unverified" | "pending" | "verified"
  >("unverified");
  const [idUploading, setIdUploading] = useState(false);
  const [idFileName, setIdFileName] = useState<string | null>(null);
  const [idFrontFileName, setIdFrontFileName] = useState<string | null>(null);
  const [idBackFileName, setIdBackFileName] = useState<string | null>(null);
  const [selfieFileName, setSelfieFileName] = useState<string | null>(null);
  const [idFrontUploading, setIdFrontUploading] = useState(false);
  const [idBackUploading, setIdBackUploading] = useState(false);
  const [selfieUploading, setSelfieUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const verificationInputRef = useRef<HTMLInputElement>(null);
  const idFrontInputRef = useRef<HTMLInputElement>(null);
  const idBackInputRef = useRef<HTMLInputElement>(null);
  const selfieInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loading && !user) {
      toast.error("Please sign in to access settings");
      navigate({ to: "/auth", replace: true });
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (!user) return;
    setFetching(true);

    const fetchProfile = async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select(
          "display_name, full_name, id_number, date_of_birth, address, phone_number, employment_status, monthly_income, employer_name, job_title, years_employed, emergency_contact_name, emergency_contact_phone, mpesa_phone, created_at, updated_at, avatar_url",
        )
        .eq("id", user.id)
        .maybeSingle();

      if (error) {
        toast.error(error.message);
      }

      setDisplayName(data?.display_name ?? "");
      setSavedDisplayName(data?.display_name ?? "");
      setFullName(data?.full_name ?? "");
      setIdNumber(data?.id_number ?? "");
      setDateOfBirth(data?.date_of_birth ?? "");
      setAddress(data?.address ?? "");
      setPhoneNumber(data?.phone_number ?? "");
      setEmploymentStatus(data?.employment_status ?? "");
      setMonthlyIncome(data?.monthly_income ? String(data.monthly_income) : "");
      setEmployerName(data?.employer_name ?? "");
      setJobTitle(data?.job_title ?? "");
      setYearsEmployed(data?.years_employed ? String(data.years_employed) : "");
      setEmergencyContactName(data?.emergency_contact_name ?? "");
      setEmergencyContactPhone(data?.emergency_contact_phone ?? "");
      setMpesaPhone(data?.mpesa_phone ?? "");
      setCreatedAt(data?.created_at ?? null);
      setUpdatedAt(data?.updated_at ?? null);
      setAvatarUrl(data?.avatar_url ?? null);
      setFetching(false);
    };

    const checkAvatarsBucket = async () => {
      const { data, error } = await supabase.storage.getBucket("avatars");
      if (error) {
        console.error("Supabase avatars bucket check failed:", error.message, error);
        const isMissing = error.status === 404 || /not found/i.test(error.message);
        if (isMissing) {
          setAvatarsBucketAvailable(false);
          toast.error(
            "Storage bucket 'avatars' is missing. Please create the bucket or run the Supabase migrations.",
          );
        } else {
          toast.error(
            "Unable to verify the 'avatars' storage bucket. Please try again or continue; uploads may still work if the bucket exists.",
          );
        }
        return;
      }

      const bucketFound =
        data &&
        ((typeof data === "object" && "id" in data && data.id === "avatars") ||
          (typeof data === "object" && "name" in data && data.name === "avatars"));

      if (!bucketFound) {
        setAvatarsBucketAvailable(false);
        toast.error(
          "Storage bucket 'avatars' is missing. Please create the bucket or run the Supabase migrations.",
        );
      } else {
        setAvatarsBucketAvailable(true);
      }
    };

    fetchProfile();
    checkAvatarsBucket();

    // Fetch existing KYC documents
    identityDocuments
      .from("identity_documents")
      .select("document_type, document_url, document_number, verification_status")
      .eq("user_id", user.id)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .then(({ data: docs, error }: any) => {
        if (error) {
          console.error("Error fetching KYC documents:", error);
          return;
        }
        let hasVerified = false;
        let hasPending = false;
        docs?.forEach(
          (doc: {
            document_type: string;
            document_url: string;
            document_number: string;
            verification_status: string;
          }) => {
            if (doc.document_type === "national_id") {
              if (doc.document_number === "front") {
                setIdFrontFileName(doc.document_url.split("/").pop() || "Uploaded");
              } else if (doc.document_number === "back") {
                setIdBackFileName(doc.document_url.split("/").pop() || "Uploaded");
              }
            } else if (doc.document_type === "selfie") {
              setSelfieFileName(doc.document_url.split("/").pop() || "Uploaded");
            }
            // Track verification status
            if (doc.verification_status === "verified") {
              hasVerified = true;
            } else if (doc.verification_status === "pending") {
              hasPending = true;
            }
          },
        );
        // Update verification status based on collected data
        if (hasVerified) {
          setVerificationStatus("verified");
        } else if (hasPending) {
          setVerificationStatus("pending");
        }
      });
  }, [user, identityDocuments]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const parsed = profileSchema.safeParse({ displayName });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setSaving(true);
    const nowIso = new Date().toISOString();
    const profileData = {
      id: user.id,
      display_name: parsed.data.displayName,
      full_name: fullName || null,
      id_number: idNumber || null,
      date_of_birth: dateOfBirth || null,
      address: address || null,
      phone_number: phoneNumber || null,
      employment_status: employmentStatus || null,
      monthly_income: monthlyIncome ? Number(monthlyIncome) : null,
      employer_name: employerName || null,
      job_title: jobTitle || null,
      years_employed: yearsEmployed ? Number(yearsEmployed) : null,
      emergency_contact_name: emergencyContactName || null,
      emergency_contact_phone: emergencyContactPhone || null,
      mpesa_phone: mpesaPhone || null,
      updated_at: nowIso,
    };

    const { error } = await supabase.from("profiles").upsert(profileData, { onConflict: "id" });

    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSavedDisplayName(parsed.data.displayName);
    setUpdatedAt(nowIso);
    toast.success("Profile updated");
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB");
      return;
    }
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }
    if (!avatarsBucketAvailable) {
      setUploading(false);
      toast.error(
        "Cannot upload avatar because the 'avatars' storage bucket is not available. Please create the bucket or run migrations.",
      );
      return;
    }

    setUploading(true);
    const ext = file.name.split(".").pop() || "png";
    const path = `${user.id}/avatar-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("avatars")
      .upload(path, file, { upsert: true, contentType: file.type });
    if (upErr) {
      setUploading(false);
      console.error("Avatar upload error:", upErr);
      if (upErr.message.toLowerCase().includes("bucket not found")) {
        setAvatarsBucketAvailable(false);
        toast.error(
          "Storage bucket 'avatars' was not found. Create the bucket or apply the Supabase migrations to enable uploads.",
        );
      } else {
        toast.error(upErr.message);
      }
      return;
    }
    const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
    const url = pub.publicUrl;
    const nowIso = new Date().toISOString();
    const { error: updErr } = await supabase
      .from("profiles")
      .update({ avatar_url: url, updated_at: nowIso })
      .eq("id", user.id);
    setUploading(false);
    if (updErr) {
      toast.error(updErr.message);
      return;
    }
    setAvatarUrl(url);
    setUpdatedAt(nowIso);
    toast.success("Avatar updated");
  };

  const handleVerificationUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const allowedTypes = ["image/jpeg", "image/png", "application/pdf"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Upload JPG, PNG, or PDF only.");
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      toast.error("Document must be under 8MB.");
      return;
    }

    setIdUploading(true);
    await new Promise((resolve) => setTimeout(resolve, 1200));
    setIdUploading(false);
    setIdFileName(file.name);
    setVerificationStatus("pending");
    toast.success("Identity document submitted. Verification pending.");
  };

  const handleIdFrontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file for ID front.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB");
      return;
    }

    setIdFrontUploading(true);
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${user.id}/kyc/id_front-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("kyc_documents")
      .upload(path, file, { upsert: true, contentType: file.type });
    if (upErr) {
      setIdFrontUploading(false);
      toast.error(upErr.message);
      return;
    }

    // Save to identity_documents table (typing bypass because generated types are not updated)
    const { error: dbErr } = await identityDocuments.from("identity_documents").insert({
      user_id: user.id,
      document_type: "national_id",
      document_url: path,
      document_number: "front",
      verification_status: "pending",
    });

    setIdFrontUploading(false);
    if (dbErr) {
      toast.error("Failed to save document: " + dbErr.message);
      return;
    }
    setIdFrontFileName(file.name);
    toast.success("ID front uploaded successfully");
  };

  const handleIdBackUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file for ID back.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB");
      return;
    }

    setIdBackUploading(true);
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${user.id}/kyc/id_back-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("kyc_documents")
      .upload(path, file, { upsert: true, contentType: file.type });
    if (upErr) {
      setIdBackUploading(false);
      toast.error(upErr.message);
      return;
    }

    // Save to identity_documents table (typing bypass because generated types are not updated)
    const { error: dbErr } = await identityDocuments.from("identity_documents").insert({
      user_id: user.id,
      document_type: "national_id",
      document_url: path,
      document_number: "back",
      verification_status: "pending",
    });

    setIdBackUploading(false);
    if (dbErr) {
      toast.error("Failed to save document: " + dbErr.message);
      return;
    }
    setIdBackFileName(file.name);
    toast.success("ID back uploaded successfully");
  };

  const handleSelfieUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file for selfie.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5MB");
      return;
    }

    setSelfieUploading(true);
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${user.id}/kyc/selfie-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("kyc_documents")
      .upload(path, file, { upsert: true, contentType: file.type });
    if (upErr) {
      setSelfieUploading(false);
      toast.error(upErr.message);
      return;
    }

    // Save to identity_documents table (typing bypass because generated types are not updated)
    const { error: dbErr } = await identityDocuments.from("identity_documents").insert({
      user_id: user.id,
      document_type: "selfie",
      document_url: path,
      document_number: "selfie",
      verification_status: "pending",
    });

    setSelfieUploading(false);
    if (dbErr) {
      toast.error("Failed to save document: " + dbErr.message);
      return;
    }
    setSelfieFileName(file.name);
    toast.success("Selfie uploaded successfully");
  };

  if (loading || !user) {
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
      <div className="mx-auto max-w-2xl px-6 py-10">
        <Link
          to="/dashboard"
          className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to dashboard
        </Link>

        <div className="mb-8 flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl"
            style={{ background: "var(--gradient-primary)" }}
          >
            <User className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Loan Account Settings</h1>
            <p className="text-sm text-muted-foreground">
              Manage your loan account and personal information.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSave}
          className="space-y-6 rounded-3xl border border-border bg-card/80 p-8 backdrop-blur-xl"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <div className="flex items-center gap-5">
            <div
              className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border border-border bg-muted"
              style={{ background: avatarUrl ? undefined : "var(--gradient-primary)" }}
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="Your avatar" className="h-full w-full object-cover" />
              ) : (
                <User className="h-8 w-8 text-primary-foreground" />
              )}
            </div>
            <div className="flex-1">
              <Label className="mb-2 block">Profile photo for loan account</Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarUpload}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || fetching || !avatarsBucketAvailable}
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {avatarUrl ? "Change photo" : "Upload photo"}
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">PNG or JPG, up to 5MB.</p>
              {!avatarsBucketAvailable && (
                <p className="mt-2 text-xs text-amber-300">
                  Upload disabled because the storage bucket 'avatars' is missing. Run the Supabase
                  migrations or create the bucket in your project.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="displayName">Display name</Label>
            <Input
              id="displayName"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Jane Doe"
              disabled={fetching}
              required
            />
            <p className="text-xs text-muted-foreground">
              Shown on your loan dashboard and to people you transact with.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fullName">Full name</Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jane Doe"
                disabled={fetching}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone number</Label>
              <Input
                id="phoneNumber"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="07XXXXXXXX"
                disabled={fetching}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="address">Residential address</Label>
            <Input
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="123 Main Street, Nairobi"
              disabled={fetching}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="employmentStatus">Employment status</Label>
              <select
                id="employmentStatus"
                value={employmentStatus}
                onChange={(e) => setEmploymentStatus(e.target.value)}
                className="mt-2 w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-white placeholder:text-muted-foreground focus:border-primary focus:outline-none"
                disabled={fetching}
              >
                <option value="">Select status</option>
                <option value="employed">Employed</option>
                <option value="self-employed">Self-employed</option>
                <option value="unemployed">Unemployed</option>
                <option value="student">Student</option>
                <option value="retired">Retired</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="monthlyIncome">Monthly income</Label>
              <Input
                id="monthlyIncome"
                type="number"
                value={monthlyIncome}
                onChange={(e) => setMonthlyIncome(e.target.value)}
                placeholder="KES 40,000"
                disabled={fetching}
              />
            </div>
          </div>

          {employmentStatus === "employed" && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="employerName">Employer name</Label>
                <Input
                  id="employerName"
                  value={employerName}
                  onChange={(e) => setEmployerName(e.target.value)}
                  placeholder="ACME Enterprises"
                  disabled={fetching}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="jobTitle">Job title</Label>
                <Input
                  id="jobTitle"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="Software Engineer"
                  disabled={fetching}
                />
              </div>
            </div>
          )}

          {employmentStatus === "employed" && (
            <div className="space-y-2">
              <Label htmlFor="yearsEmployed">Years employed</Label>
              <Input
                id="yearsEmployed"
                type="number"
                value={yearsEmployed}
                onChange={(e) => setYearsEmployed(e.target.value)}
                placeholder="3"
                disabled={fetching}
              />
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="emergencyContactName">Emergency contact</Label>
              <Input
                id="emergencyContactName"
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                placeholder="John Doe"
                disabled={fetching}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="emergencyContactPhone">Emergency contact phone</Label>
              <Input
                id="emergencyContactPhone"
                type="tel"
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(e.target.value)}
                placeholder="07XXXXXXXX"
                disabled={fetching}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="mpesaPhone">Preferred M-Pesa phone</Label>
            <Input
              id="mpesaPhone"
              type="tel"
              value={mpesaPhone}
              onChange={(e) => setMpesaPhone(e.target.value)}
              placeholder="2547XXXXXXXX"
              disabled={fetching}
            />
            <p className="text-xs text-muted-foreground">
              This number will be offered as the default for your loan payments.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" value={user.email ?? ""} disabled />
            <p className="text-xs text-muted-foreground">
              Email is tied to your loan account and can't be changed here.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="memberSince">Loan member since</Label>
            <Input
              id="memberSince"
              value={
                createdAt
                  ? new Date(createdAt).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })
                  : "—"
              }
              disabled
            />
          </div>

          <Button
            type="submit"
            variant="hero"
            size="lg"
            className="w-full"
            disabled={saving || fetching}
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save changes
          </Button>
        </form>

        <input
          ref={verificationInputRef}
          type="file"
          accept="image/jpeg,image/png,application/pdf"
          className="hidden"
          onChange={handleVerificationUpload}
        />

        <input
          ref={idFrontInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleIdFrontUpload}
        />

        <input
          ref={idBackInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleIdBackUpload}
        />

        <input
          ref={selfieInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleSelfieUpload}
        />

        <div
          className="mt-6 rounded-3xl border border-border bg-card/60 p-6 backdrop-blur-xl"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-foreground mb-2">
              Identity Verification for Loans
            </h2>
            <p className="text-sm text-muted-foreground">
              Upload your national ID (front and back) and a selfie to verify your identity and
              unlock loan services.
            </p>
            <div className="mt-4 flex items-center gap-2">
              <span className="text-sm font-medium">Status:</span>
              <span
                className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                  verificationStatus === "verified"
                    ? "bg-emerald-500/15 text-emerald-100"
                    : verificationStatus === "pending"
                      ? "bg-yellow-500/15 text-yellow-100"
                      : "bg-slate-500/15 text-slate-100"
                }`}
              >
                {verificationStatus === "verified"
                  ? "Verified"
                  : verificationStatus === "pending"
                    ? "Under Review"
                    : "Not Verified"}
              </span>
            </div>
          </div>

          <div className="space-y-6">
            {/* ID Front */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">National ID - Front</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Clear photo of the front of your national ID card
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                    idFrontFileName
                      ? "bg-emerald-500/15 text-emerald-100"
                      : "bg-slate-500/15 text-slate-100"
                  }`}
                >
                  {idFrontFileName ? "Uploaded" : "Required"}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => idFrontInputRef.current?.click()}
                  disabled={idFrontUploading}
                >
                  {idFrontUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Upload"}
                </Button>
              </div>
            </div>

            {/* ID Back */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">National ID - Back</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Clear photo of the back of your national ID card
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                    idBackFileName
                      ? "bg-emerald-500/15 text-emerald-100"
                      : "bg-slate-500/15 text-slate-100"
                  }`}
                >
                  {idBackFileName ? "Uploaded" : "Required"}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => idBackInputRef.current?.click()}
                  disabled={idBackUploading}
                >
                  {idBackUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Upload"}
                </Button>
              </div>
            </div>

            {/* Selfie */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">Selfie Verification</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Clear selfie photo holding your ID card
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                    selfieFileName
                      ? "bg-emerald-500/15 text-emerald-100"
                      : "bg-slate-500/15 text-slate-100"
                  }`}
                >
                  {selfieFileName ? "Uploaded" : "Required"}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => selfieInputRef.current?.click()}
                  disabled={selfieUploading}
                >
                  {selfieUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Upload"}
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-3xl border border-border bg-muted/40 p-5">
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground mb-3">
              Upload Status
            </p>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>ID Front:</span>
                <span className={idFrontFileName ? "text-emerald-400" : "text-muted-foreground"}>
                  {idFrontFileName || "Not uploaded"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>ID Back:</span>
                <span className={idBackFileName ? "text-emerald-400" : "text-muted-foreground"}>
                  {idBackFileName || "Not uploaded"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Selfie:</span>
                <span className={selfieFileName ? "text-emerald-400" : "text-muted-foreground"}>
                  {selfieFileName || "Not uploaded"}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div
          className="mt-6 rounded-3xl border border-border bg-card/60 p-6 backdrop-blur-xl"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Loan account overview
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">Loan account handle</p>
              <p className="mt-1 text-base font-semibold text-foreground">
                @
                {(savedDisplayName || user.email?.split("@")[0] || "you")
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "")}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Display name</p>
              <p className="mt-1 text-base font-semibold text-foreground">
                {savedDisplayName || "—"}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs text-muted-foreground">Last updated</p>
              <p className="mt-1 text-base font-semibold text-foreground">
                {updatedAt
                  ? new Date(updatedAt).toLocaleString(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })
                  : "Never"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
