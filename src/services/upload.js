// Three-step PDF upload for legal updates:
//   1. POST /files/uploads { purpose, mime, sizeBytes, sha256 } → { fileId, uploadUrl, headers }
//   2. PUT the bytes to uploadUrl with those headers (signed storage URL: no admin token)
//   3. POST /files/{id}/complete
import { adminApi } from './adminApi';
import { ApiError, HAS_API } from './api';

export const MAX_PDF_BYTES = 20 * 1024 * 1024;

async function sha256Hex(buffer) {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Uploads a PDF and resolves with { id, sizeBytes, sha256 }. onStep(label) reports progress. */
export async function uploadPdf(file, onStep = () => {}) {
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) throw new Error('Choose a PDF file.');
  if (file.size > MAX_PDF_BYTES) throw new Error('The PDF is larger than 20 MB.');
  onStep('Checking file…');
  const buffer = await file.arrayBuffer();
  const sha256 = await sha256Hex(buffer);

  onStep('Preparing upload…');
  const ticket = await adminApi.createUploadTicket({ purpose: 'legal_update', mime: 'application/pdf', sizeBytes: file.size, sha256 });

  onStep('Uploading…');
  if (HAS_API) {
    let res;
    try {
      res = await fetch(ticket.uploadUrl, { method: ticket.method || 'PUT', headers: ticket.headers || {}, body: buffer });
    } catch {
      throw new ApiError(0, null);
    }
    if (!res.ok) throw new Error(`The storage server rejected the upload (${res.status}).`);
  }

  onStep('Finishing…');
  return adminApi.completeUpload(ticket.fileId);
}
