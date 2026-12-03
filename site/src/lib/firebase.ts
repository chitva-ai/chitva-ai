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
 * The site ships zero JavaScript by default. Nothing imports this module yet,
 * so it adds no bytes until a feature needs it. Import lazily from an island:
 *
 *   const { getFirebaseApp } = await import('../lib/firebase');
 *   const app = await getFirebaseApp();
 *
 * Analytics (measurementId) is intentionally NOT initialised: enabling it
 * needs a consent decision and a privacy notice first.
 */

import type { FirebaseApp, FirebaseOptions } from 'firebase/app';

export const firebaseConfig: FirebaseOptions = {
  apiKey: 'AIzaSyCsnE3Q7vso9bQlaCqEG--79M1cTAOdypE',
  authDomain: 'chitva-ai.firebaseapp.com',
  projectId: 'chitva-ai',
  storageBucket: 'chitva-ai.firebasestorage.app',
  messagingSenderId: '1002670371070',
  appId: '1:1002670371070:web:f91ec58ccd97eb32c8b5af',
  measurementId: 'G-ZZ8LBTJG6P',
};

let appPromise: Promise<FirebaseApp> | undefined;

/** Lazily initialise (once) and return the Firebase app. Browser-only. */
export function getFirebaseApp(): Promise<FirebaseApp> {
  appPromise ??= import('firebase/app').then(({ getApps, initializeApp }) =>
    getApps()[0] ?? initializeApp(firebaseConfig)
  );
  return appPromise;
}
