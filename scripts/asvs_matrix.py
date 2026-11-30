from pathlib import Path
import json,csv,collections
ROOT=Path(__file__).resolve().parents[1]
source=json.loads((ROOT/'docs/asvs-source.json').read_text(encoding='utf-8'))
smoke_file=ROOT/'artifacts/server-smoke.json'
passed={r['scenario'] for r in json.loads(smoke_file.read_text(encoding='utf-8')).get('results',[]) if r.get('passed')} if smoke_file.exists() else set()
# Explicit assessments only. Presence of a dependency or a claim in docs never auto-passes a control.
assessments={}
def assess(ids,status,location,method,evidence,reason):
    for id in ids.split(): assessments['v5.0.0-'+id]=(status,location,method,evidence,reason)
def smoke(ids,scenario,location,reason):
    assess(ids,'PASS' if scenario in passed else 'NOT VERIFIED',location,'Source review + live HTTP scenario','artifacts/server-smoke.json: '+scenario,reason)
assess('2.1.1 2.1.2 8.1.1 8.1.2 13.1.1','PASS','docs/ARCHITECTURE.md; src/lib/form.ts','Documentation review','Documented boundaries, input and relationship rules, ownership, immutable and derived fields','Documentation evidence only; implementation rows evaluated separately.')
smoke('2.2.1 2.2.2','unknown owner injection, invalid date and oversized request rejected','src/lib/form.ts; src/app/api/drafts/[id]/route.ts','Server validates all known fields, types, calendar date and total limits; additional properties rejected.')
smoke('2.2.3','fill all form areas and persist exact Unicode and zero-prefixed identifiers','src/lib/form.ts','Total derived server-side; mismatch reported per documented nonblocking policy.')
smoke('2.3.3 2.3.4','concurrent same-revision saves yield one success and one conflict','src/app/api/drafts/[id]/route.ts','Conditional revision update in transaction prevents lost updates; one winner/one409 observed.')
smoke('3.5.1','mutation requires csrf and exact origin','src/lib/security.ts','Server requires exact Origin and session-bound CSRF token; missing/foreign values denied.')
smoke('5.2.1 5.2.2 5.3.2','upload rejects active PDF, false MIME, traversal name and oversized bytes','src/lib/storage.ts; scripts/render_document.py','Private uploads size/type/structure/active-content checked in bounded sandbox; unsafe paths rejected.')
smoke('8.2.1 8.2.2 8.3.1','cross-account read/update/delete/export denied','src/lib/drafts.ts; src/app/api/drafts','Server resource ownership enforced; foreign ID gives404 on read/update/delete/export.')
smoke('8.2.3','unknown owner injection, invalid date and oversized request rejected','src/lib/form.ts; src/app/api/drafts/[id]/route.ts','Client cannot mutate ownerId; total overwritten from server computation and template metadata absent from writable schema.')
smoke('6.2.2 6.2.3 7.4.3','changing password requires current secret and revokes other sessions','src/app/api/auth/[...all]/route.ts','Maintained library password change requires current password; separate active session revoked.')
smoke('7.2.1 7.4.1','logout invalidates server-side session','src/lib/security.ts; src/lib/auth.ts','Server resolves session against DB; replaying logged-out cookie rejected.')
# Missing capabilities are FAIL, not silently waived because the product is an early release.
assess('6.2.4 6.2.12','FAIL','src/lib/auth.ts','Source review','No common-password or breached-password screening configured','No qualifying common/breached-password corpus or provider is integrated.')
assess('6.1.2 6.2.11','FAIL','src/lib/auth.ts','Source review','No context-specific password dictionary','Context-specific weak-password rejection not implemented.')
assess('6.3.3','FAIL','src/lib/auth.ts','Source review','Email/password only','No MFA or combination of independent factors; ASVS L2 must not be claimed.')
assess('6.4.3','FAIL','src/app/api/auth/[...all]/route.ts','Source review','Forgotten-password recovery not offered','Changing a known password is not a forgotten-password recovery process.')
assess('7.4.5 7.5.2','FAIL','src/app/api/auth/[...all]/route.ts','Source review','No session inventory/revocation UI or administrative session endpoint','Logout and password-change revocation do not satisfy full session inventory/admin termination requirements.')
assess('5.4.3','FAIL','src/lib/storage.ts; scripts/render_document.py','Source review','Structure validation is not antivirus','No antivirus scanner integrated. Deployment requiring L2 needs a real scanner and quarantine policy.')
assess('13.2.1','FAIL','compose.yaml','Configuration review','Local DB uses long-lived password','Short-lived workload identity or certificate authentication not configured.')
assess('13.3.1','FAIL','scripts/bootstrap.mjs; .env.example','Configuration review','Local .env generated with random values; not a managed vault','No managed secrets lifecycle/rotation solution in local deployment.')
assess('16.4.3','FAIL','src/lib/security.ts','Source review','Structured stdout only','No separate protected logging/alerting service configured.')
# Feature-scoped non-applicability. Core absent controls above are not disguised as NA.
na_prefix={
 '9.':'Opaque reference sessions only; no JWT/self-contained token application feature.',
 '10.':'No OAuth/OIDC client, resource server, authorization server or consent protocol.',
 '17.':'No WebRTC/TURN/media/signaling feature.',
 '4.3.':'No GraphQL or user-supplied data layer expression API.',
 '4.4.':'No application WebSocket feature; development HMR is excluded from production assurance.',
 '6.5.':'No lookup-secret, OTP or TOTP factor; absence of MFA remains FAIL6.3.3.',
 '6.6.':'No out-of-band/PSTN/SMS authentication feature; absence of MFA remains FAIL6.3.3.',
 '6.7.':'No public-key/WebAuthn authentication feature; absence of MFA remains FAIL6.3.3.',
 '6.8.':'No external identity provider, SAML assertion or federation.',
 '7.6.':'No federated identity provider or relying-party session flow.',
 '1.4.':'Application-written TypeScript has no unmanaged-memory/pointer operations. Native dependency risk still requires review under dependency controls.',
}
na_ids={
 '1.2.6':'No LDAP integration.', '1.2.7':'No XPath queries.', '1.2.8':'No LaTeX processor.',
 '1.2.9':'No dynamic regex constructed from user input.', '1.2.10':'No CSV/spreadsheet export.',
 '1.3.1':'No WYSIWYG/untrusted HTML input; all proposal narratives plain text.',
 '1.3.4':'No SVG uploads permitted.', '1.3.5':'No user-supplied Markdown/CSS/XSL/BBCode execution.',
 '1.3.7':'Only trusted DOCX master used; users cannot submit templates.', '1.3.8':'No JNDI integration.',
 '1.3.9':'No memcache integration.', '1.3.11':'No application mail sender/IMAP/SMTP integration.',
 '3.5.2':'CSRF control does not rely on CORS preflight; token+Origin covered by3.5.1.',
 '3.5.5':'No postMessage receiver implemented.',
 '5.2.3':'No upload/extraction of archives or DOCX; master package is trusted bundled asset.',
 '6.4.1':'No generated initial passwords or activation codes.',
 '6.4.4':'No MFA enrollment/recovery; absent MFA separately FAIL6.3.3.',
 '7.1.3':'No federation or SSO system.',
 '8.4.1':'Single organization application with per-user ownership, not organization/tenant partitioning. Cross-user isolation assessed8.2.2.',
}
chapter_locations={'1':'src/lib/form.ts; src/lib/documents.ts; React components','2':'src/lib/form.ts; src/lib/security.ts; draft routes','3':'src/proxy.ts; next.config.ts; src/lib/auth.ts; components','4':'Next HTTP runtime; API routes; deployment edge','5':'src/lib/storage.ts; attachment routes; renderer','6':'src/lib/auth.ts; auth route; login UI','7':'src/lib/security.ts; src/lib/auth.ts; account UI','8':'src/lib/drafts.ts; owned-resource API routes','9':'src/lib/auth.ts','10':'src/lib/auth.ts','11':'Better Auth; node:crypto; deployment secrets','12':'Production TLS edge and PostgreSQL deployment','13':'compose.yaml; runtime configuration; infrastructure','14':'docs/ARCHITECTURE.md; private routes/storage','15':'Source architecture; package-lock.json; converter isolation','16':'src/lib/security.ts; deployment log infrastructure','17':'No applicable WebRTC subsystem'}
rows=[]
for req in source['requirements']:
    short=req['id'].removeprefix('v5.0.0-')
    status='NOT VERIFIED';loc=chapter_locations[short.split('.')[0]];method='Requires dedicated verification';evidence='No sufficient per-requirement evidence recorded';reason='Not counted as PASS; source review or scenario coverage is not assumed for unverified requirement.'
    na_reason=na_ids.get(short) or next((v for k,v in na_prefix.items() if short.startswith(k)),None)
    if na_reason: status='NOT APPLICABLE';method='Feature and source-scope review';evidence='docs/ARCHITECTURE.md; feature surface';reason=na_reason
    if req['id'] in assessments: status,loc,method,evidence,reason=assessments[req['id']]
    rows.append({'id':req['id'],'level':req['level'],'requirement':req['requirement'],'applicability':'Outside feature scope' if status=='NOT APPLICABLE' else 'Applicable or awaiting detailed applicability verification','implementation':loc,'method':method,'evidence':evidence,'status':status,'reason':reason})
