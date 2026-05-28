'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { normalizeRole } from '@/lib/auth-storage';
import { useAuth } from '@/context/AuthContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Archive, Check, CirclePause, FileUp, Plus, RotateCcw, Search, Send, Shuffle, Upload } from 'lucide-react';
import toast from 'react-hot-toast';

const emptyForm = {
  name: '',
  location: '',
  district: '',
  state: '',
  country: 'India',
  description: '',
  image: '',
  latitude: '',
  longitude: ''
};

const statusTone: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700',
  PENDING_APPROVAL: 'bg-amber-100 text-amber-800',
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  SUSPENDED: 'bg-red-100 text-red-800',
  ARCHIVED: 'bg-zinc-100 text-zinc-700',
  published: 'bg-emerald-100 text-emerald-800',
  draft: 'bg-slate-100 text-slate-700',
  archived: 'bg-zinc-100 text-zinc-700'
};

const lifecycleStatus = (temple: any) => temple.lifecycle_status || temple.status || 'DRAFT';

const normalizeOptionalCoordinate = (value: string, label: string) => {
  const normalized = value.trim();
  if (!normalized) return null;

  const numberValue = Number(normalized);
  if (!Number.isFinite(numberValue)) {
    throw new Error(`${label} must be a valid number`);
  }

  return numberValue;
};

