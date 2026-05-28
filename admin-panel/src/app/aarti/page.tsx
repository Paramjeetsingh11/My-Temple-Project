'use client';

import { useEffect, useState, useCallback } from 'react';
import { api } from '@/lib/api';
import { getStoredUser } from '@/lib/auth-storage';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import {
  Clock, Search, Plus, Filter, Edit2, Trash2, Shield, User, CheckCircle2,
  Send, XCircle, RefreshCw, Eye, History, GitBranch,
  ArrowRight, Info, FileText
} from 'lucide-react';
import toast from 'react-hot-toast';
import { ImageWithFallback } from '@/components/ui/ImageWithFallback';

// Status badge styles
const STATUS_STYLES: Record<string, string> = {
  DRAFT:      'bg-slate-100 text-slate-700 border-slate-200',
  SUBMITTED:  'bg-blue-100 text-blue-700 border-blue-200',
  PENDING:    'bg-amber-100 text-amber-700 border-amber-200',
  APPROVED:   'bg-emerald-100 text-emerald-700 border-emerald-200',
  PUBLISHED:  'bg-green-100 text-green-700 border-green-200',
  REJECTED:   'bg-rose-100 text-rose-700 border-rose-200',
  WITHDRAWN:  'bg-gray-100 text-gray-600 border-gray-200',
  RESUBMITTED:'bg-violet-100 text-violet-700 border-violet-200',
  active:     'bg-emerald-100 text-emerald-700 border-emerald-200',
  inactive:   'bg-amber-100 text-amber-700 border-amber-200',
};

const StatusPill = ({ status }: { status: string }) => (
  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_STYLES[status] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
    {status}
  </span>
);

const EMPTY_FORM = { aarti_name: '', start_time: '06:00', end_time: '07:00', description: '' };

const stableListKey = (prefix: string, item: any, index: number, fields: string[] = []) => {
  const parts = fields
    .map((field) => item?.[field])
    .filter((value) => value !== undefined && value !== null && value !== '');

  if (item?.id !== undefined && item?.id !== null && item?.id !== '') {
    parts.unshift(item.id);
  }

  return `${prefix}-${parts.join('-') || 'item'}-${index}`;
};

