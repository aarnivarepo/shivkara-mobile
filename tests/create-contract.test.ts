import assert from 'node:assert/strict';
import test from 'node:test';
import { socialEditorStateSchema } from '../../src/lib/social-draft-state';
import { smsCampaignInput, smsConfigSchema } from '../../src/lib/sms-policy';
import { generateDraft, initialDefaults, saveDraft, type WorkspaceRequest } from '../src/workspace/compose';

test('native social post generation keeps references and its saved draft is readable by the social editor', async () => {
  const calls: WorkspaceRequest[] = [];
  const request = async (input: WorkspaceRequest) => {
    calls.push(input);
    return input.path === '/api/ai/post-suggest'
      ? { posts: [{ caption: 'Fresh cotton for winter', hashtags: '#bedding' }] }
      : { post: { id: 'saved-post' } };
  };
  const options = { campaignType: 'Product story', occasion: 'New Year', socialContext: {
    month: '2027-01', topic: 'Winter bedding', productIds: ['product-one'], collections: ['Bedding'],
    imageSize: 'feed', imageSource: 'generate', contentFormat: 'reel', videoAspect: '9:16',
    videoDuration: 16, imageTemplateAutoMatch: true, scheduleDate: '2027-01-21', scheduleTime: '10:00',
  } };
  const [draft] = await generateDraft(request, 'post', 'Winter bedding', initialDefaults, '2027-01', 1, options);
  assert.deepEqual((calls[0].body.socialContext as Record<string, unknown>).productIds, ['product-one']);
  await saveDraft(request, 'post', draft, initialDefaults, undefined, undefined, 'America/Toronto');
  assert.equal(calls[1].path, '/api/social/drafts');
  const state = socialEditorStateSchema.parse(calls[1].body.state);
  assert.equal(state.brief.postType, 'Product story');
  assert.deepEqual(state.brief.occasions, ['New Year']);
  assert.deepEqual(state.brief.productIds, ['product-one']);
  assert.equal(state.brief.contentFormat, 'reel');
  assert.equal(state.brief.videoDuration, 16);
  assert.equal(state.date, '2027-01-21');
  assert.equal(state.time, '10:00');
});

test('native message generation and save retain channel, audience, and selected references', async () => {
  const calls: WorkspaceRequest[] = [];
  const request = async (input: WorkspaceRequest) => {
    calls.push(input);
    return input.body.operation === 'copy.generate'
      ? { title: 'Winter offer', body: 'Explore winter bedding.' }
      : { campaign: { id: 'saved-message' } };
  };
  const [draft] = await generateDraft(request, 'message', 'Winter offer', initialDefaults, '2027-01', 1, {
    campaignType: 'Special offers', occasion: 'New Year',
    messageReferences: { collections: ['Bedding'], productIds: ['product-one'], serviceIds: [], educationIds: [], newsUrl: '' },
    messageConfig: { channel: 'facebook', audience: 'all', deliveryMode: 'manual', refreshBeforeSend: false,
      scheduleDate: '2027-01-22', scheduleTime: '11:30' },
  });
  assert.equal(smsConfigSchema.parse(calls[0].body.config).channel, 'facebook');
  assert.deepEqual(smsConfigSchema.parse(calls[0].body.config).productIds, ['product-one']);
  await saveDraft(request, 'message', draft, initialDefaults, undefined, undefined, 'America/Toronto');
  assert.equal(calls[1].path, '/api/sms/workspace');
  assert.equal(calls[1].body.segment, 'all');
  assert.equal(smsCampaignInput.parse(calls[1].body).action, 'draft');
  const config = smsConfigSchema.parse(calls[1].body.config);
  assert.equal(config.deliveryMode, 'manual');
  assert.deepEqual(config.emailTypes, ['Special offers']);
  assert.deepEqual(config.occasions, ['New Year']);
  assert.deepEqual(config.collections, ['Bedding']);
  assert.match(String(calls[1].body.scheduledAt), /^2027-01-22T/);
});

test('details-stage drafts save the shared brief before copy generation', async () => {
  const calls: WorkspaceRequest[] = [];
  const request = async (input: WorkspaceRequest) => {
    calls.push(input);
    return input.path === '/api/social/drafts' ? { post: { id: 'social-draft' } } : { campaign: { id: 'message-draft' } };
  };
  const references = { collections: ['Bedding'], productIds: ['product-one'], serviceIds: [], educationIds: [], newsUrl: '' };
  await saveDraft(request, 'post', {
    key: '3e90b3bb-d5a6-4eb8-9f62-cb46c9b0c75a', title: 'Winter bedding', body: '', date: '2027-01-21',
    context: { scheduleDate: '2027-01-21', scheduleTime: '10:00', socialBrief: {
      month: '2027-01', topic: 'Winter bedding', postType: 'Product story', occasions: ['New Year'], ...references,
    } },
  }, initialDefaults, undefined, undefined, 'America/Toronto');
  const state = socialEditorStateSchema.parse(calls[0].body.state);
  assert.equal(state.caption, '');
  assert.equal(state.brief.topic, 'Winter bedding');
  assert.deepEqual(state.brief.productIds, ['product-one']);

  await saveDraft(request, 'message', {
    title: 'Winter bedding', body: 'Winter bedding', date: '2027-01-21', context: {
      channel: 'sms', audience: 'all', deliveryMode: 'auto', emailTypes: ['Product story'], occasions: ['New Year'],
      direction: 'Winter bedding', scheduleDate: '2027-01-21', scheduleTime: '10:00', ...references,
    },
  }, initialDefaults, undefined, undefined, 'America/Toronto');
  const message = smsCampaignInput.parse(calls[1].body);
  assert.equal(message.body, 'Winter bedding');
  assert.equal(message.config?.emailTypes[0], 'Product story');
  assert.deepEqual(message.config?.productIds, ['product-one']);
});
