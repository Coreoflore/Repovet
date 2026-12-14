// Operator only. Confirm identity independently before associating an old link.
// A public session ID is never sufficient proof of prior ownership.
import '../config/load.js';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { recoverLegacy } from '../services/recoverLegacy.js';
const [id, ownerHash] = process.argv.slice(2);
try {
  if (!id || !ownerHash) throw Error('Expected legacy session ID and verified recovery ID.');
  if (!(await connectDB())) throw Error('Database unavailable.');
  await recoverLegacy(id, ownerHash);
  console.log('Session linked to verified browser.');
} finally {
  await mongoose.disconnect();
}
