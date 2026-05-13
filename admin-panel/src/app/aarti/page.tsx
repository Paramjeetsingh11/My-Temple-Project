'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Clock, Search, Plus, Filter } from 'lucide-react';
import toast from 'react-hot-toast';
import { ImageWithFallback } from '@/components/ui/ImageWithFallback';

export default function AartiPage() {
  const [temples, setTemples] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTemple, setSelectedTemple] = useState<any>(null);
  const [aartis, setAartis] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    time: '06:00',
    temple_id: ''
  });

  useEffect(() => {
    loadTemples();
  }, []);

  const loadTemples = async () => {
    try {
      const data = await api.getTemples();
      setTemples(data);
      if (data.length > 0) {
        handleTempleSelect(data[0]);
      }
    } catch (err) {
      toast.error('Failed to load temples');
    } finally {
      setLoading(false);
    }
  };

  const handleTempleSelect = async (temple: any) => {
    setSelectedTemple(temple);
    setLoading(true);
    try {
      const data = await api.getAarti(temple.id);
      setAartis(data);
    } catch (err) {
      toast.error('Failed to load aarti schedule');
    } finally {
      setLoading(false);
    }
  };

  const handleAddAarti = async () => {
    if (!formData.name || !formData.time || !selectedTemple) return;
    try {
      await api.addAarti({
        ...formData,
        temple_id: selectedTemple.id
      });
      toast.success('Aarti added successfully');
      setIsModalOpen(false);
      setFormData({ name: '', time: '06:00', temple_id: '' });
      handleTempleSelect(selectedTemple);
    } catch (err) {
      toast.error('Failed to add aarti');
    }
  };

  const filteredTemples = temples.filter(t => 
    t.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Aarti Management</h2>
          <p className="text-gray-500 mt-1">Manage daily rituals and schedules for temples.</p>
        </div>
        <Button 
          className="bg-orange-600 hover:bg-orange-700 text-white"
          onClick={() => setIsModalOpen(true)}
          disabled={!selectedTemple}
        >
          <Plus className="w-4 h-4 mr-2" /> Add Aarti
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Temple List Side */}
        <Card className="md:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Temples</CardTitle>
            <div className="relative mt-2">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
              <Input 
                placeholder="Search..." 
                className="pl-8 h-9" 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[600px] overflow-y-auto">
              {filteredTemples.map((temple) => (
                <button
                  key={temple.id}
                  onClick={() => handleTempleSelect(temple)}
                  className={`w-full text-left p-4 hover:bg-gray-50 transition-colors border-b last:border-0 flex items-center gap-3 ${
                    selectedTemple?.id === temple.id ? 'bg-orange-50 border-r-4 border-r-orange-500' : ''
                  }`}
                >
                  <ImageWithFallback 
                    src={temple.image} 
                    alt={temple.name} 
                    className="w-10 h-10 rounded-full object-cover" 
                  />
                  <div className="flex-1 overflow-hidden">
                    <p className={`font-medium truncate ${selectedTemple?.id === temple.id ? 'text-orange-700' : 'text-gray-900'}`}>
                      {temple.name}
                    </p>
                    <p className="text-xs text-gray-500 truncate">{temple.location}</p>
                  </div>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Aarti Schedule Main */}
        <Card className="md:col-span-3">
          <CardHeader>
            <CardTitle>
              {selectedTemple ? `Aarti Schedule: ${selectedTemple.name}` : 'Select a temple'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="py-10 text-center text-gray-500">Loading schedule...</div>
            ) : aartis.length === 0 ? (
              <div className="py-20 text-center">
                <Clock className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                <p className="text-gray-500">No aarti scheduled for this temple.</p>
                <Button variant="outline" className="mt-4" onClick={() => setIsModalOpen(true)}>
                  Add First Aarti
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Aarti Name</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {aartis.map((aarti) => (
                    <TableRow key={aarti.id}>
                      <TableCell className="font-medium">{aarti.name}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-gray-400" />
                          {aarti.time}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" className="text-red-600">Delete</Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Aarti</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Temple</Label>
              <Input value={selectedTemple?.name || ''} disabled />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="name">Aarti Name</Label>
              <Input 
                id="name" 
                placeholder="e.g. Mangala Aarti" 
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="time">Time</Label>
              <Input 
                id="time" 
                type="time" 
                value={formData.time}
                onChange={(e) => setFormData({...formData, time: e.target.value})}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button className="bg-orange-600 text-white" onClick={handleAddAarti}>Save Aarti</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
