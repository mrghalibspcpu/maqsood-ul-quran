import React from 'react';
import { ArrowDownToLine, CheckCircle2, ExternalLink, Loader2, ShieldAlert, X } from 'lucide-react';
import { toUrduDigits } from '../lib/constants';
import {
  hasNativeUpdater,
  openNativeInstallPermission,
  triggerNativeUpdateInstall,
  type UpdateDownloadEvent,
} from '../lib/native';
import type { AppUpdateInfo } from '../lib/updater';

interface UpdateModalProps {
  info: AppUpdateInfo;
  downloadState: UpdateDownloadEvent | null;
  onStartDownload: () => void;
  onClose: () => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  info,
  downloadState,
  onStartDownload,
  onClose,
}) => {
  const sizeMb = info.apkSizeBytes > 0 ? (info.apkSizeBytes / (1024 * 1024)).toFixed(1) : null;
  const isDownloading = downloadState?.state === 'downloading';
  const needsPerm = downloadState?.state === 'permission_required';
  const hasErr = downloadState?.state === 'error';

  const handleUpdateClick = () => {
    if (!info.apkUrl) {
      window.open(info.releaseUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (hasNativeUpdater()) {
      onStartDownload();
      triggerNativeUpdateInstall(info.apkUrl, info.apkName ?? `Maqsood-ul-Quran-v${info.latestVersion}.apk`);
    } else {
      window.open(info.apkUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="modal-backdrop" onClick={isDownloading ? undefined : onClose}>
      <div className="modal-sheet glass-popover sharp-box update-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="ur-text modal-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ArrowDownToLine size={18} className="cyan-icon" />
            نئی اپ ڈیٹ دستیاب ہے!
          </h3>
          {!isDownloading && (
            <button type="button" className="reader-icon-btn sharp-box" onClick={onClose} aria-label="بند">
              <X size={16} />
            </button>
          )}
        </div>

        <div className="update-version-row ur-text">
          <span className="update-chip sharp-box">موجودہ: v{toUrduDigits(info.currentVersion)}</span>
          <span className="update-arrow">←</span>
          <span className="update-chip update-chip-new sharp-box">
            نیا: v{toUrduDigits(info.latestVersion)}
          </span>
          {sizeMb && <span className="update-size">{sizeMb} MB</span>}
        </div>

        {info.releaseNotes && (
          <div className="update-notes sharp-box ur-text">{info.releaseNotes}</div>
        )}

        {isDownloading && (
          <div className="update-progress-box sharp-box">
            <div className="update-progress-head ur-text">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Loader2 size={13} className="spin" /> اپ ڈیٹ ڈاؤن لوڈ ہو رہی ہے۔۔۔
              </span>
              <span dir="ltr">{downloadState.progress}%</span>
            </div>
            <div className="update-progress-track">
              <div className="update-progress-fill" style={{ width: `${downloadState.progress}%` }} />
            </div>
          </div>
        )}

        {needsPerm && (
          <div className="update-alert sharp-box ur-text">
            <ShieldAlert size={16} />
            <span>براہِ کرم سیٹنگز میں "Install unknown apps" کی اجازت آن کر کے دوبارہ اپ ڈیٹ دبائیں۔</span>
            <button
              type="button"
              className="mini-apply-btn sharp-box ur-text"
              onClick={openNativeInstallPermission}
            >
              اجازت کھولیں
            </button>
          </div>
        )}

        {downloadState?.state === 'ready' && (
          <div className="update-alert update-ok sharp-box ur-text">
            <CheckCircle2 size={16} />
            <span>انسٹالر کھل چکا ہے — اپنے پرانے ورژن کے اوپر "Update" دبائیں (آپ کا تمام ڈیٹا محفوظ رہے گا)۔</span>
          </div>
        )}

        {hasErr && (
          <div className="update-alert update-err sharp-box ur-text">
            <span>{downloadState.message || 'ڈاؤن لوڈ مکمل نہیں ہو سکا، دوبارہ کوشش کریں یا لنک سے ڈاؤن لوڈ کریں۔'}</span>
          </div>
        )}

        <div className="update-actions">
          <button
            type="button"
            className="btn-primary sharp-box ur-text update-cta"
            disabled={isDownloading}
            onClick={handleUpdateClick}
          >
            {isDownloading ? (
              'ڈاؤن لوڈ جاری ہے۔۔۔'
            ) : (
              <>
                <ArrowDownToLine size={15} /> ابھی ایپ کے اندر اپ ڈیٹ کریں
              </>
            )}
          </button>

          <button
            type="button"
            className="mini-glass-pill sharp-box ur-text"
            onClick={() => window.open(info.releaseUrl, '_blank', 'noopener,noreferrer')}
          >
            <ExternalLink size={13} /> ریلیز پیج
          </button>
        </div>
      </div>
    </div>
  );
};
