'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/admin/AdminLayout';
import {
  Plus,
  Eye,
  EyeOff,
  Trash2,
  Compass,
  ExternalLink,
  MoveUp,
  MoveDown,
  Edit,
  Save,
  RefreshCw,
  AlertTriangle,
  X,
} from 'lucide-react';

export default function NavbarSettingsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [label, setLabel] = useState('');
  const [href, setHref] = useState('');
  const [actionMsg, setActionMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Edit modal
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editHref, setEditHref] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirm modal
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchItems = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/settings/navbar', { cache: 'no-store' });
      const data = await res.json();
      if (data?.items) {
        setItems(data.items);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const visibleCount = useMemo(() => items.filter((i) => i.isVisible).length, [items]);

  const handleToggleVisible = async (id: string, current: boolean) => {
    try {
      const res = await fetch('/api/settings/navbar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, isVisible: !current }),
      });
      if (res.ok) {
        setActionMsg({ text: `Menu link is now ${!current ? 'visible' : 'hidden'} on your website.`, type: 'success' });
        fetchItems();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleMove = async (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= items.length) return;

    const currentItem = items[index];
    const swapItem = items[targetIdx];
    const currentOrder = currentItem.order ?? index + 1;
    const swapOrder = swapItem.order ?? targetIdx + 1;

    try {
      await Promise.all([
        fetch('/api/settings/navbar', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: currentItem.id, order: swapOrder === currentOrder ? targetIdx + 1 : swapOrder }),
        }),
        fetch('/api/settings/navbar', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: swapItem.id, order: swapOrder === currentOrder ? index + 1 : currentOrder }),
        }),
      ]);
      setActionMsg({ text: `Moved "${currentItem.label}" ${direction}.`, type: 'success' });
      fetchItems();
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !href.trim()) return;

    try {
      const res = await fetch('/api/settings/navbar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label, href }),
      });
      if (res.ok) {
        setActionMsg({ text: `Menu link "${label}" added successfully.`, type: 'success' });
        setLabel('');
        setHref('');
        fetchItems();
      } else {
        setActionMsg({ text: 'Failed to add menu link.', type: 'error' });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setSavingEdit(true);
    try {
      const res = await fetch('/api/settings/navbar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editingItem.id, label: editLabel, href: editHref }),
      });
      if (res.ok) {
        setActionMsg({ text: `Updated menu link "${editLabel}".`, type: 'success' });
        setEditingItem(null);
        fetchItems();
      } else {
        setActionMsg({ text: 'Failed to update menu link.', type: 'error' });
      }
    } catch {
      setActionMsg({ text: 'Network error while updating menu link.', type: 'error' });
    } finally {
      setSavingEdit(false);
    }
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/settings/navbar?id=${deleteTarget.id}`, { method: 'DELETE' });
      if (res.ok) {
        setActionMsg({ text: `Menu link "${deleteTarget.label}" removed.`, type: 'success' });
        fetchItems();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Executive Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-[#1877F2] border border-blue-200">
                <Compass size={11} />
                <span>{items.length} Menu Links</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span>{visibleCount} Visible on Website</span>
              </span>
            </div>
            <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-slate-900 tracking-tight">
              Navigation Menu Settings
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Add, reorder, show, or hide the top navigation links displayed across desktop and mobile headers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchItems}
              disabled={loading}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold rounded-xl shadow-xs transition"
            >
              <ExternalLink size={13} />
              <span>Preview Live Header</span>
            </Link>
          </div>
        </div>

        {/* Feedback Alert */}
        {actionMsg && (
          <div
            className={`p-3.5 rounded-xl text-xs font-bold flex items-center justify-between animate-fade-in ${
              actionMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            <span>{actionMsg.text}</span>
            <button onClick={() => setActionMsg(null)} className="text-slate-500 hover:text-slate-800">
              <X size={14} />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Add New Link Form */}
          <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
            <h2 className="font-serif font-bold text-base text-[#1C1E21] flex items-center space-x-2">
              <Plus size={18} className="text-[#1877F2]" />
              <span>Add Navigation Link</span>
            </h2>

            <form onSubmit={handleAddItem} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Menu Label *
                </label>
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Market Reports"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Link Destination *
                </label>
                <input
                  type="text"
                  required
                  value={href}
                  onChange={(e) => setHref(e.target.value)}
                  placeholder="e.g. /category/finance"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white transition"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold rounded-xl shadow-xs transition btn-press"
              >
                Add to Navigation Bar
              </button>
            </form>
          </div>

          {/* Active Navigation Items List */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-serif font-bold text-base text-[#1C1E21]">
                Header Menu Links ({items.length})
              </h2>
              <span className="text-[11px] text-slate-500 font-medium">
                Use arrows to change display order
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {loading ? (
                <div className="py-12 text-center text-xs text-slate-400 animate-pulse">Loading navigation menu...</div>
              ) : items.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">No navigation items configured yet.</div>
              ) : (
                items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 transition"
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 font-mono text-xs font-bold flex items-center justify-center flex-shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#1C1E21] truncate">{item.label}</div>
                        <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">{item.href}</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMove(idx, 'up')}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 transition"
                        title="Move Up"
                      >
                        <MoveUp size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === items.length - 1}
                        onClick={() => handleMove(idx, 'down')}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-30 transition"
                        title="Move Down"
                      >
                        <MoveDown size={14} />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleVisible(item.id, item.isVisible)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center space-x-1 border ${
                          item.isVisible
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                        }`}
                        title={item.isVisible ? 'Visible in Header' : 'Hidden from Header'}
                      >
                        {item.isVisible ? <Eye size={13} /> : <EyeOff size={13} />}
                        <span className="text-[11px]">{item.isVisible ? 'Visible' : 'Hidden'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem(item);
                          setEditLabel(item.label || '');
                          setEditHref(item.href || '');
                        }}
                        className="p-1.5 text-slate-500 hover:text-[#1877F2] hover:bg-blue-50 rounded-xl transition"
                        title="Edit Link"
                      >
                        <Edit size={15} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition"
                        title="Remove Link"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Edit Link Modal */}
        {editingItem && (
          <div
            onClick={() => !savingEdit && setEditingItem(null)}
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-fade-in-up"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="font-serif font-bold text-lg text-slate-900">Edit Menu Link</h3>
                <button onClick={() => setEditingItem(null)} className="text-slate-400 hover:text-slate-700">
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Menu Label *</label>
                  <input
                    type="text"
                    required
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#1877F2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Link Destination *</label>
                  <input
                    type="text"
                    required
                    value={editHref}
                    onChange={(e) => setEditHref(e.target.value)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono text-slate-900 focus:outline-none focus:border-[#1877F2]"
                  />
                </div>
                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="inline-flex items-center space-x-1.5 px-5 py-2 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold shadow-xs disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{savingEdit ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {deleteTarget && (
          <div
            onClick={() => !deleting && setDeleteTarget(null)}
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-fade-in-up"
            >
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center flex-shrink-0">
                  <AlertTriangle size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Remove &quot;{deleteTarget.label}&quot;?</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    This link will no longer appear in your website header navigation bar.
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
                  {deleting ? 'Removing...' : 'Confirm Remove'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
