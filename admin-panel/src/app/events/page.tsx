'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Zap, Search, Plus, Calendar as CalendarIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import { ImageWithFallback } from '@/components/ui/ImageWithFallback';

export default function EventsPage() {
  const [temples, setTemples] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTemple, setSelectedTemple] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    date: '',
    description: '',
    temple_id: ''
  });

  useEffect(() => {
    loadTemples();
  }, []);

  const loadTemples = async () => {
    try {
      const rawData = await api.getTemples();
      // Deduplicate by ID - guard against backend JOIN producing duplicate rows
      const uniqueMap = new Map<number, any>();
      (Array.isArray(rawData) ? rawData : []).forEach((t: any) => {
        if (!uniqueMap.has(t.id)) uniqueMap.set(t.id, t);
      });
      const data = Array.from(uniqueMap.values());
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
      const data = await api.getEvents(temple.id);
      setEvents(data);
    } catch (err) {
      toast.error('Failed to load events');
    } finally {
      setLoading(false);
    }
  };

  const handleAddEvent = async () => {
    if (!formData.name || !formData.date || !selectedTemple) return;
    try {
      await api.addEvent({
        ...formData,
        temple_id: selectedTemple.id
      });
      toast.success('Event added successfully');
      setIsModalOpen(false);
      setFormData({ name: '', date: '', description: '', temple_id: '' });
      handleTempleSelect(selectedTemple);
    } catch (err) {
      toast.error('Failed to add event');
    }
  };

  const filteredTemples = temples.filter(t => 
    t.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Events Management</h2>
          <p className="text-gray-500 mt-1">Plan and manage upcoming festivals and temple events.</p>
        </div>
        <Button 
          className="bg-orange-600 hover:bg-orange-700 text-white"
          onClick={() => setIsModalOpen(true)}
          disabled={!selectedTemple}
        >
          <Plus className="w-4 h-4 mr-2" /> Create Event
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

        {/* Events Main */}
        <Card className="md:col-span-3">
          <CardHeader>
            <CardTitle>
              {selectedTemple ? `Upcoming Events: ${selectedTemple.name}` : 'Select a temple'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="py-10 text-center text-gray-500">Loading events...</div>
            ) : events.length === 0 ? (
              <div className="py-20 text-center">
                <Zap className="w-12 h-12 text-gray-200 mx-auto mb-4" />
                <p className="text-gray-500">No upcoming events found.</p>
                <Button variant="outline" className="mt-4" onClick={() => setIsModalOpen(true)}>
                  Create First Event
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Event Name</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.map((event) => (
                    <TableRow key={event.id}>
                      <TableCell className="font-medium">{event.name}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <CalendarIcon className="w-4 h-4 text-gray-400" />
                          {new Date(event.date).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs truncate">{event.description}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" className="text-red-600">Cancel</Button>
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
            <DialogTitle>Create New Event</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Temple</Label>
              <Input value={selectedTemple?.name || ''} disabled />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="name">Event Name</Label>
              <Input 
                id="name" 
                placeholder="e.g. Maha Shivratri" 
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="date">Event Date</Label>
              <Input 
                id="date" 
                type="date" 
                value={formData.date}
                onChange={(e) => setFormData({...formData, date: e.target.value})}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="desc">Description</Label>
              <textarea 
                id="desc"
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                value={formData.description}
                onChange={(e) => setFormData({...formData, description: e.target.value})}
                placeholder="Details about the event..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button className="bg-orange-600 text-white" onClick={handleAddEvent}>Create Event</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
