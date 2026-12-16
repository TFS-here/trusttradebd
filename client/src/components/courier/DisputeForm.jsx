import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Film, Upload, X } from 'lucide-react';
import axios from 'axios';
import Button from '../ui/Button';

const API = import.meta.env.VITE_API_URL || '/api';

/**
 * DisputeForm (Level 2 modal)
 * Submits a dispute reason and unboxing proof video.
 */
const DisputeForm = ({ orderId, onSuccess, onCancel }) => {
  const [reason, setReason] = useState('');
  const [videoFile, setVideoFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && !uploading && !submitting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [uploading, submitting, onCancel]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) {
      setError('Video file must be under 100 MB');
      return;
    }
    setVideoFile(file);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Describe the problem with your order');
      return;
    }
    if (!videoFile) {
      setError('Upload an unboxing video as proof');
      return;
    }

    setError('');
    const token = localStorage.getItem('tt_token');

    try {
      setUploading(true);
      setUploadProgress(0);
      const formData = new FormData();
      formData.append('video', videoFile);
      const uploadRes = await axios.post(`${API}/upload/video`, formData, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setUploadProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      });
      const videoUrl = uploadRes.data.data.url;
      setUploading(false);

      setSubmitting(true);
      await axios.post(
        `${API}/disputes`,
        { orderId, reason: reason.trim(), unboxingVideoUrl: videoUrl },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      onSuccess();
    } catch (err) {
      setUploading(false);
      setSubmitting(false);
      setError(err.response?.data?.message || 'Could not submit dispute. Try again.');
    }
  };

  const busy = uploading || submitting;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dispute-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        onClick={() => {
          if (!busy) onCancel();
        }}
        className="fixed inset-0 bg-canvas-light/70 dark:bg-canvas/70"
      />

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 6 }}
        transition={{ duration: 0.15, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[560px] rounded-lg bg-surface-light dark:bg-surface-raised border border-border-light dark:border-border shadow-overlay-light dark:shadow-overlay p-6 space-y-5"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="dispute-modal-title"
              className="text-[18px]/[1.4] font-semibold text-ink-primary-light dark:text-ink-primary"
            >
              Raise a problem
            </h2>
            <p className="text-[13px]/[1.5] text-ink-secondary-light dark:text-ink-secondary mt-1">
              Describe what arrived and upload your continuous unboxing video for admin review.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close dispute dialog"
            className="p-1 -mr-1 -mt-1 rounded-sm text-ink-tertiary-light dark:text-ink-tertiary hover:text-ink-primary-light dark:hover:text-ink-primary disabled:opacity-40 transition-colors duration-150"
          >
            <X aria-hidden="true" className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Plain textarea */}
          <div>
            <label
              htmlFor="dispute-reason"
              className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5"
            >
              Problem description
            </label>
            <textarea
              id="dispute-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain what is wrong with the item (damaged parcel, wrong model, missing accessories)"
              rows={4}
              disabled={busy}
              className="w-full rounded-sm px-3.5 py-3 text-[15px]/[1.5] bg-surface-light dark:bg-surface border border-border-light dark:border-border text-ink-primary-light dark:text-ink-primary placeholder:text-ink-tertiary-light dark:placeholder:text-ink-tertiary focus:outline-none focus:border-brand-400 resize-none disabled:opacity-60"
            />
          </div>

          {/* Video upload */}
          <div>
            <span className="block text-[13px]/[1.5] font-medium text-ink-secondary-light dark:text-ink-secondary mb-1.5">
              Unboxing video (max 100 MB)
            </span>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
              className={`w-full border border-dashed rounded-md px-4 py-5 text-center transition-colors duration-150 disabled:opacity-60 ${
                videoFile
                  ? 'border-brand-light-500 dark:border-brand-500 bg-surface-light dark:bg-surface'
                  : 'border-border-light dark:border-border hover:border-brand-400 bg-canvas-light/50 dark:bg-surface/50'
              }`}
            >
              <input
                ref={fileRef}
                type="file"
                accept="video/mp4,video/quicktime,video/webm,video/x-msvideo,video/x-matroska"
                onChange={handleFileChange}
                className="hidden"
              />
              {videoFile ? (
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 text-[14px] font-medium text-ink-primary-light dark:text-ink-primary">
                    <Film aria-hidden="true" className="w-4 h-4 text-brand-light-500 dark:text-brand-400" strokeWidth={1.5} />
                    <span className="truncate max-w-[340px]">{videoFile.name}</span>
                  </div>
                  <p className="font-mono tabular-nums text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                    {(videoFile.size / 1024 / 1024).toFixed(1)} MB — click to replace
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Upload
                    aria-hidden="true"
                    className="w-5 h-5 mx-auto text-ink-tertiary-light dark:text-ink-tertiary"
                    strokeWidth={1.5}
                  />
                  <p className="text-[14px] font-medium text-ink-primary-light dark:text-ink-primary">
                    Select unboxing video
                  </p>
                  <p className="text-[12px] text-ink-tertiary-light dark:text-ink-tertiary">
                    MP4, MOV, or WebM up to 100 MB
                  </p>
                </div>
              )}
            </button>
          </div>

          {/* Real upload progress bar with mono percentage */}
          {uploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-[12px] text-ink-secondary-light dark:text-ink-secondary">
                <span>Uploading unboxing video</span>
                <span className="font-mono tabular-nums font-medium">{uploadProgress}%</span>
              </div>
              <div className="h-1.5 bg-border-hairline-light dark:bg-border-hairline rounded-sm overflow-hidden">
                <div
                  className="h-full bg-brand-light-500 dark:bg-brand-500 origin-left transition-transform duration-150"
                  style={{ transform: `scaleX(${uploadProgress / 100})` }}
                />
              </div>
            </div>
          )}

          {/* Escrow hold notice */}
          <p className="border-l-2 border-seal-light dark:border-seal pl-3 text-[13px]/[1.5] text-ink-secondary-light dark:text-ink-secondary">
            Escrow funds remain locked until an admin reviews your video and issues a decision.
          </p>

          {error && (
            <p
              role="alert"
              className="text-[13px] text-status-hold-light dark:text-[#D17B84] border border-status-hold-light dark:border-status-hold rounded-sm px-3.5 py-2.5"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={onCancel} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={submitting} disabled={busy}>
              {uploading ? `Uploading ${uploadProgress}%` : submitting ? 'Submitting' : 'Submit dispute'}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

export default DisputeForm;
