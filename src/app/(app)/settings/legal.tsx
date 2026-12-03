import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Card } from '@/components/common/Card';
import { Banner } from '@/components/common/Feedback';
import { Screen } from '@/components/common/Screen';
import { Text } from '@/components/common/Text';
import { CREDITS } from '@/constants/app';

/**
 * In-app privacy policy and terms. These are a starting template that
 * describes how the app actually handles data — have them reviewed before
 * publishing (see docs/28-app-store.md and docs/27-google-play.md).
 */
const PRIVACY = [
  ['What we collect', 'Your Google/Apple account name, email and profile photo; the financial records you enter (transactions, budgets, scheduled payments, optional salary and balance settings); and receipt images you attach.'],
  ['Where it is stored', 'On your device in an encrypted SQLite database, and — when signed in — in Google Cloud Firestore under your account. Receipt images are stored on Cloudinary in a folder tied to your account.'],
  ['Who can see it', 'Only you. Firestore Security Rules restrict every record to the signed-in owner. We do not sell or share your data, and Spendy has no ads.'],
  ['Guest mode', 'Guest data stays on the device, is never uploaded, and is deleted when you leave guest mode or restart the app.'],
  ['Notifications', 'Reminders are scheduled locally on your device. They do not include amounts unless you enable that option, and never include salary.'],
  ['Deleting your data', 'Settings › Delete account permanently removes your cloud records, uploaded images and your login. Signing out removes your data from the device.'],
  ['AI features', 'Spendy does not send your financial data to any AI provider. Any future AI feature will require your explicit consent.'],
  ['Contact', `Questions: contact the developer, ${CREDITS.handle}.`],
];

const TERMS = [
  ['Personal use', 'Spendy is a personal budgeting tool. It is not a bank, does not move money, and does not provide financial, tax or investment advice.'],
  ['Your responsibility', 'Figures shown are based only on what you record. Keep your own records for important financial decisions.'],
  ['Availability', 'We aim for reliability, but cloud sync, image hosting and sign-in depend on third-party services that may be unavailable at times.'],
  ['Accounts', 'Keep your device and Google/Apple account secure. You can delete your account at any time from Settings.'],
  ['Changes', 'These terms may be updated with new versions of the app.'],
];

export default function Legal() {
  const { doc } = useLocalSearchParams<{ doc?: string }>();
  const isPrivacy = doc !== 'terms';
  const items = isPrivacy ? PRIVACY : TERMS;
  return (
    <Screen title={isPrivacy ? 'Privacy policy' : 'Terms and conditions'} back>
      <Banner tone="info" message="Template text describing the app's actual behaviour. Review with a qualified professional before publishing." />
      {items.map(([title, body]) => (
        <Card key={title} style={{ gap: 6 }}>
          <Text weight="700">{title}</Text>
          <Text tone="muted">{body}</Text>
        </Card>
      ))}
    </Screen>
  );
}
