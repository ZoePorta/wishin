import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { Button, Divider, Text, useTheme } from "react-native-paper";
import { Stack, useRouter } from "expo-router";
import * as Linking from "expo-linking";
import * as Clipboard from "expo-clipboard";
import { useTranslation } from "react-i18next";
import { Layout } from "../../constants/Layout";
import { commonStyles } from "../../theme/common-styles";
import { UniversalAlert } from "../../utils/Alert";
import {
  LEGAL_DOCUMENTS,
  LEGAL_LAST_UPDATED,
  LEGAL_OWNER,
  LEGAL_SECTIONS,
  legalDocumentPath,
  type LegalDocument,
} from "./legal-documents";
import { parseLegalBody, type LegalBlock } from "./legal-text";

/** Props of {@link LegalDocumentScreen}. */
interface LegalDocumentScreenProps {
  /** The document to show. */
  doc: LegalDocument;
}

/**
 * Shows one of Wishin's legal documents (legal notice, privacy or cookie policy) in the UI
 * language, with links to the other documents and to the contact email (ADR 037).
 *
 * @param props - The component props.
 * @returns {JSX.Element} The rendered document.
 */
export const LegalDocumentScreen: React.FC<LegalDocumentScreenProps> = ({
  doc,
}) => {
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const router = useRouter();

  const owner = {
    ownerName: LEGAL_OWNER.name,
    contactEmail: LEGAL_OWNER.email,
  };
  const title = t(`legal.documents.${doc}.title`);
  const lastUpdated = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${LEGAL_LAST_UPDATED}T00:00:00Z`));

  const renderBlock = (block: LegalBlock, index: number) =>
    block.type === "paragraph" ? (
      <Text
        key={index}
        variant="bodyMedium"
        style={styles.paragraph}
        selectable
      >
        {block.text}
      </Text>
    ) : (
      <View key={index} style={styles.list}>
        {block.items.map((item, i) => (
          <View key={i} style={styles.listItem}>
            <Text variant="bodyMedium" style={styles.bullet}>
              •
            </Text>
            <Text variant="bodyMedium" style={styles.listText} selectable>
              {item}
            </Text>
          </View>
        ))}
      </View>
    );

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title }} />
      <View style={styles.content}>
        <Text
          variant="headlineMedium"
          style={styles.title}
          accessibilityRole="header"
        >
          {title}
        </Text>
        <Text
          variant="bodySmall"
          style={[styles.updated, { color: theme.colors.onSurfaceVariant }]}
        >
          {t("legal.lastUpdated", { date: lastUpdated })}
        </Text>

        {LEGAL_SECTIONS[doc].map((section) => (
          <View key={section} style={styles.section}>
            <Text
              variant="titleMedium"
              style={styles.sectionTitle}
              accessibilityRole="header"
            >
              {t(`legal.documents.${doc}.sections.${section}.title` as never)}
            </Text>
            {parseLegalBody(
              t(
                `legal.documents.${doc}.sections.${section}.body` as never,
                owner,
              ),
            ).map(renderBlock)}
          </View>
        ))}

        <Divider style={styles.divider} />

        <Text variant="titleSmall" style={styles.sectionTitle}>
          {t("legal.otherDocuments")}
        </Text>
        <View style={styles.links}>
          {LEGAL_DOCUMENTS.filter((other) => other !== doc).map((other) => (
            <Button
              key={other}
              mode="text"
              compact
              contentStyle={commonStyles.minimumTouchTarget}
              onPress={() => {
                router.replace(legalDocumentPath(other));
              }}
            >
              {t(`legal.documents.${other}.title`)}
            </Button>
          ))}
          <Button
            mode="text"
            compact
            icon="email-outline"
            contentStyle={commonStyles.minimumTouchTarget}
            onPress={() => {
              // Without an email app (e.g. on some Android devices) show the address instead.
              Linking.openURL(`mailto:${LEGAL_OWNER.email}`).catch(() => {
                UniversalAlert.alert(
                  t("legal.contactFailed.title"),
                  t("legal.contactFailed.message", {
                    email: LEGAL_OWNER.email,
                  }),
                  [
                    { text: t("legal.contactFailed.close"), style: "cancel" },
                    {
                      text: t("legal.contactFailed.copy"),
                      onPress: () => {
                        void Clipboard.setStringAsync(LEGAL_OWNER.email);
                      },
                    },
                  ],
                );
              });
            }}
          >
            {t("legal.contact")}
          </Button>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  scroll: {
    padding: Layout.pagePadding,
    paddingBottom: Layout.pagePadding * 3,
  },
  content: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
  },
  title: {
    fontWeight: "700",
    marginBottom: 4,
  },
  updated: {
    marginBottom: 24,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontWeight: "700",
    marginBottom: 8,
  },
  paragraph: {
    marginBottom: 8,
    lineHeight: 22,
  },
  list: {
    marginBottom: 8,
    gap: 6,
  },
  listItem: {
    flexDirection: "row",
    paddingLeft: 4,
  },
  bullet: {
    width: 16,
    lineHeight: 22,
  },
  listText: {
    flex: 1,
    lineHeight: 22,
  },
  divider: {
    marginVertical: 16,
  },
  links: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
});
