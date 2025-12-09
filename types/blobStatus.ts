export interface BlobStatusEntry {
  file: string;
  url: string;
  ok: boolean;
  status?: number;
  size?: number;
  timestamp?: string | null;
  error?: string;
}

export interface BlobStatusResponse {
  success: boolean;
  checkedAt: string;
  files: BlobStatusEntry[];
}

