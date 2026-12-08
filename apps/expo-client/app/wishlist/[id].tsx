import { useLocalSearchParams, Stack } from "expo-router";
import { useMemo, useCallback, useState, useEffect, useRef } from "react";
import { View, FlatList, StyleSheet, useWindowDimensions } from "react-native";
import {
  Text,
  ActivityIndicator,
  Button,
  useTheme,
  Divider,
  Surface,
} from "react-native-paper";
import { useWishlist } from "../../src/hooks/useWishlist";
import type { UseWishlistReturn } from "../../src/hooks/useWishlist";
import type { WishlistItemOutput } from "@wishin/domain";
import { PublicItemCard } from "../../src/features/wishlist/components/PublicItemCard";
import { useUser } from "../../src/contexts/UserContext";
import { useToast } from "../../src/contexts/ToastContext";
import {
  PullToRefresh,
  useNativeRefreshControl,
} from "../../src/components/common/PullToRefresh";
import { SpoilerOverlay } from "../../src/features/wishlist/components/SpoilerOverlay";
import { Layout } from "../../src/constants/Layout";
import { Avatar } from "../../src/components/common/Avatar";
import { useTranslation } from "react-i18next";
import { mapErrorToMessage } from "../../src/features/wishlist/utils/error-mapper";
import { ItemSortSelector } from "../../src/features/wishlist/components/ItemSortSelector";
import {
  DEFAULT_ITEM_SORT,
  sortItems,
  type ItemSortOption,
} from "../../src/features/wishlist/utils/item-sort";
import {
  clearPendingPurchase,
  getSessionStorage,
  peekPendingPurchase,
  shouldDiscardPendingPurchase,
  takePendingPurchase,
} from "../../src/utils/pending-purchase";

/**
 * Display the details of a specific wishlist.
 * Uses Material Design 3 components.
 *
 * @returns {JSX.Element} The rendered wishlist details screen.
 */
