import { useState } from 'react';
import { Action, Card, Field, Heading, Note, Result, Row, Sheet, useAction, useRemote } from './NativeUI';
import type { NativeApi } from './native-api';

const endpoint = '/api/profile/deletion';
type Receipt = { id: string; status: string };

function DeletionSheet({ api, onClose }: { api: NativeApi; onClose: () => void }) {
  const lookup = useRemote<{ request: Receipt | null }>(api, endpoint);
  const action = useAction();
  const [password, setPassword] = useState('');
  const [submitted, setSubmitted] = useState<Receipt>();
  const receipt = submitted ?? lookup.data?.request;

  function submit() {
    void action.run(async () => {
      try {
        const result = await api<{ request: Receipt }>({ path: endpoint, method: 'POST', body: { password } });
        setSubmitted(result.request);
      } finally {
        setPassword('');
      }
    });
  }

  return <Sheet title="Delete account" tone="rose" onClose={onClose} busy={action.busy}
    footer={receipt ? <Action label="Done" variant="primary" flex onPress={onClose}/>
      : lookup.data ? <Action label="Request permanent deletion" variant="danger" flex disabled={!password} busy={action.busy} onPress={submit}/> : undefined}>
    {receipt ? <Card>
      <Heading>Deletion request received</Heading>
      <Note>We’ll email you when deletion is complete. Reference {receipt.id}.</Note>
    </Card> : <>
      <Card><Heading>Delete your Shivkara AI account</Heading>
        <Note>This requests permanent deletion of your account and associated personal data. We’ll review shared business records and active subscriptions separately. Certain billing or legal records may be retained when required.</Note>
        <Note>We’ll process the request and email you when it’s complete.</Note>
      </Card>
      <Result loading={lookup.loading} error={lookup.error} onRetry={lookup.refresh}/>
      {lookup.data && <Field label="Current password" value={password} onChangeText={setPassword} maxLength={128} secureTextEntry
        autoComplete="current-password" textContentType="password" editable={!action.busy} autoCapitalize="none" autoCorrect={false}/>}
      <Result error={action.error}/>
    </>}
  </Sheet>;
}

export function AccountDeletion({ api }: { api: NativeApi }) {
  const [open, setOpen] = useState(false);
  return <>
    <Row title="Delete account" onPress={() => setOpen(true)}/>
    {open && <DeletionSheet api={api} onClose={() => setOpen(false)}/>}
  </>;
}
