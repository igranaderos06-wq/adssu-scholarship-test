import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BadgeCheck, ClipboardList, Search, ShieldCheck, Sparkles, UserRoundPen } from "lucide-react";
import { useEffect, useState } from "react";

import heroImage from "@/assets/hero-students.jpg";
import { BrandMark, PrototypeNote } from "@/components/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ADSSU Scholarship Match — Find scholarships you qualify for" },
      {
        name: "description",
        content:
          "Fill in your profile once and instantly see which ADSSU scholarships you're eligible for, then apply and track your status online.",
      },
      { property: "og:title", content: "ADSSU Scholarship Match — Find scholarships you qualify for" },
      {
        property: "og:description",
        content: "Instant scholarship eligibility matching and online applications for ADSSU students.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const STEPS = [
  {
    icon: UserRoundPen,
    title: "Build your profile",
    body: "Add your GWA, year level, course, family income, and any special categories. It takes about two minutes.",
  },
  {
    icon: Search,
    title: "See your matches",
    body: "Every scholarship is checked against your profile. You'll see exactly which rules you meet and which you miss.",
  },
  {
    icon: ClipboardList,
    title: "Apply & track",
    body: "Upload your documents, submit online, and follow your application from submission to approval.",
  },
];

function useHasSession() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);
  return signedIn;
}

function Landing() {
  const signedIn = useHasSession();

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <section className="relative overflow-hidden bg-hero text-primary-foreground">
        <div className="pattern-dots absolute inset-0" aria-hidden />
        <header className="relative mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
          <BrandMark light />
          <div className="flex items-center gap-2">
            {signedIn ? (
              <Button asChild variant="gold" size="sm">
                <Link to="/dashboard">My dashboard</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="hero-outline" size="sm" className="hidden sm:inline-flex">
                  <Link to="/auth" search={{ mode: "login" }}>Log in</Link>
                </Button>
                <Button asChild variant="gold" size="sm">
                  <Link to="/auth" search={{ mode: "signup" }}>Sign up</Link>
                </Button>
              </>
            )}
          </div>
        </header>

        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-6 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-24 lg:pt-12">
          <div className="animate-rise">
            <Badge variant="gold" className="mb-5">
              <Sparkles /> For ADSSU students
            </Badge>
            <h1 className="text-4xl font-semibold leading-[1.05] sm:text-5xl lg:text-6xl">
              Find scholarships you <span className="text-gold">qualify for</span>
            </h1>
            <p className="mt-5 max-w-xl text-base text-primary-foreground/80 sm:text-lg">
              Stop guessing. Fill in your profile once and instantly see which scholarships you're eligible for —
              and exactly what's missing for the ones you're not.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {signedIn ? (
                <Button asChild variant="gold" size="lg">
                  <Link to="/scholarships">
                    See my matches <ArrowRight />
                  </Link>
                </Button>
              ) : (
                <>
                  <Button asChild variant="gold" size="lg">
                    <Link to="/auth" search={{ mode: "signup" }}>
                      Create a free account <ArrowRight />
                    </Link>
                  </Button>
                  <Button asChild variant="hero-outline" size="lg">
                    <Link to="/auth" search={{ mode: "login" }}>I already have an account</Link>
                  </Button>
                </>
              )}
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-primary-foreground/75">
              <span className="flex items-center gap-2"><BadgeCheck className="size-4 text-gold" /> 6 sample scholarships</span>
              <span className="flex items-center gap-2"><ShieldCheck className="size-4 text-gold" /> Your data stays private</span>
            </div>
          </div>

          <div className="relative animate-rise [animation-delay:150ms]">
            <div className="overflow-hidden rounded-3xl shadow-elevated ring-1 ring-primary-foreground/15">
              <img
                src={heroImage}
                alt="ADSSU students walking together on campus"
                width={1280}
                height={1024}
                className="aspect-[5/4] w-full object-cover"
              />
            </div>
            <div className="card-surface absolute -bottom-6 left-4 right-4 p-4 text-foreground sm:left-auto sm:right-[-1rem] sm:w-72">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Academic Excellence Grant</p>
                <Badge variant="eligible">Eligible</Badge>
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-muted-foreground">
                <li className="flex items-center gap-2"><BadgeCheck className="size-3.5 text-success" /> GWA 1.50 meets 1.75</li>
                <li className="flex items-center gap-2"><BadgeCheck className="size-3.5 text-success" /> 3rd year student</li>
                <li className="flex items-center gap-2"><BadgeCheck className="size-3.5 text-success" /> BS Information Technology</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-wider text-primary">How it works</p>
          <h2 className="mt-2 text-3xl font-semibold text-primary-deep sm:text-4xl">Three steps to your scholarship</h2>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <div key={step.title} className="card-surface relative p-6">
              <span className="absolute right-5 top-4 font-display text-5xl font-semibold text-primary-soft">{i + 1}</span>
              <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
                <step.icon className="size-5" />
              </span>
              <h3 className="mt-5 text-xl font-semibold text-primary-deep">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 grid gap-4 rounded-3xl bg-primary-soft p-6 sm:grid-cols-3 sm:p-8">
          <StatusExample label="Eligible" variant="eligible" text="You meet every rule. Apply now." />
          <StatusExample label="Almost eligible" variant="almost" text="Just one rule missed — see what it is." />
          <StatusExample label="Not eligible" variant="ineligible" text="Two or more rules missed, with reasons." />
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-6 rounded-3xl bg-hero p-8 text-primary-foreground sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-semibold">Ready to find your match?</h2>
            <p className="mt-1 text-sm text-primary-foreground/75">Sign up with your student ID and ADSSU email.</p>
          </div>
          <Button asChild variant="gold" size="lg">
            <Link to="/auth" search={{ mode: signedIn ? "login" : "signup" }}>
              Get started <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-sm font-medium text-primary-deep">ADSSU Scholarship Match</p>
          <PrototypeNote />
        </div>
      </footer>
    </div>
  );
}

function StatusExample({ label, variant, text }: { label: string; variant: "eligible" | "almost" | "ineligible"; text: string }) {
  return (
    <div className="rounded-2xl bg-card p-4 shadow-card">
      <Badge variant={variant}>{label}</Badge>
      <p className="mt-2 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}
