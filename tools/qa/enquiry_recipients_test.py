"""
v2.0.2: who the enquiry emails go to (To and CC), against a mock SMTP2GO.

    python3 tools/qa/enquiry_recipients_test.py <mock log file> <test database URL> <admin email> <admin password>

Starts `next start` (from an existing build) once per case with its own variables, posts the contact form,
and reads what reached the mock. Needs the mock on 127.0.0.1:8932 (?mode=none: 200 but nothing sent;
?mode=partial: one failure). Never run against the live site.
"""
import json
import os
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

LOG, DB, ADMIN, PW = Path(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]
MOCK = 'http://127.0.0.1:8932/v3/email/send'
ADMIN_TO, ROWAYNE = 'admin@lynehamdentalcare.com.au', 'rowayne@gyaclients.com'
FORM = {'name': 'Recipients Test', 'phone': '0400 222 333', 'email': 'patient.test@example.com', 'contact_method': 'phone',
        'message': 'Recipients test, please ignore.', 'consent': True, 'page': '/contact/'}
results = []


def check(name, ok, detail=''):
    results.append({'check': name, 'ok': bool(ok), 'detail': detail})
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if detail else ''), flush=True)


def free(port):
    with socket.socket() as s:
        return s.connect_ex(('127.0.0.1', port)) != 0


def start(env_extra, port, db=False):
    env = {k: v for k, v in os.environ.items() if k not in ('DATABASE_URL', 'POSTGRES_URL', 'ENQUIRY_TO', 'ENQUIRY_CC')}
    env.update({'PAYLOAD_SECRET': 'local-only-0123456789abcdef0123456789', 'SMTP2GO_API_KEY': 'mock-key', 'SMTP2GO_ENDPOINT': MOCK, 'PORT': str(port)})
    if db:
        env['DATABASE_URL'] = DB
    env.update(env_extra)
    logf = open(f'/tmp/claude-0/qa/next-{port}.log', 'w')
    p = subprocess.Popen(['npx', 'next', 'start', '-p', str(port)], env=env, stdout=logf, stderr=subprocess.STDOUT, start_new_session=True)
    for _ in range(60):
        try:
            urllib.request.urlopen(f'http://127.0.0.1:{port}/robots.txt', timeout=2)
            return p
        except Exception:
            time.sleep(0.5)
    raise RuntimeError('server did not start')


def stop(p):
    os.killpg(p.pid, 15)
    p.wait()


def post(port, path, body, cookie=None, method='POST'):
    req = urllib.request.Request(f'http://127.0.0.1:{port}{path}', data=json.dumps(body).encode(), method=method,
                                 headers={'Content-Type': 'application/json', **({'Cookie': cookie} if cookie else {}), 'Origin': f'http://127.0.0.1:{port}'})
    try:
        r = urllib.request.urlopen(req, timeout=60)
        return r.status, json.loads(r.read() or b'{}'), r.headers
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b'{}'), e.headers


def last_send():
    rows = [json.loads(x) for x in LOG.read_text().splitlines() if x.strip()] if LOG.exists() else []
    return rows[-1]['body'] if rows else None


def case(name, env, want_to, want_cc, port=3101, mode=''):
    n0 = len(LOG.read_text().splitlines()) if LOG.exists() else 0
    p = start({**env, **({'SMTP2GO_ENDPOINT': MOCK + '?mode=' + mode} if mode else {})}, port)
    try:
        st, body, _ = post(port, '/api/enquiry', FORM)
    finally:
        stop(p)
    sent = last_send() if (LOG.read_text().splitlines() if LOG.exists() else []) and len(LOG.read_text().splitlines()) > n0 else None
    got_to, got_cc = (sent or {}).get('to'), (sent or {}).get('cc', [])
    check(name, st == 200 and got_to == want_to and got_cc == want_cc, f'status {st}, To {got_to}, CC {got_cc or "none"}')
    return sent


# 1. ENQUIRY_TO admin@ only, no CC set: To admin@, CC rowayne@
s = case('ENQUIRY_TO = admin@ only, no CC set: To admin@, CC rowayne@', {'ENQUIRY_TO': ADMIN_TO}, [ADMIN_TO], [ROWAYNE])
check('sender, subject, both bodies and Reply-To still sent', s and s.get('sender') and s.get('subject') == 'Website enquiry from Recipients Test' and s.get('text_body') and s.get('html_body')
      and s.get('custom_headers') == [{'header': 'Reply-To', 'value': FORM['email']}])
# 2. today's ENQUIRY_TO (both): To both, no CC
case("today's ENQUIRY_TO (admin@ and rowayne@): To both, no CC (no second copy)", {'ENQUIRY_TO': f'{ADMIN_TO},{ROWAYNE}'}, [ADMIN_TO, ROWAYNE], [])
# 3. nothing set at all: the fallback
case('nothing set at all: To admin@ (default), CC rowayne@ (default)', {}, [ADMIN_TO], [ROWAYNE])
# 4. ENQUIRY_CC set
case('ENQUIRY_CC set: it replaces the default CC', {'ENQUIRY_TO': ADMIN_TO, 'ENQUIRY_CC': 'reception@lynehamdentalcare.com.au, ' + ROWAYNE},
     [ADMIN_TO], ['reception@lynehamdentalcare.com.au', ROWAYNE])
