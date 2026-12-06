"""Integration tests for sessions, suppliers, moderation and buyer isolation."""
import os
import unittest
import uuid
import requests

API=os.environ["PORTFOLIO_QA_API"].rstrip("/")

def account(role="customer"):
    s=requests.Session()
    identity={"name":"QA "+role,"phone":"9999999999","role":role,"email":uuid.uuid4().hex+"@example.org","password":uuid.uuid4().hex}
    response=s.post(API+"/auth/register",json=identity)
    response.raise_for_status()
    s.headers["Authorization"]="Bearer "+response.json()["token"]
    return s,response.json()["user"]

class Operations(unittest.TestCase):
    def test_supplier_and_approval(self):
        from dotenv import load_dotenv
        from mysql_store import execute
        from pathlib import Path
        load_dotenv(Path(__file__).resolve().parents[2]/"backend/.env")
        self.assertTrue(os.environ["MYSQL_DATABASE"].startswith("meesho_qa_"))
        seller,s=account("seller")
        other,_=account("seller")
        admin,a=account()
        execute("UPDATE users SET doc=JSON_SET(doc,'$.role','admin') WHERE id=%s",(a["id"],))
        profile=seller.post(API+"/sellers/profile",json={"shop_name":"QA atelier"})
        self.assertEqual(profile.status_code,200,profile.text)
        name="QA shirt "+uuid.uuid4().hex
        result=seller.post(API+"/products",json=dict(name=name,category="Men",price=420,stock=12))
        self.assertEqual(result.status_code,200,result.text)
        key=result.json()["product"]["id"]
        self.assertEqual(requests.get(API+"/catalog",params={"search":name}).json()["total"],0)
        self.assertEqual(other.put(API+"/products/"+key,json={"stock":1}).status_code,403)
        self.assertEqual(seller.put(API+"/products/"+key,json={"stock":8}).json()["product"]["stock"],8)
        self.assertEqual(admin.post(API+"/admin/products/"+key+"/approve").status_code,200)
        self.assertEqual(requests.get(API+"/catalog",params={"search":name}).json()["total"],1)
        self.assertGreater(admin.get(API+"/admin/overview").json()["products"],500)
        self.assertTrue(all(p["seller_id"]==s["id"] for p in seller.get(API+"/sellers/my-products/list").json()["products"]))

    def test_admin_fulfillment_and_review(self):
        from dotenv import load_dotenv
        from pathlib import Path
        from mysql_store import execute
        load_dotenv(Path(__file__).resolve().parents[2]/"backend/.env")
        self.assertTrue(os.environ["MYSQL_DATABASE"].startswith("meesho_qa_"))
        buyer,u=account()
        admin,a=account()
        execute("UPDATE users SET doc=JSON_SET(doc,'$.role','admin') WHERE id=%s",(a["id"],))
        p=buyer.get(API+"/catalog",params={"category":"Kids","limit":1}).json()["products"][0]
        item=dict(product_id=p["id"],name=p["name"],price=p["price"],quantity=1,selected_size=p["sizes"][0],selected_color=p["colors"][0],image=p["images"][0])
        addr=dict(name=u["name"],phone=u["phone"],email=u["email"],address="QA",city="Test",state="Test",pincode="110001")
        result=buyer.post(API+"/orders",json=dict(items=[item],shipping_address=addr,total_amount=p["price"],payment_method="cod"))
        self.assertEqual(result.status_code,200,result.text)
        oid=result.json()["order"]["id"]
        review={"product_id":p["name"],"rating":4,"review":"QA delivered-order review"}
        self.assertEqual(buyer.post(API+"/reviews",json=review).status_code,403)
        for status in ["confirmed","packed","shipped","out_for_delivery","delivered"]:
            updated=admin.post(API+"/orders/"+oid+"/track",json={"status":status})
            self.assertEqual(updated.status_code,200,updated.text)
        self.assertEqual(buyer.post(API+"/reviews",json=review).status_code,200)
        self.assertEqual(buyer.post(API+"/orders/"+oid+"/track",json={"status":"return_requested"}).status_code,200)
        self.assertEqual(admin.post(API+"/orders/"+oid+"/track",json={"status":"returned"}).status_code,200)
        self.assertEqual(buyer.get(API+"/orders/"+oid).json()["order"]["tracking_events"][-1]["status"],"returned")

    def test_sessions_basket_and_address(self):
        a,identity=account()
        b,_=account()
        data={"name":"QA Buyer","phone":"9999999999","email":identity["email"],"address_line1":"Demo street","city":"Test","state":"Test","pincode":"110001"}
        address=a.post(API+"/addresses",json=data)
        self.assertEqual(address.status_code,200,address.text)
        self.assertEqual(b.get(API+"/addresses/"+address.json()["id"]).status_code,404)
        p=a.get(API+"/catalog",params={"category":"Sarees","limit":1}).json()["products"][0]
        for kind in ["cart","wishlist"]:
            body={"kind":kind,"action":"add","product_id":p["id"],"color":p["colors"][0] if kind=="cart" else "","size":"M" if kind=="cart" else ""}
            self.assertEqual(a.post(API+"/basket",json=body).status_code,200)
            self.assertEqual(a.get(API+"/basket").json()[kind][0]["id"],p["id"])
            self.assertFalse(b.get(API+"/basket").json()[kind])
        fresh=a.post(API+"/auth/refresh")
        self.assertEqual(fresh.status_code,200,fresh.text)
        a.headers["Authorization"]="Bearer "+fresh.json()["token"]
        self.assertEqual(a.post(API+"/auth/logout").status_code,200)
        self.assertEqual(a.get(API+"/auth/me").status_code,401)
        self.assertEqual(a.post(API+"/auth/refresh").status_code,401)

if __name__=="__main__": unittest.main()


