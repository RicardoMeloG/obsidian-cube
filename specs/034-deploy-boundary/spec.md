# 034 — Preserve independently deployed pages

The frontend sync deletes objects absent from the release. An independent project already serves pages under /lector-de-voz/ on the same origin. Its files must stay outside this repository and the portfolio sync must neither delete nor overwrite that prefix. Add an exclusion for lector-de-voz/* to the root sync, retain existing assets and content protections and lock the exclusion in deployWorkflow.test.ts. No changes to AWS permissions, environment approval or site content. Verify a clean build, workflow tests and compare public file hashes before and after deployment.

The manual deploy follows the same boundary. Guard the root sync against include overrides and keep independent files out of the build artifact.
