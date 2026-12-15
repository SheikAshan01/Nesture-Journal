'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import AdminModal from '@/components/admin/AdminModal';
import {
  Upload,
  Trash2,
  Copy,
  Check,
  Image as ImageIcon,
  AlertCircle,
  Search,
  Maximize2,
  X,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';

export default function AdminMediaPage() {
  const [images, setImages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [altText, setAltText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [lightboxImg, setLightboxImg] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchMedia = (q = '') => {
    setLoading(true);
    const url = q.trim() ? `/api/media?q=${encodeURIComponent(q.trim())}` : '/api/media';
    fetch(url, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        setImages(data.images || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    fetchMedia();
  }, []);

  const selectFile = (selected: File | null) => {
    if (!selected) return;
    setFile(selected);
    const url = URL.createObjectURL(selected);
    setPreviewUrl(url);
  };

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const totalStorageKb = useMemo(
    () => images.reduce((acc, img) => acc + (Number(img.fileSize) || 0) / 1024, 0),
    [images]
  );

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    setError('');
    setSuccess('');
    setUploading(true);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('alt', altText);

    try {
      const res = await fetch('/api/media', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to upload image.');
        setUploading(false);
        return;
      }

      const origSize = Number(data?.media?.originalSize || file.size || 0);
      const compSize = Number(data?.media?.fileSize || 0);
      const savedPct =
        typeof data?.media?.savedPercent === 'number'
          ? data.media.savedPercent
          : origSize > 0 && compSize > 0
          ? Math.max(0, Math.round(((origSize - compSize) / origSize) * 100))
          : 0;

      if (origSize > 0 && compSize > 0) {
        setSuccess(
          `Uploaded & compressed: ${(origSize / 1024).toFixed(0)} KB -> ${(compSize / 1024).toFixed(0)} KB WebP (-${savedPct}% saved)!`
        );
      } else {
        setSuccess('Image compressed to fast WebP format and saved to your Media Library.');
      }

      setFile(null);
      setPreviewUrl(null);
      setAltText('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      fetchMedia(searchQuery);
      setTimeout(() => setSuccess(''), 5000);
    } catch {
      setError('Upload failed due to a network error.');
    } finally {
      setUploading(false);
    }
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/media/${deleteTarget.id}`, { method: 'DELETE' });
      if (res.ok) {
        setSuccess('Media asset deleted.');
        fetchMedia(searchQuery);
        if (lightboxImg?.id === deleteTarget.id) setLightboxImg(null);
      } else {
        setError('Unable to delete media asset.');
      }
    } catch {
      setError('Network error while deleting media.');
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const copyUrl = (url: string, id: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Executive Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                <ImageIcon size={11} />
                <span>{images.length} Stored Photos</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span>
                  {totalStorageKb >= 1024
                    ? `${(totalStorageKb / 1024).toFixed(1)} MB Total`
                    : `${totalStorageKb.toFixed(0)} KB Total`}
                </span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1877F2] border border-blue-200">
                <span>Auto WebP Compression</span>
              </span>
            </div>
            <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-slate-900 tracking-tight">
              Media Library &amp; Photo Optimizer
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Upload any image format, automatically compress it to fast WebP, and copy ready-to-use image links.
            </p>
          </div>

          <button
            type="button"
            onClick={() => fetchMedia(searchQuery)}
            disabled={loading}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl transition self-start lg:self-auto"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh Library</span>
          </button>
        </div>

        {error && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
            <button onClick={() => setError('')} className="text-rose-700">
              <X size={14} />
            </button>
          </div>
        )}

        {success && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Check size={16} />
              <span>{success}</span>
            </div>
            <button onClick={() => setSuccess('')} className="text-emerald-700">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Drag-and-Drop Upload Card */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif font-bold text-base text-slate-900 flex items-center space-x-2">
              <Upload size={18} className="text-[#008F5A]" />
              <span>Upload New Photo</span>
            </h2>
            <span className="text-[11px] text-slate-500 font-medium">
              Supports JPG, PNG, WebP, AVIF, GIF, BMP, TIFF, SVG, HEIC — Auto-compressed to WebP
            </span>
          </div>

          <form onSubmit={handleUpload} className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) selectFile(dropped);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`lg:col-span-5 border-2 border-dashed rounded-2xl p-4 cursor-pointer transition flex items-center gap-3.5 ${
                isDragging
                  ? 'border-[#1877F2] bg-blue-50/70'
                  : 'border-slate-300 bg-slate-50 hover:bg-slate-100/80'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.heic,.heif,.avif,.webp,.bmp,.tiff,.tif,.gif,.svg,.ico"
                onChange={(e) => selectFile(e.target.files ? e.target.files[0] : null)}
                className="hidden"
              />
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-14 h-12 rounded-xl object-cover border border-slate-200 flex-shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-emerald-50 text-[#008F5A] flex items-center justify-center flex-shrink-0">
                  <Upload size={20} />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800 truncate">
                  {file ? file.name : 'Click or drag any image here'}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {file
                    ? `${(file.size / 1024).toFixed(0)} KB selected`
                    : 'Supports JPG, PNG, WebP, AVIF, GIF, BMP, TIFF, SVG, HEIC'}
                </div>
              </div>
            </div>

            <div className="lg:col-span-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Photo Description (Alt Text)
              </label>
              <input
                type="text"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder="e.g. Commercial glass office towers in Bengaluru"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white transition"
              />
            </div>

            <div className="lg:col-span-3 lg:pt-[22px]">
              <button
                type="submit"
                disabled={uploading || !file}
                className="w-full py-2.5 px-4 bg-[#008F5A] hover:bg-[#006B45] text-white text-xs font-bold rounded-xl shadow-xs transition disabled:opacity-50 btn-press"
              >
                {uploading ? 'Optimizing & Saving...' : 'Upload & Compress'}
              </button>
            </div>
          </form>
        </div>

        {/* Media Grid Card */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-serif font-bold text-base text-slate-900">
              Saved Media Assets ({images.length})
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchMedia(searchQuery);
              }}
              className="relative w-full sm:w-72"
            >
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value === '') fetchMedia('');
                }}
                placeholder="Search by file name or description..."
                className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:outline-none focus:border-[#1877F2] focus:bg-white transition"
              />
            </form>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400 animate-pulse">Loading media library...</div>
          ) : images.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {images.map((img) => {
                const sizeLabel =
                  Number(img.fileSize) > 0 ? `${(Number(img.fileSize) / 1024).toFixed(0)} KB` : 'External WebP';
                return (
                  <div
                    key={img.id}
                    className="group bg-slate-50/70 rounded-2xl border border-slate-200/90 overflow-hidden flex flex-col justify-between hover:shadow-md transition"
                  >
                    <div
                      onClick={() => setLightboxImg(img)}
                      className="aspect-video bg-slate-200 relative overflow-hidden cursor-pointer"
                    >
                      <img
                        src={img.url}
                        alt={img.alt || 'Asset'}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                      <span className="absolute top-2 right-2 p-1 rounded-lg bg-slate-900/65 text-white opacity-0 group-hover:opacity-100 transition">
                        <Maximize2 size={12} />
                      </span>
                    </div>
                    <div className="p-3 space-y-2">
                      <div className="text-xs font-bold text-slate-900 truncate" title={img.alt || img.filename}>
                        {img.alt || img.filename}
                      </div>
                      <div className="text-[10px] text-slate-500 flex items-center justify-between font-mono">
                        <span>{img.width ? `${img.width}x${img.height}` : 'WebP'}</span>
                        <span>{sizeLabel}</span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/80">
                        <button
                          type="button"
                          onClick={() => copyUrl(img.url, img.id)}
                          className="text-[11px] font-bold text-[#1877F2] hover:underline flex items-center space-x-1"
                        >
                          {copiedId === img.id ? <Check size={12} className="text-[#008F5A]" /> : <Copy size={12} />}
                          <span>{copiedId === img.id ? 'Copied!' : 'Copy Link'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(img)}
                          className="text-slate-400 hover:text-rose-600 p-1 rounded-lg hover:bg-rose-50 transition"
                          title="Delete Photo"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-400">
              No photos found in your library yet. Upload an image above to optimize and store it.
            </div>
          )}
        </div>

        {/* Lightbox Preview Modal (Portal Centered) */}
        <AdminModal open={!!lightboxImg} onClose={() => setLightboxImg(null)} maxWidthClass="max-w-2xl">
          {lightboxImg && (
            <div className="bg-white rounded-2xl w-full overflow-hidden shadow-2xl border border-slate-200 animate-fade-in-up">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <div className="font-bold text-sm text-slate-900 truncate pr-4">
                  {lightboxImg.alt || lightboxImg.filename}
                </div>
                <button onClick={() => setLightboxImg(null)} className="text-slate-400 hover:text-slate-700">
                  <X size={18} />
                </button>
              </div>
              <div className="bg-slate-950 flex items-center justify-center max-h-[60vh] overflow-hidden">
                <img
                  src={lightboxImg.url}
                  alt={lightboxImg.alt || 'Preview'}
                  className="max-h-[60vh] w-auto object-contain"
                />
              </div>
              <div className="p-4 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="font-mono text-slate-500">
                  {lightboxImg.width ? `${lightboxImg.width}x${lightboxImg.height}px` : 'WebP'} •{' '}
                  {Number(lightboxImg.fileSize) > 0
                    ? `${(Number(lightboxImg.fileSize) / 1024).toFixed(0)} KB`
                    : 'External WebP'}
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => copyUrl(lightboxImg.url, lightboxImg.id)}
                    className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 bg-[#1877F2] hover:bg-[#166FE5] text-white font-bold rounded-xl transition"
                  >
                    {copiedId === lightboxImg.id ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copiedId === lightboxImg.id ? 'Copied Link!' : 'Copy Image URL'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </AdminModal>

        {/* Delete Confirmation Modal (Portal Centered) */}
        <AdminModal
          open={!!deleteTarget}
          onClose={() => !deleting && setDeleteTarget(null)}
          closeDisabled={deleting}
          maxWidthClass="max-w-md"
        >
          {deleteTarget && (
            <div className="bg-white rounded-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-fade-in-up">
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Delete This Photo?</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    &quot;{deleteTarget.alt || deleteTarget.filename}&quot; will be permanently deleted from local storage.
                  </p>
                </div>
              </div>
              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={executeDelete}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {deleting ? 'Deleting...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          )}
        </AdminModal>
      </div>
    </AdminLayout>
  );
}
