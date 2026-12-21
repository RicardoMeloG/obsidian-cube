# Contact CAPTCHA review, 2026-12-17

The first independent review identified the site policy, the body size
limit and the race between repeated submissions. The owner then chose
Turnstile Free with a single exception for the Contact CAPTCHA.

A second independent review of that design raised these issues.

1. A same-origin frame limits loading but shares access to the parent DOM.
   Document the trust in Cloudflare. Check both source and origin for each
   attempt, dispose the frame on completion and keep content out of messages.
2. Apply the exception only to the exact frame path in Vite and the enabled
   stack. Keep default framing restrictions everywhere else. A direct visit
   to the frame must not contact Cloudflare.
3. Validate the body digest, hostname and action with Siteverify. Keep the
   token outside the 8192-byte form body. Reserve its digest atomically
   with the three quotas. Test failures, provider errors and replay races.
4. Allow time for a manual challenge. Provide cancellation and retries,
   preserve the draft and keep direct channels available. Test both locales.
   Production activation and actual delivery remain separate decisions.
