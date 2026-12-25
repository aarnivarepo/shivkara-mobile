import { useState } from 'react';
import { Keyboard } from 'react-native';
import { Action, Field, Note, Result, Sheet, useAction } from './NativeUI';
import type { Request } from './compose';
import type { NativeApi } from './native-api';

export type ContentOptionKind = 'campaignType' | 'occasion';

export function ContentOptionSheet({ api, request, month, kind, close, saved, localOnly = false }: {
  api: NativeApi; request: Request; month: string; kind: ContentOptionKind; close: () => void;
  saved: (option: { name: string; description: string }) => void; localOnly?: boolean;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const { busy, error, run } = useAction();
  const label = kind === 'campaignType' ? 'campaign type' : 'occasion';

  function suggest() {
    Keyboard.dismiss();
    void run(async () => {
      const response = await request({ path: '/api/ai/content-options', method: 'POST', body: {
        month, draft: { kind: kind === 'campaignType' ? 'emailTypes' : 'occasions', name: name.trim(), prompt: description.trim() },
      } }) as { preset?: { name?: string; prompt?: string } } | undefined;
      if (!response?.preset?.name?.trim() || !response.preset.prompt?.trim()) throw new Error('No suggestion came back. Try again.');
      setName(response.preset.name);
      setDescription(response.preset.prompt);
    });
  }

  function save() {
    Keyboard.dismiss();
    void run(async () => {
      const option = { name: name.trim(), description: description.trim() };
      if (!option.name || !option.description) throw new Error('Enter a name and description.');
      if (!localOnly) {
        const response = await api<{ preset?: { name?: string; prompt?: string } }>({
          path: '/api/brand-dna/monthly/options', method: 'POST', body: { month, kind, ...option },
        });
        if (!response.preset?.name) throw new Error('The option could not be confirmed. Check Month DNA before retrying.');
        option.name = response.preset.name;
        option.description = response.preset.prompt || option.description;
      }
      saved(option);
    });
  }

  return <Sheet title={`Add ${label}`} busy={busy} onClose={close} footer={<Action label={`Save ${label}`} variant="primary" flex busy={busy}
    disabled={!name.trim() || !description.trim()} onPress={save}/>}>
    <Note>{localOnly ? 'Design preview: this option stays in the current form until you sign in.' : 'Add guidance that AI can use when creating content this month. The saved option appears in your Month DNA.'}</Note>
    <Field label="Name" value={name} onChangeText={setName} maxLength={100} editable={!busy} placeholder={kind === 'occasion' ? 'For example, New Year' : 'For example, Promotion'}/>
    <Field label="Description / AI guidance" value={description} onChangeText={setDescription} multiline maxLength={500} editable={!busy}
      placeholder="Describe the goal, audience, offer, or useful details for AI."/>
    {!localOnly && <Action label="Generate details with AI" busy={busy} onPress={suggest}/>}
    <Result error={error}/>
  </Sheet>;
}
