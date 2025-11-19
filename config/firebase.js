// Lightweight re-export to keep older import paths working
// This file intentionally re-exports named `auth`, `db`, and `storage` from `firebaseConfig.js`.
import { auth, db, app, storage } from './firebaseConfig';

export { auth, db, app, storage };
