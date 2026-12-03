import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildUploadParams, isOwnPublicId } from './cloudinaryParams';

test('upload params are scoped to the user folder', () => {
  const p = buildUploadParams('abc123', 'receipt', 'spendy_signed', 1700000000);
  assert.deepEqual(p, { folder: 'spendy/abc123/receipts', timestamp: 1700000000, upload_preset: 'spendy_signed' });
  assert.equal(buildUploadParams('abc123', 'avatar', 'p', 1).folder, 'spendy/abc123/avatars');
});

test('rejects malformed uids', () => {
  assert.throws(() => buildUploadParams('../x', 'receipt', 'p', 1));
});

test('only own public ids can be deleted', () => {
  assert.equal(isOwnPublicId('abc', 'spendy/abc/receipts/x1'), true);
  assert.equal(isOwnPublicId('abc', 'spendy/abcd/receipts/x1'), false);
  assert.equal(isOwnPublicId('abc', 'spendy/other/receipts/x1'), false);
  assert.equal(isOwnPublicId('abc', 'spendy/abc/../other/x'), false);
});
