"""Run against a seeded isolated QA instance. Creates a customer and a cancelled order."""
import os
import unittest
import uuid
import requests


class CheckoutJourney(unittest.TestCase):
    def test_order_lifecycle(self):
        api = os.environ["PORTFOLIO_QA_API"].rstrip("/")
        session = requests.Session()
        self.assertEqual(session.get(api+"/health").json()["engine"],"mysql")
        q = session.get(api+"/catalog",params={"category":"Sarees","max_price":800,"size":"M","available":"true","sort":"low"}).json()
        self.assertGreater(q["total"],0)
        prices = [p["price"] for p in q["products"]]
        self.assertEqual(prices, sorted(prices))
        p = q["products"][0]
        details = api+"/products/"+p["id"]
        identity = dict(name="QA Buyer",phone="9999999999",email=f"qa-{uuid.uuid4().hex}@example.org",password=uuid.uuid4().hex)
        register = session.post(api+"/auth/register",json=identity)
        self.assertEqual(register.status_code,200,register.text)
        login = session.post(api+"/auth/login",json={k:identity[k] for k in ("email","password")})
        self.assertEqual(login.status_code,200)
        session.headers["Authorization"]="Bearer "+login.json()["token"]
        self.assertEqual(session.get(api+"/admin/overview").status_code,403)
        product=dict(product_id=p["id"],name=p["name"],quantity=1,price=p["price"],selected_color=p["colors"][0],selected_size="M",image=p["images"][0])
        address={**{k:identity[k] for k in ("name","email","phone")},"address":"Local QA","city":"Test","state":"Test","pincode":"110001"}
        order=dict(items=[product],shipping_address=address,payment_method="cod",total_amount=p["price"])
        self.assertEqual(session.post(api+"/orders",json={**order,"total_amount":0}).status_code,409)
        stock = session.get(details).json()["product"]["stock"]
        header={"Idempotency-Key":str(uuid.uuid4())}
        created=session.post(api+"/orders",json=order,headers=header)
        self.assertEqual(created.status_code,200,created.text)
        order_url=api+"/orders/"+created.json()["order"]["id"]
        retry=session.post(api+"/orders",json=order,headers=header)
        self.assertEqual(retry.json()["order"]["id"],created.json()["order"]["id"])
        self.assertEqual(session.get(details).json()["product"]["stock"],stock-1)
        self.assertIn(p["name"],session.get(order_url+"/invoice").text)
        self.assertEqual(session.post(order_url+"/track",json={"status":"shipped"}).status_code,403)
        self.assertEqual(session.post(order_url+"/track",json={"status":"cancelled"}).status_code,200)
        self.assertEqual(session.get(details).json()["product"]["stock"],stock)
        self.assertEqual(session.get(order_url).json()["order"]["order_status"],"cancelled")

if __name__=="__main__":
    unittest.main()
