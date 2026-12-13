import { useEffect, useState, useRef } from 'react';
import { ArrowUpRight, ArrowRight, LoaderCircle, Check } from 'lucide-react';
import { sendContactMessage } from '../services/api.js';
import { community } from '../components/Shell.jsx';

const empty = { name: '', email: '', message: '' };
const fields = [
  ['name', 'Name', 100],
  ['email', 'Email address', 150],
  ['message', 'Message', 5000],
];
export default function ContactPage() {
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle');
  const success = useRef(null);
  const pending = status === 'pending';
  useEffect(() => {
    if (status === 'sent') success.current?.focus();
  }, [status]);
  async function submit(e) {
    e.preventDefault();
    const invalid = {};
    if (!form.name.trim()) invalid.name = 'Enter your name.';
    if (!/^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(form.email.trim()))
      invalid.email = 'Enter an email address like name@example.com.';
    if (!form.message.trim()) invalid.message = 'Write a message for the team.';
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      document.getElementById(Object.keys(invalid)[0]).focus();
      return;
    }
    setStatus('pending');
    try {
      await sendContactMessage({
        name: form.name.trim(),
        email: form.email.trim(),
        message: form.message.trim(),
      });
      setStatus('sent');
      setForm(empty);
    } catch (error) {
      setStatus('error');
      setErrors({ send: error.message });
    }
  }
  return (
    <div className="workspace max-w-[640px] contact-page">
      <h1 className="title">Contact the team</h1>
      {status === 'sent' ? (
        <section role="status" className="mt-8 rule py-7 arrival">
          <h2 tabIndex={-1} ref={success} className="heading flex items-center gap-3">
            <Check className="text-acid file-check" />
            Message sent
          </h2>
          <p className="text-secondary my-4">Thanks for writing to Team Cadence.</p>
          <button
            className="secondary"
            onClick={() => {
              setStatus('idle');
              requestAnimationFrame(() => document.getElementById('name')?.focus());
            }}
          >
            Send another message
          </button>
        </section>
      ) : (
        <>
          <p className="text-secondary mt-4 mb-8">
            Ask a question, report a problem or tell us how your practice went.
          </p>
          <form onSubmit={submit} noValidate className="space-y-6">
            {fields.map(([name, label, max]) => {
              const Field = name === 'message' ? 'textarea' : 'input';
              return (
                <div key={name}>
                  <label htmlFor={name} className="label">
                    {label}
                  </label>
                  <Field
                    id={name}
                    name={name}
                    required
                    disabled={pending}
                    maxLength={max}
                    value={form[name]}
                    className="field"
                    aria-invalid={!!errors[name]}
                    aria-describedby={errors[name] ? name + '-error' : undefined}
                    onChange={(e) => {
                      setForm({ ...form, [name]: e.target.value });
                      setErrors({ ...errors, [name]: '' });
                    }}
                    {...(name === 'message'
                      ? { rows: 5 }
                      : { type: name === 'email' ? 'email' : 'text', autoComplete: name })}
                  />
                  {errors[name] && (
                    <p className="error" role="alert" id={name + '-error'}>
                      {errors[name]}
                    </p>
                  )}
                </div>
              );
            })}
            {errors.send && (
              <p className="error" role="alert">
                {errors.send} Your message is still here.
              </p>
            )}
            <button className="action" disabled={pending} type="submit">
              {pending ? 'Sending…' : 'Send message'}
              {pending ? <LoaderCircle size={18} className="busy" /> : <ArrowRight size={18} />}
            </button>
          </form>
        </>
      )}
      <div className="rule mt-9 pt-4">
        <a href={community} target="_blank" rel="noopener noreferrer" className="quiet">
          Join the community on Discord <ArrowUpRight size={17} />
        </a>
      </div>
    </div>
  );
}
