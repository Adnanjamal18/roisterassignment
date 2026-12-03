'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Loader2,
  Pause,
  Play,
  Save,
  Search,
} from 'lucide-react';
import { api, Campaign, Lead } from '@/lib/api';

type TabKey = 'overview' | 'prompts' | 'leads' | 'files';

const PIPELINE_STEPS = [
  { key: 'import', label: 'Import' },
  { key: 'clean', label: 'Clean' },
  { key: 'company_fit', label: 'Company Fit' },
  { key: 'title_fit', label: 'Title Fit' },
  { key: 'finalize', label: 'Finalize' },
];

function stageIndex(stage: Campaign['currentStage']): number {
  if (stage === 'completed') return 5;
  const idx = PIPELINE_STEPS.findIndex((s) => s.key === stage);
  return idx === -1 ? 0 : idx;
}

function FitPill({ value, reason }: { value: string; reason?: string | null }) {
  if (value === 'fit') {
    return (
      <span
        title={reason || undefined}
        className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200"
      >
        Fit
      </span>
    );
  }
  if (value === 'no_fit') {
    return (
      <span
        title={reason || undefined}
        className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200"
      >
        No Fit
      </span>
    );
  }
  if (value === 'skipped') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500">
        Skipped
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700">
      Pending
    </span>
  );
}

