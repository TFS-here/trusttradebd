import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Film, Upload, X } from 'lucide-react-native';
import { disputeApi, productApi, type ApiAxiosError } from '../../api';
import { useTheme } from '../../context/ThemeContext';
import { FONTS, RADII } from '../../theme/tokens';
import { Button } from '../ui/Button';

interface DisputeModalProps {
  visible: boolean;
  orderId: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export const DisputeModal: React.FC<DisputeModalProps> = ({
  visible,
  orderId,
  onSuccess,
  onCancel,
}) => {
  const { palette } = useTheme();
  const [reason, setReason] = useState('');
  const [videoAsset, setVideoAsset] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const busy = uploading || submitting;

  const acceptAsset = (asset: ImagePicker.ImagePickerAsset) => {
    if (asset.fileSize && asset.fileSize > 100 * 1024 * 1024) {
      setErrorMsg('Video file must be under 100 MB.');
      return;
    }
    setVideoAsset(asset);
    setErrorMsg('');
  };

  const handleRecordVideo = async () => {
    const camPerm = await ImagePicker.requestCameraPermissionsAsync();
    if (!camPerm.granted) {
      setErrorMsg('Camera permission is required to record unboxing video proof.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['videos'],
      videoMaxDuration: 120,
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]) {
      acceptAsset(res.assets[0]);
    }
  };

  const handlePickVideo = async () => {
    const libPerm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!libPerm.granted) {
      setErrorMsg('Media library permission is required to choose an unboxing video.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]) {
      acceptAsset(res.assets[0]);
    }
  };

  const handleSubmit = async () => {
    if (reason.trim().length < 5) {
      setErrorMsg('Describe the issue with your order in detail.');
      return;
    }
    if (!videoAsset) {
      setErrorMsg('Upload or record an unboxing video as proof.');
      return;
    }

    setErrorMsg('');
    try {
      setUploading(true);
      setUploadProgress(0);

      const form = new FormData();
      form.append('video', {
        uri: videoAsset.uri,
        name: videoAsset.fileName || `dispute-${Date.now()}.mp4`,
        type: videoAsset.mimeType || 'video/mp4',
      } as unknown as Blob);

      const upRes = await productApi.uploadVideo(form, (pct) => {
        setUploadProgress(pct);
      });
      const unboxingVideoUrl = upRes.data.data.url;
      setUploading(false);

      setSubmitting(true);
      await disputeApi.submit({
        orderId,
        reason: reason.trim(),
        unboxingVideoUrl,
      });

      setReason('');
      setVideoAsset(null);
      onSuccess();
    } catch (err) {
      const apiErr = err as ApiAxiosError;
      setErrorMsg(apiErr.friendlyMessage || 'Could not submit dispute.');
    } finally {
      setUploading(false);
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) onCancel();
      }}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: palette.inkPrimary }]}>
                Raise an Escrow Dispute
              </Text>
              <Text style={[styles.sub, { color: palette.inkSecondary }]}>
                Freezes payout while admin reviews your unboxing video.
              </Text>
            </View>
            <Pressable
              onPress={() => {
                if (!busy) onCancel();
              }}
              hitSlop={8}
            >
              <X size={18} color={palette.inkTertiary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <Text style={[styles.label, { color: palette.inkSecondary }]}>
              What went wrong?
            </Text>
            <TextInput
              value={reason}
              onChangeText={setReason}
              placeholder="Explain missing parts, damaged condition, or wrong product received..."
              placeholderTextColor={palette.inkTertiary}
              multiline
              style={[
                styles.reasonInput,
                {
                  backgroundColor: palette.surfaceSunken,
                  borderColor: palette.border,
                  color: palette.inkPrimary,
                },
              ]}
            />

            <Text style={[styles.label, { color: palette.inkSecondary }]}>
              Unboxing Video Proof (max 100 MB)
            </Text>

            <View style={styles.pickerRow}>
              <Button
                title="Record Video"
                variant="secondary"
                size="sm"
                disabled={busy}
                onPress={handleRecordVideo}
                leftIcon={<Camera size={15} color={palette.inkPrimary} />}
                style={styles.flexBtn}
              />
              <Button
                title="Choose File"
                variant="secondary"
                size="sm"
                disabled={busy}
                onPress={handlePickVideo}
                leftIcon={<Upload size={15} color={palette.inkPrimary} />}
                style={styles.flexBtn}
              />
            </View>

            {videoAsset ? (
              <View
                style={[
                  styles.fileBox,
                  { backgroundColor: palette.surfaceRaised, borderColor: palette.brand },
                ]}
              >
                <Film size={16} color={palette.brandLight} />
                <Text numberOfLines={1} style={[styles.fileName, { color: palette.inkPrimary }]}>
                  {videoAsset.fileName || 'Unboxing video ready'}
                </Text>
                {videoAsset.fileSize ? (
                  <Text style={[styles.fileSize, { color: palette.inkTertiary }]}>
                    {(videoAsset.fileSize / (1024 * 1024)).toFixed(1)} MB
                  </Text>
                ) : null}
              </View>
            ) : null}

            {uploading && (
              <View style={styles.progressWrap}>
                <View style={[styles.track, { backgroundColor: palette.borderHairline }]}>
                  <View
                    style={[
                      styles.fill,
                      { width: `${uploadProgress}%`, backgroundColor: palette.brandLight },
                    ]}
                  />
                </View>
                <Text style={[styles.progressLabel, { color: palette.inkSecondary }]}>
                  Uploading video proof... {uploadProgress}%
                </Text>
              </View>
            )}

            {errorMsg ? (
              <Text style={[styles.errText, { color: palette.statusHoldText }]}>
                {errorMsg}
              </Text>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <Button
              title="Cancel"
              variant="secondary"
              disabled={busy}
              onPress={onCancel}
              style={styles.flexBtn}
            />
            <Button
              title={uploading ? 'Uploading...' : submitting ? 'Submitting...' : 'Submit Dispute'}
              variant="danger"
              loading={busy}
              onPress={handleSubmit}
              style={styles.flexBtn}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 18,
    maxHeight: '85%',
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  title: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 17,
  },
  sub: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
    marginTop: 2,
  },
  body: {
    gap: 10,
  },
  label: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  reasonInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 12,
    minHeight: 90,
    fontFamily: FONTS.sans,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  pickerRow: {
    flexDirection: 'row',
    gap: 8,
  },
  flexBtn: {
    flex: 1,
  },
  fileBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 10,
  },
  fileName: {
    flex: 1,
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  fileSize: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
  },
  progressWrap: {
    gap: 4,
  },
  track: {
    height: 6,
    borderRadius: RADII.sm,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
  progressLabel: {
    fontFamily: FONTS.mono,
    fontSize: 11.5,
  },
  errText: {
    fontFamily: FONTS.sans,
    fontSize: 12.5,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
