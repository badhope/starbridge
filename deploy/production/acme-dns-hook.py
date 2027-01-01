#!/usr/bin/env python3
import json, os, sys, time, urllib.request, urllib.error
mode = sys.argv[1] if len(sys.argv) > 1 else 'add'
# 在服务器的私有配置里设置 ACME_DNS_ACCOUNT 指向 acme-dns 的 account.json，不要把凭据提交到仓库。
account_path = os.environ.get('ACME_DNS_ACCOUNT', '/etc/starbridge/acme-dns/account.json')
acct = json.load(open(account_path))
txt = os.environ.get('CERTBOT_VALIDATION', '') if mode == 'add' else ''
body = json.dumps({'subdomain': acct['subdomain'], 'txt': txt}).encode()
req = urllib.request.Request(
    'https://auth.acme-dns.io/update',
    data=body,
    headers={'Content-Type': 'application/json', 'X-Api-User': acct['username'], 'X-Api-Key': acct['password']},
    method='POST',
)
try:
    with urllib.request.urlopen(req, timeout=20) as resp:
        print('acme-dns update status:', resp.status, file=sys.stderr)
except urllib.error.HTTPError as err:
    if mode == 'clean':
        print('acme-dns cleanup skipped:', err.code, file=sys.stderr)
    else:
        raise
if mode == 'add':
    time.sleep(20)
