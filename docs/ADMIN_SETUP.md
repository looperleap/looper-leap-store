# LOOPER LEAP admin access setup

## Authorized production administrator

- The only authorized admin email is `looperleap@gmail.com`.
- Sign in at `/admin` using the Google account for that exact email.
- Google OAuth is used; there is no separate admin password form.
- The browser checks the expected email for a clear user experience, and every admin API independently verifies the Supabase access token and the server-side `ADMIN_EMAILS` allowlist.
- Other Google accounts, including other registered store/customer accounts, must not receive admin access.

## Hosting environment variables

Set these server/client environment variables in the hosting project:

- `NEXT_PUBLIC_SUPABASE_URL`: the Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: the Supabase publishable/anon key.
- `SUPABASE_SERVICE_ROLE_KEY`: the service-role secret; server-side only, never expose it with a `NEXT_PUBLIC_` prefix.
- `ADMIN_EMAILS`: production value must be exactly `looperleap@gmail.com`.

## Supabase Google provider

Enable Google under Supabase Authentication → Sign In / Providers and configure the Google OAuth client credentials and the Supabase callback URL in the Google Cloud OAuth client. Add the production site URL and any required preview callback URLs to Supabase Authentication URL Configuration. Do not place OAuth client secrets in source code.

## Access model

- Admin signs in with Google at `/admin`.
- The client rejects a signed-in account other than `looperleap@gmail.com`.
- Each admin API request carries the Supabase access token.
- The server verifies the token with Supabase Auth and checks the verified email against `ADMIN_EMAILS`.
- User metadata and client-side state are not trusted for authorization.
- If `ADMIN_EMAILS` is empty, all admin API requests are denied.

## Before production

1. Confirm the production `ADMIN_EMAILS` environment variable is exactly `looperleap@gmail.com`.
2. Confirm the Supabase Google provider and Google OAuth redirect settings are configured.
3. Verify the authorized account can list products, orders, and customers.
4. Verify a different Google account receives HTTP 401 from every `/api/admin/*` endpoint.
5. Confirm service-role credentials exist only in server-side hosting variables.
