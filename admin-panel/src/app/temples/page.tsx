'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Plus, Search, Download, Upload, Image as ImageIcon, Clock, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';

export default function TemplesPage() {
  const [temples, setTemples] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAartiModalOpen, setIsAartiModalOpen] = useState(false);
  const [isEventsModalOpen, setIsEventsModalOpen] = useState(false);
  const [editingTemple, setEditingTemple] = useState<any>(null);

  const [formData, setFormData] = useState({
    name: '',
    location: '',
    description: '',
    image: '',
    latitude: '',
    longitude: '',
    timings: '06:00 AM - 09:00 PM',
    tag: 'Spiritual'
  });

  const [aartiData, setAartiData] = useState({ name: '', time: '04:00' });
  const [eventData, setEventData] = useState({ name: '', date: '', description: '' });

  const openAartiModal = (temple: any) => {
    setEditingTemple(temple);
    setIsAartiModalOpen(true);
  };

  const openEventsModal = (temple: any) => {
    setEditingTemple(temple);
    setIsEventsModalOpen(true);
  };



  const loadTemples = async () => {
    try {
      const data = await api.getTemples();
      setTemples(data);
    } catch (err) {
      console.error('Failed to load temples', err);
      toast.error('Failed to load temples');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTemples();
  }, []);

  const openModal = (temple: any = null) => {
    if (temple) {
      setEditingTemple(temple);
      setFormData({
        name: temple.name,
        location: temple.location,
        description: temple.description || '',
        image: temple.image || '',
        latitude: temple.latitude?.toString() || '',
        longitude: temple.longitude?.toString() || '',
        timings: temple.timings || '06:00 AM - 09:00 PM',
        tag: temple.tag || 'Spiritual'
      });
    } else {
      setEditingTemple(null);
      setFormData({
        name: '',
        location: '',
        description: '',
        image: '',
        latitude: '',
        longitude: '',
        timings: '06:00 AM - 09:00 PM',
        tag: 'Spiritual'
      });
    }
    setIsModalOpen(true);
  };


  const handleSaveAarti = async () => {
    if (!aartiData.name || !aartiData.time) return;
    try {
      await api.addAarti({ ...aartiData, temple_id: editingTemple.id });
      toast.success('Aarti added');
      setIsAartiModalOpen(false);
      setAartiData({ name: '', time: '04:00' });
    } catch (err) {
      toast.error('Failed to add aarti');
    }
  };

  const handleSaveEvent = async () => {
    if (!eventData.name || !eventData.date) return;
    try {
      await api.addEvent({ ...eventData, temple_id: editingTemple.id });
      toast.success('Event added');
      setIsEventsModalOpen(false);
      setEventData({ name: '', date: '', description: '' });
    } catch (err) {
      toast.error('Failed to add event');
    }
  };

  const handleSaveTemple = async () => {

    if (!formData.name || !formData.location) {
      toast.error('Name and location are required');
      return;
    }

    try {
      if (editingTemple) {
        await api.updateTemple(editingTemple.id, formData);
        toast.success('Temple updated successfully');
      } else {
        await api.createTemple(formData);
        toast.success('Temple created successfully');
      }
      setIsModalOpen(false);
      loadTemples();
    } catch (err: any) {
      toast.error(err.message || 'Operation failed');
    }
  };

  const handleFileUpload = async (id: number, file: File) => {
    setUploadingId(id);
    try {
      await api.uploadTempleMedia(id, file);
      toast.success('Image uploaded successfully');
      loadTemples();
    } catch (err) {
      toast.error('Failed to upload image');
    } finally {
      setUploadingId(null);
    }
  };

  const handleExport = () => {
    const csvContent = "data:text/csv;charset=utf-8," 
      + ["ID,Name,Location,Created At"].concat(
        temples.map(t => `${t.id},${t.name},${t.location},${t.created_at}`)
      ).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "temples.csv");
    document.body.appendChild(link);
    link.click();
  };

  const filteredTemples = temples.filter(t => 
    t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.location.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Temples</h2>
          <p className="text-gray-500 mt-1">Manage platform temples and their details.</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleExport} variant="outline" className="flex items-center gap-2">
            <Download className="h-4 w-4" /> Export CSV
          </Button>
          <Button className="bg-orange-600 hover:bg-orange-700 text-white" onClick={() => openModal()}>
            <Plus className="w-4 h-4 mr-2" /> Add Temple
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-4 bg-white p-4 rounded-lg border">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input 
            placeholder="Search by name or location..." 
            className="pl-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Temples ({filteredTemples.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-500">Loading temples...</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Image</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Created At</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTemples.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-6 text-gray-500">
                      No temples found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTemples.map((temple) => (
                    <TableRow key={temple.id}>
                      <TableCell>
                        {temple.image ? (
                          <img src={temple.image} alt={temple.name} className="w-12 h-12 object-cover rounded-md border" />
                        ) : (
                          <div className="w-12 h-12 bg-gray-100 rounded-md flex items-center justify-center border">
                            <ImageIcon className="w-6 h-6 text-gray-400" />
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">{temple.name}</TableCell>
                      <TableCell>{temple.location}</TableCell>
                      <TableCell>{new Date(temple.created_at).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                           <div className="relative">
                            <Button variant="outline" size="sm" className="flex items-center gap-2" disabled={uploadingId === temple.id}>
                              <Upload className="h-4 w-4" /> {uploadingId === temple.id ? 'Uploading...' : 'Upload'}
                            </Button>
                            <input 
                              type="file" 
                              className="absolute inset-0 opacity-0 cursor-pointer" 
                              accept="image/*"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleFileUpload(temple.id, file);
                              }}
                            />
                          </div>
                          <Button variant="outline" size="sm" onClick={() => openAartiModal(temple)}>Aarti</Button>
                          <Button variant="outline" size="sm" onClick={() => openEventsModal(temple)}>Events</Button>
                          <Button variant="outline" size="sm" onClick={() => openModal(temple)}>Edit</Button>

                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{editingTemple ? 'Edit Temple' : 'Add New Temple'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Temple Name</Label>
              <Input 
                id="name" 
                value={formData.name} 
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                placeholder="e.g. Kedarnath Temple"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="location">Location</Label>
              <Input 
                id="location" 
                value={formData.location} 
                onChange={(e) => setFormData({...formData, location: e.target.value})}
                placeholder="e.g. Uttarakhand, India"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description</Label>
              <textarea 
                id="description"
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                value={formData.description}
                onChange={(e) => setFormData({...formData, description: e.target.value})}
                placeholder="Brief history or significance..."
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="latitude">Latitude</Label>
                <Input 
                  id="latitude" 
                  value={formData.latitude} 
                  onChange={(e) => setFormData({...formData, latitude: e.target.value})}
                  placeholder="e.g. 30.7352"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="longitude">Longitude</Label>
                <Input 
                  id="longitude" 
                  value={formData.longitude} 
                  onChange={(e) => setFormData({...formData, longitude: e.target.value})}
                  placeholder="e.g. 79.0669"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="timings">Timings</Label>
                <Input 
                  id="timings" 
                  value={formData.timings} 
                  onChange={(e) => setFormData({...formData, timings: e.target.value})}
                  placeholder="06:00 AM - 09:00 PM"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="tag">Category/Tag</Label>
                <Input 
                  id="tag" 
                  value={formData.tag} 
                  onChange={(e) => setFormData({...formData, tag: e.target.value})}
                  placeholder="e.g. Jyotirlinga"
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="image">Image URL (Optional)</Label>
              <Input 
                id="image" 
                value={formData.image} 
                onChange={(e) => setFormData({...formData, image: e.target.value})}
                placeholder="https://..."
              />
              <p className="text-[10px] text-gray-400">Or use the upload button on the table row after creating.</p>
            </div>

          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button className="bg-orange-600 hover:bg-orange-700 text-white" onClick={handleSaveTemple}>
              {editingTemple ? 'Save Changes' : 'Create Temple'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Aarti Modal */}
      <Dialog open={isAartiModalOpen} onOpenChange={setIsAartiModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add Aarti Schedule for {editingTemple?.name}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="aarti-name">Aarti Name</Label>
              <Input 
                id="aarti-name" 
                value={aartiData.name} 
                onChange={(e) => setAartiData({...aartiData, name: e.target.value})}
                placeholder="e.g. Mangala Aarti"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="aarti-time">Time</Label>
              <Input 
                id="aarti-time" 
                type="time"
                value={aartiData.time} 
                onChange={(e) => setAartiData({...aartiData, time: e.target.value})}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAartiModalOpen(false)}>Cancel</Button>
            <Button className="bg-orange-600 hover:bg-orange-700 text-white" onClick={handleSaveAarti}>
              Add Aarti
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Events Modal */}
      <Dialog open={isEventsModalOpen} onOpenChange={setIsEventsModalOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add Upcoming Event for {editingTemple?.name}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="event-name">Event Name</Label>
              <Input 
                id="event-name" 
                value={eventData.name} 
                onChange={(e) => setEventData({...eventData, name: e.target.value})}
                placeholder="e.g. Maha Shivratri"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="event-date">Date</Label>
              <Input 
                id="event-date" 
                type="date"
                value={eventData.date} 
                onChange={(e) => setEventData({...eventData, date: e.target.value})}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="event-desc">Description</Label>
              <textarea 
                id="event-desc"
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                value={eventData.description}
                onChange={(e) => setEventData({...eventData, description: e.target.value})}
                placeholder="Event details..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEventsModalOpen(false)}>Cancel</Button>
            <Button className="bg-orange-600 hover:bg-orange-700 text-white" onClick={handleSaveEvent}>
              Add Event
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

