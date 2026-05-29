'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Calendar as CalendarIcon, Check, Clock, Eye, FileClock, GitCompare, History, Plus, Search, Send, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { ImageWithFallback } from '@/components/ui/ImageWithFallback';

type EventForm = {
  name: string;
  date: string;
  description: string;
  image: string;
};

const emptyForm: EventForm = { name: '', date: '', description: '', image: '' };

const normalizeDate = (value?: string) => value ? String(value).slice(0, 10) : '';

const statusTone = (status?: string) => {
  switch (String(status || '').toUpperCase()) {
    case 'SUBMITTED': return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'APPROVED':
    case 'PUBLISHED': return 'bg-green-50 text-green-700 border-green-200';
    case 'REJECTED': return 'bg-red-50 text-red-700 border-red-200';
    case 'WITHDRAWN': return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'RESUBMITTED': return 'bg-purple-50 text-purple-700 border-purple-200';
    default: return 'bg-gray-50 text-gray-700 border-gray-200';
  }
};

export default function EventsPage() {
  const { role, hasRole, hydrating } = useAuth();
  const [temples, setTemples] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [myDrafts, setMyDrafts] = useState<any[]>([]);
  const [reviewQueue, setReviewQueue] = useState<any[]>([]);
  const [selectedTemple, setSelectedTemple] = useState<any>(null);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [comparison, setComparison] = useState<any>(null);
  const [versions, setVersions] = useState<any[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectDraftId, setRejectDraftId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [formData, setFormData] = useState<EventForm>(emptyForm);
  const [editingDraftId, setEditingDraftId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  const isOperator = role === 'operator';
  const canReview = hasRole(['trustee', 'super_admin', 'admin']);

  useEffect(() => {
    if (!hydrating) loadInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrating, role]);

  const loadInitial = async () => {
    setLoading(true);
    try {
      const [templeRows, draftRows, queueRows] = await Promise.all([
        api.getTemples(),
        isOperator ? api.getMyEventDrafts().catch(() => []) : Promise.resolve([]),
        canReview ? api.getEventReviewQueue().catch(() => []) : Promise.resolve([])
      ]);
      const uniqueMap = new Map<number, any>();
      (Array.isArray(templeRows) ? templeRows : []).forEach((temple: any) => {
        if (!uniqueMap.has(temple.id)) uniqueMap.set(temple.id, temple);
      });
      const uniqueTemples = Array.from(uniqueMap.values());
      setTemples(uniqueTemples);
      setMyDrafts(Array.isArray(draftRows) ? draftRows : []);
      setReviewQueue(Array.isArray(queueRows) ? queueRows : []);
      if (uniqueTemples[0]) await loadTempleEvents(uniqueTemples[0]);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load event workspace');
    } finally {
      setLoading(false);
    }
  };

  const refreshGovernance = async () => {
    const [draftRows, queueRows] = await Promise.all([
      isOperator ? api.getMyEventDrafts().catch(() => []) : Promise.resolve([]),
      canReview ? api.getEventReviewQueue().catch(() => []) : Promise.resolve([])
    ]);
    setMyDrafts(Array.isArray(draftRows) ? draftRows : []);
    setReviewQueue(Array.isArray(queueRows) ? queueRows : []);
    if (selectedTemple) await loadTempleEvents(selectedTemple);
  };

  const loadTempleEvents = async (temple: any) => {
    setSelectedTemple(temple);
    const rows = await api.getEvents(temple.id);
    setEvents(Array.isArray(rows) ? rows : []);
  };

  const openCreateModal = () => {
    setEditingDraftId(null);
    setFormData(emptyForm);
    setEventModalOpen(true);
  };

  const openEditDraft = (draft: any) => {
    const content = draft.draft_content_json || {};
    setEditingDraftId(draft.id);
    setFormData({
      name: content.name || '',
      date: normalizeDate(content.date),
      description: content.description || '',
      image: content.image || ''
    });
    setEventModalOpen(true);
  };

  const saveEventDraft = async () => {
    if (!selectedTemple && !editingDraftId) return toast.error('Select a temple first');
    if (!formData.name || !formData.date) return toast.error('Event name and date are required');

    try {
      const payload = {
        temple_id: selectedTemple?.id,
        content: {
          name: formData.name,
          date: formData.date,
          description: formData.description,
          image: formData.image
        }
      };
      if (editingDraftId) {
        await api.updateEvent(editingDraftId, payload);
        toast.success('Event draft updated');
      } else {
        await api.addEvent(payload);
        toast.success(isOperator ? 'Event draft created' : 'Event published');
      }
      setEventModalOpen(false);
      await refreshGovernance();
    } catch (err: any) {
      toast.error(err.message || 'Unable to save event');
    }
  };

  const submitDraft = async (id: number) => {
    try {
      await api.submitEventDraft(id);
      toast.success('Event draft submitted');
      await refreshGovernance();
    } catch (err: any) {
      toast.error(err.message || 'Submit failed');
    }
  };

  const withdrawDraft = async (id: number) => {
    try {
      await api.withdrawEventDraft(id);
      toast.success('Event draft withdrawn');
      await refreshGovernance();
    } catch (err: any) {
      toast.error(err.message || 'Withdraw failed');
    }
  };

  const approveDraft = async (id: number) => {
    try {
      await api.approveEventDraft(id, 'Approved from event review panel');
      toast.success('Event approved and published');
      await refreshGovernance();
    } catch (err: any) {
      toast.error(err.message || 'Approval failed');
    }
  };

  const rejectDraft = async () => {
    if (!rejectDraftId || !rejectReason.trim()) return toast.error('Rejection reason is required');
    try {
      await api.rejectEventDraft(rejectDraftId, rejectReason.trim());
      toast.success('Event draft rejected');
      setRejectModalOpen(false);
      setRejectDraftId(null);
      setRejectReason('');
      await refreshGovernance();
    } catch (err: any) {
      toast.error(err.message || 'Rejection failed');
    }
  };

  const openCompare = async (draft: any) => {
    try {
      const data = await api.compareEventDraft(draft.id);
      setComparison(data);
      setCompareOpen(true);
    } catch (err: any) {
      toast.error(err.message || 'Could not load comparison');
    }
  };

  const openHistory = async (event: any) => {
    try {
      const rows = await api.getEventVersions(event.id);
      setSelectedEvent(event);
      setVersions(Array.isArray(rows) ? rows : []);
      setHistoryOpen(true);
    } catch (err: any) {
      toast.error(err.message || 'Could not load version history');
    }
  };

  const filteredTemples = useMemo(
    () => temples.filter((temple) => temple.name?.toLowerCase().includes(searchTerm.toLowerCase())),
    [temples, searchTerm]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Event Management</h2>
          <p className="text-gray-500 mt-1">Draft, review, publish, and track temple events.</p>
        </div>
        <Button className="bg-orange-600 hover:bg-orange-700 text-white" onClick={openCreateModal} disabled={!selectedTemple}>
          <Plus className="w-4 h-4 mr-2" /> Create Event
        </Button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        <Card className="xl:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Temples</CardTitle>
            <div className="relative mt-2">
              <Search className="absolute left-2 top-2 h-4 w-4 text-gray-400" />
              <Input placeholder="Search" className="pl-8" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[650px] overflow-y-auto">
              {filteredTemples.map((temple) => (
                <button
                  key={temple.id}
                  onClick={() => loadTempleEvents(temple)}
                  className={`w-full text-left p-3 hover:bg-gray-50 border-b last:border-0 flex items-center gap-3 ${selectedTemple?.id === temple.id ? 'bg-orange-50 border-r-4 border-r-orange-500' : ''}`}
                >
                  <ImageWithFallback src={temple.image} alt={temple.name} className="w-10 h-10 rounded-full object-cover" />
                  <div className="min-w-0">
                    <p className="font-medium truncate">{temple.name}</p>
                    <p className="text-xs text-gray-500 truncate">{temple.location}</p>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="xl:col-span-4 space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>{selectedTemple ? `Published Events: ${selectedTemple.name}` : 'Published Events'}</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="py-8 text-center text-gray-500">Loading events...</div>
              ) : events.length === 0 ? (
                <div className="py-10 text-center text-gray-500">No published events found.</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Event</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Publish State</TableHead>
                      <TableHead className="text-right">History</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {events.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell>
                          <p className="font-medium">{event.name}</p>
                          <p className="text-xs text-gray-500 truncate max-w-xl">{event.description}</p>
                        </TableCell>
                        <TableCell><CalendarIcon className="w-4 h-4 inline mr-2 text-gray-400" />{new Date(event.date).toLocaleDateString()}</TableCell>
                        <TableCell><Badge className={statusTone(event.published_status)}>{event.published_status || 'PUBLISHED'} V{event.version_number || 1}</Badge></TableCell>
                        <TableCell className="text-right">
                          <Button variant="outline" size="sm" onClick={() => openHistory(event)}>
                            <History className="w-4 h-4 mr-2" /> Versions
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {isOperator && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2"><FileClock className="w-5 h-5" /> My Event Drafts</CardTitle>
              </CardHeader>
              <CardContent>
                {myDrafts.length === 0 ? (
                  <div className="py-6 text-center text-gray-500">No event drafts in progress.</div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Draft</TableHead>
                        <TableHead>Temple</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {myDrafts.map((draft) => (
                        <TableRow key={draft.id}>
                          <TableCell>
                            <p className="font-medium">{draft.draft_content_json?.name || 'Untitled event'}</p>
                            <p className="text-xs text-gray-500">{normalizeDate(draft.draft_content_json?.date)}</p>
                          </TableCell>
                          <TableCell>{draft.temple_name}</TableCell>
                          <TableCell><Badge className={statusTone(draft.status)}>{draft.status}</Badge></TableCell>
                          <TableCell className="text-right space-x-2">
                            <Button variant="outline" size="sm" onClick={() => openCompare(draft)}><GitCompare className="w-4 h-4" /></Button>
                            {['DRAFT', 'WITHDRAWN', 'REJECTED'].includes(draft.status) && <Button variant="outline" size="sm" onClick={() => openEditDraft(draft)}>Edit</Button>}
                            {['DRAFT', 'WITHDRAWN', 'REJECTED'].includes(draft.status) && <Button size="sm" onClick={() => submitDraft(draft.id)}><Send className="w-4 h-4 mr-2" /> Submit</Button>}
                            {draft.status === 'SUBMITTED' && <Button variant="outline" size="sm" onClick={() => withdrawDraft(draft.id)}>Withdraw</Button>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}

          {canReview && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2"><Clock className="w-5 h-5" /> Trustee Review Queue</CardTitle>
              </CardHeader>
              <CardContent>
                {reviewQueue.length === 0 ? (
                  <div className="py-6 text-center text-gray-500">No submitted event drafts awaiting review.</div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Draft</TableHead>
                        <TableHead>Temple</TableHead>
                        <TableHead>Submitted By</TableHead>
                        <TableHead className="text-right">Review</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reviewQueue.map((draft) => (
                        <TableRow key={draft.id}>
                          <TableCell>
                            <p className="font-medium">{draft.draft_content_json?.name || 'Untitled event'}</p>
                            <p className="text-xs text-gray-500">{normalizeDate(draft.draft_content_json?.date)}</p>
                          </TableCell>
                          <TableCell>{draft.temple_name}</TableCell>
                          <TableCell>{draft.submitted_by_name}</TableCell>
                          <TableCell className="text-right space-x-2">
                            <Button variant="outline" size="sm" onClick={() => openCompare(draft)}><Eye className="w-4 h-4 mr-2" /> Diff</Button>
                            {role === 'trustee' && <Button size="sm" onClick={() => approveDraft(draft.id)}><Check className="w-4 h-4 mr-2" /> Approve</Button>}
                            {role === 'trustee' && <Button variant="outline" size="sm" onClick={() => { setRejectDraftId(draft.id); setRejectModalOpen(true); }}><X className="w-4 h-4 mr-2" /> Reject</Button>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={eventModalOpen} onOpenChange={setEventModalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editingDraftId ? 'Edit Event Draft' : 'Create Event Draft'}</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2"><Label>Temple</Label><Input value={selectedTemple?.name || ''} disabled /></div>
            <div className="grid gap-2"><Label htmlFor="name">Event Name</Label><Input id="name" value={formData.name} onChange={(event) => setFormData({ ...formData, name: event.target.value })} /></div>
            <div className="grid gap-2"><Label htmlFor="date">Event Date</Label><Input id="date" type="date" value={formData.date} onChange={(event) => setFormData({ ...formData, date: event.target.value })} /></div>
            <div className="grid gap-2"><Label htmlFor="image">Image URL</Label><Input id="image" value={formData.image} onChange={(event) => setFormData({ ...formData, image: event.target.value })} /></div>
            <div className="grid gap-2">
              <Label htmlFor="desc">Description</Label>
              <textarea id="desc" className="min-h-[90px] rounded-md border px-3 py-2 text-sm" value={formData.description} onChange={(event) => setFormData({ ...formData, description: event.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEventModalOpen(false)}>Cancel</Button>
            <Button className="bg-orange-600 text-white" onClick={saveEventDraft}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle>Event Diff Comparison</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {(comparison?.changes || []).length === 0 ? (
              <div className="text-sm text-gray-500">No field-level changes detected.</div>
            ) : comparison.changes.map((change: any) => (
              <div key={change.field} className="grid grid-cols-1 md:grid-cols-3 gap-3 rounded-md border p-3">
                <div className="font-medium capitalize">{change.field.replaceAll('_', ' ')}</div>
                <div className="text-sm text-red-700 bg-red-50 p-2 rounded-md break-words">{String(change.before ?? 'Empty')}</div>
                <div className="text-sm text-green-700 bg-green-50 p-2 rounded-md break-words">{String(change.after ?? 'Empty')}</div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle>Version History: {selectedEvent?.name}</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-[520px] overflow-y-auto">
            {versions.length === 0 ? (
              <div className="text-sm text-gray-500">No versions recorded yet.</div>
            ) : versions.map((version) => (
              <div key={version.id} className="rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <Badge className={statusTone('PUBLISHED')}>Version {version.version_number}</Badge>
                  <span className="text-xs text-gray-500">Approved by {version.approved_by_name}</span>
                </div>
                <pre className="mt-3 max-h-36 overflow-auto rounded-md bg-gray-50 p-3 text-xs">{JSON.stringify(version.new_value, null, 2)}</pre>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectModalOpen} onOpenChange={setRejectModalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject Event Draft</DialogTitle></DialogHeader>
          <div className="grid gap-2 py-4">
            <Label htmlFor="reason">Reason</Label>
            <textarea id="reason" className="min-h-[90px] rounded-md border px-3 py-2 text-sm" value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectModalOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={rejectDraft}>Reject</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
