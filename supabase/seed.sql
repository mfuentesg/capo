-- Local development only: production deploys run `db push` without seeds.

-- Send invitation emails through the local Edge Function, never the production one.
SELECT vault.create_secret('http://kong:8000/functions/v1/user-team-invite', 'edge_function_url')
WHERE NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'edge_function_url');
