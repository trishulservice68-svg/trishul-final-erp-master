-- Read-only API keys for mobile app access (no login required)
-- Safe to re-run

CREATE TABLE IF NOT EXISTS mobile_api_keys (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key_hash TEXT NOT NULL UNIQUE,
    label VARCHAR(100) NOT NULL DEFAULT 'Mobile App',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_mobile_api_keys_hash ON mobile_api_keys(key_hash);

-- Device tokens for push notifications (future use)
CREATE TABLE IF NOT EXISTS mobile_devices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    fcm_token TEXT NOT NULL UNIQUE,
    device_name VARCHAR(100),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_active_at TIMESTAMPTZ
);

-- Insert a default key (replace with your own before production use)
-- The key below is: trishul-mobile-secret-key-2026
-- You can generate a new one anytime
INSERT INTO mobile_api_keys (key_hash, label)
SELECT md5('trishul-mobile-secret-key-2026'), 'Default Mobile Key'
WHERE NOT EXISTS (SELECT 1 FROM mobile_api_keys WHERE label = 'Default Mobile Key');
