import { Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { Config } from "../../constants/Config";
import { reportError } from "../../utils/observability";
import { legalDocumentPath, type LegalDocument } from "./legal-documents";

/**
 * Opens a legal document without leaving the current screen: in a new tab on web, in the
 * in-app browser on native. Used from flows that would lose their state on navigation, such as
 * the sign-up form inside the auth modal.
 *
 * @param doc - The document to open.
 * @returns {Promise<void>} Resolves once the document has been opened (or failed to).
 * @throws Never: failures are reported, not thrown.
 */
export async function openLegalDocument(doc: LegalDocument): Promise<void> {
  const path = legalDocumentPath(doc);
  try {
    if (Platform.OS === "web") {
      window.open(path, "_blank", "noopener,noreferrer");
      return;
    }
    await WebBrowser.openBrowserAsync(`${Config.baseUrl}${path}`);
  } catch (err: unknown) {
    reportError(err, { doc }, { flow: "legal-document" });
  }
}
