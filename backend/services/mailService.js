import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { gate } from './llm/concurrency.js';
import { notify } from './discordService.js';
import { AppError, log } from '../utils/runtime.js';
const admit = gate(2, 4, 3000);
let transport;
export function contactMessage({ name, email, message }) {
  return {
    from: { name: 'Repovet Contact Form', address: process.env.EMAIL_USER },
    to: process.env.CONTACT_EMAIL || process.env.EMAIL_USER,
    replyTo: email,
    subject: 'New contact request from ' + name.replace(/[\r\n]/g, ' '),
    text: 'Name: ' + name + '\nEmail: ' + email + '\n\n' + message,
    disableFileAccess: true,
    disableUrlAccess: true,
  };
}
export function sendContactEmail(form) {
  return admit(async () => {
    try {
      if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) throw Error();
      transport ??= nodemailer.createTransport({
        pool: true,
        maxConnections: 2,
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        requireTLS: !env.SMTP_SECURE,
        connectionTimeout: env.SMTP_CONNECTION_TIMEOUT_MS,
        greetingTimeout: env.SMTP_CONNECTION_TIMEOUT_MS,
        socketTimeout: env.SMTP_SOCKET_TIMEOUT_MS,
        auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
      });
      const result = await transport.sendMail(contactMessage(form));
      if (!result.accepted?.length) throw Error();
    } catch {
      log.warn('Email delivery failed');
      notify('mail');
      throw new AppError(500, 'MAIL_FAILED', 'Failed to send message. Please try again later.');
    }
  });
}
export function closeMail() {
  transport?.close();
}
