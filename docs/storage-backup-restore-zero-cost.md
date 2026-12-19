# Supabase Storage backup and restore — zero-cost local procedure

Status: procedure reviewed; not yet executed. This document is for the isolated local Supabase stack only.

## Safety boundary

- Do not run this procedure with the Production project URL, project ref, database password, service-role key, or a Vercel environment variable.
- Do not use `supabase link` to the Production project.
- Use the already-installed Docker runtime and Supabase CLI; local containers and local disk do not incur a Supabase paid-plan upgrade.
- The current laptop checkout was previously found to be out of sync with this Development branch and the remote branch does not yet contain the laptop's `supabase/config.toml`. Reconcile the checkout and inspect its working tree before starting or resetting any local services.
- Never run `supabase db reset` against a linked remote project. For a local restore rehearsal, use a separate disposable local stack/volume and preserve the existing local database.

## What must be backed up separately

1. Object bytes: product image files in each Storage bucket.
2. Bucket definitions: name, public/private flag, size cap, allowed MIME types.
3. Storage metadata and access policy: `storage.buckets`, `storage.objects`, and the RLS policies on `storage.objects`.
4. Database references: product `image_url` / `image_urls` and historical order snapshots.

A PostgreSQL-only dump is not a backup of the actual image bytes. Conversely, copying image files alone does not restore bucket configuration or RLS policies.

## Local-only rehearsal

1. Confirm the repository branch/HEAD and local working-tree state. Keep a separate copy of any existing local data.
2. Inspect command syntax using `supabase --help`, `supabase storage --help`, `supabase storage ls --help`, and `supabase storage cp --help`. The CLI Storage copy command supports recursive copy and a local-stack target; use the flags shown by the installed CLI version.
3. Confirm the local stack is the target by checking `supabase status` and the local API URL/keys it prints. Do not load credentials from Vercel or a remote project.
4. List local bucket objects recursively, then copy each bucket's object tree to a dated local folder using the CLI's local-storage mode. Use a new empty destination folder; do not overwrite a prior backup.
5. Create a SHA-256 manifest of every downloaded file (bucket, object path, byte length, hash). Keep the manifest outside the bucket folder.
6. Capture bucket settings and the Storage schema policies from the local schema/migrations. Do not treat the public-read flag as permission for public uploads.
7. Restore into a separate disposable local Supabase stack/bucket. Recreate bucket settings and policies first, copy object files back without overwrite, then compare object counts, byte lengths, SHA-256 hashes, and representative image downloads.
8. Record the restore result and retain the original backup folder unchanged.

## CLI reference

Supabase documents `supabase storage ls` and `supabase storage cp` for listing and copying objects. The recursive flag is supported; local/remote target flags vary by CLI version, so inspect the installed CLI help before executing. See:
- https://supabase.com/docs/reference/cli/supabase-storage-cp
- https://supabase.com/docs/guides/storage/management/download-objects
- https://supabase.com/docs/guides/local-development

## Current limitation

This is a zero-cost local test/rehearsal plan, not evidence that LOOPER TEX Production Storage has been backed up. No Production Storage object, metadata, database, or credential has been accessed. A true off-site Production backup would require a separately authorized read-only export to local disk and verification; that action is intentionally not performed under the current no-Production-access rule.


## Executable local rehearsal script

Run from the repository root after starting the Local Supabase stack:

```bash
bash scripts/test-local-storage-backup-restore.sh
```

The script requires Docker, Supabase CLI v3+, psql, curl and sha256sum. It verifies that the CLI-reported API URL is localhost/127.0.0.1, uses the CLI v3 local-default target (no remote target flag), captures bucket configuration and Storage object policies/metadata, downloads object bytes, restores them to a uniquely named disposable local bucket, downloads them again and compares SHA-256 manifests. It also tests public GET, anonymous upload denial, disallowed MIME rejection and the 8 MiB size limit. It removes the temporary restore bucket at exit and leaves the timestamped backup directory for inspection.

Important limitation: recursive object copy recreates object records; it does not preserve every original Storage object row identity, owner, timestamp or custom metadata byte-for-byte. The script exports the Storage metadata table to CSV for audit, but this CSV is not replayed into Storage. Exact metadata-preserving disaster recovery still needs a separately designed database+object restore rehearsal.

## Execution status in this ChatGPT runtime

The current execution container has no Docker, Supabase CLI or psql executable installed. Therefore the local Supabase stack could not be started here and no object was copied or restored. CI can validate migration SQL and shell syntax, but it cannot substitute for the requested local Storage API/RLS runtime test. This remains PENDING until the script is run on the Windows laptop with Docker Desktop and the local stack.


## Local stack configuration added

The Development branch now includes `supabase/config.toml` with a separate local project ID `looper-leap-local`, PostgreSQL major version 17, local-only ports, disabled seed data, and the reviewed `product-images` bucket settings (public read, 8 MiB, JPEG/PNG/WebP). It contains no hosted project reference or credentials.

On the Windows laptop, after updating this Development branch and confirming Docker Desktop is running:

```powershell
supabase start
supabase status
bash scripts/test-local-storage-backup-restore.sh
```

Supabase CLI requires a project config to start the local stack; the CLI starts local containers and applies local migrations. The command targets the local stack by default in CLI v3. Do not use `--remote`, `supabase link`, Production project refs, or Production credentials. The CLI recommends at least 7 GB RAM for all local services. See:
- https://supabase.com/docs/reference/cli/supabase-start
- https://supabase.com/docs/guides/local-development/cli-workflows
