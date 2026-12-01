-- The public listing-sync RPC is intentionally restricted to service_role.
-- Its invoker wrapper calls SECURITY DEFINER helpers in the unexposed private schema.
-- Permit only the server-side role to resolve those private helper functions.
GRANT USAGE ON SCHEMA private TO service_role;
GRANT EXECUTE ON FUNCTION private.sync_professional_listing_status(uuid) TO service_role;
