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
import { Check, Eye, FileClock, GitCompare, History, ImagePlus, Images, Send, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { ImageWithFallback } from '@/components/ui/ImageWithFallback';

const emptyForm = {
  temple_id: '',
  file_url: '',
  file_type: 'image/jpeg',
  media_type: 'GALLERY_PHOTO',
  title: '',
  description: '',
  tags: ''
};

const statusTone = (status?: string) => {
  switch (String(status || '').toUpperCase()) {
    case 'SUBMITTED': return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'APPROVED':
    case 'PUBLISHED':
    case 'published': return 'bg-green-50 text-green-700 border-green-200';
    case 'REJECTED': return 'bg-red-50 text-red-700 border-red-200';
    case 'WITHDRAWN': return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'RESUBMITTED': return 'bg-purple-50 text-purple-700 border-purple-200';
    default: return 'bg-gray-50 text-gray-700 border-gray-200';
  }
};

const parseDraftTags = (value: string) => value.split(',').map((tag) => tag.trim()).filter(Boolean);

export default function MediaGalleryPage() {
  const { role, hasRole, hydrating } = useAuth();
  const [temples, setTemples] = useState<any[]>([]);
  const [publishedMedia, setPublishedMedia] = useState<any[]>([]);
  const [myDrafts, setMyDrafts] = useState<any[]>([]);
  const [reviewQueue, setReviewQueue] = useState<any[]>([]);
  const [comparison, setComparison] = useState<any>(null);
  const [versions, setVersions] = useState<any[]>([]);
  const [selectedMedia, setSelectedMedia] = useState<any>(null);
  const [formData, setFormData] = useState(emptyForm);
  const [editingDraftId, setEditingDraftId] = useState<number | null>(null);
  const [mediaModalOpen, setMediaModalOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectDraftId, setRejectDraftId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [loading, setLoading] = useState(true);

  // File upload state variables
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileSourceMode, setFileSourceMode] = useState<'file' | 'url'>('file');

  const isOperator = role === 'operator';
  const canReview = hasRole(['trustee', 'super_admin', 'admin']);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setFormData(prev => ({
        ...prev,
        file_type: file.type,
        file_url: '' // empty as we are uploading a file
      }));
    }
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
  };

  useEffect(() => {
    if (!hydrating) loadInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrating, role]);

  const loadInitial = async () => {
    setLoading(true);
    try {
      const [templeRows, draftRows, queueRows, mediaRows] = await Promise.all([
        api.getTemples(),
        isOperator ? api.getMyMediaDrafts().catch(() => []) : Promise.resolve([]),
        canReview ? api.getMediaReviewQueue().catch(() => []) : Promise.resolve([]),
        canReview ? api.getPublishedMedia().catch(() => []) : Promise.resolve([])
      ]);
      setTemples(Array.isArray(templeRows) ? templeRows : []);
      setMyDrafts(Array.isArray(draftRows) ? draftRows : []);
      setReviewQueue(Array.isArray(queueRows) ? queueRows : []);
      setPublishedMedia(Array.isArray(mediaRows) ? mediaRows : []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load media gallery');
    } finally {
      setLoading(false);
    }
  };

  const templeOptions = useMemo(() => temples.map((temple) => ({ id: temple.id, name: temple.name })), [temples]);

  const openCreate = () => {
    setEditingDraftId(null);
    setFormData({ ...emptyForm, temple_id: templeOptions[0]?.id ? String(templeOptions[0].id) : '' });
    handleClearFile();
    setFileSourceMode('file');
    setMediaModalOpen(true);
  };

  const openEdit = (draft: any) => {
    setEditingDraftId(draft.id);
    handleClearFile();
    setFileSourceMode('url');
    setFormData({
      temple_id: String(draft.temple_id),
      file_url: draft.file_url,
      file_type: draft.file_type || 'image/jpeg',
      media_type: draft.media_type || 'GALLERY_PHOTO',
      title: draft.title || '',
      description: draft.description || '',
      tags: Array.isArray(draft.tags) ? draft.tags.join(', ') : ''
    });
    setMediaModalOpen(true);
  };

  const saveDraft = async () => {
    if (!formData.temple_id) return toast.error('Temple is required');

    let payload: any;
    if (fileSourceMode === 'file') {
      if (!selectedFile) return toast.error('Please choose a file to upload');
      const data = new FormData();
      data.append('temple_id', formData.temple_id);
      data.append('file', selectedFile);
      data.append('file_type', formData.file_type);
      data.append('media_type', formData.media_type);
      data.append('title', formData.title);
      data.append('description', formData.description);
      
      const tagsArray = parseDraftTags(formData.tags);
      tagsArray.forEach(tag => data.append('tags', tag));
      payload = data;
    } else {
      if (!formData.file_url) return toast.error('File URL is required');
      payload = {
        temple_id: Number(formData.temple_id),
        file_url: formData.file_url,
        file_type: formData.file_type,
        media_type: formData.media_type,
        title: formData.title,
        description: formData.description,
        tags: parseDraftTags(formData.tags)
      };
    }

    try {
      if (editingDraftId) {
        await api.updateMediaDraft(editingDraftId, payload);
        toast.success('Media draft updated');
      } else {
        await api.createMediaDraft(payload);
        toast.success('Media draft created');
      }
      setMediaModalOpen(false);
      handleClearFile();
      await loadInitial();
    } catch (err: any) {
      toast.error(err.message || 'Unable to save media draft');
    }
  };

  const submitDraft = async (id: number) => {
    try {
      await api.submitMediaDraft(id);
      toast.success('Media draft submitted');
      await loadInitial();
    } catch (err: any) {
      toast.error(err.message || 'Submit failed');
    }
  };

  const withdrawDraft = async (id: number) => {
    try {
      await api.withdrawMediaDraft(id);
      toast.success('Media draft withdrawn');
      await loadInitial();
    } catch (err: any) {
      toast.error(err.message || 'Withdraw failed');
    }
  };

  const approveDraft = async (id: number) => {
    try {
      await api.approveMediaDraft(id, 'Approved from media gallery review');
      toast.success('Media approved and published');
      await loadInitial();
    } catch (err: any) {
      toast.error(err.message || 'Approval failed');
    }
  };

  const rejectDraft = async () => {
    if (!rejectDraftId || !rejectReason.trim()) return toast.error('Rejection reason is required');
    try {
      await api.rejectMediaDraft(rejectDraftId, rejectReason.trim());
      toast.success('Media draft rejected');
      setRejectModalOpen(false);
      setRejectDraftId(null);
      setRejectReason('');
      await loadInitial();
    } catch (err: any) {
      toast.error(err.message || 'Rejection failed');
    }
  };

  const openCompare = async (draft: any) => {
    try {
      const data = await api.compareMediaDraft(draft.id);
      setComparison(data);
      setCompareOpen(true);
    } catch (err: any) {
      toast.error(err.message || 'Could not load comparison');
    }
  };

  const openHistory = async (media: any) => {
    try {
      const rows = await api.getMediaVersions(media.id);
      setSelectedMedia(media);
      setVersions(Array.isArray(rows) ? rows : []);
      setHistoryOpen(true);
    } catch (err: any) {
      toast.error(err.message || 'Could not load version history');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Media Gallery</h2>
          <p className="text-gray-500 mt-1">Governed media drafts, trustee review, and public gallery publishing.</p>
        </div>
        {isOperator && (
          <Button className="bg-orange-600 hover:bg-orange-700 text-white" onClick={openCreate}>
            <ImagePlus className="w-4 h-4 mr-2" /> Upload Draft
          </Button>
        )}
      </div>

      {canReview && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2"><Images className="w-5 h-5" /> Published Media</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="py-8 text-center text-gray-500">Loading media...</div>
            ) : publishedMedia.length === 0 ? (
              <div className="py-8 text-center text-gray-500">No published media yet.</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Media</TableHead>
                    <TableHead>Temple</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">History</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {publishedMedia.map((media) => (
                    <TableRow key={media.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <ImageWithFallback src={media.file_url || media.url} alt={media.title || 'Media'} className="h-12 w-16 rounded-md object-cover" />
                          <div>
                            <p className="font-medium">{media.title || 'Untitled media'}</p>
                            <p className="text-xs text-gray-500 truncate max-w-md">{media.description}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{media.temple_name}</TableCell>
                      <TableCell>{media.media_type || media.asset_type}</TableCell>
                      <TableCell><Badge className={statusTone(media.status)}>{media.status}</Badge></TableCell>
                      <TableCell className="text-right"><Button variant="outline" size="sm" onClick={() => openHistory(media)}><History className="w-4 h-4 mr-2" /> Versions</Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {isOperator && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2"><FileClock className="w-5 h-5" /> My Media Drafts</CardTitle>
          </CardHeader>
          <CardContent>
            {myDrafts.length === 0 ? (
              <div className="py-8 text-center text-gray-500">No media drafts in progress.</div>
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
                        <p className="font-medium">{draft.title || 'Untitled media'}</p>
                        <p className="text-xs text-gray-500">{draft.media_type}</p>
                      </TableCell>
                      <TableCell>{draft.temple_name}</TableCell>
                      <TableCell><Badge className={statusTone(draft.status)}>{draft.status}</Badge></TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button variant="outline" size="sm" onClick={() => openCompare(draft)}><GitCompare className="w-4 h-4" /></Button>
                        {['DRAFT', 'WITHDRAWN', 'REJECTED'].includes(draft.status) && <Button variant="outline" size="sm" onClick={() => openEdit(draft)}>Edit</Button>}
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
            <CardTitle>Media Review Queue</CardTitle>
          </CardHeader>
          <CardContent>
            {reviewQueue.length === 0 ? (
              <div className="py-8 text-center text-gray-500">No submitted media drafts awaiting review.</div>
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
                      <TableCell>{draft.title || 'Untitled media'}</TableCell>
                      <TableCell>{draft.temple_name}</TableCell>
                      <TableCell>{draft.uploaded_by_name}</TableCell>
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

      <Dialog open={mediaModalOpen} onOpenChange={setMediaModalOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] md:max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-lg shadow-xl">
          <DialogHeader className="p-6 pb-4 border-b">
            <DialogTitle className="text-xl font-bold text-gray-900">
              {editingDraftId ? 'Edit Media Draft' : 'Upload Media Draft'}
            </DialogTitle>
          </DialogHeader>
          
          <div className="flex-1 overflow-y-auto p-6 space-y-4 max-h-[calc(85vh-130px)] md:max-h-[calc(90vh-130px)]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="temple_select" className="text-sm font-medium text-gray-700">Temple</Label>
                <select 
                  id="temple_select"
                  className="h-10 rounded-md border border-gray-300 px-3 text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all bg-white" 
                  value={formData.temple_id} 
                  onChange={(event) => setFormData({ ...formData, temple_id: event.target.value })}
                >
                  <option value="">Select temple</option>
                  {templeOptions.map((temple) => <option key={temple.id} value={temple.id}>{temple.name}</option>)}
                </select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="media_type_select" className="text-sm font-medium text-gray-700">Media Type</Label>
                <select 
                  id="media_type_select"
                  className="h-10 rounded-md border border-gray-300 px-3 text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all bg-white" 
                  value={formData.media_type} 
                  onChange={(event) => setFormData({ ...formData, media_type: event.target.value })}
                >
                  <option value="GALLERY_PHOTO">Gallery Photo</option>
                  <option value="TEMPLE_IMAGE">Temple Image</option>
                  <option value="TEMPLE_BANNER">Temple Banner</option>
                  <option value="FESTIVAL_IMAGE">Festival Image</option>
                  <option value="EVENT_IMAGE">Event Image</option>
                  <option value="AARTI_IMAGE">Aarti Image</option>
                  <option value="TEMPLE_DOCUMENT">Temple Document</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 border rounded-lg p-4 bg-gray-50/50">
              <div className="flex items-center justify-between border-b pb-2 mb-1">
                <Label className="font-semibold text-gray-700">Media File Source</Label>
                <div className="flex bg-gray-200 p-0.5 rounded-md text-xs">
                  <button
                    type="button"
                    className={`px-3 py-1.5 rounded-md font-medium transition-all cursor-pointer ${
                      fileSourceMode === 'file' 
                        ? 'bg-white text-orange-600 shadow-sm' 
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                    onClick={() => setFileSourceMode('file')}
                  >
                    Local File
                  </button>
                  <button
                    type="button"
                    className={`px-3 py-1.5 rounded-md font-medium transition-all cursor-pointer ${
                      fileSourceMode === 'url' 
                        ? 'bg-white text-orange-600 shadow-sm' 
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                    onClick={() => setFileSourceMode('url')}
                  >
                    External URL
                  </button>
                </div>
              </div>

              {fileSourceMode === 'file' ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded-lg p-4 cursor-pointer hover:bg-orange-50/30 hover:border-orange-500 transition-all w-full relative">
                      <div className="flex flex-col items-center justify-center space-y-1 text-center">
                        <ImagePlus className="w-6 h-6 text-orange-500 mb-0.5" />
                        <span className="text-xs font-semibold text-gray-700">Click to choose image</span>
                        <span className="text-[10px] text-gray-400">PNG, JPG, JPEG, WEBP (max 10MB)</span>
                      </div>
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={handleFileChange}
                      />
                    </label>
                  </div>
                  {previewUrl && (
                    <div className="relative inline-block mt-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={previewUrl} alt="Preview" className="h-16 w-24 rounded-lg object-cover border shadow-sm" />
                      <button 
                        type="button" 
                        onClick={handleClearFile} 
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 shadow-md hover:bg-red-600 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <Input 
                    value={formData.file_url} 
                    placeholder="https://example.com/image.jpg"
                    className="focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all bg-white"
                    onChange={(event) => setFormData({ ...formData, file_url: event.target.value })} 
                  />
                  {formData.file_url && (
                    <div className="mt-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={formData.file_url} alt="URL Preview" className="h-16 w-24 rounded-lg object-cover border shadow-sm" onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }} />
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="grid gap-1.5">
                <Label htmlFor="title_input" className="text-sm font-medium text-gray-700">Title</Label>
                <Input 
                  id="title_input"
                  className="focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all bg-white"
                  value={formData.title} 
                  placeholder="e.g. Temple Entrance View"
                  onChange={(event) => setFormData({ ...formData, title: event.target.value })} 
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="tags_input" className="text-sm font-medium text-gray-700">Tags</Label>
                <Input 
                  id="tags_input"
                  className="focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all bg-white"
                  value={formData.tags} 
                  placeholder="e.g. entrance, main gate"
                  onChange={(event) => setFormData({ ...formData, tags: event.target.value })} 
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="desc_textarea" className="text-sm font-medium text-gray-700">Description</Label>
              <textarea 
                id="desc_textarea"
                className="min-h-[80px] rounded-md border border-gray-300 px-3 py-2 text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition-all bg-white" 
                value={formData.description} 
                placeholder="Describe this media asset..."
                onChange={(event) => setFormData({ ...formData, description: event.target.value })} 
              />
            </div>
          </div>

          <DialogFooter className="p-4 bg-gray-50 border-t flex items-center justify-end gap-2 shrink-0">
            <Button variant="outline" className="border-gray-300" onClick={() => setMediaModalOpen(false)}>
              Cancel
            </Button>
            <Button className="bg-orange-600 hover:bg-orange-700 text-white shadow-sm font-medium" onClick={saveDraft}>
              {editingDraftId ? 'Save Changes' : 'Save Draft'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle>Media Diff Comparison</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {(comparison?.changes || []).map((change: any) => (
              <div key={change.field} className="grid grid-cols-1 md:grid-cols-3 gap-3 rounded-md border p-3">
                <div className="font-medium capitalize">{change.field.replaceAll('_', ' ')}</div>
                <div className="text-sm text-red-700 bg-red-50 p-2 rounded-md break-words">{String(change.before ?? 'Empty')}</div>
                <div className="text-sm text-green-700 bg-green-50 p-2 rounded-md break-words">{Array.isArray(change.after) ? change.after.join(', ') : String(change.after ?? 'Empty')}</div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle>Version History: {selectedMedia?.title || selectedMedia?.id}</DialogTitle></DialogHeader>
          <div className="space-y-3 max-h-[520px] overflow-y-auto">
            {versions.length === 0 ? (
              <div className="text-sm text-gray-500">No versions recorded yet.</div>
            ) : versions.map((version) => (
              <div key={version.id} className="rounded-md border p-3">
                <div className="flex items-center justify-between">
                  <Badge className={statusTone('PUBLISHED')}>Version {version.version_number}</Badge>
                  <span className="text-xs text-gray-500">Approved by {version.approved_by_name}</span>
                </div>
                <pre className="mt-3 max-h-36 overflow-auto rounded-md bg-gray-50 p-3 text-xs">{JSON.stringify(version.snapshot_json, null, 2)}</pre>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectModalOpen} onOpenChange={setRejectModalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject Media Draft</DialogTitle></DialogHeader>
          <div className="grid gap-2 py-4">
            <Label>Reason</Label>
            <textarea className="min-h-[90px] rounded-md border px-3 py-2 text-sm" value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} />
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
