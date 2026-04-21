"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database.types";

type RegisterErrors = {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
};

function validate(fullName: string, email: string, password: string, confirmPassword: string) {
  const errors: RegisterErrors = {};

  if (fullName.trim().length < 2) {
    errors.fullName = "Full name must be at least 2 characters.";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }

  if (confirmPassword !== password) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validate(fullName, email, password, confirmPassword);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({ email, password });

    if (error || !data.user) {
      if (error?.message.toLowerCase().includes("already registered")) {
        setErrors({ email: "An account with this email already exists." });
      } else {
        toast.error(error?.message ?? "Could not create account");
      }

      setSubmitting(false);
      return;
    }

    const profilePayload = {
      id: data.user.id,
      full_name: fullName.trim(),
      email,
      role: "employee",
    } satisfies Database["public"]["Tables"]["profiles"]["Insert"];

    const { error: profileError } = await supabase.from("profiles").insert(profilePayload as never);

    if (profileError) {
      toast.error(profileError.message);
      setSubmitting(false);
      return;
    }

    toast.success("Account created! You can now log in.");
    router.replace("/login");
  };

  const renderError = (key: keyof RegisterErrors) =>
    errors[key] ? <p className="mt-2 text-sm text-red-600">{errors[key]}</p> : null;

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-soft">
        <h1 className="text-3xl font-semibold text-slate-900">Create account</h1>
        <p className="mt-2 text-sm text-slate-500">Employee registration only. Admins are added manually.</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="fullName" className="text-sm font-medium text-slate-700">
              Full Name
            </label>
            <input
              id="fullName"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-indigo-500"
            />
            {renderError("fullName")}
          </div>

          <div>
            <label htmlFor="email" className="text-sm font-medium text-slate-700">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-indigo-500"
            />
            {renderError("email")}
          </div>

          <div>
            <label htmlFor="password" className="text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-indigo-500"
            />
            {renderError("password")}
          </div>

          <div>
            <label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">
              Confirm Password
            </label>
            <input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-indigo-500"
            />
            {renderError("confirmPassword")}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] w-full rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:bg-slate-300"
          >
            {submitting ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-indigo-600">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
