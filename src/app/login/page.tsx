import { LegalLinks } from "@/components/legal/public-page";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#F5F7FA] px-5 py-8 sm:py-12">
      <div className="w-full max-w-md">
        <header className="mb-8 text-center">
          <p className="text-2xl font-bold tracking-tight text-[#10263E]">RepPilot <span className="text-[#087f5b]">AI</span></p>
          <p className="mt-2 text-sm text-[#66758B]">Your healthcare field sales workspace</p>
        </header>
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight text-[#10263E]">Welcome back</h1>
          <p className="mb-6 mt-2 text-sm text-[#66758B]">Sign in to manage your territory.</p>
          <LoginForm />
        </section>
        <footer className="mt-6 flex justify-center text-sm"><LegalLinks /></footer>
      </div>
    </main>
  );
}
