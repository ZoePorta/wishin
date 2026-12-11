import React, { useState, useCallback, useEffect, useRef } from "react";
import { View, ScrollView, StyleSheet, FlatList } from "react-native";
import {
  TextInput,
  Button,
  Text,
  Checkbox,
  SegmentedButtons,
  Portal,
  Modal,
  List,
  Surface,
  HelperText,
} from "react-native-paper";
import {
  Priority,
  isValidWebUrl,
  normalizeWebUrl,
  type WishlistItemOutput,
} from "@wishin/domain";
import type { AddWishlistItemInput } from "@wishin/domain";
import { PRIORITY_LABEL_KEYS, SORTED_PRIORITIES } from "../utils/priority";
import { SUPPORTED_CURRENCIES, DEFAULT_CURRENCY } from "../utils/currencies";
import { parsePriceInput } from "../utils/price-input";
import { commonStyles } from "../../../theme/common-styles";
import {
  ImagePickerField,
  type SelectedImage,
} from "../../../components/common/ImagePickerField";
import {
  ERROR_MESSAGE_KEYS,
  classifyError,
  isNameError,
  type ErrorKind,
} from "../utils/error-mapper";
import { useTranslation } from "react-i18next";
import { useImagePickerAndUpload } from "../../../hooks/useImagePickerAndUpload";

const MIN_NAME_LENGTH = 3;
const MAX_NAME_LENGTH = 100;

/**
 * Input format for the onSubmit callback.
 * Combines AddWishlistItemInput with an optional id for edit scenarios.
 * Empty optional fields (and an unknown price) are sent as `null`, so edits clear them.
 */
export type AddItemFormSubmission = Omit<
  AddWishlistItemInput,
  "price" | "description" | "url"
> & {
  price: number | null;
  description: string | null;
  url: string | null;
  id?: string;
};

interface AddItemFormProps {
  wishlistId: string;
  initialData?: WishlistItemOutput;
  onSubmit: (data: AddItemFormSubmission) => Promise<void>;
  loading?: boolean;
}

/**
 * Form component to add or edit items in a wishlist.
 * Uses Material Design 3 components.
 *
 * @param {AddItemFormProps} props - The component props.
 * @param {string} props.wishlistId - The ID of the wishlist the item belongs to.
 * @param {WishlistItemOutput} [props.initialData] - Optional initial data for editing an existing item.
 * @param {function} props.onSubmit - Callback function invoked on form submission.
 * @param {boolean} [props.loading=false] - Optional loading state for the submit button.
 * @returns {JSX.Element} The rendered add/edit item form.
 */
