/**
 * Firebase for the chitvaai.com website.
 *
 * Project: `chitva-ai` · Web app: "Chitváài Web (chitvaai.com)".
 *
 * These values are public identifiers, not secrets: Firebase web config is
 * designed to ship in client code. Access is protected by Security Rules,
 * App Check and API-key restrictions (restrict this key to the site's
 * referrers in Google Cloud Console → APIs & Services → Credentials).
 *
 * The Firebase SDK is not installed: nothing on the site uses it yet, and its
 * Firestore dependency pulled in a vulnerable @grpc/grpc-js (#33). When a
 * feature needs it, run `npm install firebase` in `site/`, then initialise it
 * lazily from the client script that needs it, never at page load:
 *
 *   const { initializeApp } = await import('firebase/app');
 *   const app = initializeApp(firebaseConfig);
 *
 * Visit statistics use `measurementId` with Google's tag, not with the SDK, and only
 * after a visitor says yes: packages/analytics, ADR-0012.
 */

import { MEASUREMENT_ID } from '../../../packages/analytics/analytics';

/** The subset of Firebase's `FirebaseOptions` this site uses. */
export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId: string;
}

export const firebaseConfig: FirebaseWebConfig = {
  apiKey: 'AIzaSyCsnE3Q7vso9bQlaCqEG--79M1cTAOdypE',
  authDomain: 'chitva-ai.firebaseapp.com',
  projectId: 'chitva-ai',
  storageBucket: 'chitva-ai.firebasestorage.app',
  messagingSenderId: '1002670371070',
  appId: '1:1002670371070:web:f91ec58ccd97eb32c8b5af',
  measurementId: MEASUREMENT_ID,
};
