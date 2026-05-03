'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Check, X, Search, Download } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

export default function ApprovalsPage() {
  const [approvals, setApprovals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const { toast } = useToast();

  const loadApprovals = async () => {
    try {
      setLoading(true);
      const data = await api.getApprovals();
      setApprovals(data);
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApprovals();
  }, []);

  const handleApprove = async (id: number) => {
    try {
      await api.approveUpdate(id);
      toast({ title: "Success", description: "Update approved" });
      loadApprovals();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleReject = async (id: number) => {
    try {
      await api.rejectUpdate(id);
      toast({ title: "Success", description: "Update rejected" });
      loadApprovals();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleExport = () => {
    const csvContent = "data:text/csv;charset=utf-8," 
      + ["ID,Temple,Type,Status,Date"].concat(
        approvals.map(a => `${a.id},${a.temple_name},${a.update_type},${a.status},${a.created_at}`)
      ).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "approvals.csv");
    document.body.appendChild(link);
    link.click();
  };

  const filteredApprovals = approvals.filter(a => 
    a.temple_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    a.update_type.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Approval System</h2>
          <p className="text-gray-500 mt-1">Review pending updates submitted by Operators.</p>
        </div>
        <Button onClick={handleExport} variant="outline" className="flex items-center gap-2">
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      <div className="flex items-center gap-4 bg-white p-4 rounded-lg border">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input 
            placeholder="Search approvals..." 
            className="pl-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {loading ? (
          <p>Loading approvals...</p>
        ) : filteredApprovals.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-gray-500">
              No results found.
            </CardContent>
          </Card>
        ) : (
          filteredApprovals.map((approval) => (
            <Card key={approval.id} className={approval.status !== 'pending' ? 'opacity-60' : ''}>
              <CardContent className="p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-lg">{approval.temple_name}</h3>
                    <Badge variant={approval.status === 'pending' ? 'default' : approval.status === 'approved' ? 'secondary' : 'destructive'}>
                      {approval.status}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium text-orange-600">Update Type: {approval.update_type}</p>
                  <p className="text-sm text-gray-600">{approval.description}</p>
                  <p className="text-xs text-gray-400">Submitted by {approval.submitted_by_name} on {new Date(approval.created_at).toLocaleDateString()}</p>
                </div>
                
                {approval.status === 'pending' && (
                  <div className="flex gap-3">
                    <Button 
                      variant="outline" 
                      className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700"
                      onClick={() => handleReject(approval.id)}
                    >
                      <X className="w-4 h-4 mr-2" /> Reject
                    </Button>
                    <Button 
                      className="bg-green-600 hover:bg-green-700 text-white"
                      onClick={() => handleApprove(approval.id)}
                    >
                      <Check className="w-4 h-4 mr-2" /> Approve
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
