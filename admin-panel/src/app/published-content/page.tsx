'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CalendarCheck, FileCheck2, RefreshCw, Search } from 'lucide-react';
import toast from 'react-hot-toast';

type SectionKey = 'events' | 'media' | 'templeContent' | 'aarti' | 'workflow';

const sections: { key: SectionKey; label: string }[] = [
  { key: 'events', label: 'Events' },
  { key: 'media', label: 'Media' },
  { key: 'templeContent', label: 'Temple Content' },
  { key: 'aarti', label: 'Aarti' },
  { key: 'workflow', label: 'Workflow Records' }
];

const formatDate = (value?: string) => {
  if (!value) return 'Not recorded';
  return new Date(value).toLocaleString();
};

const contentName = (row: any, section: SectionKey) => {
  const content = row.new_value || row.payload_json?.new_content || row.payload_json || {};
  if (section === 'events') return row.event_name || content.name || `Event #${row.event_id}`;
  if (section === 'media') return row.title || `Media #${row.id}`;
  if (section === 'aarti') return content.aarti_name || content.name || `Aarti #${row.aarti_id}`;
  if (section === 'templeContent') return row.field_name || `Temple Content V${row.version_number}`;
  return row.content_type || `Request #${row.request_id}`;
};

const summaryText = (row: any, section: SectionKey) => {
  const content = row.new_value || row.payload_json?.new_content || row.payload_json || {};
  if (section === 'events') return content.description || row.published_status || 'Published event';
  if (section === 'media') return row.description || row.media_type || row.asset_type || 'Published media';
  if (section === 'aarti') return [content.aarti_name, content.time, content.frequency].filter(Boolean).join(' | ') || 'Published aarti schedule';
  if (section === 'templeContent') return String(content ?? '').slice(0, 120);
  return JSON.stringify(content).slice(0, 120);
};

export default function PublishedContentPage() {
  const [data, setData] = useState<any>({ workflow: [], templeContent: [], aarti: [], events: [], media: [], counts: {} });
  const [activeSection, setActiveSection] = useState<SectionKey>('events');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      const rows = await api.getPublishedContent();
      setData(rows || { workflow: [], templeContent: [], aarti: [], events: [], media: [], counts: {} });
    } catch (err: any) {
      toast.error(err.message || 'Failed to load published content');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const rows = useMemo(() => (
    Array.isArray(data[activeSection]) ? data[activeSection] : []
  ), [activeSection, data]);

  const filteredRows = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return rows.filter((row: any) => {
      const haystack = [
        row.temple_name,
        contentName(row, activeSection),
        summaryText(row, activeSection),
        row.published_status,
        row.content_type
      ].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(term);
    });
  }, [activeSection, rows, searchTerm]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Published Content</h1>
          <p className="text-gray-500 mt-1">Published records only. Review queues and approval actions are kept separate.</p>
        </div>
        <Button variant="outline" onClick={() => loadData()} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {sections.map((section) => (
          <button
            key={section.key}
            onClick={() => setActiveSection(section.key)}
            className={`rounded-md border bg-white p-4 text-left transition-colors ${activeSection === section.key ? 'border-orange-500 bg-orange-50' : 'hover:bg-gray-50'}`}
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-gray-900">{section.label}</span>
              <Badge variant="secondary">{data.counts?.[section.key] || 0}</Badge>
            </div>
          </button>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <CardTitle className="flex items-center gap-2 text-lg">
              {activeSection === 'events' ? <CalendarCheck className="h-5 w-5" /> : <FileCheck2 className="h-5 w-5" />}
              {sections.find((section) => section.key === activeSection)?.label}
            </CardTitle>
            <div className="relative w-full md:w-80">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
              <Input className="pl-8" placeholder="Search published records" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-10 text-center text-gray-500">Loading published content...</div>
          ) : filteredRows.length === 0 ? (
            <div className="py-10 text-center text-gray-500">No published records found.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Record</TableHead>
                  <TableHead>Temple</TableHead>
                  <TableHead>Published</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRows.map((row: any) => (
                  <TableRow key={`${activeSection}-${row.id}`}>
                    <TableCell>
                      <p className="font-medium text-gray-900">{contentName(row, activeSection)}</p>
                      <p className="text-xs text-gray-500 truncate max-w-xl">{summaryText(row, activeSection)}</p>
                    </TableCell>
                    <TableCell>{row.temple_name || `Temple #${row.temple_id}`}</TableCell>
                    <TableCell>{formatDate(row.published_at || row.approved_at)}</TableCell>
                    <TableCell>{row.version_number ? `V${row.version_number}` : '-'}</TableCell>
                    <TableCell>
                      <Badge className="border-green-200 bg-green-50 text-green-700">{row.published_status || row.status || 'PUBLISHED'}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
