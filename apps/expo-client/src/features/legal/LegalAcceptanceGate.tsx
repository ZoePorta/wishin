import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet } from "react-native";
import { Button, Dialog, HelperText, Portal, Text } from "react-native-paper";
import { usePathname, useRouter } from "expo-router";
import { useTranslation } from "react-i18next";
import {
  AcceptLegalTermsUseCase,
  HasAcceptedLegalTermsUseCase,
} from "@wishin/domain";
import { useUser } from "../../contexts/UserContext";
import {
  useAuthRepository,
  useLegalAcceptanceRepository,
  useObservability,
} from "../../contexts/WishlistRepositoryContext";
import { logOutAndReconcile } from "../../utils/logout";
import { isExpectedAuthError } from "../../utils/auth-errors";
import { reportError } from "../../utils/observability";
import { LEGAL_ACCEPTANCE_VERSION } from "./legal-documents";
import { resolveLegalAcceptance } from "./legal-acceptance-flow";
import {
  getPendingLegalAcceptanceStorage,
  pendingAcceptanceAppliesTo,
  takePendingLegalAcceptance,
} from "./pending-legal-acceptance";
import { LegalConsentFields, useLegalConsent } from "./LegalConsentFields";

/**
 * Reports a failure that is not the member's fault (ADR 033).
 *
 * @param error - The error.
 */
function reportUnexpected(error: unknown): void {
  if (!isExpectedAuthError(error)) {
    reportError(error, undefined, { flow: "legal-acceptance" });
  }
}

/**
 * Asks every signed-in member who hasn't accepted the legal terms to do so before using the
 * app (ADR 037): accounts created with "Sign in with Google" from the login form, members who
 * signed up before the terms existed, and anyone whose sign-up acceptance couldn't be saved.
 * Members who ticked the boxes while signing up are not asked again.
 *
 * The dialog can't be dismissed: the only ways out are accepting or logging out. It stays
 * hidden on the legal pages, so they can be read before accepting. If the check itself fails
 * (e.g. offline), the member is let through and asked on a later visit.
 *
 * @returns {JSX.Element} The dialog, shown only when needed.
 */
export const LegalAcceptanceGate: React.FC = () => {
  const pathname = usePathname();
  const { userId, sessionType, isSessionReliable } = useUser();
  const repository = useLegalAcceptanceRepository();
  const observability = useObservability();
  const [askedUserId, setAskedUserId] = useState<string | null>(null);

  const hasAccepted = useMemo(
    () => new HasAcceptedLegalTermsUseCase(repository),
    [repository],
  );
  const accept = useMemo(
    () => new AcceptLegalTermsUseCase(repository),
    [repository],
  );

  const isMember =
    isSessionReliable &&
    !!userId &&
    (sessionType === "registered" || sessionType === "incomplete");

  useEffect(() => {
    if (!isMember || !userId) return;
    const memberId = userId;
    let cancelled = false;

    resolveLegalAcceptance({
      requiredVersion: LEGAL_ACCEPTANCE_VERSION,
      hasAccepted: () =>
        hasAccepted.execute({ requiredVersion: LEGAL_ACCEPTANCE_VERSION }),
      takePending: async () => {
        // A check outdated by an account switch must not use the sign-up acceptance.
        if (cancelled) return null;
        const pending = takePendingLegalAcceptance(
          getPendingLegalAcceptanceStorage(),
        );
        if (!pending) return null;
        const registeredAt =
          pending.method === "google"
            ? await repository.findRegisteredAt(memberId)
            : null;
        return pendingAcceptanceAppliesTo(pending, {
          id: memberId,
          registeredAt,
        })
          ? pending.version
          : null;
      },
      accept: async (version) => {
        if (cancelled) return;
        try {
          // Saved only if this member is still the one signed in.
          await accept.execute({ memberId, version });
          observability.trackEvent("legal_terms_accepted", {
            version,
            source: "sign_up",
          });
        } catch (error) {
          reportUnexpected(error);
          throw error;
        }
      },
    })
      .then((result) => {
        if (!cancelled && result === "needs-acceptance") setAskedUserId(userId);
      })
      .catch(reportUnexpected);

    return () => {
      cancelled = true;
    };
  }, [isMember, userId, repository, hasAccepted, accept, observability]);

  // Only for the member it was raised for: a logout or account switch hides it.
  const visible =
    !!userId &&
    isMember &&
    askedUserId === userId &&
    !pathname.startsWith("/legal");

  return visible ? (
    <LegalAcceptanceDialog
      // A new member gets fresh, unticked boxes.
      key={userId}
      memberId={userId}
      accept={accept}
      onDone={() => {
        setAskedUserId(null);
      }}
    />
  ) : null;
};

/**
 * The acceptance dialog of {@link LegalAcceptanceGate}. Mounted per member, so the boxes and
 * the save state never carry over to another account.
 *
 * @param props - The member asked, the use case that records the acceptance, and what to do
 * once the member accepted or logged out.
 * @returns {JSX.Element} The dialog.
 */
const LegalAcceptanceDialog: React.FC<{
  memberId: string;
  accept: AcceptLegalTermsUseCase;
  onDone: () => void;
}> = ({ memberId, accept, onDone }) => {
  const { t } = useTranslation();
  const router = useRouter();
  const { refetch } = useUser();
  const authRepository = useAuthRepository();
  const observability = useObservability();
  const consent = useLegalConsent();
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const busy = saving || loggingOut;

  const handleContinue = async () => {
    if (!consent.ensureConsent()) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      // Saved only if this member is still the one signed in (another tab may have switched).
      await accept.execute({ memberId, version: LEGAL_ACCEPTANCE_VERSION });
      observability.trackEvent("legal_terms_accepted", {
        version: LEGAL_ACCEPTANCE_VERSION,
        source: "dialog",
      });
      onDone();
    } catch (error) {
      reportUnexpected(error);
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  // The dialog stays up, its buttons disabled, until the session is reconciled: until then the
  // member still looks signed in. If the logout fails, `refetch` keeps them and the dialog.
  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const loggedOut = await logOutAndReconcile({
        logout: () => authRepository.logout(),
        refetch,
      });
      if (loggedOut) {
        onDone();
        router.replace("/");
      }
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <Portal>
      <Dialog visible dismissable={false} dismissableBackButton={false}>
        <Dialog.Title>{t("legal.acceptance.title")}</Dialog.Title>
        <Dialog.Content>
          <Text variant="bodyMedium" style={styles.message}>
            {t("legal.acceptance.message")}
          </Text>
          <LegalConsentFields {...consent.fieldsProps} />
          <HelperText type="error" visible={saveFailed}>
            {t("legal.acceptance.saveFailed")}
          </HelperText>
        </Dialog.Content>
        <Dialog.Actions>
          <Button
            onPress={() => {
              void handleLogout();
            }}
            loading={loggingOut}
            disabled={busy}
          >
            {t("legal.acceptance.logout")}
          </Button>
          <Button
            mode="contained"
            onPress={() => {
              void handleContinue();
            }}
            loading={saving}
            disabled={busy}
          >
            {t("legal.acceptance.continue")}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
};

const styles = StyleSheet.create({
  message: {
    marginBottom: 12,
  },
});
