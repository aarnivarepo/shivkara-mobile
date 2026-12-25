export type LeadSummary = {
  id: string;
  name: string;
  source: string;
  status: string;
};

export type LeadsResult = { requestId: number; leads: LeadSummary[] | null };
export type ComposeResult = { id: number; status: number; data: unknown };

export type BrowserProps = {
  uri: string;
  onLocation: (url: string, canGoBack?: boolean) => void;
  onError: (message: string) => void;
  onLeads: (result: LeadsResult) => void;
  onCompose: (result: ComposeResult) => void;
  onOverview: (result: OverviewResult) => void;
  onModal: (open: boolean) => void;
  onEditor: (open: boolean) => void;
  onSharedHeader: (visible: boolean) => void;
  onNativeRoute?: (destination: string) => boolean;
  onConnectionReturn?: (error?: string) => void;
  onProviderPage?: (visible: boolean) => void;
};

export type BrowserHandle = {
  back: () => void;
  closeModal: () => void;
  backFromEditor: () => void;
  reload: () => void;
  navigate: (url: string) => void;
  returnTo: (url: string) => void;
  readLeads: (requestId: number) => void;
  compose: (id: number, request: WorkspaceRequest) => boolean;
  readOverview: (id: number, kind: OverviewKind, offset?: number, query?: string) => void;
  signOut: () => void;
  nativeCall: (id: number, call: NativeCall) => boolean;
  signIn: (id: number, email: string, password: string) => boolean;
  upload: MediaUpload;
  connect: (path: string) => void;
  cancelConnection: (reason?: string) => void;
};

import type { OverviewKind, OverviewResult } from './overview';
import type { WorkspaceRequest } from './compose';
import type { MediaUpload, NativeCall } from './native-api';

