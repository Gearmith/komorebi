"use client";

import { useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Fields";
import { safeNextPath } from "@/core/security/access";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!password) return setError("Escribe tu contraseña.");
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (response.ok) {
        router.replace(safeNextPath(params.get("next")));
        router.refresh();
        return;
      }
      setError(response.status === 401 ? "La contraseña no es correcta." : "No se pudo entrar. Inténtalo de nuevo.");
    } catch {
      setError("Parece que no hay conexión. Revísala e inténtalo de nuevo.");
    }
    setSubmitting(false);
  };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <TextField
        label="Contraseña"
        type="password"
        autoComplete="current-password"
        autoFocus
        value={password}
        error={error}
        onChange={(event) => setPassword(event.target.value)}
      />
      <Button type="submit" variant="primary" size="lg" loading={submitting}>
        Abrir Komorebi
      </Button>
    </form>
  );
}
