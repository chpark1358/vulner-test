# Supabase Recovery

The current app expects:

- `public.vulnerabilities`
- `public.user_settings`
- Storage buckets: `markdown`, `scripts`, `pdfs`

## What Is Recoverable Locally

- `vulnerabilities.original.json` contains 72 vulnerability Markdown documents.
- `vulnerabilities.json` contains the table rows used by the app.
- `KISA_vulnerability_guide.pdf` exists locally.
- U-09 contains the PHP body for `Security_Patch_3.12(rocky).php`, so that file is regenerated.

The following helper download files are referenced by the app but are not present in this repository:

- `RockySecHelper_UserGuide.pdf`
- `Remediation_Guide.pdf`
- `RockySecHelper.exe`

## Generated Files

Run:

```bash
npm run supabase:recovery
```

This creates:

- `supabase/rebuild.sql`: schema, RLS policies, storage buckets, and seed data in one SQL file.
- `supabase/seed.sql`: vulnerability seed data only.
- `supabase/storage/markdown/*.md`: vulnerability Markdown files and `security_patch.md`.
- `supabase/storage/scripts/Security_Patch_3.12(rocky).php`
- `supabase/storage/pdfs/KISA_vulnerability_guide.pdf`

## Restore Database

Open the Supabase SQL editor for the target project and run:

```sql
-- paste contents of supabase/rebuild.sql
```

The SQL is idempotent for schema and policies. It truncates and reseeds `public.vulnerabilities`.

## Upload Storage Files

Set the service role key only in your current shell session:

```powershell
$env:SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY"
npm run supabase:upload-storage
```

Do not commit the service role key.

## Current Target Project

`.env.local` is configured for:

```text
VITE_SUPABASE_URL=https://brnebnqwszdczmpsydbr.supabase.co
```
