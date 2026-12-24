// Three-step file upload (legal update PDFs and blog cover images):
//   1. POST /files/uploads { purpose, mime, sizeBytes, sha256 } → { fileId, uploadUrl, headers }
//   2. PUT the bytes to uploadUrl with those headers (signed storage URL: no admin token)
//   3. POST /files/{id}/complete
// Then send the id as `fileId` (PDF) or `coverFileId` (cover image).
import { adminApi } from './adminApi';
import { ApiError, HAS_API } from './api';

export const MAX_PDF_BYTES = 20 * 1024 * 1024;
export const MAX_COVER_BYTES = 5 * 1024 * 1024;
export const COVER_MIMES = ['image/jpeg', 'image/png', 'image/webp'];

async function sha256Hex(buffer) {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Runs the three steps for an already-checked file. Resolves with { id, sizeBytes, sha256 }. */
async function upload(file, { purpose, mime }, onStep) {
  onStep('Checking file…');
  const buffer = await file.arrayBuffer();
  const sha256 = await sha256Hex(buffer);

  onStep('Preparing upload…');
  const ticket = await adminApi.createUploadTicket({ purpose, mime, sizeBytes: file.size, sha256 });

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

/** Uploads a PDF (≤ 20 MB). onStep(label) reports progress. */
export async function uploadPdf(file, onStep = () => {}) {
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) throw new Error('Choose a PDF file.');
  if (file.size > MAX_PDF_BYTES) throw new Error('The PDF is larger than 20 MB.');
  return upload(file, { purpose: 'legal_update', mime: 'application/pdf' }, onStep);
}

/** Uploads a blog cover image: JPEG, PNG or WebP, ≤ 5 MB. */
export async function uploadCover(file, onStep = () => {}) {
  if (!COVER_MIMES.includes(file.type)) throw new Error('Choose a JPG, PNG or WebP image.');
  if (file.size > MAX_COVER_BYTES) throw new Error('The image is larger than 5 MB. Try a smaller one.');
  return upload(file, { purpose: 'blog_cover', mime: file.type }, onStep);
}
