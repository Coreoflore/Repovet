import { extractResumeText, validateResumeText } from '../services/uploadService.js';
import { sendContactEmail } from '../services/mailService.js';
import { AppError } from '../utils/runtime.js';
export async function upload(req, res) {
  const resumeText = await extractResumeText(req.file, req.clientSignal);
  const valid = validateResumeText(resumeText);
  if (!valid.valid) throw new AppError(400, 'RESUME', valid.reason);
  res.json({ resumeText });
}
export async function contact(req, res) {
  await sendContactEmail(req.input);
  res.json({ success: true, message: 'Message sent successfully.' });
}
