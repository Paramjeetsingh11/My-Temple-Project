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
import { Clock, Search, Plus, Filter, Edit2, Trash2, Shield, User, AlertCircle, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { ImageWithFallback } from '@/components/ui/ImageWithFallback';
import { Badge } from '@/components/ui/badge';

export default function AartiPage() {
  const [temples, setTemples] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [templeSearchTerm, setTempleSearchTerm] = useState('');
  const [selectedTemple, setSelectedTemple] = useState<any>(null);
  const [aartis, setAartis] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'ADD' | 'EDIT'>('ADD');
  const [selectedAarti, setSelectedAarti] = useState<any>(null);
  
  const [formData, setFormData] = useState({
    aarti_name: '',
    start_time: '06:00',
    end_time: '07:00',
    description: ''
  });

  const loadInitialData = useCallback(async () => {
    try {
      setLoading(true);
      const currentUser = getStoredUser();
      setUser(currentUser);

      const templesData = await api.getTemples();
      setTemples(templesData);
      
      if (templesData.length > 0) {
        setSelectedTemple(templesData[0]);
        const aartisData = await api.getAartisByTemple(templesData[0].id);
        setAartis(aartisData);
      }
    } catch (err) {
      toast.error('Failed to initialize aarti management');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const handleTempleSelect = async (temple: any) => {
    setSelectedTemple(temple);
    setLoading(true);
    try {
      const data = await api.getAartisByTemple(temple.id);
      setAartis(data);
    } catch (err) {
      toast.error('Failed to load aarti schedule');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAddModal = () => {
    setModalMode('ADD');
    setSelectedAarti(null);
    setFormData({ aarti_name: '', start_time: '06:00', end_time: '07:00', description: '' });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (aarti: any) => {
    setModalMode('EDIT');
    setSelectedAarti(aarti);
    setFormData({
      aarti_name: aarti.aarti_name,
      start_time: aarti.start_time.substring(0, 5),
      end_time: aarti.end_time.substring(0, 5),
      description: aarti.description || ''
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async () => {
    if (!formData.aarti_name || !formData.start_time || !formData.end_time || !selectedTemple) {
      toast.error('Please fill all required fields');
      return;
    }

    try {
      if (modalMode === 'ADD') {
        const res = await api.addAarti({
          ...formData,
          temple_id: selectedTemple.id
        });
        toast.success(user.role === 'operator' ? 'Aarti request submitted for approval' : 'Aarti added successfully');
      } else {
        const res = await api.updateAarti(selectedAarti.id, {
          ...formData,
          temple_id: selectedTemple.id
        });
        toast.success(user.role === 'operator' ? 'Aarti update request submitted' : 'Aarti updated successfully');
      }
      setIsModalOpen(false);
      handleTempleSelect(selectedTemple);
    } catch (err: any) {
      toast.error(err.message || 'Operation failed');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this aarti?')) return;
    try {
      const res = await api.deleteAarti(id);
      toast.success(user.role === 'operator' ? 'Aarti deletion request submitted' : 'Aarti deleted successfully');
      handleTempleSelect(selectedTemple);
    } catch (err: any) {
      toast.error(err.message || 'Deletion failed');
    }
  };

  const filteredTemples = temples.filter(t => 
    t.name.toLowerCase().includes(templeSearchTerm.toLowerCase())
  );

  const filteredAartis = aartis.filter(a => 
    a.aarti_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 flex items-center gap-3">
            Aarti Management
            <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">Phase 5A</Badge>
          </h1>
          <p className="text-gray-500 mt-1">Enterprise dynamic schedule management for temple rituals.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="bg-white border rounded-lg px-3 py-1.5 flex items-center gap-2 text-sm text-gray-600 shadow-sm">
            {user?.role === 'admin' ? <Shield className="w-4 h-4 text-purple-600" /> : <User className="w-4 h-4 text-blue-600" />}
            <span className="font-medium capitalize">{user?.role} Mode</span>
          </div>
          <Button 
            className="bg-orange-600 hover:bg-orange-700 text-white shadow-lg shadow-orange-200 gap-2"
            onClick={handleOpenAddModal}
            disabled={!selectedTemple}
          >
            <Plus className="w-4 h-4" /> 
            {user?.role === 'operator' ? 'Request New Aarti' : 'Add Live Aarti'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Temple Navigation */}
        <Card className="lg:col-span-1 border-none shadow-xl bg-gray-50/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-400" />
              Temple Filter
            </CardTitle>
            <div className="relative mt-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input 
                placeholder="Find temple..." 
                className="pl-9 h-10 border-none bg-white shadow-sm focus-visible:ring-orange-500" 
                value={templeSearchTerm}
                onChange={(e) => setTempleSearchTerm(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent className="p-2">
            <div className="space-y-1 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
              {filteredTemples.map((temple) => (
                <button
                  key={temple.id}
                  onClick={() => handleTempleSelect(temple)}
                  className={`w-full text-left p-3 rounded-xl transition-all duration-200 flex items-center gap-3 group ${
                    selectedTemple?.id === temple.id 
                      ? 'bg-white shadow-md ring-1 ring-orange-500/20' 
                      : 'hover:bg-white/80'
                  }`}
                >
                  <div className="relative">
                    <ImageWithFallback 
                      src={temple.image} 
                      alt={temple.name} 
                      className="w-11 h-11 rounded-xl object-cover shadow-sm group-hover:scale-105 transition-transform" 
                    />
                    {selectedTemple?.id === temple.id && (
                      <div className="absolute -top-1 -right-1 w-3 h-3 bg-orange-500 rounded-full border-2 border-white shadow-sm" />
                    )}
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <p className={`font-bold text-sm truncate ${selectedTemple?.id === temple.id ? 'text-orange-600' : 'text-gray-700'}`}>
                      {temple.name}
                    </p>
                    <p className="text-[11px] text-gray-400 truncate flex items-center gap-1 font-medium">
                      {temple.location}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Aarti Schedule Main Table */}
        <Card className="lg:col-span-3 border-none shadow-xl">
          <CardHeader className="border-b bg-gray-50/30">
            <div className="flex flex-col md:flex-row justify-between gap-4">
              <CardTitle className="text-xl flex items-center gap-3">
                <Clock className="w-5 h-5 text-orange-500" />
                {selectedTemple ? `Daily Rituals: ${selectedTemple.name}` : 'Select a temple'}
              </CardTitle>
              <div className="relative w-full md:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input 
                  placeholder="Filter rituals..." 
                  className="pl-9 h-9 border-none bg-white shadow-sm"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="py-20 flex flex-col items-center justify-center space-y-4">
                <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-gray-500 font-medium">Syncing live schedules...</p>
              </div>
            ) : filteredAartis.length === 0 ? (
              <div className="py-32 text-center bg-white rounded-b-xl">
                <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6 text-gray-200">
                  <Clock className="w-10 h-10" />
                </div>
                <h3 className="text-lg font-bold text-gray-900">No Rituals Scheduled</h3>
                <p className="text-gray-500 max-w-xs mx-auto mt-2">
                  There are no aartis listed for this temple yet. Use the add button to create one.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-gray-50/50">
                    <TableRow>
                      <TableHead className="w-[300px] font-bold text-gray-700">Ritual Name</TableHead>
                      <TableHead className="font-bold text-gray-700">Duration</TableHead>
                      <TableHead className="font-bold text-gray-700">Status</TableHead>
                      <TableHead className="text-right font-bold text-gray-700">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAartis.map((aarti) => (
                      <TableRow key={aarti.id} className="group hover:bg-orange-50/30 transition-colors">
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-bold text-gray-900">{aarti.aarti_name}</span>
                            <span className="text-xs text-gray-400 line-clamp-1">{aarti.description || 'No description provided'}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Badge variant="outline" className="font-mono py-1 border-gray-200 bg-white">
                              {aarti.start_time.substring(0, 5)}
                            </Badge>
                            <div className="h-px w-3 bg-gray-300" />
                            <Badge variant="outline" className="font-mono py-1 border-gray-200 bg-white">
                              {aarti.end_time.substring(0, 5)}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {aarti.status === 'active' ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-amber-500" />
                            )}
                            <span className="text-sm font-medium capitalize text-gray-600">{aarti.status}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="text-blue-600 hover:bg-blue-50"
                              onClick={() => handleOpenEditModal(aarti)}
                            >
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="text-rose-600 hover:bg-rose-50"
                              onClick={() => handleDelete(aarti.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[500px] p-0 overflow-hidden border-none shadow-2xl">
          <div className="bg-orange-600 p-6 text-white">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-white flex items-center gap-3">
                {modalMode === 'ADD' ? <Plus className="w-6 h-6" /> : <Edit2 className="w-6 h-6" />}
                {modalMode === 'ADD' ? (user?.role === 'operator' ? 'Request New Aarti' : 'Add Live Aarti') : 'Edit Aarti Ritual'}
              </DialogTitle>
              <DialogDescription className="text-orange-100 mt-2">
                {user?.role === 'operator' 
                  ? 'Your changes will be submitted for verification and final approval.' 
                  : 'Changes will be applied directly to the live temple schedule.'}
              </DialogDescription>
            </DialogHeader>
          </div>
          
          <div className="p-8 space-y-6 bg-white">
            <div className="grid gap-6">
              <div className="space-y-2">
                <Label className="text-gray-700 font-bold">Aarti Name</Label>
                <Input 
                  placeholder="e.g. Maha Aarti, Sandhya Aarti" 
                  className="h-11 border-gray-100 bg-gray-50 focus:ring-orange-500" 
                  value={formData.aarti_name}
                  onChange={(e) => setFormData({...formData, aarti_name: e.target.value})}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label className="text-gray-700 font-bold">Start Time</Label>
                  <div className="relative">
                    <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input 
                      type="time" 
                      className="h-11 pl-10 border-gray-100 bg-gray-50" 
                      value={formData.start_time}
                      onChange={(e) => setFormData({...formData, start_time: e.target.value})}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label className="text-gray-700 font-bold">End Time</Label>
                  <div className="relative">
                    <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <Input 
                      type="time" 
                      className="h-11 pl-10 border-gray-100 bg-gray-50" 
                      value={formData.end_time}
                      onChange={(e) => setFormData({...formData, end_time: e.target.value})}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-gray-700 font-bold">Description (Optional)</Label>
                <textarea 
                  className="w-full min-h-[100px] p-3 border border-gray-100 bg-gray-50 rounded-xl text-sm focus:ring-2 focus:ring-orange-500 outline-none"
                  placeholder="Detail the significance of this ritual..."
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="p-6 bg-gray-50/50 border-t flex gap-3">
            <Button variant="outline" className="flex-1 h-11 rounded-xl" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button className="flex-1 bg-orange-600 hover:bg-orange-700 h-11 rounded-xl" onClick={handleSubmit}>
              {modalMode === 'ADD' ? 'Submit Aarti' : 'Update Ritual'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
