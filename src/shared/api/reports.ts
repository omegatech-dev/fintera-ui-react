import { apiClient } from "../../lib/apiClient";

export const reportsApi = {
    downloadUserBalancePDF: (userId: string | number) => apiClient.get<Blob>(`/api/v1/reports/user_balance_pdf?user_id=${userId}`, { responseType: 'blob' }),
    downloadReport: (reportId: string | number, params: Record<string, string | number | boolean | null | undefined>, format: string = 'csv') => {
        const query = new URLSearchParams({ ...params, format }).toString();
        return apiClient.get<Blob>(`/api/v1/reports/${reportId}?${query}`, { responseType: 'blob' });
    }
};
