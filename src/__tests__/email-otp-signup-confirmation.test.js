"use strict";
// Production release gate: link-based email confirmation across Valoria account flows. [deploy-production]

const fs = require("fs");
const path = require("path");

const read = (file) => fs.readFileSync(path.join(__dirname, file), "utf8");
const valuRegister = read("../app/valu/register/page.jsx");
const buyerSignup = read("../app/signup/page.jsx");
const legacyProfessionalSignup = read("../app/professional-signup/page.jsx");
const login = read("../app/login/page.jsx");
const callback = read("../app/auth/callback/page.jsx");
const confirmationRoute = read("../app/auth/confirm/route.js");
const completeRoute = read("../app/api/valu-taster/complete/route.js");

describe("link-based email confirmation", () => {
  test.each([
    ["buyer signup", buyerSignup],
    ["legacy professional signup", legacyProfessionalSignup],
    ["login recovery", login],
  ])("%s uses confirmation links rather than numeric OTP entry", (_name, source) => {
    expect(source).not.toContain("supabase.auth.verifyOtp");
    expect(source).not.toMatch(/six-digit|SIX-DIGIT|one-time-code|otpCode|verifyEmailOtp|verifySignupOtp/i);
    expect(source).toContain("supabase.auth.resend");
    expect(source).toContain("emailRedirectTo");
    expect(source).toContain("RESEND CONFIRMATION LINK");
  });

  test("buyer signup directs confirmation to the canonical same-origin callback", () => {
    expect(buyerSignup).toContain("/auth/callback?returnTo=");
    expect(buyerSignup).toContain("emailRedirectTo:");
    expect(buyerSignup).toContain("resendConfirmationLink");
  });

  test("legacy professional signup preserves the saved Taster through confirmation", () => {
    expect(legacyProfessionalSignup).toContain("/auth/callback?pending_taster_id=");
    expect(legacyProfessionalSignup).toContain("redirect.searchParams.set('pending_taster_id',tasterId)");
    expect(legacyProfessionalSignup).toContain("resendConfirmation");
    expect(legacyProfessionalSignup).toContain("localStorage.setItem('pending_taster_id',tasterId)");
  });

  test("login recovery resends a link and preserves a pending Taster reference", () => {
    expect(login).toContain("resendSignupConfirmation");
    expect(login).toContain("callback.searchParams.set('pending_taster_id', pendingTasterId)");
    expect(login).toContain("options: { emailRedirectTo: callback.toString() }");
    expect(login).toContain("RESEND CONFIRMATION LINK");
    expect(login).not.toContain("verifyOtp");
  });

  test("callback links the saved Taster and honours a validated internal return destination", () => {
    expect(callback).toContain("supabase.auth.getSession()");
    expect(callback).toContain("fetch('/api/link-taster'");
    expect(callback).toContain("const requestedReturnTo = params.get('returnTo')");
    expect(callback).toContain("target.origin === window.location.origin");
  });

  test("confirmation endpoint uses scanner-safe token-hash POST verification", () => {
    expect(confirmationRoute).toContain("token_hash");
    expect(confirmationRoute).toContain("method=\"post\" action=\"/auth/confirm\"");
    expect(confirmationRoute).toContain("supabase.auth.verifyOtp");
    expect(confirmationRoute).toContain("type: 'email'");
  });

  test("VALU registration creates an unconfirmed account and begins the Taster before email confirmation", () => {
    const createRoute = read("../app/api/valu-taster/register/route.js");
    expect(valuRegister).toContain("/api/valu-taster/register");
    expect(createRoute).toContain("admin.auth.admin.createUser");
    expect(createRoute).toContain("email_confirm: false");
    expect(createRoute).toContain("entry_point: 'taster_start'");
    expect(createRoute).toContain("target_stage: 'taster'");
  });

  test("VALU email confirmation is requested only after the completed Taster is ownership-verified", () => {
    expect(completeRoute).toContain("admin.auth.admin.getUserById");
    expect(completeRoute).toContain("user.email_confirmed_at");
    expect(completeRoute).toContain("type: 'signup'");
    expect(completeRoute).toContain("const redirect = new URL('/auth/callback', siteOrigin)");
    expect(completeRoute).toContain("redirect.searchParams.set('pending_taster_id', tasterId)");
    expect(completeRoute).toContain("emailRedirectTo: redirect.toString()");
    expect(completeRoute).toContain("candidate.lead_capture_id !== taster.lead_capture_id");
    expect(completeRoute).toContain("lead?.source !== 'valu_taster_signup'");
  });

  test("VALU registration recovers when the saved-session check stalls", () => {
    expect(valuRegister).toContain("SESSION_CHECK_TIMEOUT_MS = 8000");
    expect(valuRegister).toContain("withTimeout(");
    expect(valuRegister).toContain("The registration form is available below");
  });
});
