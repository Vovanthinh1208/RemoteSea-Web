import { useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  SectionHead,
  EMPHASIS_STYLE,
} from "@/features/talent/components/profile-form/SectionHead";
import {
  SELECT_INPUT_CLASS,
  TEXT_INPUT_CLASS,
} from "@/components/shared/input-styles";
import {
  useMyAccount,
  useUpdateMyAccount,
  useUpdateMyName,
} from "@/features/users/users.queries";
import { useSyncedState } from "@/hooks/useSyncedState";
import { useToastMutation } from "@/hooks/useToastMutation";
import { useToast } from "@/components/ui/toast";
import { useTranslation } from "@/i18n/useTranslation";
import { uploadViaPresign, validateFile } from "@/services/uploads.api";
import { reportError } from "@/services/monitoring";

const LANGUAGES = ["English", "Tiếng Việt"] as const;
const REGIONS = ["Vietnam", "Singapore", "Australia"] as const;
const REGION_LABEL_KEYS = {
  Vietnam: "settings.acct.regionVietnam",
  Singapore: "settings.acct.regionSingapore",
  Australia: "settings.acct.regionAustralia",
} as const;
const CURRENCIES = ["USD ($)", "VND (₫)", "SGD (S$)"] as const;
const AVATAR_ACCEPT = "image/jpeg,image/png,image/webp";

// Same rule as the API's updateUserSchema (PB13): 2–100 characters, no < or >.
const nameErrorKey = (value: string): string | null => {
  const trimmed = value.trim();
  if (trimmed.length < 2 || trimmed.length > 100)
    return "settings.account.nameLength";
  if (/[<>]/.test(trimmed)) return "settings.account.nameChars";
  return null;
};

