# 032 — Local admin sessions

Resolve ds-02 without changing login steps, MFA policy, network binding or cloud architecture. Replace the public development fallback with 32 random bytes generated at process start when SESSION_SECRET is missing or blank. Keep explicit valid secrets. The existing memory store loses sessions on restart anyway.

After successful password validation and again after MFA verification or enrollment confirmation, regenerate the Express session and put only the authenticated stage and username on the new session. Await completion before responding. Fail closed on missing middleware, regeneration or save errors. Never log session data. Keep logout compatible. Test all transitions and error paths, verify actual cookie rotation and prior cookie invalidation with an isolated local session store, run admin checks. No cloud action.
On save failure discard the promoted session to prevent automatic persistence. Cover first login and prior-cookie invalidation separately. Only trim to test whether a secret is blank.

Treat the previous public sample and development fallback as unset even when copied into local configuration.
