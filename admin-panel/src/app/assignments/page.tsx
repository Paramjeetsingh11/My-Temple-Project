'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Plus, Trash2, Search, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';

export default function AssignmentsPage() {
  const [assignments, setAssignments] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [temples, setTemples] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    user_id: '',
    temple_id: '',
    assigned_role: 'operator'
  });

  const loadData = async () => {
    try {
      const [assigns, allUsers, allTemples] = await Promise.all([
        api.getAssignments(),
        api.getUsers(),
        api.getTemples()
      ]);
      setAssignments(assigns);
      setUsers(allUsers.filter((u: any) => u.role === 'trustee' || u.role === 'operator'));
      setTemples(allTemples);
    } catch (err) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreate = async () => {
    if (!formData.user_id || !formData.temple_id) {
      toast.error('Please select both user and temple');
      return;
    }
    try {
      await api.createAssignment(formData);
      toast.success('Assignment created');
      setIsModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to create assignment');
    }
  };

  const handleRemove = async (id: number) => {
    if (!confirm('Are you sure you want to remove this assignment?')) return;
    try {
      await api.removeAssignment(id);
      toast.success('Assignment removed');
      loadData();
    } catch (err) {
      toast.error('Failed to remove assignment');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Temple Assignments</h2>
          <p className="text-gray-500 mt-1">Manage which staff members are responsible for which temples.</p>
        </div>
        <Button className="bg-orange-600 hover:bg-orange-700 text-white" onClick={() => setIsModalOpen(true)}>
          <UserPlus className="w-4 h-4 mr-2" /> Add Assignment
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Current Assignments</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p>Loading...</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Staff Member</TableHead>
                  <TableHead>Temple</TableHead>
                  <TableHead>Assigned Role</TableHead>
                  <TableHead>Created At</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-10 text-gray-500">No assignments found.</TableCell>
                  </TableRow>
                ) : (
                  assignments.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{a.user_name}</p>
                          <p className="text-xs text-gray-500">{a.user_email}</p>
                        </div>
                      </TableCell>
                      <TableCell>{a.temple_name}</TableCell>
                      <TableCell>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${
                          a.assigned_role === 'trustee' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
                        }`}>
                          {a.assigned_role}
                        </span>
                      </TableCell>
                      <TableCell>{new Date(a.created_at).toLocaleDateString()}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => handleRemove(a.id)}>
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Temple Assignment</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Select Staff Member</Label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={formData.user_id}
                onChange={(e) => {
                  const selectedUser = users.find(u => u.id === parseInt(e.target.value));
                  setFormData({...formData, user_id: e.target.value, assigned_role: selectedUser?.role || 'operator'});
                }}
              >
                <option value="">Select a user...</option>
                {users.map(u => (
                  <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label>Select Temple</Label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={formData.temple_id}
                onChange={(e) => setFormData({...formData, temple_id: e.target.value})}
              >
                <option value="">Select a temple...</option>
                {temples.map(t => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button className="bg-orange-600 hover:bg-orange-700 text-white" onClick={handleCreate}>Create Assignment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
