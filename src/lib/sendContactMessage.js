import { CONTACT_CONFIG } from '../config/hero.config'

/**
 * Sends a contact-form message through the provider set in CONTACT_CONFIG.
 * Resolves on success; throws an Error with a short, user-facing message otherwise.
 */
export async function sendContactMessage(fields) {
  try {
    return await send(fields)
  } catch (err) {
    // Network failures surface as e.g. "Failed to fetch"; show visitors a friendly message instead
    if (err instanceof TypeError) throw new Error("Couldn't reach the server. Check your connection and try again.")
    throw err
  }
}

async function send({ name, email, message }) {
  const { provider, accessKey, endpoint } = CONTACT_CONFIG

  if (provider === 'web3forms' && accessKey) {
    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: accessKey,
        subject: `New message from ${name} via the Nodamic website`,
        from_name: 'Nodamic website',
        name,
        email,
        message,
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || !data.success) throw new Error('Something went wrong. Please try again.')
    return
  }

  if (provider === 'apps-script' && endpoint) {
    // text/plain keeps this a "simple" request (no CORS preflight, which Apps Script can't answer)
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ name, email, message }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok || data.result !== 'success') throw new Error('Something went wrong. Please try again.')
    return
  }

  throw new Error("Messages can't be sent yet — the form isn't connected.")
}
