export type UploadPurpose = 'receipt' | 'avatar';

export function userFolder(uid: string): string {
  return `spendy/${uid}`;
}

/** Parameters the server signs. The client cannot change folder/preset without breaking the signature. */
export function buildUploadParams(uid: string, purpose: UploadPurpose, uploadPreset: string, timestamp: number) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) throw new Error('Invalid uid');
  return {
    folder: `${userFolder(uid)}/${purpose === 'avatar' ? 'avatars' : 'receipts'}`,
    timestamp,
    upload_preset: uploadPreset,
  };
}

export function isOwnPublicId(uid: string, publicId: string): boolean {
  return publicId.startsWith(`${userFolder(uid)}/`) && !publicId.includes('..') && publicId.length < 300;
}
