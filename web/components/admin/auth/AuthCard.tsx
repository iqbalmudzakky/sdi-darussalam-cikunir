import type { ReactNode } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/form/input";
import { Label } from "@/components/ui/form/label";

type AuthCardProps = {
  children: ReactNode;
};

type PasswordInputProps = {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  isVisible: boolean;
  onChange: (value: string) => void;
  onToggleVisible: () => void;
};

const cardClassName =
  "w-full max-w-md rounded-2xl border border-gray-200 bg-white px-6 pt-9 pb-7 shadow-(--admin-card-shadow) sm:px-8";
const inputClassName =
  "h-11 rounded-lg px-3.5 focus-visible:border-brand-500 focus-visible:ring-brand-500/50";

export function AuthCard({ children }: AuthCardProps) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className={cardClassName}>{children}</div>
    </div>
  );
}

export function AuthLoading() {
  return (
    <div className="flex justify-center py-16">
      <Loader2 className="h-10 w-10 animate-spin text-brand-600" />
    </div>
  );
}

export function PasswordInput({
  id,
  label,
  value,
  placeholder,
  isVisible,
  onChange,
  onToggleVisible,
}: PasswordInputProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={isVisible ? "text" : "password"}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`${inputClassName} pr-11`}
        />
        <button
          type="button"
          onClick={onToggleVisible}
          aria-label={isVisible ? "Sembunyikan password" : "Tampilkan password"}
          className="absolute top-1/2 right-3 -translate-y-1/2 text-gray-400 hover:text-gray-600"
        >
          {isVisible ? (
            <EyeOff className="h-5 w-5" />
          ) : (
            <Eye className="h-5 w-5" />
          )}
        </button>
      </div>
    </div>
  );
}

export const authInputClassName = inputClassName;
