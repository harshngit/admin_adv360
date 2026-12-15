import { createListSlice } from './createListSlice';
import { adminApi } from '../../services/adminApi';
import { normalizeAudit } from '../../services/normalize';

/* Endpoint 15: audit log, newest first (super only). */

const list = createListSlice('auditLogs', adminApi.listAuditLogs, { normalize: normalizeAudit });

export const { fetchList: fetchAuditLogs, fetchMore: fetchMoreAuditLogs } = list;
export default list.reducer;