export default function TemplesPage() {
  const { role } = useAuth();
  const normalizedRole = normalizeRole(role);
  const isSuperAdmin = normalizedRole === 'super_admin';
  const isTrustee = normalizedRole === 'trustee';

  const [temples, setTemples] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemple, setEditingTemple] = useState<any>(null);
  const [formData, setFormData] = useState(emptyForm);
  const [transferTemple, setTransferTemple] = useState<any>(null);
  const [newOwnerId, setNewOwnerId] = useState('');
  const [uploadingId, setUploadingId] = useState<number | null>(null);

  const trustees = users.filter((user) => normalizeRole(user.role) === 'trustee');

  const loadData = async () => {
    setLoading(true);
    try {
      const rawData = isTrustee ? await api.getMyTemples() : await api.getTemples();
      // Deduplicate by ID - guard against backend JOIN producing duplicate rows
      const uniqueMap = new Map<number, any>();
      (Array.isArray(rawData) ? rawData : []).forEach((t: any) => {
        if (!uniqueMap.has(t.id)) uniqueMap.set(t.id, t);
      });
      setTemples(Array.from(uniqueMap.values()));
      if (isSuperAdmin) {
        setUsers(await api.getUsers());
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load temples');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (normalizedRole) loadData();
  }, [normalizedRole]);

  const filteredTemples = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return temples.filter((temple) => {
      const status = lifecycleStatus(temple);
      const matchesStatus = statusFilter === 'ALL' || status === statusFilter;
      const matchesSearch =
        temple.name?.toLowerCase().includes(term) ||
        temple.location?.toLowerCase().includes(term) ||
        temple.owner_trustee_email?.toLowerCase().includes(term);
      return matchesStatus && matchesSearch;
    });
  }, [temples, searchTerm, statusFilter]);

  const openModal = (temple: any = null) => {
    setEditingTemple(temple);
    setFormData(temple ? {
      name: temple.name || '',
      location: temple.location || '',
      district: temple.district || '',
      state: temple.state || '',
      country: temple.country || 'India',
      description: temple.description || '',
      image: temple.image || '',
      latitude: temple.latitude?.toString() || '',
      longitude: temple.longitude?.toString() || ''
    } : emptyForm);
    setIsModalOpen(true);
  };

  const saveTemple = async () => {
    if (!formData.name || !formData.location) {
      toast.error('Name and location are required');
      return;
    }
    try {
      const payload = {
        ...formData,
        latitude: normalizeOptionalCoordinate(formData.latitude, 'Latitude'),
        longitude: normalizeOptionalCoordinate(formData.longitude, 'Longitude')
      };

      if (editingTemple) {
        await api.updateTemple(editingTemple.id, payload);
        toast.success('Temple updated');
      } else {
        await api.createTemple(payload);
        toast.success('Temple created as draft');
      }
      setIsModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.message || 'Unable to save temple');
    }
  };

  const runAction = async (label: string, action: () => Promise<any>) => {
    try {
      await action();
      toast.success(label);
      loadData();
    } catch (err: any) {
      toast.error(err.message || 'Action failed');
    }
  };

  const handleFileUpload = async (id: number, file: File) => {
    setUploadingId(id);
    try {
      await api.uploadTempleMedia(id, file);
      toast.success('Image uploaded');
      loadData();
    } catch (err: any) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploadingId(null);
    }
  };

  const submitTransfer = async () => {
    if (!transferTemple || !newOwnerId) return;
    await runAction('Ownership transferred', () => api.transferTemple(transferTemple.id, Number(newOwnerId)));
    setTransferTemple(null);
    setNewOwnerId('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">{isSuperAdmin ? 'Temple Registry' : 'My Temples'}</h2>
          <p className="text-gray-500 mt-1">
            {isSuperAdmin ? 'Review ownership, lifecycle status, and platform registry actions.' : 'Create, edit, and submit your owned temples for approval.'}
          </p>
        </div>
        {isTrustee && (
          <Button className="bg-orange-600 hover:bg-orange-700 text-white" onClick={() => openModal()}>
            <Plus className="w-4 h-4 mr-2" /> Create Temple
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-lg border bg-white p-4 md:flex-row md:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input className="pl-9" placeholder="Search temples or owners..." value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} />
        </div>
        {isSuperAdmin && (
          <select className="h-9 rounded-md border bg-white px-3 text-sm" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            {['ALL', 'DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED', 'ARCHIVED'].map((status) => (
              <option key={status} value={status}>{status.replace('_', ' ')}</option>
            ))}
          </select>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{isSuperAdmin ? 'All Temples' : 'Owned Temples'} ({filteredTemples.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-500">Loading temples...</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTemples.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-6 text-center text-gray-500">No temples found.</TableCell>
                  </TableRow>
                ) : filteredTemples.map((temple) => {
                  const status = lifecycleStatus(temple);
                  return (
                    <TableRow key={temple.id}>
                      <TableCell className="font-medium">{temple.name}</TableCell>
                      <TableCell>{[temple.district, temple.state, temple.location].filter(Boolean).join(', ') || temple.location}</TableCell>
                      <TableCell className="text-sm text-gray-600">{temple.owner_trustee_name || temple.owner_trustee_email || `Trustee #${temple.owner_trustee_id || temple.trustee_id || '-'}`}</TableCell>
                      <TableCell><Badge className={statusTone[status] || 'bg-slate-100 text-slate-700'}>{String(status).replace('_', ' ')}</Badge></TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                          {isTrustee && <Button variant="outline" size="sm" onClick={() => openModal(temple)}>Edit</Button>}
                          {isTrustee && status === 'DRAFT' && <Button variant="outline" size="sm" onClick={() => runAction('Submitted for approval', () => api.submitTemple(temple.id))}><Send className="h-4 w-4" /></Button>}
                          {isTrustee && (
                            <div className="relative">
                              <Button variant="outline" size="sm" disabled={uploadingId === temple.id}><Upload className="h-4 w-4" /></Button>
                              <input className="absolute inset-0 cursor-pointer opacity-0" type="file" accept="image/*" onChange={(event) => {
                                const file = event.target.files?.[0];
                                if (file) handleFileUpload(temple.id, file);
                              }} />
                            </div>
                          )}
                          {isSuperAdmin && status === 'PENDING_APPROVAL' && <Button variant="outline" size="sm" onClick={() => runAction('Temple approved', () => api.approveTemple(temple.id))}><Check className="h-4 w-4" /></Button>}
                          {isSuperAdmin && status === 'ACTIVE' && <Button variant="outline" size="sm" onClick={() => runAction('Temple suspended', () => api.suspendTemple(temple.id))}><CirclePause className="h-4 w-4" /></Button>}
                          {isSuperAdmin && status === 'SUSPENDED' && <Button variant="outline" size="sm" onClick={() => runAction('Temple reactivated', () => api.reactivateTemple(temple.id))}><RotateCcw className="h-4 w-4" /></Button>}
                          {isSuperAdmin && status !== 'ARCHIVED' && <Button variant="outline" size="sm" onClick={() => runAction('Temple archived', () => api.archiveTemple(temple.id))}><Archive className="h-4 w-4" /></Button>}
                          {isSuperAdmin && <Button variant="outline" size="sm" onClick={() => setTransferTemple(temple)}><Shuffle className="h-4 w-4" /></Button>}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader><DialogTitle>{editingTemple ? 'Edit Temple' : 'Create Temple'}</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Temple Name</Label>
              <Input id="name" value={formData.name} onChange={(event) => setFormData({ ...formData, name: event.target.value })} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="location">Location</Label>
              <Input id="location" value={formData.location} onChange={(event) => setFormData({ ...formData, location: event.target.value })} />
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Input placeholder="District" value={formData.district} onChange={(event) => setFormData({ ...formData, district: event.target.value })} />
              <Input placeholder="State" value={formData.state} onChange={(event) => setFormData({ ...formData, state: event.target.value })} />
              <Input placeholder="Country" value={formData.country} onChange={(event) => setFormData({ ...formData, country: event.target.value })} />
            </div>
            <textarea className="min-h-[90px] rounded-md border px-3 py-2 text-sm" placeholder="Description" value={formData.description} onChange={(event) => setFormData({ ...formData, description: event.target.value })} />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input inputMode="decimal" placeholder="Latitude (optional)" value={formData.latitude} onChange={(event) => setFormData({ ...formData, latitude: event.target.value })} />
              <Input inputMode="decimal" placeholder="Longitude (optional)" value={formData.longitude} onChange={(event) => setFormData({ ...formData, longitude: event.target.value })} />
            </div>
            <Input placeholder="Image URL" value={formData.image} onChange={(event) => setFormData({ ...formData, image: event.target.value })} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button className="bg-orange-600 hover:bg-orange-700 text-white" onClick={saveTemple}><FileUp className="h-4 w-4 mr-2" />Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!transferTemple} onOpenChange={(open) => !open && setTransferTemple(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Transfer Ownership</DialogTitle></DialogHeader>
          <div className="grid gap-3 py-4">
            <Label htmlFor="owner">New Trustee Owner</Label>
            <select id="owner" className="h-10 rounded-md border bg-white px-3 text-sm" value={newOwnerId} onChange={(event) => setNewOwnerId(event.target.value)}>
              <option value="">Select trustee</option>
              {trustees.map((trustee) => <option key={trustee.id} value={trustee.id}>{trustee.name} ({trustee.email})</option>)}
            </select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferTemple(null)}>Cancel</Button>
            <Button className="bg-orange-600 hover:bg-orange-700 text-white" onClick={submitTransfer}>Transfer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
