# FO018 integration contract
Project root C:/Users/Donny RD/Documents/FO018-Web. Greenfield Next.js App Router, TS strict, React, Prisma 6/Postgres, Better Auth. Every task skips build/lint/tests/formatters mid-flight; integration owner runs afterward. Do not edit files owned by another slice.

## Shared model (parent owns src/lib/form.ts)
`FieldValue = string | boolean`; `FormData = {fields: Record<string, FieldValue>}`. All original 193 master keys are required, with boolean schedules and string values elsewhere. The optional string `LampiranWebsite` defaults to empty when omitted; no other keys are accepted. Exports `sections: Section[]` with {id,title,description?,fields: FieldSpec[]}, FieldSpec {key,label,kind:'text'|'textarea'|'email'|'url'|'integer'|'money'|'date'|'select',options?:string[],maxLength:number}; schedule fields are separate. `weeks: string[]`, `activities: {label:string,group:string}[]`, `emptyData():FormData`, `formSchema`, `validateData(data): {data?:FormData;errors:Record<string,string>}`, `reviewData(data): {key:string;message:string;section:string}[]`, `computeTotal(data):string`. `TotalAnggaran` is derived server-side and never client trusted. Drafts and exports may be incomplete but must be valid. NIP and phone are text; money uses integer rupiah strings and BigInt arithmetic. Maximum JSON request: 500k UTF-8 bytes. Maximum text: 30k characters per long narrative, 200k across all fields. Schedule: 10x14 booleans.

`LampiranWebsite` accepts an unambiguous absolute HTTP(S) URL (max 2,048 characters) and preserves its original spelling. `Lampiran1` remains plain text, including any legacy content. The two non-empty values are written in that order on separate lines in the existing `Lampiran1` master slot without creating a hyperlink.

## DTO
Draft = {id:string,title:string,revision:number,data:FormData,updatedAt:string}; Attachment={id:string,slot:1|2|3,name:string,size:number,mime:string,createdAt:string}. JSON errors {error:string,code?:string,errors?:Record<string,string>,requestId?:string}; success no data wrapping beyond below. Use no-store everywhere sensitive.

## Backend slice owns
prisma/schema.prisma + initial SQL migration; src/lib/db.ts, auth.ts, security.ts, drafts.ts; src/app/api/auth/[...all]/route.ts; src/app/api/session/route.ts; src/app/api/drafts/route.ts; src/app/api/drafts/[id]/route.ts.
Better Auth endpoints `POST /api/auth/sign-up/email` {name,email,password}, `POST /api/auth/sign-in/email` {email,password}, `POST /api/auth/sign-out` {}, and `POST /api/auth/change-password` {currentPassword,newPassword}. Require JSON and the exact configured Origin. Sign-in and sign-up require `X-FO018-Intent: authenticate`; sign-out and password change require the session's `X-CSRF-Token`. Sessions expire after 8h absolute or 30m idle. No seeded/shared credentials.
`GET /api/session` -> {user:{id,name,email},csrfToken:string} without renewing idle time. `POST /api/session` with Origin and `X-CSRF-Token` returns the same response and updates the idle deadline. Unauthenticated -> 401.
GET /api/drafts -> {drafts:Draft[]}.
POST /api/drafts {title?:string} ->201 {draft:Draft} empty data.
GET /api/drafts/:id -> {draft:Draft,attachments:Attachment[]}.
PUT /api/drafts/:id {revision:number,data:FormData} -> {draft:Draft}; atomic ownership+revision predicate; 409 {error,code:'CONFLICT'}; 422 {error,errors} for malformed data; 404 ownership mismatch.
DELETE /api/drafts/:id -> {ok:true}; clean owned files with safe private storage helper contract.
### Server exports for other slices
`requireUser(request:Request,mutation?:boolean):Promise<{user:{id:string;name:string;email:string};session:{id:string};csrfToken:string}>` throws ApiError. Mutation validates origin and `X-CSRF-Token` and updates activity only for an active session. Read requests do not renew activity.
`ApiError(status:number,message:string,code?:string,errors?:Record<string,string>)`.
`apiError(error:unknown):Response` generic safe errors + requestId, logs metadata only.
`json(data:unknown,status?:number):Response` no-store.
`readJson(request:Request,maxBytes?:number):Promise<unknown>` bounded streaming reject MIME wrong/oversize.
`rateLimit(userId:string,action:string,limit:number,windowSeconds:number):Promise<void>` DB-backed fixed window atomic.
`audit(event:string,userId?:string,resourceId?:string):Promise<void>` safe JSON log or DB record no content/secrets.
`ownedDraft(id:string,userId:string):Promise<DraftRecord>` via db, throws404, id UUID validation. DraftRecord db shape {id,ownerId,title,revision,data:Prisma.JsonValue,updatedAt:Date}.
`draftDTO(record):Draft` serializes dates and provides an empty `LampiranWebsite` for pre-existing draft JSON that lacks it. Reading does not mutate stored data or revision.
`db` PrismaClient exported.
Prisma includes Attachment {id UUID, draftId UUID FK cascade, slot Int, name String, storageKey String unique, size Int, mime String, createdAt DateTime}. Owner checks through draft. Export agent may rely on db.attachment CRUD.

