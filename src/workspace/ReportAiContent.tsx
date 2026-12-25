import { Flag } from 'lucide-react-native';
import { useState } from 'react';
import { Action, Card, Choices, Field, Heading, Note, Result, Sheet, useAction } from './NativeUI';
import type { NativeApi } from './native-api';
import { color } from './theme';

const reasons = [
  { id: 'offensive', label: 'Offensive' },
  { id: 'unsafe', label: 'Unsafe' },
  { id: 'misleading', label: 'Misleading' },
  { id: 'other', label: 'Other' },
];

export function ReportSheet({ api, source, excerpt, onClose, onSent }: {
  api: NativeApi; source: 'agent' | 'draft' | 'plan' | 'media'; excerpt: string; onClose: () => void; onSent: (reference: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [content, setContent] = useState(excerpt.trim().slice(0, 4000));
  const action = useAction();

  return <Sheet title="Report AI content" tone="rose" onClose={onClose} busy={action.busy}
    footer={<Action label="Send report" variant="primary" flex busy={action.busy} disabled={!reason || !content.trim()} onPress={() => void action.run(async () => {
      const result = await api<{ reportId: string }>({ path: '/api/ai/content-reports', method: 'POST', body: {
        source, reason, excerpt: content.trim(), notes: notes.trim(),
      } });
      onSent(result.reportId);
    })}/>}>
    <Card><Heading>What was wrong?</Heading>
      <Note>Only the content and notes shown here will be sent to the Shivkara review team. Remove private details before sending.</Note>
    </Card>
    <Choices options={reasons} value={reason} onChange={setReason}/>
    <Field label="Content to report" value={content} onChangeText={setContent} editable={!action.busy} maxLength={4000} multiline/>
    <Field label="Additional details (optional)" value={notes} onChangeText={setNotes} editable={!action.busy} maxLength={1000} multiline/>
    <Result error={action.error}/>
  </Sheet>;
}

export function ReportAiContent({ api, source, excerpt, label = 'Report AI content' }: {
  api: NativeApi; source: 'agent' | 'draft' | 'plan' | 'media'; excerpt: string; label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [reference, setReference] = useState<string>();
  return <>
    <Action label={reference ? 'Report sent' : label} compact disabled={!!reference} icon={<Flag size={15} color={color.purple}/>} onPress={() => setOpen(true)}/>
    {open && <ReportSheet api={api} source={source} excerpt={excerpt} onClose={() => setOpen(false)} onSent={id => {
      setReference(id);
      setOpen(false);
    }}/>}
  </>;
}