# 5. bad addresses: skipped
case('bad addresses are skipped (To and CC), duplicates and capitals handled',
     {'ENQUIRY_TO': f'not-an-email, {ADMIN_TO}, ADMIN@lynehamdentalcare.com.au, x@y', 'ENQUIRY_CC': f'bad@@example.com,{ROWAYNE.upper()}, admin@LYNEHAMDENTALCARE.com.au'},
     [ADMIN_TO], [ROWAYNE.upper()])
case('only bad addresses in the variables: the defaults are used', {'ENQUIRY_TO': 'nope', 'ENQUIRY_CC': 'also nope'}, [ADMIN_TO], [ROWAYNE])
# 6. SMTP2GO answers 200 but reports failures
p = start({'ENQUIRY_TO': ADMIN_TO, 'SMTP2GO_ENDPOINT': MOCK + '?mode=none'}, 3102)
try:
    st, body, _ = post(3102, '/api/enquiry', FORM)
finally:
    stop(p)
check('SMTP2GO 200 with nothing sent: the form says it failed (502)', st == 502 and body == {'ok': False}, f'status {st}')
p = start({'ENQUIRY_TO': ADMIN_TO, 'SMTP2GO_ENDPOINT': MOCK + '?mode=partial'}, 3103)
try:
    st, body, _ = post(3103, '/api/enquiry', FORM)
finally:
    stop(p)
log3103 = Path('/tmp/claude-0/qa/next-3103.log').read_text()
check('SMTP2GO 200 with one failure: sent (200), and the failure is logged without addresses', st == 200 and 'could not send 1' in log3103, f'status {st}')

# 7. Site Settings win over the variables, and the enquiry is logged in the dashboard
p = start({'ENQUIRY_TO': f'{ADMIN_TO},{ROWAYNE}', 'ENQUIRY_CC': 'variable-cc@example.com', 'EXTRA_ORIGINS': 'http://127.0.0.1:3104'}, 3104, db=True)
try:
    st, body, h = post(3104, '/api/users/login', {'email': ADMIN, 'password': PW})
    cookie = '; '.join(c.split(';')[0] for c in h.get_all('Set-Cookie') or [])
    check('signed in to the test dashboard as GYA', st == 200 and cookie)
    st, body, _ = post(3104, '/api/dashboard/settings', {'settings': {}, 'enquiryRecipients': 'settings-to@example.com', 'enquiryCc': 'settings-cc@example.com, settings-to@example.com'}, cookie, 'PATCH')
    check('Site Settings: Enquiry recipients and Enquiry copies (CC) saved', st == 200 and body.get('enquiryRecipients') == 'settings-to@example.com' and body.get('enquiryCc') == 'settings-cc@example.com, settings-to@example.com', str(body.get('enquiryCc')))
    st, body, _ = post(3104, '/api/dashboard/settings', {'settings': {}, 'enquiryCc': 'good@example.com, not an address'}, cookie, 'PATCH')
    check('Site Settings refuse an invalid CC address with a plain message', st == 400 and 'Enquiry copies (CC)' in body.get('error', ''), body.get('error', ''))
    n0 = len(LOG.read_text().splitlines())
    st, body, _ = post(3104, '/api/enquiry', FORM)
    s = last_send()
    check('Site Settings win over ENQUIRY_TO and ENQUIRY_CC (CC minus anyone in To)', st == 200 and len(LOG.read_text().splitlines()) == n0 + 1 and s['to'] == ['settings-to@example.com'] and s.get('cc') == ['settings-cc@example.com'], f"To {s['to']}, CC {s.get('cc')}")
    req = urllib.request.Request('http://127.0.0.1:3104/api/enquiries?limit=1&sort=-createdAt', headers={'Cookie': cookie, 'Origin': 'http://127.0.0.1:3104'})
    e = json.loads(urllib.request.urlopen(req).read())['docs'][0]
    check('the enquiry is still logged in the dashboard (Contact form, emailed)', e['name'] == FORM['name'] and e['formName'] == 'Contact form' and e['emailStatus'] == 'sent', f"{e['formName']}, {e['emailStatus']}")
    # put the test settings back to blank
    st, body, _ = post(3104, '/api/dashboard/settings', {'settings': {}, 'enquiryRecipients': '', 'enquiryCc': ''}, cookie, 'PATCH')
    n0 = len(LOG.read_text().splitlines())
    post(3104, '/api/enquiry', FORM)
    s = last_send()
    check('Site Settings blank again: back to the variables', s['to'] == [ADMIN_TO, ROWAYNE] and s.get('cc') == ['variable-cc@example.com'], f"To {s['to']}, CC {s.get('cc')}")
finally:
    stop(p)

# nothing personal or any address in the server logs
logs = ''.join(Path(f'/tmp/claude-0/qa/next-{port}.log').read_text() for port in (3101, 3102, 3103, 3104))
leaks = [x for x in (FORM['email'], FORM['phone'], 'Recipients Test', ADMIN_TO, ROWAYNE, 'settings-to@', 'variable-cc@', 'reception@') if x.lower() in logs.lower()]
check('no names, phone numbers or email addresses in the server logs', not leaks, ', '.join(leaks))
Path('/tmp/claude-0/qa/enquiry-recipients-results.json').write_text(json.dumps(results, indent=1))
print(f"\n{sum(r['ok'] for r in results)} of {len(results)} checks passed")
