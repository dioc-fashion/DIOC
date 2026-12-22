'use client';

import { FormEvent, useState } from 'react';
import { siteConfig } from '@/lib/config';

export function ContactForm() {
  const [status, setStatus] = useState('');
  const supportEmail = siteConfig.supportEmail;

  function readForm(form: HTMLFormElement) {
    const data = new FormData(form);
    return {
      name: String(data.get('name') || '').trim(),
      email: String(data.get('email') || '').trim(),
      message: String(data.get('message') || '').trim(),
    };
  }

  function buildText(form: HTMLFormElement) {
    const { name, email, message } = readForm(form);
    return `Name: ${name}\nEmail: ${email}\n\n${message}`;
  }

  function submitViaWhatsApp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const text = buildText(form);
    window.open(
      siteConfig.whatsappLink(`Hello DIOC, I have an enquiry.\n\n${text}`),
      '_blank',
      'noopener,noreferrer',
    );
    setStatus(`WhatsApp has opened with your enquiry ready to send. If it did not open, message us directly on ${siteConfig.phoneDisplay}.`);
  }

  function submitViaEmail() {
    if (!supportEmail) return;
    const form = document.getElementById('contact-form');
    if (!(form instanceof HTMLFormElement) || !form.reportValidity()) return;
    const text = buildText(form);
    window.location.href = siteConfig.mailtoLink('DIOC enquiry', text);
    setStatus('Your email app has opened with your enquiry ready to send.');
  }

  return (
    <form className="contact-form" id="contact-form" onSubmit={submitViaWhatsApp}>
      <label>
        Name
        <input required name="name" autoComplete="name" />
      </label>
      <label>
        Email
        <input required name="email" type="email" autoComplete="email" />
      </label>
      <label>
        Message
        <textarea required name="message" rows={5} />
      </label>
      <label className="consent">
        <input required type="checkbox" /> I agree that DIOC may use my details to respond to this enquiry.
      </label>
      <div className="contact-form-actions">
        <button className="primary" type="submit">Send via WhatsApp <span>→</span></button>
        {supportEmail ? (
          <button className="secondary" type="button" onClick={submitViaEmail}>Send by email</button>
        ) : null}
      </div>
      {status ? <p className="form-status" role="status">{status}</p> : null}
    </form>
  );
}
