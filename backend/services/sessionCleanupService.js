import Session from '../models/Session.js';
import Candidate from '../models/Candidate.js';
import Answer from '../models/Answer.js';
import { missing } from '../utils/runtime.js';
async function purge(s) {
  // Migrated records may still have legacy documents. A durable tombstone
  // lets the sweeper finish an interrupted deletion without exposing data.
  if (s.candidateId) {
    await Answer.deleteMany({ sessionId: s._id });
    if (!(await Session.exists({ candidateId: s.candidateId, _id: { $ne: s._id } })))
      await Candidate.deleteOne({ _id: s.candidateId });
  }
  await Session.deleteOne({ _id: s._id, deletingAt: { $ne: null } });
}
export async function removeSession(ownerHash, id) {
  const s = await Session.findOneAndUpdate(
    { _id: id, ownerHash },
    { $set: { deletingAt: new Date() } },
    { new: true }
  )
    .select('candidateId')
    .lean();
  if (!s) throw missing();
  await purge(s);
}
export async function sweep() {
  const pending = await Session.find({
    $or: [{ deletingAt: { $ne: null } }, { expiresAt: { $lte: new Date() } }],
  })
    .select('ownerHash')
    .limit(30)
    .lean();
  for (const item of pending) if (item.ownerHash) await removeSession(item.ownerHash, item._id);
}
