'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { UploadCloud, FileText, ArrowLeft, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';

export default function NewCampaignPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [icpFile, setIcpFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a campaign name.');
      return;
    }
    if (!csvFile || !icpFile) {
      setError('Please upload both a Leads CSV file and an ICP PDF file.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('csv', csvFile);
      formData.append('icp', icpFile);

      const campaign = await api.createCampaign(formData);
      router.push(`/campaigns/${campaign.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create campaign');
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Create Campaign</h1>
          <p className="text-sm text-slate-500">
            Upload your leads CSV and ICP PDF to auto-generate qualification prompts and preprocess leads.
          </p>
        </div>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6"
      >
        {error && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Campaign Name
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Roister - Market Research & Consulting"
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            disabled={submitting}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Upload Leads CSV
          </label>
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-6 cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-colors">
            <UploadCloud className="w-8 h-8 text-blue-500 mb-2" />
            {csvFile ? (
              <div className="text-center">
                <p className="text-sm font-medium text-slate-900">{csvFile.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {(csvFile.size / 1024).toFixed(1)} KB
                </p>
              </div>
            ) : (
              <div className="text-center">
                <p className="text-sm text-slate-600">
                  <span className="text-blue-600 font-medium">Choose a CSV file</span> or drag and drop
                </p>
                <p className="text-xs text-slate-400 mt-1">Supports large CSV files (up to 50 MB)</p>
              </div>
            )}
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
              disabled={submitting}
            />
          </label>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">
            Upload ICP (PDF)
          </label>
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-6 cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-colors">
            <FileText className="w-8 h-8 text-indigo-500 mb-2" />
            {icpFile ? (
              <div className="text-center">
                <p className="text-sm font-medium text-slate-900">{icpFile.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {(icpFile.size / 1024).toFixed(1)} KB
                </p>
              </div>
            ) : (
              <div className="text-center">
                <p className="text-sm text-slate-600">
                  <span className="text-blue-600 font-medium">Choose a PDF file</span> or drag and drop
                </p>
                <p className="text-xs text-slate-400 mt-1">Ideal Customer Profile targeting definition</p>
              </div>
            )}
            <input
              type="file"
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => setIcpFile(e.target.files?.[0] || null)}
              disabled={submitting}
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
          <Link
            href="/"
            className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {submitting ? 'Importing & Generating Prompts...' : 'Create Campaign'}
          </button>
        </div>
      </form>
    </div>
  );
}

