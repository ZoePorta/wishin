import type { TFunction } from "i18next";
import { mapErrorToMessage } from "./error-mapper";

/** Context of the failed purchase, used to pick the message. */
export interface PurchaseFailureContext {
  /** Whether the purchase ran automatically after the user signed in from "got it!". */
  afterSignIn: boolean;
  /** Name of the item, so the user knows which one to tap again. */
  itemName: string;
}

/**
 * Builds the alert shown when marking an item as purchased fails.
 *
 * After signing in from "got it!", the purchase runs on its own (ADR 036). If it then fails,
 * the user just saw the sign-in succeed and can't tell whether the gift was marked, so the
 * alert says the sign-in worked and that they have to tap "got it!" again.
 *
 * @param err - The error thrown by the purchase.
 * @param t - Translation function.
 * @param context - Whether the purchase ran after sign-in, and the item name.
 * @returns The alert title and message.
 */
export function purchaseFailureAlert(
  err: unknown,
  t: TFunction,
  { afterSignIn, itemName }: PurchaseFailureContext,
): { title: string; message: string } {
  const reason = mapErrorToMessage(err, t);
  if (!afterSignIn) {
    return { title: t("item.purchase.failedTitle"), message: reason };
  }
  return {
    title: t("item.purchase.failedAfterSignInTitle"),
    message: `${reason}\n\n${t("item.purchase.tapAgain", { name: itemName })}`,
  };
}