export default function AartiPage() {
  /* ── State ──────────────────────────────────────────── */
  const [user, setUser]                     = useState<any>(null);
  const [temples, setTemples]               = useState<any[]>([]);
  const [selectedTemple, setSelectedTemple] = useState<any>(null);
  const [aartis, setAartis]                 = useState<any[]>([]);
  const [myDrafts, setMyDrafts]             = useState<any[]>([]);
  const [reviewQueue, setReviewQueue]       = useState<any[]>([]);
  const [loading, setLoading]               = useState(true);
  const [actionLoading, setActionLoading]   = useState<number|null>(null);

  const [templeSearch, setTempleSearch]     = useState('');
  const [aartiSearch, setAartiSearch]       = useState('');
  const [activeTab, setActiveTab]           = useState<'schedule'|'drafts'|'review'>('schedule');

  // Draft modal
  const [isModalOpen, setIsModalOpen]       = useState(false);
  const [modalMode, setModalMode]           = useState<'ADD'|'EDIT_DRAFT'>('ADD');
  const [editingDraftId, setEditingDraftId] = useState<number|null>(null);
  const [editingAartiId, setEditingAartiId] = useState<number|null>(null);
  const [formData, setFormData]             = useState(EMPTY_FORM);

  // Detail panel
  const [detailDraft, setDetailDraft]       = useState<any>(null);
  const [detailVersions, setDetailVersions] = useState<any[]>([]);
  const [isDetailOpen, setIsDetailOpen]     = useState(false);
  const [rejectReason, setRejectReason]     = useState('');
  const [approveNotes, setApproveNotes]     = useState('');
  const [showRejectBox, setShowRejectBox]   = useState(false);

  const isOperator   = user?.role === 'operator';
  const isTrustee    = user?.role === 'trustee';
  const isSuperAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  /* ── Load Data ──────────────────────────────────────── */
  const loadTempleAartis = useCallback(async (temple: any) => {
    try {
      const data = await api.getAartisByTemple(temple.id);
      setAartis(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to load aarti schedule');
    }
  }, []);

  const loadDrafts = useCallback(async () => {
    try {
      if (isOperator) {
        const data = await api.getMyAartiDrafts();
        setMyDrafts(Array.isArray(data) ? data : []);
      }
      if (isTrustee || isSuperAdmin) {
        const data = await api.getAartiReviewQueue();
        setReviewQueue(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore; non-critical
    }
  }, [isOperator, isTrustee, isSuperAdmin]);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const currentUser = getStoredUser();
      setUser(currentUser);

      const templesRaw = await api.getTemples();
      // Deduplicate by ID — guard against any backend JOIN returning the same temple twice
      const uniqueMap = new Map<number, any>();
      (Array.isArray(templesRaw) ? templesRaw : []).forEach((t: any) => {
        if (!uniqueMap.has(t.id)) uniqueMap.set(t.id, t);
      });
      const templesData = Array.from(uniqueMap.values());
      setTemples(templesData);
      if (templesData.length > 0) {
        setSelectedTemple(templesData[0]);
        await loadTempleAartis(templesData[0]);
      }
    } catch {
      toast.error('Failed to initialize aarti management');
    } finally {
      setLoading(false);
    }
  }, [loadTempleAartis]);

  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => {
    if (user) loadDrafts();
  }, [user, loadDrafts]);

  const handleTempleSelect = async (temple: any) => {
    setSelectedTemple(temple);
    await loadTempleAartis(temple);
  };

  /* ── Operator: Draft Actions ────────────────────────── */
  const openAddModal = () => {
    setModalMode('ADD');
    setEditingDraftId(null);
    setEditingAartiId(null);
    setFormData(EMPTY_FORM);
    setIsModalOpen(true);
  };

  const openEditDraftModal = (draft: any) => {
    const content = draft.draft_content_json || {};
    setModalMode('EDIT_DRAFT');
    setEditingDraftId(draft.id);
    setEditingAartiId(draft.aarti_id || null);
    setFormData({
      aarti_name:  content.aarti_name  || '',
      start_time:  (content.start_time || '06:00').substring(0,5),
      end_time:    (content.end_time   || '07:00').substring(0,5),
      description: content.description || ''
    });
    setIsModalOpen(true);
  };

  const handleModalSubmit = async () => {
    if (!formData.aarti_name || !formData.start_time || !formData.end_time) {
      toast.error('Please fill all required fields');
      return;
    }
    if (!selectedTemple && modalMode === 'ADD') {
      toast.error('Please select a temple first');
      return;
    }

    try {
      if (isOperator) {
        if (modalMode === 'ADD') {
          await api.createAartiDraft({
            temple_id: selectedTemple.id,
            content: { ...formData }
          });
          toast.success('Draft created — submit it for approval when ready');
        } else if (editingDraftId) {
          await api.updateAartiDraft(editingDraftId, { content: { ...formData } });
          toast.success('Draft updated');
        }
        loadDrafts();
      } else {
        // Trustee / Super Admin: direct create or update
        if (modalMode === 'ADD') {
          await api.addAarti({ ...formData, temple_id: selectedTemple.id });
          toast.success('Aarti added successfully');
        } else if (editingAartiId) {
          await api.updateAarti(editingAartiId, { ...formData, temple_id: selectedTemple.id });
          toast.success('Aarti updated successfully');
        }
        await loadTempleAartis(selectedTemple);
      }
      setIsModalOpen(false);
    } catch (err: any) {
      toast.error(err.message || 'Operation failed');
    }
  };

  const handleSubmitDraft = async (draftId: number) => {
    setActionLoading(draftId);
    try {
      await api.submitAartiDraft(draftId);
      toast.success('Draft submitted for trustee review');
      loadDrafts();
    } catch (err: any) {
      toast.error(err.message || 'Submit failed');
    } finally {
      setActionLoading(null);
    }
  };

  const handleWithdrawDraft = async (draftId: number) => {
    if (!confirm('Withdraw this submission?')) return;
    setActionLoading(draftId);
    try {
      await api.withdrawAartiDraft(draftId);
      toast.success('Draft withdrawn');
      loadDrafts();
    } catch (err: any) {
      toast.error(err.message || 'Withdraw failed');
    } finally {
      setActionLoading(null);
    }
  };

  /* ── Trustee: Review Actions ────────────────────────── */
  const openReviewDetail = async (draft: any) => {
    setDetailDraft(draft);
    setRejectReason('');
    setApproveNotes('');
    setShowRejectBox(false);
    setIsDetailOpen(true);
    if (draft.aarti_id) {
      try {
        const versions = await api.getAartiVersions(draft.aarti_id);
        setDetailVersions(Array.isArray(versions) ? versions : []);
      } catch { setDetailVersions([]); }
    }
  };

  const handleApprove = async () => {
    if (!detailDraft) return;
    setActionLoading(detailDraft.id);
    try {
      await api.approveAartiDraft(detailDraft.id, approveNotes);
      toast.success('Aarti approved and published ✓');
      setIsDetailOpen(false);
      await loadDrafts();

      const approvedTemple =
        temples.find((temple) => Number(temple.id) === Number(detailDraft.temple_id)) ||
        selectedTemple;

      if (approvedTemple) {
        setSelectedTemple(approvedTemple);
        await loadTempleAartis(approvedTemple);
        setActiveTab('schedule');
      }
    } catch (err: any) {
      toast.error(err.message || 'Approval failed');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    if (!detailDraft) return;
    if (!rejectReason.trim()) { toast.error('Rejection reason is required'); return; }
    setActionLoading(detailDraft.id);
    try {
      await api.rejectAartiDraft(detailDraft.id, rejectReason);
      toast.success('Draft rejected');
      setIsDetailOpen(false);
      loadDrafts();
    } catch (err: any) {
      toast.error(err.message || 'Reject failed');
    } finally {
      setActionLoading(null);
    }
  };

  /* ── Delete (Trustee/Admin only) ────────────────────── */
  const handleDelete = async (id: number) => {
    if (!confirm('Delete this aarti schedule? This cannot be undone.')) return;
    try {
      await api.deleteAarti(id);
      toast.success('Aarti deleted');
      if (selectedTemple) loadTempleAartis(selectedTemple);
    } catch (err: any) {
      toast.error(err.message || 'Delete failed');
    }
  };

  /* ── Filtered Data ──────────────────────────────────── */
  const filteredTemples = temples.filter(t => t.name.toLowerCase().includes(templeSearch.toLowerCase()));
  const filteredAartis  = aartis.filter(a => a.aarti_name.toLowerCase().includes(aartiSearch.toLowerCase()));

  /* ── Tab logic ──────────────────────────────────────── */
  const tabs = [
    { id: 'schedule', label: 'Live Schedule', count: filteredAartis.length },
    ...(isOperator ? [{ id: 'drafts',   label: 'My Drafts',     count: myDrafts.length }] : []),
    ...((isTrustee || isSuperAdmin) ? [{ id: 'review', label: 'Review Queue', count: reviewQueue.length }] : []),
  ] as { id: string; label: string; count: number }[];

  /* ── Diff helper ────────────────────────────────────── */
  const diffFields = (prev: any, next: any) => {
    const fields = ['aarti_name','start_time','end_time','description'];
    return fields.filter(f => (prev?.[f] ?? '') !== (next?.[f] ?? '')).map(f => ({
      field: f,
      before: prev?.[f] ?? '—',
      after:  next?.[f] ?? '—'
    }));
  };

  /* ── Render ─────────────────────────────────────────── */
  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 flex items-center gap-3">
            Aarti Management
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-orange-100 text-orange-700 border border-orange-200">Phase 7</span>
          </h1>
          <p className="text-gray-500 mt-1">
            {isOperator ? 'Create & submit aarti drafts for trustee approval.' : 'Governed aarti schedule management with approval workflow.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="bg-white border rounded-lg px-3 py-1.5 flex items-center gap-2 text-sm text-gray-600 shadow-sm">
            {isSuperAdmin ? <Shield className="w-4 h-4 text-purple-600" /> : <User className="w-4 h-4 text-blue-600" />}
            <span className="font-medium capitalize">{user?.role} Mode</span>
          </div>
          <Button
            id="btn-add-aarti"
            className="bg-orange-600 hover:bg-orange-700 text-white shadow-lg shadow-orange-200 gap-2"
            onClick={openAddModal}
            disabled={!selectedTemple}
          >
            <Plus className="w-4 h-4" />
            {isOperator ? 'Create Draft' : 'Add Aarti'}
          </Button>
        </div>
      </div>

      {/* ── Main Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Temple Sidebar */}
        <Card className="lg:col-span-1 border-none shadow-xl bg-gray-50/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-400" />Temple Filter
            </CardTitle>
            <div className="relative mt-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Find temple..."
                className="pl-9 h-10 border-none bg-white shadow-sm focus-visible:ring-orange-500"
                value={templeSearch}
                onChange={(e) => setTempleSearch(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent className="p-2">
            <div className="space-y-1 max-h-[600px] overflow-y-auto pr-2">
              {filteredTemples.map((temple, index) => (
                <button
                  key={stableListKey('temple', temple, index, ['name', 'location'])}
                  onClick={() => handleTempleSelect(temple)}
                  className={`w-full text-left p-3 rounded-xl transition-all duration-200 flex items-center gap-3 group ${
                    selectedTemple?.id === temple.id
                      ? 'bg-white shadow-md ring-1 ring-orange-500/20'
                      : 'hover:bg-white/80'
                  }`}
                >
                  <div className="relative">
                    <ImageWithFallback src={temple.image} alt={temple.name} className="w-11 h-11 rounded-xl object-cover shadow-sm" />
                    {selectedTemple?.id === temple.id && (
                      <div className="absolute -top-1 -right-1 w-3 h-3 bg-orange-500 rounded-full border-2 border-white" />
                    )}
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <p className={`font-bold text-sm truncate ${selectedTemple?.id === temple.id ? 'text-orange-600' : 'text-gray-700'}`}>
                      {temple.name}
                    </p>
                    <p className="text-[11px] text-gray-400 truncate">{temple.location}</p>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Main Content */}
        <Card className="lg:col-span-3 border-none shadow-xl">
          {/* Tabs */}
          <div className="flex gap-1 p-4 border-b bg-gray-50/30">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 ${
                  activeTab === tab.id
                    ? 'bg-orange-600 text-white shadow-md'
                    : 'text-gray-500 hover:bg-white hover:text-gray-800'
                }`}
              >
                {tab.label}
                {tab.count > 0 && (
                  <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${
                    activeTab === tab.id ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-600'
                  }`}>{tab.count}</span>
                )}
              </button>
            ))}
          </div>

          <CardContent className="p-0">
            {/* ── TAB: Live Schedule ── */}
            {activeTab === 'schedule' && (
              <>
                <div className="p-4 border-b flex items-center justify-between">
                  <span className="font-semibold text-gray-700 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-orange-500" />
                    {selectedTemple ? `Live: ${selectedTemple.name}` : 'Select a temple'}
                  </span>
                  <div className="relative w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input placeholder="Filter rituals..." className="pl-9 h-9 border-none bg-gray-50 shadow-sm" value={aartiSearch} onChange={(e) => setAartiSearch(e.target.value)} />
                  </div>
                </div>
                {loading ? (
                  <div className="py-20 flex flex-col items-center gap-4">
                    <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
                    <p className="text-gray-500">Syncing schedules…</p>
                  </div>
                ) : filteredAartis.length === 0 ? (
                  <div className="py-32 text-center">
                    <Clock className="w-10 h-10 text-gray-200 mx-auto mb-4" />
                    <h3 className="text-lg font-bold text-gray-900">No Rituals Scheduled</h3>
                    <p className="text-gray-400 text-sm mt-1">
                      {isOperator ? 'Create a draft and submit it for approval.' : 'Add an aarti to get started.'}
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader className="bg-gray-50/50">
                        <TableRow>
                          <TableHead className="font-bold text-gray-700 w-[280px]">Ritual Name</TableHead>
                          <TableHead className="font-bold text-gray-700">Duration</TableHead>
                          <TableHead className="font-bold text-gray-700">Status</TableHead>
                          {!isOperator && <TableHead className="text-right font-bold text-gray-700">Actions</TableHead>}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredAartis.map((aarti, index) => (
                          <TableRow
                            key={stableListKey('aarti', aarti, index, ['temple_id', 'aarti_name', 'start_time', 'end_time'])}
                            className="group hover:bg-orange-50/30"
                          >
                            <TableCell>
                              <span className="font-bold text-gray-900">{aarti.aarti_name}</span>
                              <p className="text-xs text-gray-400 line-clamp-1">{aarti.description || '—'}</p>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm bg-white border rounded px-2 py-0.5">{aarti.start_time?.substring(0,5)}</span>
                                <ArrowRight className="w-3 h-3 text-gray-400" />
                                <span className="font-mono text-sm bg-white border rounded px-2 py-0.5">{aarti.end_time?.substring(0,5)}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <StatusPill status={aarti.status || 'active'} />
                            </TableCell>
                            {!isOperator && (
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <Button variant="ghost" size="icon" className="text-blue-600 hover:bg-blue-50"
                                    onClick={() => {
                                      setModalMode('EDIT_DRAFT');
                                      setEditingAartiId(aarti.id);
                                      setFormData({ aarti_name: aarti.aarti_name, start_time: aarti.start_time?.substring(0,5), end_time: aarti.end_time?.substring(0,5), description: aarti.description || '' });
                                      setIsModalOpen(true);
                                    }}>
                                    <Edit2 className="w-4 h-4" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="text-rose-600 hover:bg-rose-50" onClick={() => handleDelete(aarti.id)}>
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </>
            )}

            {/* ── TAB: My Drafts (Operator) ── */}
            {activeTab === 'drafts' && isOperator && (
              <div className="p-4 space-y-3">
                {myDrafts.length === 0 ? (
                  <div className="py-24 text-center">
                    <FileText className="w-10 h-10 text-gray-200 mx-auto mb-4" />
                    <h3 className="font-bold text-gray-900">No Drafts Yet</h3>
                    <p className="text-gray-400 text-sm mt-1">Create a draft from the button above.</p>
                  </div>
                ) : (
                  myDrafts.map((draft, index) => {
                    const content = draft.draft_content_json || {};
                    const isLoading = actionLoading === draft.id;
                    return (
                      <div key={stableListKey('draft', draft, index, ['request_id', 'temple_id', 'status'])} className="bg-white border rounded-2xl p-5 shadow-sm hover:shadow-md transition-all">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 flex-wrap">
                              <h3 className="font-bold text-gray-900 text-lg">{content.aarti_name || '(unnamed)'}</h3>
                              <StatusPill status={draft.status} />
                            </div>
                            <div className="mt-2 flex items-center gap-4 text-sm text-gray-500 flex-wrap">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" />
                                {content.start_time?.substring(0,5)} – {content.end_time?.substring(0,5)}
                              </span>
                              <span className="flex items-center gap-1">
                                <History className="w-3.5 h-3.5" />
                                {new Date(draft.created_at).toLocaleDateString()}
                              </span>
                              {draft.rejection_reason && (
                                <span className="text-rose-600 font-medium flex items-center gap-1">
                                  <XCircle className="w-3.5 h-3.5" /> {draft.rejection_reason}
                                </span>
                              )}
                            </div>
                            {content.description && <p className="mt-2 text-sm text-gray-400 line-clamp-2">{content.description}</p>}
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {['DRAFT', 'WITHDRAWN', 'REJECTED'].includes(draft.status) && (
                              <Button size="sm" variant="outline" className="gap-1.5"
                                onClick={() => openEditDraftModal(draft)}>
                                <Edit2 className="w-3.5 h-3.5" /> Edit
                              </Button>
                            )}
                            {['DRAFT', 'WITHDRAWN'].includes(draft.status) && (
                              <Button size="sm" className="bg-blue-600 hover:bg-blue-700 gap-1.5" disabled={isLoading}
                                onClick={() => handleSubmitDraft(draft.id)}>
                                {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                                Submit
                              </Button>
                            )}
                            {draft.status === 'SUBMITTED' && (
                              <Button size="sm" variant="outline" className="text-gray-600 gap-1.5" disabled={isLoading}
                                onClick={() => handleWithdrawDraft(draft.id)}>
                                {isLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                                Withdraw
                              </Button>
                            )}
                            {draft.status === 'REJECTED' && (
                              <Button size="sm" className="bg-violet-600 hover:bg-violet-700 gap-1.5" disabled={isLoading}
                                onClick={() => handleSubmitDraft(draft.id)}>
                                <RefreshCw className="w-3.5 h-3.5" /> Resubmit
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* ── TAB: Review Queue (Trustee / Super Admin) ── */}
            {activeTab === 'review' && (isTrustee || isSuperAdmin) && (
              <div className="p-4 space-y-3">
                {reviewQueue.length === 0 ? (
                  <div className="py-24 text-center">
                    <CheckCircle2 className="w-10 h-10 text-gray-200 mx-auto mb-4" />
                    <h3 className="font-bold text-gray-900">No Pending Reviews</h3>
                    <p className="text-gray-400 text-sm mt-1">All aarti drafts have been reviewed.</p>
                  </div>
                ) : (
                  reviewQueue.map((draft, index) => {
                    const content = draft.draft_content_json || {};
                    const prev    = draft.previous_content_json || {};
                    const changes = diffFields(prev, content);
                    return (
                      <div key={stableListKey('review-draft', draft, index, ['request_id', 'temple_id', 'status'])} className="bg-white border rounded-2xl p-5 shadow-sm hover:shadow-md transition-all border-l-4 border-l-orange-400">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 flex-wrap">
                              <h3 className="font-bold text-gray-900 text-lg">{content.aarti_name || '(unnamed)'}</h3>
                              <StatusPill status={draft.status} />
                              {draft.temple_name && (
                                <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">{draft.temple_name}</span>
                              )}
                            </div>
                            <div className="mt-2 flex items-center gap-4 text-sm text-gray-500 flex-wrap">
                              <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />{content.start_time?.substring(0,5)} – {content.end_time?.substring(0,5)}</span>
                              <span className="flex items-center gap-1"><User className="w-3.5 h-3.5" />Submitted by #{draft.created_by}</span>
                              <span className="flex items-center gap-1"><History className="w-3.5 h-3.5" />{new Date(draft.created_at).toLocaleDateString()}</span>
                            </div>
                            {changes.length > 0 && (
                              <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
                                {changes.map(c => (
                                  <div key={c.field} className="bg-gray-50 rounded-lg p-2.5 text-xs">
                                    <span className="font-semibold text-gray-600 uppercase tracking-wide">{c.field.replace(/_/g,' ')}</span>
                                    <div className="flex items-center gap-2 mt-1">
                                      <span className="text-rose-500 line-through">{String(c.before).substring(0,5)}</span>
                                      <ArrowRight className="w-3 h-3 text-gray-400 flex-shrink-0" />
                                      <span className="text-emerald-600 font-semibold">{String(c.after).substring(0,5)}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                          <Button size="sm" className="bg-orange-600 hover:bg-orange-700 gap-1.5 flex-shrink-0"
                            onClick={() => openReviewDetail(draft)}>
                            <Eye className="w-3.5 h-3.5" /> Review
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Draft Create/Edit Modal ── */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[500px] p-0 overflow-hidden border-none shadow-2xl">
          <div className="bg-gradient-to-br from-orange-600 to-amber-600 p-6 text-white">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-white flex items-center gap-3">
                {modalMode === 'ADD' ? <Plus className="w-6 h-6" /> : <Edit2 className="w-6 h-6" />}
                {modalMode === 'ADD'
                  ? (isOperator ? 'Create Aarti Draft' : 'Add Live Aarti')
                  : (isOperator ? 'Edit Draft' : 'Edit Aarti')}
              </DialogTitle>
              <DialogDescription className="text-orange-100 mt-1">
                {isOperator
                  ? 'Save a draft then submit it for trustee approval.'
                  : 'Changes apply directly to the live schedule.'}
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="p-8 space-y-5 bg-white">
            <div className="space-y-2">
              <Label className="font-semibold text-gray-700">Aarti Name *</Label>
              <Input id="aarti-name-input" placeholder="e.g. Maha Aarti, Sandhya Aarti" className="h-11 bg-gray-50 border-gray-200"
                value={formData.aarti_name} onChange={(e) => setFormData({...formData, aarti_name: e.target.value})} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="font-semibold text-gray-700">Start Time *</Label>
                <div className="relative">
                  <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input id="start-time-input" type="time" className="h-11 pl-10 bg-gray-50 border-gray-200"
                    value={formData.start_time} onChange={(e) => setFormData({...formData, start_time: e.target.value})} />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="font-semibold text-gray-700">End Time *</Label>
                <div className="relative">
                  <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input id="end-time-input" type="time" className="h-11 pl-10 bg-gray-50 border-gray-200"
                    value={formData.end_time} onChange={(e) => setFormData({...formData, end_time: e.target.value})} />
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="font-semibold text-gray-700">Description</Label>
              <textarea className="w-full min-h-[90px] p-3 border border-gray-200 bg-gray-50 rounded-xl text-sm focus:ring-2 focus:ring-orange-500 outline-none resize-none"
                placeholder="Significance of this ritual…"
                value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} />
            </div>
            {isOperator && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-start gap-2">
                <Info className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-blue-700">This saves as a draft. You must submit it from <strong>My Drafts</strong> for trustee approval.</p>
              </div>
            )}
          </div>
          <DialogFooter className="p-6 bg-gray-50 border-t flex gap-3">
            <Button id="cancel-modal-btn" variant="outline" className="flex-1 h-11 rounded-xl" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button id="submit-modal-btn" className="flex-1 bg-orange-600 hover:bg-orange-700 h-11 rounded-xl" onClick={handleModalSubmit}>
              {modalMode === 'ADD' ? (isOperator ? 'Save Draft' : 'Add Aarti') : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Review Detail Modal (Trustee) ── */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="sm:max-w-[620px] max-h-[90vh] overflow-y-auto border-none shadow-2xl p-0">
          <div className="bg-gradient-to-br from-slate-800 to-slate-700 p-6 text-white">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-white flex items-center gap-3">
                <GitBranch className="w-5 h-5 text-orange-400" />
                Review Aarti Draft #{detailDraft?.id}
              </DialogTitle>
              <DialogDescription className="text-slate-300 mt-1">
                Approve to publish to live schedule, or reject with a reason.
              </DialogDescription>
            </DialogHeader>
          </div>

          {detailDraft && (() => {
            const content  = detailDraft.draft_content_json || {};
            const prev     = detailDraft.previous_content_json || {};
            const changes  = diffFields(prev, content);
            const isNew    = !detailDraft.aarti_id;
            const isLoading = actionLoading === detailDraft.id;
            return (
              <div className="p-6 space-y-5">
                {/* Summary */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-xs text-gray-400 font-semibold uppercase mb-1">Aarti Name</p>
                    <p className="font-bold text-gray-900">{content.aarti_name || '—'}</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-xs text-gray-400 font-semibold uppercase mb-1">Type</p>
                    <span className={`text-sm font-semibold px-2 py-0.5 rounded-full ${isNew ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}>
                      {isNew ? 'New Aarti' : 'Update'}
                    </span>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-xs text-gray-400 font-semibold uppercase mb-1">Schedule</p>
                    <p className="font-mono font-bold text-gray-900">{content.start_time?.substring(0,5)} — {content.end_time?.substring(0,5)}</p>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-3">
                    <p className="text-xs text-gray-400 font-semibold uppercase mb-1">Submitted</p>
                    <p className="text-sm text-gray-700">{new Date(detailDraft.created_at).toLocaleString()}</p>
                  </div>
                </div>

                {/* Changes diff */}
                {changes.length > 0 && (
                  <div>
                    <h4 className="text-sm font-bold text-gray-700 mb-2 flex items-center gap-1.5"><GitBranch className="w-3.5 h-3.5" />Changes</h4>
                    <div className="border rounded-xl overflow-hidden divide-y">
                      {changes.map(c => (
                        <div key={c.field} className="grid grid-cols-3 text-sm p-3 bg-white items-center">
                          <span className="font-semibold text-gray-500 capitalize">{c.field.replace(/_/g,' ')}</span>
                          <span className="text-rose-500 line-through truncate">{String(c.before)}</span>
                          <span className="text-emerald-600 font-semibold truncate flex items-center gap-1"><ArrowRight className="w-3 h-3 flex-shrink-0" />{String(c.after)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Description */}
                {content.description && (
                  <div className="bg-gray-50 rounded-xl p-4">
                    <p className="text-xs font-semibold text-gray-400 uppercase mb-1">Description</p>
                    <p className="text-sm text-gray-700">{content.description}</p>
                  </div>
                )}

                {/* Version history */}
                {detailVersions.length > 0 && (
                  <div>
                    <h4 className="text-sm font-bold text-gray-700 mb-2 flex items-center gap-1.5"><History className="w-3.5 h-3.5" />Version History</h4>
                    <div className="space-y-2 max-h-[160px] overflow-y-auto">
                      {detailVersions.map((v: any, index: number) => (
                        <div key={stableListKey('aarti-version', v, index, ['aarti_id', 'version_number', 'approved_at'])} className="bg-gray-50 rounded-lg px-3 py-2 flex items-center justify-between text-sm">
                          <span className="font-semibold text-gray-700">v{v.version_number}</span>
                          <span className="text-gray-400">{new Date(v.created_at).toLocaleDateString()}</span>
                          <span className="text-xs text-gray-500">by #{v.approved_by}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Approve notes */}
                <div className="space-y-2">
                  <Label className="font-semibold text-gray-700">Approval Notes (optional)</Label>
                  <textarea className="w-full min-h-[70px] p-3 border border-gray-200 bg-gray-50 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 outline-none resize-none"
                    placeholder="Notes visible in audit trail…"
                    value={approveNotes} onChange={(e) => setApproveNotes(e.target.value)} />
                </div>

                {/* Reject reason */}
                {showRejectBox && (
                  <div className="space-y-2 border-l-4 border-rose-400 pl-4">
                    <Label className="font-semibold text-rose-600">Rejection Reason *</Label>
                    <textarea id="reject-reason-input" className="w-full min-h-[70px] p-3 border border-rose-200 bg-rose-50 rounded-xl text-sm focus:ring-2 focus:ring-rose-400 outline-none resize-none"
                      placeholder="Provide clear feedback for the operator…"
                      value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  {!showRejectBox ? (
                    <>
                      <Button id="reject-btn" variant="outline" className="flex-1 h-11 text-rose-600 border-rose-200 hover:bg-rose-50"
                        onClick={() => setShowRejectBox(true)}>
                        <XCircle className="w-4 h-4 mr-2" /> Reject
                      </Button>
                      <Button id="approve-btn" className="flex-1 h-11 bg-emerald-600 hover:bg-emerald-700" disabled={isLoading}
                        onClick={handleApprove}>
                        {isLoading ? <RefreshCw className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                        Approve & Publish
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button variant="outline" className="flex-1 h-11" onClick={() => setShowRejectBox(false)}>Cancel</Button>
                      <Button id="confirm-reject-btn" className="flex-1 h-11 bg-rose-600 hover:bg-rose-700" disabled={isLoading}
                        onClick={handleReject}>
                        {isLoading ? <RefreshCw className="w-4 h-4 animate-spin mr-2" /> : <XCircle className="w-4 h-4 mr-2" />}
                        Confirm Reject
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
