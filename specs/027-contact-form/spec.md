# 027. Direct contact on the Contact face

Requested on 2026-12-17 for local review before the next release. This slice
implements the form in the draft of spec 024 (§4, revision 8339137) on its own.
It leaves mailbox routing, Telegram, the CV and direct email unchanged. The owner
can enable this receiver independently of any future notification service.

## Design

1. Load the bilingual form on Contact only, beside the channels on desktop and
   below them in the stacked layout. Probe the same-origin endpoint before
   offering submission. Direct links and Copy stay available if it is disabled
   or fails. Keep a failed draft in memory while on this face. Explain the use
   of contact data and tell the visitor when the provider accepts the mail.
2. Add an opt-in CloudFront path `/api/contact` to a Lambda URL using AWS_IAM
   and origin access control, with caching disabled. Require the plan's web
   ACL and a configured site domain. The edge replaces the viewer IP header.
   Accept JSON from the site's origins with a SHA-256 digest of the exact
   payload. Bound the body at 8 KiB, name at 80 characters, subject at 120,
   message at 4000, and accept a single strict reply address. The hidden
   website field must stay empty. Only Turnstile may load externally, within the CAPTCHA frame.
3. Reserve two executions. Before a send, atomically reserve slots in the UTC
   hour for the reply address, viewer IP and site (3, 5 and 20 respectively).
   Only the keyed digests and counts go to a dedicated DynamoDB table, with
   a one-day TTL. Use an SSM SecureString for the HMAC key. Fail closed when
   a dependency fails. The app never logs bodies, addresses, IPs or secrets.
4. Use SESv2 simple text mail from the configured sender to the configured
   mailbox, with the visitor's address only as Reply-To. Mark form messages
   with X-Obsidian-Contact. No visitor copy or automatic retries of mail.
5. Local Vite on loopback runs the same validator, quotas and mail builder
   against memory only. Its visible test notice and response must never imply
   that mail left the computer.

## CAPTCHA amendment, 2026-12-17

Keep the receiver disabled until activation is approved. Require a fresh
anti-bot check per submission after form validation and before reserving
send quotas or calling SES. Reject missing, invalid, expired and reused
proofs. A verifier outage must leave the draft intact and the direct
contact channels usable. The credential for the verifier stays off the
client. Only the Contact form should load the check. Never log a proof or
include it in a message. This limits automated abuse and does not establish
the identity of a visitor or ownership of their reply address.

Cover both languages, keyboard use, retry and failure in a local preview
without sending email. Keep any preview-only adapter out of the Lambda.

The owner chose Cloudflare Turnstile Free. After a valid submit, load
a dedicated same-origin frame with the sole script and frame exception
for challenges.cloudflare.com. Keep the main site's CSP and CU-11.
Only pass the sitekey, language and body digest into the frame. The
server verifies the token with Siteverify, checks hostname, action and
the digest in cdata. A fourth transactional counter consumes the token
digest once, even across hour boundaries. The secret stays in a separate
SSM SecureString. Use Cloudflare's public test widget and simulated
validation on loopback only. No production activation in this change.

### Conditional presentation

Use Managed mode with `appearance: interaction-only`. Keep the background
check out of the layout and leave keyboard focus on the form. Open a
native dialog only on the verified frame's interactive callback. Allow
cancellation by button or Escape, retaining the draft. The local demo can
force interaction independently of the ordinary automatic preview.

## Acceptance and release

Test validation, throttling and injected provider faults, the rendered form in
both languages, and offline CDK synthesis with the feature on and off. Inspect
desktop and phone. Before activation verify SES identities and DKIM, both
parameters, the Turnstile configuration, AWS costs, the stack diff and the security review (sg-03 in draft
024). Verify delivery in the intended mailbox with a separately authorised
test. The live checks remain distinct from the local mock.
