import { describe, it, expect } from "vitest";
import { createI18n } from "../../../i18n/create-i18n";
import { mapErrorToMessage } from "./error-mapper";
import { purchaseFailureAlert } from "./purchase-failure";

describe("purchaseFailureAlert", () => {
  const networkError = new TypeError("Failed to fetch");

  it("explains the error when the user tapped the button themselves", () => {
    const t = createI18n("es").t;

    expect(
      purchaseFailureAlert(networkError, t, {
        afterSignIn: false,
        itemName: "Lámpara",
      }),
    ).toEqual({
      title: t("item.purchase.failedTitle"),
      message: mapErrorToMessage(networkError, t),
    });
  });

  it("after sign-in, says the sign-in worked and that the user must tap again", () => {
    const t = createI18n("es").t;

    const alert = purchaseFailureAlert(networkError, t, {
      afterSignIn: true,
      itemName: "Lámpara",
    });

    expect(alert.title).toBe(t("item.purchase.failedAfterSignInTitle"));
    expect(alert.message).toContain(mapErrorToMessage(networkError, t));
    expect(alert.message).toContain("Lámpara");
    expect(alert.message).toContain("¡lo tengo!");
  });

  it("is translated in English too", () => {
    const t = createI18n("en").t;

    const alert = purchaseFailureAlert(networkError, t, {
      afterSignIn: true,
      itemName: "Lamp",
    });

    expect(alert.title).toMatch(/signed in/i);
    expect(alert.message).toContain("got it!");
  });
});
