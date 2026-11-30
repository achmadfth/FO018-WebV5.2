# OWASP ASVS5.0.0 — verification record

Historical assessment carried forward from the original project. For the current File Handling V5 controls, use `FILE-HANDLING-POLICY.md` and the Pertemuan 6 report; the table below is not a V5 result.

Source: user-supplied English PDF, May2025. Requirement text attributed to OWASP ASVS, CC BY-SA4.0; https://owasp.org/www-project-application-security-verification-standard/ . Exact PDF SHA256: `a2fa1bbe38f12cac86d3a0f0023327e9772201f65a7f741f282f5e785d268fc5`.

All345requirements preserved in JSON/CSV; exact IDs extracted from source, not guessed. L3 rows retained but not claimed in target. NOT VERIFIED is not PASS. NA rationale is feature-specific and does not waive missing MFA/recovery/antivirus.

## L1/L2 assessment counts

| Status | Count |
|---|---:|
| PASS | 23 |
| FAIL | 12 |
| NOT APPLICABLE | 84 |
| NOT VERIFIED | 134 |

## Known failed requirements

| ID | Reason |
|---|---|
| v5.0.0-5.4.3 | No antivirus scanner integrated. Deployment requiring L2 needs a real scanner and quarantine policy. |
| v5.0.0-6.1.2 | Context-specific weak-password rejection not implemented. |
| v5.0.0-6.2.4 | No qualifying common/breached-password corpus or provider is integrated. |
| v5.0.0-6.2.11 | Context-specific weak-password rejection not implemented. |
| v5.0.0-6.2.12 | No qualifying common/breached-password corpus or provider is integrated. |
| v5.0.0-6.3.3 | No MFA or combination of independent factors; ASVS L2 must not be claimed. |
| v5.0.0-6.4.3 | Changing a known password is not a forgotten-password recovery process. |
| v5.0.0-7.4.5 | Logout and password-change revocation do not satisfy full session inventory/admin termination requirements. |
| v5.0.0-7.5.2 | Logout and password-change revocation do not satisfy full session inventory/admin termination requirements. |
| v5.0.0-13.2.1 | Short-lived workload identity or certificate authentication not configured. |
| v5.0.0-13.3.1 | No managed secrets lifecycle/rotation solution in local deployment. |
| v5.0.0-16.4.3 | No separate protected logging/alerting service configured. |

## Verification limits

This is an engineering verification record, not an independent assessment or OWASP certification. Production TLS, cookie prefix behavior, reverse proxy, infrastructure patching, protected logs, disaster recovery, privacy obligations and complete per-requirement testing require deployment-specific evidence. Do not handle live institutional data until gaps are assessed and accepted by the responsible organization.
