import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { ROUTES } from "@/constants/routes";
import { useTranslation } from "@/i18n/useTranslation";
import { useQueryClient } from "@tanstack/react-query";
import { employerKeys, jobKeys } from "@/core/query/query-keys";
import { confirmSession } from "@/features/billing/billing.service";

export const PostJobSuccessPage = () => {
  const { t } = useTranslation("postjob");
  useDocumentTitle(t("success.docTitle"));
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session_id");
  const queryClient = useQueryClient();
  const [isVerifying, setIsVerifying] = useState(Boolean(sessionId));
  // Outcome of POST /billing/confirm-session: the job's real status (ACTIVE when
  // a verified company is auto-approved, PB44; PENDING_REVIEW otherwise), or
  // "unconfirmed" when the payment could not be confirmed (yet).
  const [outcome, setOutcome] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;

    const runConfirm = async () => {
      try {
        const result = await confirmSession(sessionId);
        if (active) {
          setOutcome(result.status);
          void queryClient.invalidateQueries({
            queryKey: employerKeys.dashboard(),
          });
          void queryClient.invalidateQueries({
            queryKey: employerKeys.jobs(),
          });
          void queryClient.invalidateQueries({
            queryKey: jobKeys.lists(),
          });
        }
      } catch (err) {
        console.warn("Session confirmation info:", err);
        if (active) setOutcome("unconfirmed");
      } finally {
        if (active) {
          setIsVerifying(false);
        }
      }
    };

    void runConfirm();
    return () => {
      active = false;
    };
  }, [sessionId, queryClient]);

  const isLive = outcome === "ACTIVE";
  const isUnconfirmed = outcome === "unconfirmed";
  const title = isLive
    ? t("success.liveTitle")
    : isUnconfirmed
      ? t("success.unconfirmedTitle")
      : t("success.title");
  const desc = isLive
    ? t("success.liveDesc")
    : isUnconfirmed
      ? t("success.unconfirmedDesc")
      : t("success.desc");

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      {isVerifying ? (
        <Loader2 className="h-14 w-14 animate-spin text-brand-600" />
      ) : isUnconfirmed ? (
        <Clock className="h-14 w-14 text-amber-600" />
      ) : (
        <CheckCircle2 className="h-14 w-14 text-brand-600" />
      )}
      <h1 className="mt-6 text-[24px] font-semibold text-neutral-900">
        {title}
      </h1>
      <p className="mt-3 text-neutral-600">{desc}</p>
      <Link className="mt-8" to={ROUTES.employerDashboard}>
        <Button size="lg" variant="primary">
          {t("success.goDashboard")}
        </Button>
      </Link>
    </div>
  );
};
