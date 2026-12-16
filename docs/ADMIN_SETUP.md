# LOOPER LEAP admin access setup

The admin dashboard now uses Supabase Auth. The former shared `ADMIN_PASSWORD` API header is no longer accepted.

## One-time Supabase setup

1. Open the project's Supabase Dashboard.
2. Go to Authentication → Users and invite or create the intended store administrator account.
3. Confirm the administrator's email address.
4. Copy the exact email address used for that Supabase Auth account.

## Hosting environment variables

Set these server/client environment variables in the hosting project:

- `NEXT_PUBLIC_SUPABASE_URL`: the Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: the Supabase publishable/anon key.
- `SUPABASE_SERVICE_ROLE_KEY`: the service-role secret; server-side only, never expose it with a `NEXT_PUBLIC_` prefix.
- `ADMIN_EMAILS`: comma-separated allowlist of administrator email addresses, e.g. `admin@yourdomain.com`.

Remove the old `ADMIN_PASSWORD` variable after the new admin login is configured.

## Access model

- Admin signs in with the Supabase Auth email and password at `/admin`.
- Each admin API request carries the Supabase access token.
- The server verifies the token with Supabase Auth and checks the verified email against `ADMIN_EMAILS`.
- User metadata and client-side state are not treated as admin authorization.
- If `ADMIN_EMAILS` is empty, all admin API requests are denied.

## Before production

1. Set the real `ADMIN_EMAILS` value and verify the admin can sign in.
2. Verify a non-allowlisted customer account receives HTTP 401 from every `/api/admin/*` endpoint.
3. Verify an allowlisted admin can list products/orders/customers and upload/reorder/delete product images.
4. Confirm service-role credentials exist only in server-side hosting variables.
5. Rotate any shared admin password that may previously have been used.

Do not deploy the admin dashboard until these environment settings and access checks are complete.
