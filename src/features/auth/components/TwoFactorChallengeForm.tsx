import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type { AuthUser } from "@/types/user";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/utils/cn";
import { useTranslation } from "@/i18n/useTranslation";
import { useSubmitError } from "@/hooks/useSubmitError";

interface TwoFactorChallengeFormProps {
  challengeToken: string;
  remember: boolean;
  onSuccess: (user: AuthUser) => void;
  onBack: () => void;
}

const TOTP_LENGTH = 6;

interface TotpInputProps {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onComplete: (value: string) => void;
}

const TotpInput = ({
  value,
  disabled,
  onChange,
  onComplete,
}: TotpInputProps) => {
  const { t } = useTranslation("auth");
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: TOTP_LENGTH }, (_, i) => value[i] ?? "");

  // The boxes are disabled while a code is being verified, which drops browser
  // focus onto <body>. When they re-enable (e.g. after a wrong code), put the
  // cursor back on the first empty box so the user can retype immediately.
  const wasDisabled = useRef(false);
  useEffect(() => {
    if (wasDisabled.current && !disabled) {
      inputRefs.current[Math.min(value.length, TOTP_LENGTH - 1)]?.focus();
    }
    wasDisabled.current = disabled;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to the disabled flip
  }, [disabled]);

  const commit = (nextDigits: string[]) => {
    const joined = nextDigits.join("");
    onChange(joined);
    if (joined.length === TOTP_LENGTH) onComplete(joined);
  };

  const handleChange = (index: number, raw: string) => {
    const digit = raw.replace(/\D/g, "").slice(-1);
    const next = digits.slice();
    next[index] = digit;
    commit(next);
    if (digit && index < TOTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, TOTP_LENGTH);
    if (!pasted) return;
    e.preventDefault();
    const next = Array.from({ length: TOTP_LENGTH }, (_, i) => pasted[i] ?? "");
    commit(next);
    inputRefs.current[Math.min(pasted.length, TOTP_LENGTH - 1)]?.focus();
  };

  return (
    <div className="flex justify-center gap-2" onPaste={handlePaste}>
      {digits.map((digit, i) => (
        <input
          autoComplete={i === 0 ? "one-time-code" : "off"}
          key={i}
          autoFocus={i === 0}
          className={cn(
            "h-12 w-10 rounded-10 border border-neutral-200 bg-white text-center text-lg font-semibold text-neutral-900 outline-none transition-all",
            "focus:border-brand-600 focus:shadow-focus disabled:opacity-60"
          )}
          aria-label={t("twoFactor.digit", { n: i + 1, total: TOTP_LENGTH })}
          disabled={disabled}
          inputMode="numeric"
          maxLength={1}
          ref={(el) => {
            inputRefs.current[i] = el;
          }}
          value={digit}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
        />
      ))}
    </div>
  );
};

export const TwoFactorChallengeForm = ({
  challengeToken,
  remember,
  onSuccess,
  onBack,
}: TwoFactorChallengeFormProps) => {
  const { completeTwoFactorChallenge } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation("auth");
  const [mode, setMode] = useState<"totp" | "backup">("totp");
  const [code, setCode] = useState("");
  const submitError = useSubmitError();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const verify = async (submittedCode: string) => {
    submitError.clear();
    setIsSubmitting(true);
    try {
      const user = await completeTwoFactorChallenge(
        challengeToken,
        submittedCode,
        remember
      );
      onSuccess(user);
    } catch (err) {
      submitError.fail(err);
      toast({ title: t("twoFactor.failedToast"), variant: "error" });
      // A rejected authenticator code is useless; leaving it in the boxes made
      // the user clear six digits by hand. (A backup code is kept for editing.)
      if (mode === "totp") setCode("");
    } finally {
      setIsSubmitting(false);
    }
  };

  const switchMode = (next: "totp" | "backup") => {
    setMode(next);
    setCode("");
    submitError.clear();
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void verify(code);
      }}
    >
      <div>
        <p className="mb-1 text-center text-sm font-medium text-neutral-700">
          {t("twoFactor.title")}
        </p>
        <p className="mb-4 text-center text-sm text-neutral-500">
          {mode === "totp"
            ? t("twoFactor.totpPrompt")
            : t("twoFactor.backupPrompt")}
        </p>

        {mode === "totp" ? (
          <TotpInput
            disabled={isSubmitting}
            value={code}
            onChange={setCode}
            onComplete={() => {}}
          />
        ) : (
          <div>
            <label className="mb-1 block text-sm font-medium text-neutral-700">
              {t("twoFactor.backupCodeLabel")}
            </label>
            <input
              autoComplete="off"
              autoFocus
              className="h-11 w-full rounded-12 border border-neutral-200 bg-white px-4 text-center font-mono text-lg uppercase tracking-widest text-neutral-900 outline-none transition-all placeholder:normal-case placeholder:tracking-normal placeholder:text-neutral-400 focus:border-brand-600 focus:shadow-focus"
              disabled={isSubmitting}
              placeholder="XXXXX-XXXXX"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
        )}

        {submitError.message && (
          <p className="mt-2 text-center text-xs text-red-600" role="alert">
            {submitError.message}
          </p>
        )}

        <button
          className="mt-3 block w-full rounded-8 py-1 text-center text-xs font-medium text-neutral-500 transition-colors hover:text-neutral-700 focus-visible:shadow-focus focus-visible:outline-none"
          type="button"
          onClick={() => switchMode(mode === "totp" ? "backup" : "totp")}
        >
          {mode === "totp" ? t("twoFactor.useBackup") : t("twoFactor.useApp")}
        </button>
      </div>

      <Button
        className="w-full rounded-12"
        disabled={!code}
        isLoading={isSubmitting}
        size="lg"
        type="submit"
      >
        {t("twoFactor.verify")}
      </Button>
      <button
        className="w-full rounded-8 py-1 text-center text-sm text-neutral-500 hover:text-neutral-700 focus-visible:shadow-focus focus-visible:outline-none"
        type="button"
        onClick={onBack}
      >
        {t("twoFactor.backToSignIn")}
      </button>
    </form>
  );
};
