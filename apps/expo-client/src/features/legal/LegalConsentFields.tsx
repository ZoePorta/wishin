import React, { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  Checkbox,
  HelperText,
  Text,
  TouchableRipple,
  useTheme,
} from "react-native-paper";
import { Trans, useTranslation } from "react-i18next";
import { MotiView } from "moti";
import { commonStyles } from "../../theme/common-styles";
import { openLegalDocument } from "./open-legal-document";
import type { LegalDocument } from "./legal-documents";

/** State and handlers of the consent boxes, from {@link useLegalConsent}. */
export interface LegalConsentFieldsProps {
  /** Whether "I accept the legal notice and I've read the privacy policy" is ticked. */
  acceptedLegal: boolean;
  /** Whether "I'm at least 14 years old" is ticked. */
  confirmedAge: boolean;
  /** Toggles the legal box. */
  onToggleLegal: () => void;
  /** Toggles the age box. */
  onToggleAge: () => void;
  /** Shows which boxes are missing after a failed attempt. */
  showError: boolean;
  /** Number of failed attempts: each new one shakes the boxes. */
  failedAttempts: number;
}

/**
 * State of the consent boxes. Both start unticked: acceptance must be an action of the user,
 * never inferred from omission (ADR 037).
 *
 * @returns The props for {@link LegalConsentFields} and `ensureConsent()`, which returns
 * whether both boxes are ticked and otherwise shows the error.
 */
export function useLegalConsent(): {
  fieldsProps: LegalConsentFieldsProps;
  ensureConsent: () => boolean;
} {
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [confirmedAge, setConfirmedAge] = useState(false);
  const [showError, setShowError] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);

  const ensureConsent = useCallback(() => {
    const given = acceptedLegal && confirmedAge;
    setShowError(!given);
    if (!given) setFailedAttempts((count) => count + 1);
    return given;
  }, [acceptedLegal, confirmedAge]);

  return {
    fieldsProps: {
      acceptedLegal,
      confirmedAge,
      onToggleLegal: () => {
        setAcceptedLegal((value) => !value);
        setShowError(false);
      },
      onToggleAge: () => {
        setConfirmedAge((value) => !value);
        setShowError(false);
      },
      showError,
      failedAttempts,
    },
    ensureConsent,
  };
}

/**
 * The two boxes every member must tick before using an account: accepting the legal notice
 * (having read the privacy policy) and confirming the minimum age (ADR 037).
 *
 * @param props - State and handlers from {@link useLegalConsent}.
 * @returns {JSX.Element} The boxes and, after a failed attempt, the error.
 */
export const LegalConsentFields: React.FC<LegalConsentFieldsProps> = ({
  acceptedLegal,
  confirmedAge,
  onToggleLegal,
  onToggleAge,
  showError,
  failedAttempts,
}) => {
  const { t } = useTranslation();
  return (
    // Remounted on every failed attempt so the shake plays again. The animation objects are
    // constants: a new object on each render (e.g. ticking a box) would replay the shake.
    <MotiView
      key={failedAttempts}
      from={AT_REST}
      animate={failedAttempts > 0 ? SHAKING : AT_REST}
      style={styles.container}
    >
      <ConsentCheckbox
        checked={acceptedLegal}
        onToggle={onToggleLegal}
        accessibilityLabel={t("auth.register.legalConsentA11y")}
        invalid={showError && !acceptedLegal}
      >
        <Trans
          i18nKey="auth.register.legalConsent"
          components={{
            notice: <LegalLink doc="legal-notice" />,
            privacy: <LegalLink doc="privacy" />,
          }}
        />
      </ConsentCheckbox>
      <ConsentCheckbox
        checked={confirmedAge}
        onToggle={onToggleAge}
        accessibilityLabel={t("auth.register.ageConsent")}
        invalid={showError && !confirmedAge}
      >
        {t("auth.register.ageConsent")}
      </ConsentCheckbox>
      <HelperText type="error" visible={showError} style={styles.error}>
        {t("auth.register.consentRequired")}
      </HelperText>
    </MotiView>
  );
};

/** Resting position of the boxes. */
const AT_REST = { translateX: 0 };

/** Horizontal shake drawing attention to the boxes left unticked. */
const SHAKING = {
  translateX: [-10, 10, -8, 8, -4, 4, 0].map((value) => ({
    value,
    type: "timing" as const,
    duration: 50,
  })),
};

/** Props of {@link ConsentCheckbox}. */
interface ConsentCheckboxProps {
  /** Whether the box is ticked. */
  checked: boolean;
  /** Called when the box or its label is pressed. */
  onToggle: () => void;
  /** Plain-text label for screen readers (the visible label may contain links). */
  accessibilityLabel: string;
  /** Highlights the box when the user tried to continue without ticking it. */
  invalid: boolean;
  /** The visible label. */
  children: React.ReactNode;
}

/**
 * Unticked-by-default checkbox with a label that may contain links: pressing a link opens it,
 * pressing the rest of the label toggles the box. The box sits in a 44×44 touch target (Paper
 * draws it at 36×36) that toggles it once.
 *
 * @param props - The component props.
 * @returns {JSX.Element} The checkbox row.
 */
const ConsentCheckbox: React.FC<ConsentCheckboxProps> = ({
  checked,
  onToggle,
  accessibilityLabel,
  invalid,
  children,
}) => {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <TouchableRipple
        onPress={onToggle}
        borderless
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={accessibilityLabel}
        style={[commonStyles.minimumTouchTarget, styles.box]}
      >
        {/* Drawn only: the ripple above handles the press and accessibility. */}
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Checkbox.Android
            status={checked ? "checked" : "unchecked"}
            uncheckedColor={invalid ? theme.colors.error : undefined}
          />
        </View>
      </TouchableRipple>
      <Text
        variant="bodySmall"
        onPress={onToggle}
        style={[
          styles.label,
          {
            color: invalid ? theme.colors.error : theme.colors.onSurfaceVariant,
          },
        ]}
        importantForAccessibility="no"
      >
        {children}
      </Text>
    </View>
  );
};

/**
 * Inline link to a legal document. Its text comes from the `<Trans>` markup that wraps it.
 * Opens in a new tab (in-app browser on native) so the surrounding form keeps its state.
 *
 * @param props - The document to open and the link text injected by `<Trans>`.
 * @returns {JSX.Element} The link.
 */
const LegalLink: React.FC<{
  doc: LegalDocument;
  children?: React.ReactNode;
}> = ({ doc, children }) => {
  const theme = useTheme();
  return (
    <Text
      variant="bodySmall"
      accessibilityRole="link"
      style={[styles.link, { color: theme.colors.primary }]}
      onPress={() => {
        void openLegalDocument(doc);
      }}
    >
      {children}
    </Text>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
    marginBottom: 16,
  },
  box: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 22,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  label: {
    flex: 1,
  },
  error: {
    paddingHorizontal: 0,
  },
  link: {
    textDecorationLine: "underline",
  },
});
