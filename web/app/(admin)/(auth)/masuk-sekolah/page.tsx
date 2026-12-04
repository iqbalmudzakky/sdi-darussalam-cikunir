"use client";

import { useState } from "react";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/form/button";
import { Input } from "@/components/ui/form/input";
import { Label } from "@/components/ui/form/label";
import {
  AuthCard,
  AuthLoading,
  PasswordInput,
  authInputClassName,
} from "@/components/admin/auth/AuthCard";
import { useToast } from "@/hooks/shared/useToast";
import { login } from "@/lib/api/account/auth";

export default function LoginPage() {
  const toast = useToast();
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsLoading(true);

    try {
      await login(identity, password);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gagal masuk.";
      setIsLoading(false);
      toast.error(message);
      return;
    }

    window.location.replace("/dashboard");
  }

  if (isLoading) {
    return (
      <AuthCard>
        <AuthLoading />
      </AuthCard>
    );
  }

  return (
    <AuthCard>
      <form
        onSubmit={handleSubmit}
        className="flex flex-col items-center gap-[18px]"
      >
        <img
          src="/logo.png"
          alt="Logo SD Islam Darussalam Cikunir"
          className="h-14 w-14 rounded-full object-cover"
        />
        <h1 className="text-[22px] font-bold text-gray-900">Masuk</h1>

        <div className="w-full space-y-[18px]">
          <div className="space-y-1.5">
            <Label htmlFor="identity">Email / username</Label>
            <Input
              id="identity"
              required
              autoComplete="username"
              value={identity}
              onChange={(e) => setIdentity(e.target.value)}
              placeholder="email atau username"
              className={authInputClassName}
            />
          </div>

          <div className="space-y-2">
            <PasswordInput
              id="password"
              label="Password"
              value={password}
              placeholder="••••••••"
              isVisible={isVisible}
              onChange={setPassword}
              onToggleVisible={() => setIsVisible((prev) => !prev)}
            />
            <p className="text-right text-[13px] font-semibold text-gray-500">
              Lupa password? Hubungi Kepala Sekolah
            </p>
          </div>

          <Button type="submit" className="h-11 w-full font-semibold">
            <LogIn className="h-4 w-4" />
            Masuk
          </Button>
        </div>
      </form>
    </AuthCard>
  );
}
