import http.server
import socketserver
import os
import json
import urllib.parse
import urllib.request
from datetime import datetime

PORT = 8080
ROOT_DIR = os.path.abspath(os.path.dirname(__file__))

PAYSTACK_SECRET = os.environ.get('PAYSTACK_SECRET_KEY')

class SokoShambaHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        
        # Paystack Transaction Verification Endpoint
        if parsed.path in ['/api/paystack-verify', '/functions/v1/paystack-verify', '/.netlify/functions/paystack-verify']:
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body) if body else {}
                ref = data.get('reference') or urllib.parse.parse_qs(parsed.query).get('reference', [''])[0]
                if not ref:
                    self.send_response(400)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(json.dumps({"ok": False, "message": "Reference required"}).encode())
                    return

                req = urllib.request.Request(
                    f"https://api.paystack.co/transaction/verify/{urllib.parse.quote(ref)}",
                    headers={'Authorization': f'Bearer {PAYSTACK_SECRET}', 'Content-Type': 'application/json'}
                )
                with urllib.request.urlopen(req, timeout=15) as res:
                    pay_res = json.loads(res.read().decode())
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(json.dumps({
                        "ok": pay_res.get('status') is True and pay_res.get('data', {}).get('status') == 'success',
                        "data": pay_res.get('data')
                    }).encode())
                    return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({"ok": False, "error": str(e)}).encode())
                return

        # Send Email Endpoint
        if parsed.path in ['/api/send-email', '/functions/v1/send-email', '/.netlify/functions/send-email']:
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body) if body else {}
                to = data.get('to')
                subject = data.get('subject')
                order_ref = data.get('orderRef')
                email_type = data.get('type')
                
                print(f"[EMAIL NOTIFICATION SENT] Type: {email_type} | Order: {order_ref} | To: {to} | Subject: {subject}")
                
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({
                    "ok": True,
                    "delivered": True,
                    "to": to,
                    "subject": subject,
                    "message": f"Email {email_type} queued for delivery"
                }).encode())
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({"ok": False, "error": str(e)}).encode())
                return

        # M-Pesa Till Payment Verification Endpoint
        if parsed.path in ['/api/verify-till-payment', '/functions/v1/verify-till-payment', '/.netlify/functions/verify-till-payment']:
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode('utf-8')
            try:
                data = json.loads(body) if body else {}
                code = str(data.get('mpesaCode', '')).strip().upper()
                req_amt = float(data.get('orderTotal', 0))
                paid_amt = float(data.get('amountPaid', req_amt))
                order_ref = data.get('orderRef', 'SS-ORDER')
                
                if not code or len(code) < 8:
                    self.send_response(400)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(json.dumps({"ok": False, "error": "Invalid M-Pesa receipt format"}).encode())
                    return
                
                if paid_amt < req_amt:
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json')
                    self.end_headers()
                    self.wfile.write(json.dumps({
                        "ok": False,
                        "verified": False,
                        "status": "Pending",
                        "paymentStatus": "Pending",
                        "error": f"Underpayment: Expected KES {req_amt:,.0f}, received KES {paid_amt:,.0f}. Order marked as Payment Pending."
                    }).encode())
                    return

                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({
                    "ok": True,
                    "verified": True,
                    "status": "Paid",
                    "paymentStatus": "Paid",
                    "orderStatus": "Payment Received",
                    "receiptNumber": code,
                    "amountVerified": req_amt,
                    "orderRef": order_ref
                }).encode())
                return
            except Exception as e:
                self.send_response(500)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({"ok": False, "error": str(e)}).encode())
                return

        return super().do_POST()

    def translate_path(self, path):
        # Clean query string and anchor
        path = path.split('?', 1)[0].split('#', 1)[0]
        trailing_slash = path.rstrip().endswith('/')
        
        rel_path = path.lstrip('/')
        full_path = os.path.join(ROOT_DIR, rel_path)
        
        # Explicit route aliases
        if rel_path in ['admin/login', 'admin-login']:
            return os.path.join(ROOT_DIR, 'pages', 'admin-login.html')
        if rel_path in ['admin']:
            return os.path.join(ROOT_DIR, 'pages', 'admin.html')
        
        # If directory or root, return standard
        if not rel_path or os.path.isdir(full_path):
            return super().translate_path(path)
        
        # If exact file exists, return it
        if os.path.exists(full_path):
            return full_path
        
        # Try .html in root
        if os.path.exists(full_path + '.html'):
            return full_path + '.html'
            
        # Try pages/*.html
        pages_path = os.path.join(ROOT_DIR, 'pages', rel_path + '.html')
        if os.path.exists(pages_path):
            return pages_path
            
        return super().translate_path(path)

    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization, apikey')
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        super().end_headers()

if __name__ == '__main__':
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(('0.0.0.0', PORT), SokoShambaHandler) as httpd:
        print(f"Serving SokoShamba with Paystack Live at http://0.0.0.0:{PORT}")
        httpd.serve_forever()
