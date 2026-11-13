import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, MailCheck, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { BrandMark, PrototypeNote } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";

type Mode = "login" | "signup";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { mode?: Mode | undefined } => ({
    mode: search["mode"] === "signup" ? "signup" : search["mode"] === "login" ? "login" : undefined,
  }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "Log in or sign up — ADSSU Scholarship Match" },
      { name: "description", content: "Sign in with your ADSSU student account to find and apply for scholarships." },
      { property: "og:title", content: "Log in or sign up — ADSSU Scholarship Match" },
      { property: "og:description", content: "Sign in with your ADSSU student account to find and apply for scholarships." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(255),
  password: z.string().min(1, "Enter your password").max(72),
});

export const signupSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Enter your full name")
      .max(120, "Name must be under 120 characters")
      .regex(/^[\p{L} .,'-]+$/u, "Use letters, spaces, and . , ' - only"),
    studentId: z
      .string()
      .trim()
      .regex(/^\d{2,4}-?\d{3,6}$/, "Use your student ID number, e.g. 2023-00123"),
    email: z.string().trim().email("Enter a valid email address").max(255),
    password: z
      .string()
      .min(8, "At least 8 characters")
      .max(72, "At most 72 characters")
      .regex(/[A-Za-z]/, "Include at least one letter")
      .regex(/\d/, "Include at least one number"),
    confirm: z.string(),
    consent: z.literal(true, { errorMap: () => ({ message: "Please agree to the data privacy notice" }) }),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

type Errors = Partial<Record<"email" | "password" | "fullName" | "studentId" | "confirm" | "consent", string>>;

function zodErrors(err: z.ZodError): Errors {
  const out: Errors = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0]) as keyof Errors;
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

function AuthPage() {
  const { mode } = Route.useSearch();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Mode>(mode ?? "login");
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);

  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-hero p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
        <div className="pattern-dots absolute inset-0" aria-hidden />
        <Link to="/" className="relative">
          <BrandMark light />
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-semibold leading-tight">
            One profile. <span className="text-gold">Every scholarship</span> you qualify for.
          </h2>
          <p className="mt-4 text-primary-foreground/75">
            We compare your GWA, year level, course, family income, and special categories against each scholarship's
            rules — and tell you exactly why.
          </p>
        </div>
        <PrototypeNote className="relative text-primary-foreground/60" />
      </aside>

      <main className="flex flex-col px-4 py-6 sm:px-8">
        <div className="flex items-center justify-between lg:justify-end">
          <Link to="/" className="lg:hidden">
            <BrandMark />
          </Link>
          <Button asChild variant="ghost" size="sm">
            <Link to="/">
              <ArrowLeft /> Home
            </Link>
          </Button>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8">
          {confirmEmail ? (
            <div className="card-surface p-8 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-success-soft text-success">
                <MailCheck className="size-7" />
              </span>
              <h1 className="mt-5 text-2xl font-semibold text-primary-deep">Check your email</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                We sent a confirmation link to <span className="font-semibold text-foreground">{confirmEmail}</span>.
                Click it to activate your account, then log in.
              </p>
              <Button
                className="mt-6 w-full"
                onClick={() => {
                  setConfirmEmail(null);
                  setTab("login");
                }}
              >
                Back to log in
              </Button>
            </div>
          ) : (
            <>
              <h1 className="text-3xl font-semibold text-primary-deep">
                {tab === "login" ? "Welcome back" : "Create your account"}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {tab === "login"
                  ? "Log in to see your scholarship matches."
                  : "Sign up with your ADSSU student details."}
              </p>
              <Tabs value={tab} onValueChange={(v) => setTab(v as Mode)} className="mt-6">
                <TabsList className="grid w-full grid-cols-2 rounded-xl">
                  <TabsTrigger value="login" className="rounded-lg">Log in</TabsTrigger>
                  <TabsTrigger value="signup" className="rounded-lg">Sign up</TabsTrigger>
                </TabsList>
                <TabsContent value="login" className="mt-6">
                  <LoginForm onDone={() => navigate({ to: "/dashboard" })} />
                </TabsContent>
                <TabsContent value="signup" className="mt-6">
                  <SignupForm onConfirm={setConfirmEmail} onSignedIn={() => navigate({ to: "/dashboard" })} />
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function FieldError({ msg }: { msg?: string | undefined }) {
  if (!msg) return null;
  return <p className="text-xs font-medium text-destructive">{msg}</p>;
}

function LoginForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = loginSchema.safeParse({ email: fd.get("email"), password: fd.get("password") });
    if (!parsed.success) return setErrors(zodErrors(parsed.error));
    setErrors({});
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    setLoading(false);
    if (error) {
      toast.error(
        error.message.toLowerCase().includes("confirm")
          ? "Please confirm your email first — check your inbox."
          : "Incorrect email or password.",
      );
      return;
    }
    queryClient.removeQueries({ queryKey: ["current-user"] });
    onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="login-email">Email</Label>
        <Input id="login-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" className="h-11 rounded-xl" />
        <FieldError msg={errors.email} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="login-password">Password</Label>
        <Input id="login-password" name="password" type="password" autoComplete="current-password" className="h-11 rounded-xl" />
        <FieldError msg={errors.password} />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={loading}>
        {loading && <Loader2 className="animate-spin" />} Log in
      </Button>
    </form>
  );
}

function SignupForm({ onConfirm, onSignedIn }: { onConfirm: (email: string) => void; onSignedIn: () => void }) {
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  const [consent, setConsent] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = signupSchema.safeParse({
      fullName: fd.get("fullName"),
      studentId: fd.get("studentId"),
      email: fd.get("email"),
      password: fd.get("password"),
      confirm: fd.get("confirm"),
      consent,
    });
    if (!parsed.success) return setErrors(zodErrors(parsed.error));
    setErrors({});
    setLoading(true);
    const v = parsed.data;
    const { data, error } = await supabase.auth.signUp({
      email: v.email,
      password: v.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { full_name: v.fullName, student_id: v.studentId, privacy_consent: true },
      },
    });
    setLoading(false);
    if (error) {
      toast.error(
        error.message.toLowerCase().includes("database")
          ? "This student ID is already registered."
          : error.message,
      );
      return;
    }
    if (data.user && data.user.identities?.length === 0) {
      toast.error("An account with this email already exists. Try logging in.");
      return;
    }
    if (data.session) {
      queryClient.removeQueries({ queryKey: ["current-user"] });
      onSignedIn();
    } else {
      onConfirm(v.email);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="su-name">Full name</Label>
        <Input id="su-name" name="fullName" autoComplete="name" placeholder="Juan Dela Cruz" maxLength={120} className="h-11 rounded-xl" />
        <FieldError msg={errors.fullName} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="su-id">Student ID number</Label>
        <Input id="su-id" name="studentId" placeholder="2023-00123" maxLength={12} inputMode="numeric" className="h-11 rounded-xl" />
        <FieldError msg={errors.studentId} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="su-email">Email</Label>
        <Input id="su-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={255} className="h-11 rounded-xl" />
        <FieldError msg={errors.email} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="su-pass">Password</Label>
          <Input id="su-pass" name="password" type="password" autoComplete="new-password" className="h-11 rounded-xl" />
          <FieldError msg={errors.password} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="su-confirm">Confirm password</Label>
          <Input id="su-confirm" name="confirm" type="password" autoComplete="new-password" className="h-11 rounded-xl" />
          <FieldError msg={errors.confirm} />
        </div>
      </div>
      <div className="rounded-xl border bg-muted/60 p-3">
        <label className="flex items-start gap-3 text-xs leading-relaxed text-muted-foreground">
          <Checkbox checked={consent} onCheckedChange={(c) => setConsent(c === true)} className="mt-0.5" aria-label="Data privacy consent" />
          <span>
            <ShieldCheck className="mr-1 inline size-3.5 text-primary" />
            I consent to ADSSU Scholarship Match collecting and processing my personal information solely for scholarship
            matching and application, in accordance with the <strong className="text-foreground">Data Privacy Act of 2012 (RA 10173)</strong>.
          </span>
        </label>
        <FieldError msg={errors.consent} />
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={loading}>
        {loading && <Loader2 className="animate-spin" />} Create account
      </Button>
    </form>
  );
}
