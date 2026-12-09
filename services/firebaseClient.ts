import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';

const firebaseConfig = {
  apiKey: 'AIzaSyCTSSEhZV4LSEiNb4R7E9bRYhchZBs9974',
  authDomain: 'jwtimeline-d2eb1.firebaseapp.com',
  projectId: 'jwtimeline-d2eb1',
  storageBucket: 'jwtimeline-d2eb1.firebasestorage.app',
  messagingSenderId: '102921617939',
  appId: '1:102921617939:web:a5e6af3924fd2d0b71b5e6',
  measurementId: 'G-Y3R4EB51PN',
};

// Clave pública de reCAPTCHA Enterprise (proyecto jwtimeline-d2eb1). Dominios
// permitidos: jw-timeline-enhanced.vercel.app, jw-timeline.vercel.app y localhost.
const RECAPTCHA_ENTERPRISE_SITE_KEY = '6Ld9u9AtAAAAAMoXf3HJIu5tx_EtOANlDuhbBDFf';

export const firebaseApp = initializeApp(firebaseConfig);

// App Check acredita que las peticiones a Firestore y Auth salen de esta web.
// Está registrado en modo supervisión: la consola de Firebase no lo exige hasta
// que se active «Aplicar» (App Check → APIs) cuando las métricas lo confirmen.
if (typeof document !== 'undefined') {
  try {
    initializeAppCheck(firebaseApp, {
      provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_ENTERPRISE_SITE_KEY),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (error) {
    console.warn('[Firebase] App Check no disponible:', error);
  }
}

export const firestoreDb = initializeFirestore(firebaseApp, {
  experimentalAutoDetectLongPolling: true,
});
export const firebaseAuth = getAuth(firebaseApp);
export const googleProvider = new GoogleAuthProvider();

const cloudFunctions = getFunctions(firebaseApp, 'europe-west1');

export async function callCloudFunction<Request, Response>(name: string, data: Request): Promise<Response> {
  const callable = httpsCallable<Request, Response>(cloudFunctions, name);
  const result = await callable(data);
  return result.data;
}
