SET LOCAL lock_timeout = '5s';

-- Better Auth 1.7.3+ identifies accounts by provider and account ID.
CREATE UNIQUE INDEX IF NOT EXISTS account_provider_account_id_uidx
  ON account(provider_id, account_id);

-- Preserve historical issuer values while allowing new accounts to omit them.
ALTER TABLE account ALTER COLUMN issuer DROP NOT NULL;