export const AddItemForm: React.FC<AddItemFormProps> = ({
  wishlistId,
  initialData,
  onSubmit,
  loading = false,
}) => {
  const { t } = useTranslation();
  const [name, setName] = useState(initialData?.name ?? "");
  const [description, setDescription] = useState(
    initialData?.description ?? "",
  );
  const [url, setUrl] = useState(initialData?.url ?? "");
  const [price, setPrice] = useState(initialData?.price?.toString() ?? "0");
  const [currency, setCurrency] = useState(
    initialData?.currency ?? DEFAULT_CURRENCY,
  );
  const [priority, setPriority] = useState<string>(
    String(initialData?.priority ?? Priority.MEDIUM),
  );
  const [totalQuantity, setTotalQuantity] = useState(
    initialData?.totalQuantity.toString() ?? "1",
  );
  const [isUnlimited, setIsUnlimited] = useState(
    initialData?.isUnlimited ?? false,
  );
  const [priceUnknown, setPriceUnknown] = useState(initialData?.price == null);
  const [isCurrencyModalVisible, setIsCurrencyModalVisible] = useState(false);
  const [selectedImage, setSelectedImage] = useState<SelectedImage | null>(
    null,
  );
  const [useInitialImage, setUseInitialImage] = useState(
    !!initialData?.imageUrl,
  );
  const [error, setError] = useState<ErrorKind | null>(null);
  const {
    uploadFile,
    deleteUpload,
    uploading: isUploading,
  } = useImagePickerAndUpload();

  const stagedImageUrl = useRef<string | null>(null);
  const isSubmitted = useRef(false);
  const isSubmitting = useRef(false);
  const isMounted = useRef(true);
  const lastUploadRequestId = useRef(0);

  // Track mount status
  useEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  // Cleanup staged image on unmount if form wasn't submitted
  useEffect(() => {
    return () => {
      if (
        stagedImageUrl.current &&
        !isSubmitted.current &&
        !isSubmitting.current
      ) {
        void deleteUpload(stagedImageUrl.current);
      }
    };
  }, [deleteUpload]);

  useEffect(() => {
    setName(initialData?.name ?? "");
    setDescription(initialData?.description ?? "");
    setUrl(initialData?.url ?? "");
    setPrice(initialData?.price?.toString() ?? "0");
    setCurrency(initialData?.currency ?? DEFAULT_CURRENCY);
    setPriority(String(initialData?.priority ?? Priority.MEDIUM));
    setTotalQuantity(initialData?.totalQuantity.toString() ?? "1");
    setIsUnlimited(initialData?.isUnlimited ?? false);
    setPriceUnknown(initialData?.price == null);
    setSelectedImage(null);
    setUseInitialImage(!!initialData?.imageUrl);
    setError(null);

    // Reset internal refs for the new session
    stagedImageUrl.current = null;
    isSubmitted.current = false;
    isSubmitting.current = false;
    isMounted.current = true;
    lastUploadRequestId.current = 0;
  }, [initialData]);

  const handleSubmit = useCallback(async () => {
    if (!name.trim() || loading || isUploading) return;
    setError(null);

    // Initial local validation for name length
    if (name.trim().length < MIN_NAME_LENGTH) {
      setError("nameTooShort");
      return;
    }
    if (name.trim().length > MAX_NAME_LENGTH) {
      setError("nameTooLong");
      return;
    }
    const normalizedUrl = normalizeWebUrl(url);
    if (normalizedUrl && !isValidWebUrl(normalizedUrl)) {
      setError("invalidUrl");
      return;
    }
    // An empty field means 0, as before; anything else must parse.
    const parsedPrice = price.trim() === "" ? 0 : parsePriceInput(price);
    if (!priceUnknown && parsedPrice === null) {
      setError("invalidPrice");
      return;
    }

    try {
      isSubmitting.current = true;
      // Stage 2: Form submission
      const payload: AddItemFormSubmission = {
        wishlistId,
        name: name.trim(),
        description: description.trim() || null,
        url: normalizedUrl || null,
        price: priceUnknown ? null : parsedPrice,
        currency: priceUnknown ? undefined : currency,
        priority: parseInt(priority, 10) as Priority,
        totalQuantity: isUnlimited
          ? 1
          : Math.max(1, parseInt(totalQuantity, 10) || 1),
        isUnlimited,
        imageUrl:
          selectedImage?.uri ??
          (useInitialImage ? initialData?.imageUrl : null),
        id: initialData?.id,
      };

      await onSubmit(payload);
      isSubmitted.current = true;
      stagedImageUrl.current = null;
    } catch (submitError) {
      isSubmitting.current = false;
      console.error("Error submitting form:", submitError);
      setError(classifyError(submitError));

      // Restore initial image state if we were editing and had a staged image
      if (stagedImageUrl.current) {
        stagedImageUrl.current = null;
        setSelectedImage(null);
        setUseInitialImage(!!initialData?.imageUrl);
      }
    }
  }, [
    name,
    loading,
    isUploading,
    wishlistId,
    description,
    url,
    priceUnknown,
    price,
    currency,
    priority,
    isUnlimited,
    totalQuantity,
    selectedImage,
    useInitialImage,
    initialData?.imageUrl,
    initialData?.id,
    onSubmit,
  ]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <ImagePickerField
        accessibilityLabel={t("itemForm.imageA11y")}
        imageUri={
          selectedImage?.uri ??
          (useInitialImage ? (initialData?.imageUrl ?? null) : null)
        }
        onImageSelected={(image) => {
          if (image) {
            void (async () => {
              const requestId = ++lastUploadRequestId.current;
              const url = await uploadFile(image);

              // If unmounted or request is no longer the latest, clean up the result
              if (
                !isMounted.current ||
                requestId !== lastUploadRequestId.current
              ) {
                if (url) void deleteUpload(url);
                return;
              }

              if (url) {
                // Clean up previous staged image if it exists
                if (stagedImageUrl.current) {
                  void deleteUpload(stagedImageUrl.current);
                }
                stagedImageUrl.current = url;
                setSelectedImage({ ...image, uri: url });
                setUseInitialImage(false);
              }
            })();
          } else {
            // Invalidate any pending uploads
            lastUploadRequestId.current++;
            // Clean up staged image if cleared
            if (stagedImageUrl.current) {
              void deleteUpload(stagedImageUrl.current);
              stagedImageUrl.current = null;
            }
            setSelectedImage(null);
            setUseInitialImage(false);
          }
        }}
        disabled={loading || isUploading}
        loading={isUploading}
      />

      <TextInput
        label={t("itemForm.nameLabel")}
        value={name}
        onChangeText={(text) => {
          setName(text);
          if (isNameError(error)) {
            setError(null);
          }
        }}
        mode="outlined"
        placeholder={t("itemForm.namePlaceholder")}
        disabled={loading}
        style={styles.input}
        error={isNameError(error)}
      />

      <TextInput
        label={t("itemForm.descriptionLabel")}
        value={description}
        onChangeText={setDescription}
        mode="outlined"
        multiline
        numberOfLines={3}
        placeholder={t("itemForm.descriptionPlaceholder")}
        disabled={loading}
        style={styles.input}
      />

      <View style={styles.row}>
        <View style={styles.flex1}>
          <TextInput
            label={t("itemForm.priceLabel")}
            value={price}
            onChangeText={(text) => {
              setPrice(text);
              if (error === "invalidPrice") setError(null);
            }}
            mode="outlined"
            keyboardType="decimal-pad"
            disabled={priceUnknown || loading}
            error={!priceUnknown && error === "invalidPrice"}
            onFocus={() => {
              if (priceUnknown) setPriceUnknown(false);
            }}
            onPointerDown={() => {
              if (priceUnknown) setPriceUnknown(false);
            }}
            right={
              <TextInput.Icon
                icon="chevron-down"
                onPress={() => {
                  if (!priceUnknown && !loading)
                    setIsCurrencyModalVisible(true);
                }}
              />
            }
            left={<TextInput.Affix text={currency} />}
          />
          <Checkbox.Item
            label={t("itemForm.unknownPrice")}
            status={priceUnknown ? "checked" : "unchecked"}
            onPress={() => {
              setPriceUnknown(!priceUnknown);
              if (error === "invalidPrice") setError(null);
            }}
            disabled={loading}
            position="leading"
            labelStyle={styles.checkboxLabel}
          />
        </View>

        <View style={styles.quantityContainer}>
          <TextInput
            label={t("itemForm.quantityLabel")}
            value={totalQuantity}
            onChangeText={setTotalQuantity}
            mode="outlined"
            keyboardType="number-pad"
            disabled={isUnlimited || loading}
          />
          <Checkbox.Item
            label={t("itemForm.unlimited")}
            status={isUnlimited ? "checked" : "unchecked"}
            onPress={() => {
              setIsUnlimited(!isUnlimited);
            }}
            disabled={loading}
            position="leading"
            labelStyle={styles.checkboxLabel}
          />
        </View>
      </View>

      <TextInput
        label={t("itemForm.urlLabel")}
        value={url}
        onChangeText={(text) => {
          setUrl(text);
          if (error === "invalidUrl") {
            setError(null);
          }
        }}
        mode="outlined"
        placeholder="https://..."
        keyboardType="url"
        autoCapitalize="none"
        disabled={loading}
        style={styles.input}
        error={error === "invalidUrl"}
      />

      <Text variant="labelLarge" style={styles.label}>
        {t("itemForm.priorityLabel")}
      </Text>
      <SegmentedButtons
        value={priority}
        onValueChange={setPriority}
        buttons={SORTED_PRIORITIES.map((p) => ({
          value: String(p),
          label: t(PRIORITY_LABEL_KEYS[p]),
          disabled: loading || isUploading,
        }))}
        style={styles.segmentedButtons}
      />

      {error && (
        <HelperText type="error" style={styles.errorText}>
          {t(ERROR_MESSAGE_KEYS[error])}
        </HelperText>
      )}

      <Button
        mode="contained"
        onPress={() => {
          void handleSubmit();
        }}
        loading={loading || isUploading}
        disabled={!name.trim() || loading || isUploading}
        style={styles.submitButton}
        contentStyle={commonStyles.minimumTouchTarget}
      >
        {initialData ? t("itemForm.save") : t("itemForm.add")}
      </Button>

      <Portal>
        <Modal
          visible={isCurrencyModalVisible}
          onDismiss={() => {
            setIsCurrencyModalVisible(false);
          }}
          contentContainerStyle={[
            styles.modalContent,
            commonStyles.modalContent,
          ]}
        >
          <Surface style={styles.surface} elevation={5}>
            <Text variant="titleMedium" style={styles.modalTitle}>
              {t("itemForm.selectCurrency")}
            </Text>
            <FlatList
              style={styles.currencyList}
              data={SUPPORTED_CURRENCIES}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <List.Item
                  title={t("itemForm.currencyOption", {
                    name: t(item.nameKey),
                    code: item.code,
                  })}
                  onPress={() => {
                    setCurrency(item.code);
                    setIsCurrencyModalVisible(false);
                  }}
                  right={(props) =>
                    currency === item.code ? (
                      <List.Icon {...props} icon="check" />
                    ) : null
                  }
                />
              )}
            />
          </Surface>
        </Modal>
      </Portal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    padding: 16,
    paddingBottom: 40,
  },
  input: {
    marginBottom: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  flex1: {
    flex: 1,
  },
  checkboxLabel: {
    fontSize: 14,
    textAlign: "left",
  },
  label: {
    marginBottom: 8,
    marginTop: 8,
  },
  segmentedButtons: {
    marginBottom: 24,
  },
  submitButton: {
    marginTop: 8,
  },
  errorText: {
    marginBottom: 8,
    textAlign: "center",
  },
  modalContent: {
    padding: 20,
  },
  surface: {
    padding: 8,
    borderRadius: 28,
  },
  modalTitle: {
    padding: 16,
  },
  quantityContainer: {
    flex: 1,
    marginLeft: 16,
  },
  currencyList: {
    maxHeight: 300,
  },
});