export default function CampaignDetailPage() {
  const params = useParams<{ id: string }>();
  const campaignId = params.id;

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Prompts tab state
  const [companyPrompt, setCompanyPrompt] = useState('');
  const [titlePrompt, setTitlePrompt] = useState('');
  const [savingPrompts, setSavingPrompts] = useState(false);
  const [promptMessage, setPromptMessage] = useState<string | null>(null);

  // Leads tab state
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadsTotal, setLeadsTotal] = useState(0);
  const [leadsPage, setLeadsPage] = useState(1);
  const [companyFilter, setCompanyFilter] = useState('all');
  const [titleFilter, setTitleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [leadsLoading, setLeadsLoading] = useState(false);

  const loadCampaign = useCallback(async () => {
    try {
      const data = await api.getCampaign(campaignId);
      setCampaign(data);
      setCompanyPrompt((prev) => (prev === '' ? data.companyFitPrompt : prev));
      setTitlePrompt((prev) => (prev === '' ? data.titleFitPrompt : prev));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load campaign');
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  const loadLeads = useCallback(async () => {
    setLeadsLoading(true);
    try {
      const res = await api.getLeads(campaignId, {
        page: leadsPage,
        limit: 50,
        companyFit: companyFilter,
        titleFit: titleFilter,
        status: statusFilter,
        search: searchQuery,
      });
      setLeads(res.leads);
      setLeadsTotal(res.total);
    } catch {
      // handled gracefully
    } finally {
      setLeadsLoading(false);
    }
  }, [campaignId, leadsPage, companyFilter, titleFilter, statusFilter, searchQuery]);

  useEffect(() => {
    void loadCampaign();
  }, [loadCampaign]);

  useEffect(() => {
    if (activeTab === 'leads') {
      void loadLeads();
    }
  }, [activeTab, loadLeads]);

  // Poll every 2 seconds while processing
  useEffect(() => {
    if (campaign?.status !== 'processing') return;
    const timer = setInterval(() => {
      void loadCampaign();
    }, 2000);
    return () => clearInterval(timer);
  }, [campaign?.status, loadCampaign]);

  const progressPercent = useMemo(() => {
    if (!campaign) return 0;
    if (campaign.status === 'completed') return 100;
    const remaining = campaign.remainingAfterPreprocess || 1;
    const companyDone = campaign.companyFitCount + campaign.companyNoFitCount;
    const titleDone = campaign.titleFitCount + campaign.titleNoFitCount;
    const companyTarget = remaining;
    const titleTarget = campaign.companyFitCount || 1;

    if (campaign.currentStage === 'import' || campaign.currentStage === 'clean') return 15;
    if (campaign.currentStage === 'company_fit') {
      return Math.min(60, 15 + Math.round((companyDone / companyTarget) * 45));
    }
    if (campaign.currentStage === 'title_fit') {
      return Math.min(90, 60 + Math.round((titleDone / titleTarget) * 30));
    }
    if (campaign.currentStage === 'finalize') return 95;
    return 15;
  }, [campaign]);

  const handleStartOrResume = async () => {
    if (!campaign) return;
    try {
      const updated = await api.startCampaign(campaign.id);
      setCampaign(updated);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to start');
    }
  };

  const handlePause = async () => {
    if (!campaign) return;
    try {
      const updated = await api.pauseCampaign(campaign.id);
      setCampaign(updated);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to pause');
    }
  };

  const handleSavePrompts = async (andRerun = false) => {
    if (!campaign) return;
    setSavingPrompts(true);
    setPromptMessage(null);
    try {
      let updated = await api.updatePrompts(campaign.id, {
        companyFitPrompt: companyPrompt,
        titleFitPrompt: titlePrompt,
      });
      if (andRerun) {
        updated = await api.rerunCampaign(campaign.id);
        setActiveTab('overview');
      } else {
        setPromptMessage('Prompts saved successfully.');
      }
      setCampaign(updated);
    } catch (err) {
      setPromptMessage(err instanceof Error ? err.message : 'Failed to save prompts');
    } finally {
      setSavingPrompts(false);
    }
  };

  if (loading) {
    return <div className="p-12 text-center text-sm text-slate-500">Loading campaign...</div>;
  }

  if (error || !campaign) {
    return (
      <div className="max-w-3xl mx-auto p-6 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm">
        {error || 'Campaign not found'}
      </div>
    );
  }

  const currentIdx = stageIndex(campaign.currentStage);
  const totalPages = Math.max(1, Math.ceil(leadsTotal / 50));

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">{campaign.name}</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-medium capitalize bg-slate-100 text-slate-700 border border-slate-200">
                {campaign.status}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              CSV: {campaign.csvFileName} · ICP: {campaign.icpFileName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {campaign.status === 'processing' ? (
            <button
              onClick={() => void handlePause()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-500 text-white text-sm font-medium hover:bg-amber-600"
            >
              <Pause className="w-4 h-4" />
              Pause
            </button>
          ) : campaign.status !== 'completed' ? (
            <button
              onClick={() => void handleStartOrResume()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
            >
              <Play className="w-4 h-4" />
              {campaign.status === 'paused' ? 'Resume Qualification' : 'Start Qualification'}
            </button>
          ) : null}

          <a
            href={api.getExportUrl(campaign.id)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </a>
        </div>
      </div>

      {campaign.errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          <strong>Processing Error:</strong> {campaign.errorMessage}
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-slate-200 flex gap-6 text-sm font-medium">
        {(
          [
            { key: 'overview', label: 'Overview' },
            { key: 'prompts', label: 'Prompts' },
            { key: 'leads', label: `Leads (${campaign.totalImported.toLocaleString()})` },
            { key: 'files', label: 'Files & ICP' },
          ] as Array<{ key: TabKey; label: string }>
        ).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`pb-3 border-b-2 transition-colors ${
              activeTab === tab.key
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW (Progress + Summary + Breakdown) */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Pipeline Stepper */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-800 flex items-center gap-2">
                {campaign.status === 'processing' && (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                )}
                Pipeline Progress
              </span>
              <span className="font-semibold text-blue-600">{progressPercent}%</span>
            </div>

            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <div className="grid grid-cols-5 gap-2 pt-2">
              {PIPELINE_STEPS.map((step, idx) => {
                const done = idx < currentIdx || campaign.status === 'completed';
                const active = idx === currentIdx && campaign.status === 'processing';
                return (
                  <div
                    key={step.key}
                    className={`flex items-center gap-2 text-xs font-medium px-3 py-2 rounded-lg border ${
                      done
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : active
                          ? 'bg-blue-50 border-blue-200 text-blue-700'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{step.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 6 KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: 'Total Imported', value: campaign.totalImported },
              { label: 'After Cleaning', value: campaign.remainingAfterPreprocess },
              { label: 'Company Fit', value: campaign.companyFitCount },
              { label: 'Title Fit', value: campaign.titleFitCount },
              {
                label: 'Post-Fit Dropped',
                value: campaign.droppedPersonalEmail + campaign.droppedDomainMismatch,
              },
              {
                label: 'Final Qualified',
                value: campaign.finalQualifiedCount,
                highlight: true,
              },
            ].map((card) => (
              <div
                key={card.label}
                className={`rounded-xl border p-4 ${
                  card.highlight
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <p
                  className={`text-2xl font-bold mt-1 ${
                    card.highlight ? 'text-emerald-700' : 'text-slate-900'
                  }`}
                >
                  {card.value.toLocaleString()}
                </p>
              </div>
            ))}
          </div>

          {/* Processing Breakdown Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-900">Processing Breakdown</h2>
            </div>
            <div className="divide-y divide-slate-100 text-sm">
              {[
                ['Total imported leads', campaign.totalImported],
                ['CSV parse errors (skipped rows)', campaign.parseErrors],
                ['Blank emails (dropped)', campaign.droppedBlankEmail],
                ['Malformed emails (dropped)', campaign.droppedMalformedEmail],
                ['Duplicate emails (dropped)', campaign.droppedDuplicateEmail],
                ['Leads remaining after preprocessing', campaign.remainingAfterPreprocess],
                ['Company fit', campaign.companyFitCount],
                ['Company no-fit', campaign.companyNoFitCount],
                ['Title fit', campaign.titleFitCount],
                ['Title no-fit', campaign.titleNoFitCount],
                ['Personal email addresses (dropped)', campaign.droppedPersonalEmail],
                ['Email domain mismatches (dropped)', campaign.droppedDomainMismatch],
                ['Final qualified leads', campaign.finalQualifiedCount],
              ].map(([label, val]) => (
                <div key={String(label)} className="flex items-center justify-between px-6 py-3">
                  <span className="text-slate-600">{label}</span>
                  <span className="font-semibold text-slate-900">
                    {Number(val).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EDITABLE PROMPTS */}
      {activeTab === 'prompts' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Auto-Generated Qualification Prompts
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Review or customize the prompts generated from your ICP PDF before running qualification.
            </p>
          </div>

          {promptMessage && (
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-700">
              {promptMessage}
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">
              Company-Fit Prompt
            </label>
            <textarea
              rows={7}
              value={companyPrompt}
              onChange={(e) => setCompanyPrompt(e.target.value)}
              className="w-full p-3.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">
              Title-Fit Prompt
            </label>
            <textarea
              rows={7}
              value={titlePrompt}
              onChange={(e) => setTitlePrompt(e.target.value)}
              className="w-full p-3.5 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              onClick={() => void handleSavePrompts(false)}
              disabled={savingPrompts}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {savingPrompts ? 'Saving...' : 'Save Prompts'}
            </button>
            <button
              onClick={() => void handleSavePrompts(true)}
              disabled={savingPrompts || campaign.status === 'processing'}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60"
            >
              <Play className="w-4 h-4" />
              Save & Re-run Qualification
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: LEADS RESULTS TABLE */}
      {activeTab === 'leads' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search email, name, company..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setLeadsPage(1);
                  }}
                  className="pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-sm w-60 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <select
                value={companyFilter}
                onChange={(e) => {
                  setCompanyFilter(e.target.value);
                  setLeadsPage(1);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="all">Company Fit: All</option>
                <option value="fit">Company Fit: Fit</option>
                <option value="no_fit">Company Fit: No Fit</option>
              </select>

              <select
                value={titleFilter}
                onChange={(e) => {
                  setTitleFilter(e.target.value);
                  setLeadsPage(1);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="all">Title Fit: All</option>
                <option value="fit">Title Fit: Fit</option>
                <option value="no_fit">Title Fit: No Fit</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setLeadsPage(1);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm bg-white"
              >
                <option value="all">Status: All</option>
                <option value="qualified">Status: Qualified</option>
                <option value="dropped">Status: Dropped</option>
              </select>
            </div>

            <a
              href={api.getExportUrl(campaign.id)}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
            >
              <Download className="w-4 h-4" />
              Export Qualified CSV
            </a>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            {leadsLoading ? (
              <div className="p-10 text-center text-sm text-slate-500">Loading leads...</div>
            ) : leads.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No leads match the selected filters.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">First Name</th>
                    <th className="py-3 px-4">Company</th>
                    <th className="py-3 px-4">Job Title</th>
                    <th className="py-3 px-4">Company Fit</th>
                    <th className="py-3 px-4">Title Fit</th>
                    <th className="py-3 px-4">Final Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {leads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono text-xs text-slate-700">
                        {lead.email || <span className="text-slate-400 italic">blank</span>}
                      </td>
                      <td className="py-3 px-4 text-slate-900">
                        {lead.cleanedFirstName || lead.firstName}
                      </td>
                      <td className="py-3 px-4 text-slate-900">
                        {lead.cleanedCompanyName || lead.companyName}
                      </td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                        {lead.title}
                      </td>
                      <td className="py-3 px-4">
                        <FitPill value={lead.companyFit} reason={lead.companyFitReason} />
                      </td>
                      <td className="py-3 px-4">
                        <FitPill value={lead.titleFit} reason={lead.titleFitReason} />
                      </td>
                      <td className="py-3 px-4">
                        {lead.finalQualified ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Qualified
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                            {lead.preprocessStatus !== 'passed'
                              ? lead.preprocessStatus.replace('dropped_', 'dropped: ')
                              : lead.postFitStatus !== 'pending' && lead.postFitStatus !== 'passed'
                                ? lead.postFitStatus.replace('dropped_', 'dropped: ')
                                : 'Not qualified'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>
                Page {leadsPage} of {totalPages} ({leadsTotal.toLocaleString()} matching leads)
              </span>
              <div className="flex gap-2">
                <button
                  disabled={leadsPage <= 1}
                  onClick={() => setLeadsPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded border border-slate-200 bg-white disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  disabled={leadsPage >= totalPages}
                  onClick={() => setLeadsPage((p) => p + 1)}
                  className="px-3 py-1 rounded border border-slate-200 bg-white disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: FILES & ICP */}
      {activeTab === 'files' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Uploaded Leads CSV</p>
              <p className="font-medium text-slate-900 mt-1">{campaign.csvFileName}</p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Uploaded ICP PDF</p>
              <p className="font-medium text-slate-900 mt-1">{campaign.icpFileName}</p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-800 mb-2">Extracted ICP Text</h3>
            <pre className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 whitespace-pre-wrap max-h-96 overflow-y-auto font-mono">
              {campaign.icpText || 'No text extracted'}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

