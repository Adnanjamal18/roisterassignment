const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export interface Campaign {
  id: string;
  name: string;
  status: 'created' | 'processing' | 'paused' | 'completed' | 'failed';
  currentStage: 'import' | 'clean' | 'company_fit' | 'title_fit' | 'finalize' | 'completed';
  icpFileName: string;
  csvFileName: string;
  icpText: string;
  companyFitPrompt: string;
  titleFitPrompt: string;
  totalImported: number;
  parseErrors: number;
  droppedBlankEmail: number;
  droppedMalformedEmail: number;
  droppedDuplicateEmail: number;
  remainingAfterPreprocess: number;
  companyFitCount: number;
  companyNoFitCount: number;
  titleFitCount: number;
  titleNoFitCount: number;
  droppedPersonalEmail: number;
  droppedDomainMismatch: number;
  finalQualifiedCount: number;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Lead {
  id: string;
  campaignId: string;
  rowIndex: number;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  cleanedFirstName: string;
  title: string;
  companyName: string;
  cleanedCompanyName: string;
  companyDomain: string;
  companyIndustry: string;
  companyEmployeeCount: string;
  companyLocation: string;
  preprocessStatus: string;
  companyFit: string;
  companyFitReason: string | null;
  titleFit: string;
  titleFitReason: string | null;
  postFitStatus: string;
  finalQualified: boolean;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed with status ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  async listCampaigns(): Promise<Campaign[]> {
    const data = await handleResponse<{ campaigns: Campaign[] }>(
      await fetch(`${API_BASE}/api/campaigns`, { cache: 'no-store' })
    );
    return data.campaigns;
  },

  async getCampaign(id: string): Promise<Campaign> {
    const data = await handleResponse<{ campaign: Campaign }>(
      await fetch(`${API_BASE}/api/campaigns/${id}`, { cache: 'no-store' })
    );
    return data.campaign;
  },

  async createCampaign(formData: FormData): Promise<Campaign> {
    const data = await handleResponse<{ campaign: Campaign }>(
      await fetch(`${API_BASE}/api/campaigns`, {
        method: 'POST',
        body: formData,
      })
    );
    return data.campaign;
  },

  async updatePrompts(
    id: string,
    prompts: { companyFitPrompt: string; titleFitPrompt: string }
  ): Promise<Campaign> {
    const data = await handleResponse<{ campaign: Campaign }>(
      await fetch(`${API_BASE}/api/campaigns/${id}/prompts`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(prompts),
      })
    );
    return data.campaign;
  },

  async startCampaign(id: string): Promise<Campaign> {
    const data = await handleResponse<{ campaign: Campaign }>(
      await fetch(`${API_BASE}/api/campaigns/${id}/start`, { method: 'POST' })
    );
    return data.campaign;
  },

  async rerunCampaign(id: string): Promise<Campaign> {
    const data = await handleResponse<{ campaign: Campaign }>(
      await fetch(`${API_BASE}/api/campaigns/${id}/rerun`, { method: 'POST' })
    );
    return data.campaign;
  },

  async pauseCampaign(id: string): Promise<Campaign> {
    const data = await handleResponse<{ campaign: Campaign }>(
      await fetch(`${API_BASE}/api/campaigns/${id}/pause`, { method: 'POST' })
    );
    return data.campaign;
  },

  async getLeads(
    id: string,
    params: {
      page?: number;
      limit?: number;
      companyFit?: string;
      titleFit?: string;
      status?: string;
      search?: string;
    }
  ): Promise<{ leads: Lead[]; total: number; page: number; limit: number }> {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.companyFit && params.companyFit !== 'all') qs.set('companyFit', params.companyFit);
    if (params.titleFit && params.titleFit !== 'all') qs.set('titleFit', params.titleFit);
    if (params.status && params.status !== 'all') qs.set('status', params.status);
    if (params.search) qs.set('search', params.search);

    return handleResponse(
      await fetch(`${API_BASE}/api/campaigns/${id}/leads?${qs.toString()}`, {
        cache: 'no-store',
      })
    );
  },

  getExportUrl(id: string): string {
    return `${API_BASE}/api/campaigns/${id}/export`;
  },

  async deleteCampaign(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/api/campaigns/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      throw new Error('Failed to delete campaign');
    }
  },
};

