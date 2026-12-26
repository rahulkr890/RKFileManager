import { useEffect, useState } from "react";
import { hasInstallerTermsAcceptance } from "../services/storageApi";

const TERMS_STORAGE_KEY = "rk-filestorage-terms-accepted-version";
const TERMS_VERSION = "1";

export function useTermsAcceptance() {
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(
    () => window.localStorage.getItem(TERMS_STORAGE_KEY) === TERMS_VERSION,
  );
  const [isCheckingInstallerAcceptance, setIsCheckingInstallerAcceptance] =
    useState(() => !hasAcceptedTerms);
  const [acceptanceError, setAcceptanceError] = useState("");

  useEffect(() => {
    if (hasAcceptedTerms) {
      setIsCheckingInstallerAcceptance(false);
      return;
    }

    let cancelled = false;
    hasInstallerTermsAcceptance()
      .then((accepted) => {
        if (cancelled) return;
        setHasAcceptedTerms(accepted);
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setAcceptanceError(
          reason instanceof Error ? reason.message : String(reason),
        );
      })
      .finally(() => {
        if (!cancelled) setIsCheckingInstallerAcceptance(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hasAcceptedTerms]);

  function acceptTerms() {
    try {
      window.localStorage.setItem(TERMS_STORAGE_KEY, TERMS_VERSION);
      setHasAcceptedTerms(true);
      setAcceptanceError("");
      return true;
    } catch (reason) {
      setAcceptanceError(
        reason instanceof Error ? reason.message : String(reason),
      );
      return false;
    }
  }

  return {
    hasAcceptedTerms,
    isCheckingInstallerAcceptance,
    acceptanceError,
    acceptTerms,
  };
}
