#!/usr/bin/env bash
set -euo pipefail

# LOCAL-ONLY Supabase Storage backup/restore and bucket policy test.
# This script targets only the local stack.
command -v docker >/dev/null || { echo "Docker is required for the local Supabase stack." >&2; exit 2; }
command -v supabase >/dev/null || { echo "Supabase CLI is required." >&2; exit 2; }
command -v psql >/dev/null || { echo "psql is required." >&2; exit 2; }
command -v curl >/dev/null || { echo "curl is required." >&2; exit 2; }
command -v sha256sum >/dev/null || { echo "sha256sum is required." >&2; exit 2; }
command -v jq >/dev/null || { echo "jq is required." >&2; exit 2; }
CLI_VERSION="$(supabase --version | grep -oE "[0-9]+\\.[0-9]+\\.[0-9]+" | head -1)"
CLI_MAJOR="${CLI_VERSION%%.*}"
if [[ -z "$CLI_MAJOR" || "$CLI_MAJOR" -lt 3 ]]; then
  echo "Supabase CLI v3 or later is required (v3 targets local by default; no remote flag is used)." >&2
  exit 2
fi

STATUS="$(supabase status -o env)"
eval "$STATUS"
LOCAL_API="${API_URL:-${SUPABASE_URL:-}}"
LOCAL_DB="${DB_URL:-${DATABASE_URL:-}}"
LOCAL_SERVICE_KEY="${SERVICE_ROLE_KEY:-${SUPABASE_SERVICE_ROLE_KEY:-}}"
LOCAL_ANON_KEY="${ANON_KEY:-${SUPABASE_ANON_KEY:-}}"
if [[ ! "$LOCAL_API" =~ ^https?://(127\.0\.0\.1|localhost)(:[0-9]+)?$ ]]; then
  echo "Refusing non-local Storage target: API URL is not localhost/127.0.0.1." >&2
  exit 3
fi
if [[ -z "$LOCAL_DB" || -z "$LOCAL_SERVICE_KEY" || -z "$LOCAL_ANON_KEY" ]]; then
  echo "Local DB URL, service-role key and anon key are required from supabase status." >&2
  exit 3
fi

BUCKET="product-images"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_ROOT="${STORAGE_BACKUP_ROOT:-./.local-storage-backups}"
BACKUP="$BACKUP_ROOT/$STAMP"
RESTORE="$BACKUP/restore-check"
TEST_BUCKET="restore-check-${RANDOM}-${RANDOM}"
TEST_OBJECT="policy-check-${STAMP}.jpg"
TMP_DIR="$(mktemp -d)"
BUCKET_CREATED=0
cleanup() {
  if [[ "$BUCKET_CREATED" == "1" ]]; then
    supabase storage rm -r "ss:///$TEST_BUCKET" --local --experimental >/dev/null 2>&1 || true
    curl -fsS -X DELETE "$LOCAL_API/storage/v1/bucket/$TEST_BUCKET" \
      -H "apikey: $LOCAL_SERVICE_KEY" -H "Authorization: Bearer $LOCAL_SERVICE_KEY" >/dev/null 2>&1 || true
  fi
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT
mkdir -p "$BACKUP" "$RESTORE"

# Capture the bucket definition and Storage RLS policies before copying bytes.
psql "$LOCAL_DB" -X -v ON_ERROR_STOP=1 -Atc \
  "select json_build_object('id',id,'name',name,'public',public,'file_size_limit',file_size_limit,'allowed_mime_types',allowed_mime_types)::text from storage.buckets where id='$BUCKET'" \
  > "$BACKUP/bucket-config.json"
test -s "$BACKUP/bucket-config.json" || { echo "Local product-images bucket is missing; apply migrations to the local stack first." >&2; exit 4; }
jq -e '.public == true and .file_size_limit == 8388608 and .allowed_mime_types == ["image/jpeg","image/png","image/webp"]' "$BACKUP/bucket-config.json" >/dev/null || {
  echo "Local product-images bucket policy does not match the reviewed 8 MiB JPEG/PNG/WebP configuration." >&2; exit 4;
}
psql "$LOCAL_DB" -X -v ON_ERROR_STOP=1 -c \
  "\\copy (select schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check from pg_policies where schemaname='storage' and tablename='objects' order by policyname) to '$BACKUP/storage-object-policies.csv' csv header"
psql "$LOCAL_DB" -X -v ON_ERROR_STOP=1 -c \
  "\\copy (select id,bucket_id,name,owner,created_at,updated_at,metadata from storage.objects where bucket_id='$BUCKET' order by name) to '$BACKUP/storage-object-metadata.csv' csv header"
RLS_ENABLED="$(psql "$LOCAL_DB" -X -At -v ON_ERROR_STOP=1 -c "select relrowsecurity from pg_class where oid='storage.objects'::regclass")"
test "$RLS_ENABLED" = "t" || { echo "storage.objects RLS is not enabled." >&2; exit 5; }

# Download every object from the local source bucket and create an immutable hash manifest.
supabase storage cp "ss:///$BUCKET" "$BACKUP/$BUCKET" -r --experimental
if [[ -d "$BACKUP/$BUCKET" ]]; then
  (cd "$BACKUP/$BUCKET" && find . -type f -print0 | sort -z | xargs -0 -r sha256sum) > "$BACKUP/source.sha256"
else
  : > "$BACKUP/source.sha256"
fi

# Create a disposable local bucket with the same public/size/MIME controls.
curl -fsS -X POST "$LOCAL_API/storage/v1/bucket" \
  -H "apikey: $LOCAL_SERVICE_KEY" -H "Authorization: Bearer $LOCAL_SERVICE_KEY" \
  -H "Content-Type: application/json" \
  --data '{"id":"'$TEST_BUCKET'","name":"'$TEST_BUCKET'","public":true,"file_size_limit":8388608,"allowed_mime_types":["image/jpeg","image/png","image/webp"]}' >/dev/null
BUCKET_CREATED=1

# Restore object bytes to a separate bucket, download again and compare hashes.
if [[ -d "$BACKUP/$BUCKET" ]]; then
  supabase storage cp "$BACKUP/$BUCKET" "ss:///$TEST_BUCKET" -r --experimental
fi
supabase storage cp "ss:///$TEST_BUCKET" "$RESTORE" --local -r --experimental
if [[ -d "$RESTORE" ]]; then
  (cd "$RESTORE" && find . -type f -print0 | sort -z | xargs -0 -r sha256sum) > "$BACKUP/restored.sha256"
else
  : > "$BACKUP/restored.sha256"
fi
diff -u "$BACKUP/source.sha256" "$BACKUP/restored.sha256"

# Public bucket permits anonymous reads, but not anonymous object creation.
printf '\\xff\\xd8\\xff\\xd9' > "$TMP_DIR/policy.jpg"
HTTP_UPLOAD="$(curl -sS -o "$TMP_DIR/service-upload.json" -w '%{http_code}' -X POST \
  "$LOCAL_API/storage/v1/object/$TEST_BUCKET/$TEST_OBJECT" \
  -H "apikey: $LOCAL_SERVICE_KEY" -H "Authorization: Bearer $LOCAL_SERVICE_KEY" \
  -H "Content-Type: image/jpeg" --data-binary "@$TMP_DIR/policy.jpg")"
[[ "$HTTP_UPLOAD" == 200 || "$HTTP_UPLOAD" == 201 ]] || { echo "Service-role image upload failed: HTTP $HTTP_UPLOAD" >&2; exit 6; }
HTTP_READ="$(curl -sS -o "$TMP_DIR/public-read.jpg" -w '%{http_code}' \
  "$LOCAL_API/storage/v1/object/public/$TEST_BUCKET/$TEST_OBJECT")"
[[ "$HTTP_READ" == 200 ]] || { echo "Public bucket read failed: HTTP $HTTP_READ" >&2; exit 7; }
HTTP_ANON_WRITE="$(curl -sS -o "$TMP_DIR/anon-write.json" -w '%{http_code}' -X POST \
  "$LOCAL_API/storage/v1/object/$TEST_BUCKET/anon-denied.jpg" \
  -H "apikey: $LOCAL_ANON_KEY" -H "Authorization: Bearer $LOCAL_ANON_KEY" \
  -H "Content-Type: image/jpeg" --data-binary "@$TMP_DIR/policy.jpg")"
[[ "$HTTP_ANON_WRITE" == 400 || "$HTTP_ANON_WRITE" == 401 || "$HTTP_ANON_WRITE" == 403 ]] || {
  echo "Anonymous write was not denied: HTTP $HTTP_ANON_WRITE" >&2; exit 8;
}
HTTP_BAD_MIME="$(curl -sS -o "$TMP_DIR/bad-mime.json" -w '%{http_code}' -X POST \
  "$LOCAL_API/storage/v1/object/$TEST_BUCKET/bad.txt" \
  -H "apikey: $LOCAL_SERVICE_KEY" -H "Authorization: Bearer $LOCAL_SERVICE_KEY" \
  -H "Content-Type: text/plain" --data-binary 'not-an-image')"
[[ "$HTTP_BAD_MIME" == 400 || "$HTTP_BAD_MIME" == 415 ]] || {
  echo "Disallowed MIME upload was not rejected: HTTP $HTTP_BAD_MIME" >&2; exit 9;
}
truncate -s 8388609 "$TMP_DIR/too-large.jpg"
HTTP_SIZE="$(curl -sS -o "$TMP_DIR/too-large.json" -w '%{http_code}' -X POST \
  "$LOCAL_API/storage/v1/object/$TEST_BUCKET/too-large.jpg" \
  -H "apikey: $LOCAL_SERVICE_KEY" -H "Authorization: Bearer $LOCAL_SERVICE_KEY" \
  -H "Content-Type: image/jpeg" --data-binary "@$TMP_DIR/too-large.jpg")"
[[ "$HTTP_SIZE" == 400 || "$HTTP_SIZE" == 413 ]] || {
  echo "Object above 8 MiB was not rejected: HTTP $HTTP_SIZE" >&2; exit 10;
}
test "$(sha256sum "$TMP_DIR/policy.jpg" | awk '{print $1}')" = "$(sha256sum "$TMP_DIR/public-read.jpg" | awk '{print $1}')"

echo "PASS: local Storage object bytes restored and SHA-256 manifests match."
echo "PASS: storage.objects RLS enabled; bucket public read and service-role upload work."
echo "PASS: anonymous write and disallowed MIME upload are rejected."
echo "Backup artifacts: $BACKUP"