assert len(rows)==345
out=ROOT/'docs';(out/'ASVS-MATRIX.json').write_text(json.dumps({'version':'5.0.0','source_pdf_sha256':source['sha256'],'scope':'Local application L1/L2 target; L3 retained for transparency. Not a certification.','requirements':rows},ensure_ascii=False,indent=2),encoding='utf-8')
with (out/'ASVS-MATRIX.csv').open('w',encoding='utf-8-sig',newline='') as fh:
    w=csv.DictWriter(fh,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
counts=collections.Counter(r['status'] for r in rows if r['level']<=2)
summary=['# OWASP ASVS5.0.0 — verification record','','Source: user-supplied English PDF, May2025. Requirement text attributed to OWASP ASVS, CC BY-SA4.0; https://owasp.org/www-project-application-security-verification-standard/ . Exact PDF SHA256: `'+source['sha256']+'`.','','All345requirements preserved in JSON/CSV; exact IDs extracted from source, not guessed. L3 rows retained but not claimed in target. NOT VERIFIED is not PASS. NA rationale is feature-specific and does not waive missing MFA/recovery/antivirus.','','## L1/L2 assessment counts','','| Status | Count |','|---|---:|']+[f'| {s} | {counts[s]} |' for s in ['PASS','FAIL','NOT APPLICABLE','NOT VERIFIED']]+['','## Known failed requirements','','| ID | Reason |','|---|---|']+[f"| {r['id']} | {r['reason']} |" for r in rows if r['status']=='FAIL']+['','## Verification limits','','This is an engineering verification record, not an independent assessment or OWASP certification. Production TLS, cookie prefix behavior, reverse proxy, infrastructure patching, protected logs, disaster recovery, privacy obligations and complete per-requirement testing require deployment-specific evidence. Do not handle live institutional data until gaps are assessed and accepted by the responsible organization.']
(out/'ASVS-VERIFICATION.md').write_text('\n'.join(summary)+'\n',encoding='utf-8')
print('ASVS matrix rows:',len(rows),'L1/L2:',dict(counts))
