import os
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import uuid4
from dotenv import load_dotenv
from fastapi import HTTPException

load_dotenv(Path(__file__).resolve().parents[2]/"backend/.env")
from routes import account, payments
from mysql_store import encode, execute
from utils.auth import verify_password


class SandboxChecks(unittest.TestCase):
    def test_reset_code_is_single_use(self):
        self.assertTrue(os.environ["MYSQL_DATABASE"].startswith("meesho_qa_"))
        uid=str(uuid4())
        email=uid+"@example.org"
        execute("INSERT INTO users(id,doc) VALUES(%s,%s)",(uid,encode(dict(id=uid,email=email,password="fixture",role="customer"))))
        with patch.dict(os.environ,{"OTP_PROVIDER":"local_smtp"}), patch.object(account,"sandbox_send") as send:
            account.challenge("reset",account.Challenge(email=email))
            code=send.call_args.args[1]
            proof=account.Proof(email=email,code=code,password="test-password-123")
            self.assertTrue(account.confirm("reset",proof)["verified"])
            with self.assertRaises(HTTPException):
                account.confirm("reset",proof)
        saved=execute("SELECT doc->>'$.password' FROM users WHERE id=%s",(uid,),True)[0][0]
        self.assertTrue(verify_password(proof.password,saved))

    def test_gateway_refuses_unconfigured_or_mismatched_capture(self):
        with patch.dict(os.environ,{"RAZORPAY_KEY_ID":"rzp_live_forbidden","RAZORPAY_KEY_SECRET":"unused"}):
            self.assertFalse(payments.configured())
            self.assertEqual([m["id"] for m in payments.methods()["methods"]],["cod"])
        order={"id":"fixture","gateway_order_id":"order_demo","total_amount":25,"payment_status":"pending"}
        with self.assertRaises(HTTPException):
            payments.apply_capture(None,order,{"id":"pay_demo","order_id":"order_demo","status":"captured","amount":1,"currency":"INR"})
        self.assertEqual(order["payment_status"],"pending")
