# Valoria account confirmation and Supabase Auth email configuration

## Production routing

Apply these settings to the production Supabase project used by the Cloudflare Workers:

1. Set the Site URL to `https://valoriainstitute.com`.
2. Allow `https://valoriainstitute.com/auth/callback*` and `https://valoriainstitute.com/auth/confirm*`.
3. Remove legacy Vercel and staging destinations from the production redirect allowlist.
4. Keep the `valoria-staging` Supabase project and its settings separate from production.

## Post-Taster confirmation delivery

The account journey is **create account → complete Taster → confirm email → authenticated dashboard**. The Taster is saved before the confirmation email is requested.

`/api/valu-taster/complete`:

- Verifies the completed Taster, registered email, account identity and ownership relationship using the Supabase service-role client.
- Generates a one-time signup action link through Supabase Auth Admin at `/auth/v1/admin/generate_link`.
- Sets `redirect_to` to `https://valoriainstitute.com/auth/callback?pending_taster_id=<completed-Taster-UUID>`.
- Validates that the generated action link belongs to the configured Supabase project and that its redirect is the canonical Valoria origin.
- sends the message directly through the Resend API from the verified sender `Valoria Institute <info@valoriainstitute.com>`.
- Uses an idempotency key to avoid duplicate sends when the same confirmation request is retried.

This critical Taster confirmation path does **not** call Supabase `auth.resend` and does not depend on the production project's SMTP configuration. The Cloudflare site Worker must retain the `RESEND_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and `NEXT_PUBLIC_SUPABASE_URL` secrets. They are runtime secrets and must never be committed to the repository.

After the participant opens the link, Supabase verifies the one-time signup token and redirects to the canonical `/auth/callback`. The callback exchanges the authorization code for a session before reading the current session, verifies the authenticated user, links the saved Taster using `pending_taster_id`, and returns the participant to the dashboard. The Full VALU assessment remains a separate action from the dashboard.

The Resend sending domain `valoriainstitute.com` is verified. The sender address is `info@valoriainstitute.com`.

## Supabase-managed email template for other Auth messages

The HTML and plain-text template below is retained for Supabase-managed messages such as password recovery. It is **not** the delivery mechanism for the post-Taster signup confirmation described above.

The template uses the scanner-safe confirmation route. The GET renders the confirmation form without consuming the one-time token; the participant explicitly submits the form, and the handler verifies the token before establishing the session.

### HTML template

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=email&amp;next={{ .RedirectTo }}">CONFIRM EMAIL</a>
```

### Plain-text fallback

```text
Confirm your Valoria Institute account:
{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next={{ .RedirectTo }}

If you did not request this, you can ignore this email.
```

## Release verification

Use an owner-controlled QA account and mailbox. Do not use another participant's account or data.

1. Begin at `https://valoriainstitute.com/valu/register` and complete the Taster.
2. Confirm that the saved Taster is preserved and the confirmation request occurs only after completion.
3. Verify that the confirmation email is delivered by Resend from `info@valoriainstitute.com`.
4. Open the secure link. It should pass through the configured Supabase verification origin and finish on `https://valoriainstitute.com/auth/callback` with the pending Taster reference. It must not finish on a Vercel or staging hostname.
5. Verify that the callback creates a secure session, links the exact saved Taster to the confirmed account, and opens the dashboard without requiring a second account or repeating the Taster.
6. Start the separate Full VALU assessment from the dashboard and verify save/resume.

Do not expose one-time tokens or full confirmation links in logs, screenshots or support messages.