export const AccountSection = () => {
  const { user } = useAuth();
  const runWithToast = useToastMutation();
  const { toast } = useToast();
  const { data: account } = useMyAccount();
  const updateAccountMutation = useUpdateMyAccount();
  const updateNameMutation = useUpdateMyName();
  const { t, setLocale } = useTranslation();

  const [name, setName] = useSyncedState(user?.name ?? "");
  const [phone, setPhone] = useSyncedState(account?.phone ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const avatarInput = useRef<HTMLInputElement>(null);

  const saveName = () => {
    if (name === (user?.name ?? "")) {
      setNameError(null);
      return;
    }
    const invalid = nameErrorKey(name);
    setNameError(invalid ? t(invalid) : null);
    if (invalid) return;
    void runWithToast(() => updateNameMutation.mutateAsync(name.trim()), {
      success:
        t("settings.account.nameUpdated") || "Tên hiển thị đã được cập nhật",
      error: t("settings.account.nameUpdateError") || "Không thể cập nhật tên",
    });
  };

  const savePhone = () => {
    // The placeholder shows "+84 90 123 4567"; the API wants E.164, so strip the
    // separators people type and reject anything that still isn't +<country><digits>.
    const normalized = phone.replace(/[\s().-]/g, "");
    if (normalized === (account?.phone ?? "")) return;
    if (normalized !== "" && !/^\+[1-9]\d{1,14}$/.test(normalized)) {
      toast({ title: t("settings.account.phoneInvalid"), variant: "error" });
      return;
    }
    void runWithToast(
      () => updateAccountMutation.mutateAsync({ phone: normalized }),
      {
        error: t("settings.account.phoneUpdateError"),
      }
    );
  };

  // PB14 AC3: avatar for any role, validated (JPG/PNG/WEBP, ≤ 5 MB) before
  // anything is sent; the presign endpoint enforces the same allowlist.
  const onAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const invalid = validateFile(file, "avatar");
    if (invalid) {
      setAvatarError(t(invalid.key, invalid.params));
      return;
    }
    setAvatarError(null);
    setUploading(true);
    try {
      const url = await uploadViaPresign(file, "avatar");
      await runWithToast(
        () => updateAccountMutation.mutateAsync({ image: url }),
        {
          success: t("settings.account.photoUpdated"),
          error: t("settings.account.photoUpdateError"),
        }
      );
    } catch (err) {
      reportError(err);
      setAvatarError(t("settings.account.photoUpdateError"));
    } finally {
      setUploading(false);
    }
  };

  const saveField = (
    field: "language" | "region" | "currencyDisplay",
    value: string
  ) => {
    if (field === "language") {
      setLocale(value === "Tiếng Việt" ? "vi" : "en");
    }
    return runWithToast(
      () => updateAccountMutation.mutateAsync({ [field]: value }),
      {
        error: t("settings.account.settingUpdateError"),
      }
    );
  };

  return (
    <section
      className="scroll-mt-6 rounded-20 border border-neutral-100 bg-white p-7"
      id="account"
    >
      <SectionHead
        eyebrow={t("settings.account.eyebrow")}
        help={t("settings.account.help")}
        title={
          <>
            {t("settings.account.title")}{" "}
            <em
              className="font-serif italic text-brand-700"
              style={EMPHASIS_STYLE}
            >
              .
            </em>
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-4 sm:col-span-2">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-600 text-[18px] font-bold text-white">
            {account?.image ? (
              <img
                alt=""
                className="h-full w-full object-cover"
                src={account.image}
              />
            ) : (
              (user?.name ?? "?").trim().charAt(0).toUpperCase() || "?"
            )}
          </div>
          <div className="space-y-1">
            <input
              ref={avatarInput}
              accept={AVATAR_ACCEPT}
              aria-label={t("settings.account.photoLabel")}
              className="sr-only"
              type="file"
              onChange={(e) => void onAvatarChange(e)}
            />
            <button
              className="rounded-8 border border-neutral-200 px-3 py-1.5 text-[13px] font-medium text-neutral-800 hover:bg-neutral-50 disabled:opacity-60"
              disabled={uploading}
              type="button"
              onClick={() => avatarInput.current?.click()}
            >
              {uploading
                ? t("settings.account.photoUploading")
                : t("settings.account.photoChange")}
            </button>
            <p className="text-[12px] text-neutral-500">
              {t("settings.account.photoHelp")}
            </p>
            {avatarError && (
              <p className="text-[12.5px] text-red-600" role="alert">
                {avatarError}
              </p>
            )}
          </div>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <label className="block text-[12.5px] font-medium text-neutral-700">
            {t("settings.account.nameLabel") || "Họ và tên"}
          </label>
          <input
            aria-describedby={nameError ? "account-name-error" : undefined}
            aria-invalid={nameError ? true : undefined}
            aria-label={t("settings.account.nameLabel") || "Họ và tên"}
            className={TEXT_INPUT_CLASS}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={saveName}
          />
          {nameError && (
            <p
              className="text-[12.5px] text-red-600"
              id="account-name-error"
              role="alert"
            >
              {nameError}
            </p>
          )}
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <label className="block text-[12.5px] font-medium text-neutral-700">
            {t("settings.account.emailLabel")}{" "}
            <span className="font-normal text-neutral-400">
              {t("settings.account.emailHelp")}
            </span>
          </label>
          <div className="flex items-center gap-2">
            <input
              aria-label={t("settings.account.emailLabel")}
              className={TEXT_INPUT_CLASS}
              readOnly
              value={user?.email ?? ""}
            />
            {account?.emailVerified && (
              <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full border border-brand-200 bg-brand-50 px-2 py-1 text-[11px] font-medium text-brand-700">
                <ShieldCheck size={10} /> {t("settings.account.verified")}
              </span>
            )}
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="block text-[12.5px] font-medium text-neutral-700">
            {t("settings.account.phoneLabel")}{" "}
            <span className="font-normal text-neutral-400">
              {t("settings.account.phoneHelp")}
            </span>
          </label>
          <input
            aria-label={t("settings.account.phoneLabel")}
            autoComplete="tel"
            className={TEXT_INPUT_CLASS}
            inputMode="tel"
            placeholder={t("settings.acct.phonePlaceholder")}
            value={phone}
            onBlur={savePhone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div className="grid gap-4 sm:col-span-2 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="block text-[12.5px] font-medium text-neutral-700">
              {t("settings.account.languageLabel")}
            </label>
            <select
              aria-label={t("settings.account.languageLabel")}
              className={SELECT_INPUT_CLASS}
              value={account?.language ?? "English"}
              onChange={(e) => saveField("language", e.target.value)}
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-[12.5px] font-medium text-neutral-700">
              {t("settings.account.regionLabel")}
            </label>
            <select
              aria-label={t("settings.account.regionLabel")}
              className={SELECT_INPUT_CLASS}
              value={account?.region ?? "Vietnam"}
              onChange={(e) => saveField("region", e.target.value)}
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {t(REGION_LABEL_KEYS[r])}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-[12.5px] font-medium text-neutral-700">
              {t("settings.account.currencyLabel")}
            </label>
            <select
              aria-label={t("settings.account.currencyLabel")}
              className={SELECT_INPUT_CLASS}
              value={account?.currencyDisplay ?? "USD ($)"}
              onChange={(e) => saveField("currencyDisplay", e.target.value)}
            >
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex justify-end sm:col-span-2">
          <button
            className="rounded-8 bg-brand-600 px-4 py-2 text-[13px] font-medium text-white hover:bg-brand-700 focus-visible:shadow-focus focus-visible:outline-none"
            type="button"
            onClick={() => {
              saveName();
              savePhone();
            }}
          >
            {t("settings.account.updateInfo") || "Cập nhật thông tin"}
          </button>
        </div>
      </div>
    </section>
  );
};
