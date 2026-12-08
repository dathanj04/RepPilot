"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { loginFormAction } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const demoLogin = process.env.NEXT_PUBLIC_DEMO_LOGIN === "true";

const DEMOS = [
  ["Alex Davis", "Representative", "alex.davis@example-health.test"],
  ["Jordan Lee", "Manager", "jordan.lee@example-health.test"],
  ["Priya Shah", "Org admin", "priya.shah@example-health.test"],
  ["Casey Nguyen", "Compliance", "casey.nguyen@example-health.test"],
  ["Avery Cole", "Platform admin", "avery.cole@reppilot.demo"],
];

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginFormAction, null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} className="h-12" required />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2"><Label htmlFor="password">Password</Label><Link href="/password-reset" className="text-sm font-medium text-[#087f5b] underline underline-offset-4">Forgot password?</Link></div>
        <Input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="h-12" required />
      </div>
      <button type="button" className="text-sm font-medium text-[#087f5b]" aria-pressed={showPassword} onClick={() => setShowPassword(v => !v)}>{showPassword ? "Hide" : "Show"} password</button>
      {state?.error ? <p className="text-sm text-[#D94B4B]">{state.error}</p> : null}
      <Button type="submit" className="h-12 w-full bg-[#19B78A] text-[#06281f] hover:bg-[#15a37b]" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
      {demoLogin ? <div className="space-y-2 pt-2">
        <p className="text-xs font-medium text-[#66758B]">Fictional demo accounts. Type the password from your local seed setting. It is not shown here.</p>
        <div className="grid gap-2">
          {DEMOS.map(([name, role, address]) => (
            <button
              key={address}
              type="button"
              className="rounded-xl border border-slate-200 px-3 py-2 text-left text-sm hover:bg-[#F5F7FA]"
              onClick={() => setEmail(address)}
            >
              <span className="font-medium">{name}</span>
              <span className="ml-2 text-[#66758B]">{role}</span>
            </button>
          ))}
        </div>
      </div> : null}
      <p className="text-sm text-[#66758B]">
        New organization? <Link className="font-medium text-[#10263E] underline" href="/signup">Create one</Link>
      </p>
    </form>
  );
}