## Document/files slice owns
src/lib/documents.ts; src/lib/storage.ts; src/app/api/drafts/[id]/attachments/route.ts; src/app/api/drafts/[id]/attachments/[attachmentId]/route.ts; src/app/api/drafts/[id]/export/route.ts; scripts/render_document.py and renderer files/container configuration specific to renderer. Copy original DOCX to assets/template.docx and preview assets/template-preview.pdf; parent handles copies before agent starts. Can create tests/document.test.ts for genuine behavioral invariants only.
POST attachments multipart {file,slot} ->201 {attachment:Attachment}; PDF/JPEG/PNG only, 10 MiB per file, 10 files per draft. ClamAV must report clean before isolated format validation, PNG/JPEG normalization, and private publication. Files are not embedded in exports. Scanner unavailability returns 503 without publication.
GET attachment enforces ownership and V5 verification, then serves binary with an attachment disposition, server-generated filename, nosniff, and no-store. Unverified legacy attachments return 409 and can still be deleted. DELETE ->{ok:true}; mutations require CSRF.
POST export {format:'docx'|'pdf',revision:number} ->binary; reject stale revision409; uses persisted draft, validates again, no input user fields in command args. Real OpenXML field replacement preserves structure and paragraphs. Exact key mapping from manifest. Exports remove form protection so long text can edit, replace FORMTEXT field structures with actual text and no legacy cache. Keep PAGE/NUMPAGES dynamic and calculate correctly in rendering. PDF from filled DOCX, not HTML. Renderer local Windows Word can be used for dev if genuinely sandbox constraints implemented; production LibreOffice sandbox container, no network, resource caps, per-job directory, timeout, bounded process concurrency cross process if needed. Parent owns global docker-compose; coordinate requested service via message. No shell invocation. `PRIVATE_STORAGE_DIR` path env. Storage export `removeDraftFiles(draftId:string):Promise<void>` backend calls AFTER owned record identified. `renderDocuments(data:FormData,format:'docx'|'pdf'):Promise<Buffer>` exported if useful; define agent actual interface and notify.

## Frontend slice owns
src/app/layout.tsx, page.tsx, globals.css, login/page.tsx, workspace/page.tsx, workspace/[id]/page.tsx; src/components/*; src/lib/client.ts if needed. DO NOT change shared model or backend.
Use /login for sign-in/sign-up, /workspace for draft listing, and /workspace/:id for the editor. Fetch only same-origin with cookies. Send the auth intent header for sign-in/sign-up. Fetch the anti-CSRF token from `GET /api/session` and use it for protected mutations. Refresh the idle deadline with `POST /api/session` when opening the draft list or editor. No client session token storage or localStorage drafts.
Editor all sections from model plus accessible 10x14 checkboxes; explicit labels, counter-free review, preserved original metadata. Real private upload/list/download/delete by slot. PDF export supports real preview using authenticated POST->blob opened UI iframe/dialog only when response valid, no fake HTML preview. State accurate autosave debounced versioned serialized in-flight, failures explicit, conflict stops save, preserve local state and offer explicit reload/copy (never silently overwrite); beforeunload dirty, navigation warning, errors per field and linked summary. Total derived for display BigInt; mismatch warning. Text/date/integer inputs allow intermediate draft empty, don't numeric-convert identifiers. Date-only strings. Responsive sidebar desktop/select mobile, plain neutral editorial administrative look, green accent, no gradients/stats/cards-on-every-field; body15-16px. No unrelated features. Can use native confirm for deletion but accessible actual dialog preferred.

## Parent integration owner
Owns setup package/tsconfig/next config/proxy CSP/security headers, form model, infrastructure Compose, ASVS extraction/matrix/docs, smoke/browser tests and final integration. Add requested dependencies only by messaging parent; do not edit package.json concurrently.