export default function WishlistDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    wishlist,
    loading,
    error,
    refreshing,
    refetch,
    refresh,
    applyOptimisticChange,
  }: UseWishlistReturn = useWishlist(id);
  const theme = useTheme();
  const { t } = useTranslation();
  const {
    userId,
    isSessionReliable,
    sessionType,
    loading: userLoading,
  } = useUser();
  const [hasShownSuggestion, setHasShownSuggestion] = useState(false);
  const [isSpoilerRevealed, setIsSpoilerRevealed] = useState(false);
  const [sortBy, setSortBy] = useState<ItemSortOption>(DEFAULT_ITEM_SORT);
  const { width } = useWindowDimensions();
  const { showToast } = useToast();
  const listRef = useRef<FlatList<WishlistItemOutput>>(null);

  // A purchase started here before web Google sign-in, which reloads the app (see pending-purchase.ts).
  const [returnPurchase] = useState(() =>
    peekPendingPurchase(getSessionStorage()),
  );
  const isReturningToPurchase = returnPurchase?.wishlistId === id;
  const [autoPurchaseItemId, setAutoPurchaseItemId] = useState<string | null>(
    null,
  );
  const handleAutoPurchaseHandled = useCallback(() => {
    setAutoPurchaseItemId(null);
  }, []);

  // Signed in from "got it!" as the owner: say so in the spoiler overlay, which would hide a toast.
  const [ownPurchaseNotice, setOwnPurchaseNotice] = useState(false);
  const handleOwnWishlistPurchase = useCallback(() => {
    if (isSpoilerRevealed) {
      showToast(t("item.purchase.ownWishlist"));
    } else {
      setOwnPurchaseNotice(true);
    }
  }, [isSpoilerRevealed, showToast, t]);

  /** Pull-to-refresh: reload that keeps the list on screen. */
  const handleRefresh = useCallback(() => {
    void refresh().then((outcome) => {
      if (outcome === "failed") showToast(t("common.refreshFailed"));
    });
  }, [refresh, showToast, t]);

  const refreshControl = useNativeRefreshControl(refreshing, handleRefresh);

  const numColumns = useMemo(() => {
    if (width >= 1200) return 4;
    if (width >= 900) return 3;
    if (width >= 600) return 2;
    return 1;
  }, [width]);

  const isOwner = useMemo(() => {
    // Return false while session resolution is indeterminate to prevent temporary owner UI exposure (ADR 027)
    if (!isSessionReliable) return false;
    return !!userId && !!wishlist && userId === wishlist.ownerId;
  }, [userId, wishlist, isSessionReliable]);

  // Reset spoiler revealed state when switching between wishlists (ADR 027 reinforcement)
  useEffect(() => {
    setIsSpoilerRevealed(false);
    setOwnPurchaseNotice(false);
  }, [id]);

  const handleSuggestionShown = useCallback(() => {
    setHasShownSuggestion(true);
  }, []);

  const visibleItems = useMemo(() => {
    if (!wishlist) return [];

    // 1. Filter out completed items (ADR 028)
    const filtered = wishlist.items.filter((item) => {
      const isCompleted =
        !item.isUnlimited && item.purchasedQuantity >= item.totalQuantity;
      return !isCompleted;
    });

    // 2. Apply the user-selected order (default: most urgent first)
    return sortItems(filtered, sortBy);
  }, [wishlist, sortBy]);

  useEffect(() => {
    if (!returnPurchase || !isReturningToPurchase || !isSessionReliable) return;
    if (
      shouldDiscardPendingPurchase({
        loading: userLoading,
        isSessionReliable,
        sessionType,
      })
    ) {
      // Google sign-in was abandoned (e.g. with Back): don't complete the purchase
      // on a later sign-in the user doesn't connect with it.
      clearPendingPurchase(getSessionStorage());
      return;
    }
    if (!wishlist) return;
    // Taking it makes sure it is completed at most once; use what was taken, not the
    // value read on mount, in case it changed meanwhile.
    const purchase = takePendingPurchase(getSessionStorage());
    if (purchase?.wishlistId !== id) return;

    if (visibleItems.some((item) => item.id === purchase.itemId)) {
      setAutoPurchaseItemId(purchase.itemId);
    } else {
      showToast(t("item.purchase.itemGone"));
    }
  }, [
    id,
    returnPurchase,
    isReturningToPurchase,
    wishlist,
    isSessionReliable,
    userLoading,
    sessionType,
    visibleItems,
    showToast,
    t,
  ]);

  const ListHeader = useMemo(() => {
    if (!wishlist) return null;
    return (
      <View style={styles.header}>
        <Text
          variant="headlineLarge"
          style={[styles.headerTitle, { color: theme.colors.onSurface }]}
        >
          {wishlist.title}
        </Text>
        <View style={styles.creatorContainer}>
          <Avatar
            uri={wishlist.ownerAvatarUrl}
            size={24}
            style={styles.creatorAvatar}
          />
          <Text
            variant="bodyMedium"
            style={{ color: theme.colors.onSurfaceVariant, fontWeight: "500" }}
          >
            {wishlist.ownerName ?? t("publicWishlist.unknownOwner")}
          </Text>
        </View>
        {wishlist.description && (
          <Text
            variant="bodyLarge"
            style={[
              styles.description,
              { color: theme.colors.onSurfaceVariant },
            ]}
          >
            {wishlist.description}
          </Text>
        )}
        <Divider style={styles.divider} />
        {visibleItems.length > 1 && (
          <View style={styles.sortSelector}>
            <ItemSortSelector value={sortBy} onChange={setSortBy} />
          </View>
        )}
      </View>
    );
  }, [wishlist, theme, t, visibleItems.length, sortBy]);

  const renderItem = useCallback(
    ({ item }: { item: WishlistItemOutput }) => {
      const itemWidth = Layout.columnWidths[numColumns];

      return (
        <View
          style={{
            width: itemWidth,
            padding: Layout.gridItemPadding,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: Layout.gridItemMaxWidth,
              alignSelf: "center",
            }}
          >
            <PublicItemCard
              item={item}
              wishlistId={wishlist?.id ?? ""}
              hasShownSuggestion={hasShownSuggestion}
              onSuggestionShown={handleSuggestionShown}
              isOwner={isOwner}
              isSpoilerRevealed={isSpoilerRevealed}
              onItemChanged={applyOptimisticChange}
              autoPurchase={item.id === autoPurchaseItemId}
              onAutoPurchaseHandled={handleAutoPurchaseHandled}
              onOwnWishlistPurchase={handleOwnWishlistPurchase}
            />
          </View>
        </View>
      );
    },
    [
      wishlist,
      hasShownSuggestion,
      handleSuggestionShown,
      isOwner,
      isSpoilerRevealed,
      numColumns,
      applyOptimisticChange,
      autoPurchaseItemId,
      handleAutoPurchaseHandled,
      handleOwnWishlistPurchase,
    ],
  );

  if (loading) {
    return (
      <Surface style={styles.centerContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </Surface>
    );
  }

  if (error) {
    return (
      <Surface style={styles.centerContainer}>
        <Text
          variant="bodyLarge"
          style={[styles.errorText, { color: theme.colors.error }]}
        >
          {mapErrorToMessage(error, t)}
        </Text>
        <Button
          mode="contained"
          onPress={() => void refetch()}
          contentStyle={styles.buttonContent}
        >
          {t("common.tapToRetry")}
        </Button>
      </Surface>
    );
  }

  if (!wishlist) {
    return (
      <Surface style={styles.centerContainer}>
        <Text
          variant="bodyLarge"
          style={{ color: theme.colors.onSurfaceVariant }}
        >
          {t("publicWishlist.notFound")}
        </Text>
      </Surface>
    );
  }

  return (
    <Surface
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <Stack.Screen
        options={{
          headerStyle: { backgroundColor: theme.colors.surface },
          headerTintColor: theme.colors.onSurface,
        }}
      />
      <PullToRefresh
        refreshing={refreshing}
        onRefresh={handleRefresh}
        scrollRef={listRef}
      >
        <FlatList
          ref={listRef}
          key={numColumns}
          numColumns={numColumns}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          data={visibleItems}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          // Render every card when completing a purchase, so the item's card is mounted.
          initialNumToRender={
            isReturningToPurchase ? Math.max(visibleItems.length, 1) : undefined
          }
          ListHeaderComponent={ListHeader}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text
                variant="bodyLarge"
                style={[
                  styles.emptyText,
                  { color: theme.colors.onSurfaceVariant },
                ]}
              >
                {t("publicWishlist.empty")}
              </Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
        />
      </PullToRefresh>
      <SpoilerOverlay
        isVisible={isOwner && !isSpoilerRevealed}
        onReveal={() => {
          setIsSpoilerRevealed(true);
        }}
        notice={ownPurchaseNotice ? t("item.purchase.ownWishlist") : null}
      />
    </Surface>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  list: {
    width: "100%",
    maxWidth: 1400,
    alignSelf: "center",
  },
  listContent: {
    padding: 10,
    paddingTop: Layout.pagePadding,
    flexGrow: 1,
  },
  header: {
    marginBottom: 32,
  },
  headerTitle: {
    fontWeight: "700",
    marginBottom: 4,
  },
  creatorContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  creatorAvatar: {
    marginRight: 8,
  },
  description: {
    lineHeight: 24,
    marginTop: 8,
  },
  divider: {
    marginTop: 24,
  },
  sortSelector: {
    marginTop: 24,
    marginBottom: -16,
  },
  errorText: {
    marginBottom: 24,
    textAlign: "center",
    fontWeight: "600",
  },
  emptyContainer: {
    paddingVertical: 64,
    alignItems: "center",
  },
  emptyText: {
    fontStyle: "italic",
    textAlign: "center",
  },
  buttonContent: {
    height: 48,
    paddingHorizontal: 16,
  },
});
