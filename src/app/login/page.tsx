import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/features/access/LoginForm";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-6">
      <div>
        <h1 className="font-display text-4xl font-medium tracking-tight">Komorebi</h1>
        <p className="mt-2 text-ink-muted">Este lector es privado. Escribe la contraseña para abrirlo.</p>
      </div>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
