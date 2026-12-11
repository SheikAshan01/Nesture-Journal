'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import AdminLayout from '@/components/admin/AdminLayout';
import {
  Plus,
  Trash2,
  Edit,
  AlertCircle,
  CheckCircle,
  FolderTree,
  Search,
  ExternalLink,
  RefreshCw,
  X,
  Save,
  AlertTriangle,
} from 'lucide-react';

const PRESET_COLORS = [
  '#008F5A',
  '#1877F2',
  '#1E40AF',
  '#7C3AED',
  '#D97706',
  '#DC2626',
  '#0284C7',
  '#059669',
  '#475569',
];

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#008F5A');
  const [description, setDescription] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Edit modal state
  const [editingCat, setEditingCat] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    color: '#008F5A',
    description: '',
    seoTitle: '',
    seoDescription: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirm modal state
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCategories = () => {
    setLoading(true);
    fetch('/api/categories', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        setCategories(data.categories || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const totalStories = useMemo(
    () => categories.reduce((sum, c) => sum + (c._count?.articles ?? 0), 0),
    [categories]
  );

  const filteredCategories = useMemo(() => {
    if (!searchQuery.trim()) return categories;
    const q = searchQuery.toLowerCase();
    return categories.filter((c) => {
      const subs = (c.subcategories || []).map((s: any) => s.name).join(' ');
      return `${c.name} ${c.slug} ${c.description || ''} ${subs}`.toLowerCase().includes(q);
    });
  }, [categories, searchQuery]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, color, description }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to create section.');
        return;
      }

      setMessage(`Section "${name}" created and ready for stories.`);
      setName('');
      setDescription('');
      fetchCategories();
      setTimeout(() => setMessage(''), 3500);
    } catch {
      setError('Network error occurred.');
    }
  };

  const openEditModal = (cat: any) => {
    setEditingCat(cat);
    setEditForm({
      name: cat.name || '',
      color: cat.color || '#008F5A',
      description: cat.description || '',
      seoTitle: cat.seoTitle || '',
      seoDescription: cat.seoDescription || '',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat) return;
    setSavingEdit(true);
    setError('');
    setMessage('');

    try {
      const res = await fetch(`/api/categories/${editingCat.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to update section.');
      } else {
        setMessage(`Updated section "${editForm.name}".`);
        setEditingCat(null);
        fetchCategories();
        setTimeout(() => setMessage(''), 3500);
      }
    } catch {
      setError('Network error while updating section.');
    } finally {
      setSavingEdit(false);
    }
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    setMessage('');

    try {
      const res = await fetch(`/api/categories/${deleteTarget.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to delete section.');
      } else {
        setMessage(`Section "${deleteTarget.name}" removed.`);
        fetchCategories();
        setTimeout(() => setMessage(''), 3500);
      }
    } catch {
      setError('Network error occurred.');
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
                <FolderTree size={11} />
                <span>{categories.length} Active News Sections</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span>{totalStories.toLocaleString('en-IN')} Total Stories</span>
              </span>
            </div>
            <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-slate-900 tracking-tight">
              Categories &amp; Editorial Sections
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Organize your real estate news into clear sections, customize badge colors, and edit search descriptions.
            </p>
          </div>

          <button
            type="button"
            onClick={fetchCategories}
            disabled={loading}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl transition self-start lg:self-auto"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Refresh List</span>
          </button>
        </div>

        {message && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl flex items-center justify-between animate-fade-in">
            <div className="flex items-center space-x-2">
              <CheckCircle size={16} className="text-emerald-600 flex-shrink-0" />
              <span>{message}</span>
            </div>
            <button onClick={() => setMessage('')} className="text-emerald-700 hover:text-emerald-950">
              <X size={14} />
            </button>
          </div>
        )}

        {error && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl flex items-center justify-between animate-fade-in">
            <div className="flex items-center space-x-2">
              <AlertCircle size={16} className="text-rose-600 flex-shrink-0" />
              <span>{error}</span>
            </div>
            <button onClick={() => setError('')} className="text-rose-700 hover:text-rose-950">
              <X size={14} />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Create Category Form */}
          <div className="lg:col-span-4 bg-white p-6 rounded-2xl border border-slate-200/90 shadow-xs space-y-4">
            <h2 className="font-serif font-bold text-base text-[#1C1E21] flex items-center space-x-2">
              <Plus size={18} className="text-[#008F5A]" />
              <span>Create New Section</span>
            </h2>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Section Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Industrial & Logistics"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white transition"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Badge Color
                </label>
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white"
                    />
                    <input
                      type="text"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        className={`w-6 h-6 rounded-lg border transition hover:scale-110 ${
                          color === c ? 'ring-2 ring-slate-900 border-white' : 'border-slate-300'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Short Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Warehousing, supply chains & industrial park updates"
                  className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2] focus:bg-white transition"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-[#008F5A] hover:bg-[#006B45] text-white text-xs font-bold rounded-xl shadow-xs transition btn-press"
              >
                Create Section
              </button>
            </form>
          </div>

          {/* Categories List */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif font-bold text-base text-[#1C1E21]">
                  Active Sections ({filteredCategories.length})
                </h2>
                <p className="text-[11px] text-slate-500">Click Edit to update colors, names, or search descriptions</p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search sections..."
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs focus:outline-none focus:border-[#1877F2]"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {loading ? (
                <div className="py-12 text-center text-xs text-slate-400 animate-pulse">Loading sections...</div>
              ) : filteredCategories.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">No matching sections found.</div>
              ) : (
                filteredCategories.map((cat) => (
                  <div
                    key={cat.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition"
                  >
                    <div className="flex items-start space-x-3.5 min-w-0">
                      <span
                        className="w-4 h-4 rounded-full flex-shrink-0 shadow-xs mt-1 ring-2 ring-white border border-slate-200"
                        style={{ backgroundColor: cat.color || '#008F5A' }}
                      ></span>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#1C1E21] flex flex-wrap items-center gap-2">
                          <span>{cat.name}</span>
                          <span className="text-[11px] font-mono text-slate-400 font-normal">
                            /category/{cat.slug}
                          </span>
                          {cat.seoTitle && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              SEO Ready
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                          {cat.description || 'No description added yet.'}
                        </div>
                        {cat.subcategories?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {cat.subcategories.map((sub: any) => (
                              <span
                                key={sub.id}
                                className="px-2 py-0.5 rounded-md text-[10px] bg-slate-100 text-slate-600 font-semibold border border-slate-200/70"
                              >
                                {sub.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 flex-shrink-0">
                      <Link
                        href={`/admin/articles?category=${encodeURIComponent(cat.slug)}`}
                        className="text-xs font-bold text-slate-700 hover:text-[#1877F2] bg-slate-100 hover:bg-blue-50 px-3 py-1.5 rounded-xl transition inline-flex items-center space-x-1"
                      >
                        <span>{cat._count?.articles ?? 0} stories</span>
                        <ExternalLink size={11} />
                      </Link>
                      <button
                        type="button"
                        onClick={() => openEditModal(cat)}
                        className="p-2 text-slate-500 hover:text-[#1877F2] hover:bg-blue-50 rounded-xl transition"
                        title="Edit Section"
                      >
                        <Edit size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(cat)}
                        className="p-2 text-slate-400 hover:text-rose-600 rounded-xl hover:bg-rose-50 transition"
                        title="Delete section (only if empty)"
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

        {/* Edit Category Modal */}
        {editingCat && (
          <div
            onClick={() => !savingEdit && setEditingCat(null)}
            className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-2xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-fade-in-up"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="font-serif font-bold text-lg text-slate-900">Edit Section: {editingCat.name}</h3>
                <button onClick={() => setEditingCat(null)} className="text-slate-400 hover:text-slate-700">
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Section Name *</label>
                    <input
                      type="text"
                      required
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#1877F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Badge Color</label>
                    <div className="flex items-center space-x-2">
                      <input
                        type="color"
                        value={editForm.color}
                        onChange={(e) => setEditForm({ ...editForm, color: e.target.value })}
                        className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white"
                      />
                      <input
                        type="text"
                        value={editForm.color}
                        onChange={(e) => setEditForm({ ...editForm, color: e.target.value })}
                        className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={editForm.description}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2]"
                  />
                </div>

                <div className="pt-2 border-t border-slate-100 space-y-3">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Search Engine Optimization (Optional)
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">SEO Page Title</label>
                    <input
                      type="text"
                      value={editForm.seoTitle}
                      onChange={(e) => setEditForm({ ...editForm, seoTitle: e.target.value })}
                      placeholder="e.g. Residential Real Estate News India | Nesture Journal"
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">SEO Meta Description</label>
                    <textarea
                      rows={2}
                      value={editForm.seoDescription}
                      onChange={(e) => setEditForm({ ...editForm, seoDescription: e.target.value })}
                      placeholder="Concise summary shown in Google search results..."
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-[#1877F2]"
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingCat(null)}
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
                  <h3 className="font-bold text-base text-slate-900">Delete &quot;{deleteTarget.name}&quot;?</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {(deleteTarget._count?.articles ?? 0) > 0
                      ? `This section currently has ${deleteTarget._count.articles} stories assigned. Only empty sections can be deleted.`
                      : 'This empty news section will be removed permanently.'}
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
                  {deleting ? 'Removing...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
