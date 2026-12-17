import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Camera, ImagePlus, Trash2, X } from 'lucide-react-native';
import { productApi, type ApiAxiosError } from '../../api';
import { useFeedback } from '../../context/FeedbackContext';
import { useTheme } from '../../context/ThemeContext';
import { FONTS, RADII } from '../../theme/tokens';
import type { Product } from '../../types/models';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

const CATEGORIES = [
  'electronics',
  'clothing',
  'books',
  'home',
  'sports',
  'beauty',
  'food',
  'toys',
  'automotive',
  'other',
] as const;

interface ProductFormModalProps {
  visible: boolean;
  editingProduct?: Product | null;
  onSuccess: (product: Product) => void;
  onClose: () => void;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  visible,
  editingProduct = null,
  onSuccess,
  onClose,
}) => {
  const { palette } = useTheme();
  const { toast } = useFeedback();

  const [title, setTitle] = useState(editingProduct?.title || '');
  const [description, setDescription] = useState(editingProduct?.description || '');
  const [price, setPrice] = useState(
    editingProduct ? String(editingProduct.price ?? '') : ''
  );
  const [stock, setStock] = useState(
    editingProduct ? String(editingProduct.stock ?? '') : '1'
  );
  const [category, setCategory] = useState<string>(
    editingProduct?.category || 'electronics'
  );
  const [tagsText, setTagsText] = useState(
    editingProduct ? (editingProduct.tags || []).join(', ') : ''
  );
  const [images, setImages] = useState<string[]>(editingProduct?.images || []);
  const [isActive, setIsActive] = useState(editingProduct ? editingProduct.isActive !== false : true);

  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const busy = uploadingImage || saving;

  const uploadPickedAssets = async (assets: ImagePicker.ImagePickerAsset[]) => {
    const remainingSlots = Math.max(0, 8 - images.length);
    const slice = assets.slice(0, remainingSlots);
    if (slice.length === 0) {
      toast.warning('Maximum 8 images per product.');
      return;
    }

    setUploadingImage(true);
    try {
      const uploadedUrls: string[] = [];
      for (const asset of slice) {
        const form = new FormData();
        form.append('image', {
          uri: asset.uri,
          name: asset.fileName || `product-${Date.now()}.jpg`,
          type: asset.mimeType || 'image/jpeg',
        } as unknown as Blob);
        const res = await productApi.uploadImage(form);
        if (res.data.data?.url) {
          uploadedUrls.push(res.data.data.url);
        }
      }
      if (uploadedUrls.length > 0) {
        setImages((prev) => [...prev, ...uploadedUrls].slice(0, 8));
      }
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      toast.error(apiErr.friendlyMessage || 'Failed to upload image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCapture = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      toast.error('Camera permission is required to capture product photos.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!res.canceled && res.assets.length > 0) {
      await uploadPickedAssets(res.assets);
    }
  };

  const handlePickGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      toast.error('Gallery permission is required to choose product photos.');
      return;
    }
    const remaining = Math.max(1, 8 - images.length);
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.85,
    });
    if (!res.canceled && res.assets.length > 0) {
      await uploadPickedAssets(res.assets);
    }
  };

  const handleSave = async () => {
    const numPrice = Number(price);
    const numStock = parseInt(stock, 10);

    if (title.trim().length < 3) {
      setErrorMsg('Title must be at least 3 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setErrorMsg('Description must be at least 10 characters.');
      return;
    }
    if (!price || Number.isNaN(numPrice) || numPrice <= 0) {
      setErrorMsg('Enter a valid price greater than ৳0.');
      return;
    }
    if (stock === '' || Number.isNaN(numStock) || numStock < 0) {
      setErrorMsg('Enter a valid stock quantity of 0 or more.');
      return;
    }
    if (images.length === 0) {
      setErrorMsg('Upload at least 1 product photo.');
      return;
    }

    const tags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 15);

    setErrorMsg('');
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        price: numPrice,
        stock: numStock,
        category,
        images,
        tags,
        ...(editingProduct ? { isActive } : {}),
      };

      const res = editingProduct
        ? await productApi.update(editingProduct._id, payload)
        : await productApi.create(payload);

      onSuccess(res.data.data.product);
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      setErrorMsg(apiErr.friendlyMessage || 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <SafeAreaView
        edges={['top', 'left', 'right', 'bottom']}
        style={[styles.screen, { backgroundColor: palette.canvas }]}
      >
        <View
          style={[
            styles.header,
            { backgroundColor: palette.surface, borderBottomColor: palette.borderHairline },
          ]}
        >
          <Text style={[styles.headerTitle, { color: palette.inkPrimary }]}>
            {editingProduct ? 'Edit Product' : 'New Product'}
          </Text>
          <Pressable
            onPress={() => {
              if (!busy) onClose();
            }}
            hitSlop={8}
          >
            <X size={20} color={palette.inkSecondary} />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {errorMsg ? (
            <View
              style={[
                styles.errBox,
                { backgroundColor: palette.statusHoldSoft, borderColor: palette.statusHold },
              ]}
            >
              <Text style={[styles.errText, { color: palette.statusHoldText }]}>
                {errorMsg}
              </Text>
            </View>
          ) : null}

          <Input
            label="Product Title"
            placeholder="e.g. Keychron K2 Mechanical Keyboard"
            value={title}
            onChangeText={setTitle}
          />

          <View style={styles.row2}>
            <Input
              label="Price (BDT)"
              placeholder="3500"
              value={price}
              onChangeText={setPrice}
              keyboardType="decimal-pad"
              containerStyle={styles.half}
            />
            <Input
              label="Stock Quantity"
              placeholder="10"
              value={stock}
              onChangeText={setStock}
              keyboardType="number-pad"
              containerStyle={styles.half}
            />
          </View>

          <Text style={[styles.fieldLabel, { color: palette.inkSecondary }]}>Category</Text>
          <View style={styles.categoryGrid}>
            {CATEGORIES.map((cat) => {
              const selected = category === cat;
              return (
                <Pressable
                  key={cat}
                  onPress={() => setCategory(cat)}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: selected ? palette.brandSoft : palette.surface,
                      borderColor: selected ? palette.brand : palette.borderHairline,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.catText,
                      { color: selected ? palette.brandLight : palette.inkSecondary },
                    ]}
                  >
                    {cat}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Input
            label="Description"
            placeholder="Include condition, warranty, dimensions, or included accessories..."
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            style={styles.descInput}
          />

          <Input
            label="Search Tags (comma separated)"
            placeholder="keyboard, wireless, mechanical"
            value={tagsText}
            onChangeText={setTagsText}
          />

          {/* Product Photos */}
          <Text style={[styles.fieldLabel, { color: palette.inkSecondary }]}>
            Photos ({images.length}/8)
          </Text>

          <View style={styles.photoBtnRow}>
            <Button
              title="Camera"
              size="sm"
              variant="secondary"
              disabled={busy || images.length >= 8}
              onPress={handleCapture}
              leftIcon={<Camera size={15} color={palette.inkPrimary} />}
              style={styles.half}
            />
            <Button
              title="Gallery"
              size="sm"
              variant="secondary"
              disabled={busy || images.length >= 8}
              onPress={handlePickGallery}
              leftIcon={<ImagePlus size={15} color={palette.inkPrimary} />}
              style={styles.half}
            />
          </View>

          {uploadingImage ? (
            <View style={styles.uploadBanner}>
              <ActivityIndicator size="small" color={palette.brandLight} />
              <Text style={[styles.uploadText, { color: palette.inkSecondary }]}>
                Uploading product photo...
              </Text>
            </View>
          ) : null}

          {images.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.thumbRow}
            >
              {images.map((uri, idx) => (
                <View key={`${uri}-${idx}`} style={styles.thumbWrap}>
                  <Image source={{ uri }} style={styles.thumbImg} contentFit="cover" />
                  <Pressable
                    onPress={() =>
                      setImages((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                    }
                    style={[styles.removeThumbBtn, { backgroundColor: palette.statusHold }]}
                  >
                    <Trash2 size={11} color={palette.white} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          )}

          {editingProduct ? (
            <View
              style={[
                styles.switchRow,
                { backgroundColor: palette.surface, borderColor: palette.borderHairline },
              ]}
            >
              <View style={styles.switchInfo}>
                <Text style={[styles.switchLabel, { color: palette.inkPrimary }]}>
                  Listing Visible to Buyers
                </Text>
                <Text style={[styles.switchSub, { color: palette.inkTertiary }]}>
                  Hide listing temporarily without deleting order history.
                </Text>
              </View>
              <Switch
                value={isActive}
                onValueChange={setIsActive}
                trackColor={{ false: palette.border, true: palette.brand }}
                thumbColor={palette.white}
              />
            </View>
          ) : null}
        </ScrollView>

        <View
          style={[
            styles.footer,
            { backgroundColor: palette.surface, borderTopColor: palette.borderHairline },
          ]}
        >
          <Button
            title="Cancel"
            variant="secondary"
            disabled={busy}
            onPress={onClose}
            style={styles.half}
          />
          <Button
            title={editingProduct ? 'Save Changes' : 'Publish Product'}
            loading={saving}
            disabled={busy}
            onPress={handleSave}
            style={styles.half}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 17,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 10,
  },
  errBox: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
  },
  errText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  row2: {
    flexDirection: 'row',
    gap: 10,
  },
  half: {
    flex: 1,
  },
  fieldLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
    marginBottom: 4,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  catChip: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  catText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12.5,
    textTransform: 'capitalize',
  },
  descInput: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  photoBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  uploadBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  uploadText: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
  },
  thumbRow: {
    gap: 10,
    paddingVertical: 8,
  },
  thumbWrap: {
    position: 'relative',
    width: 72,
    height: 72,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
    borderRadius: RADII.md,
  },
  removeThumbBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    marginTop: 4,
  },
  switchInfo: {
    flex: 1,
    gap: 2,
  },
  switchLabel: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  switchSub: {
    fontFamily: FONTS.sans,
    fontSize: 12,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
  },
});
