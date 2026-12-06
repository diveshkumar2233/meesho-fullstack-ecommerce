"""Deterministic, additive portfolio inventory. Illustrations: Twemoji (CC BY 4.0)."""
import json
from pathlib import Path
from dotenv import load_dotenv
from mysql_store import connect, encode
from models.product import Product

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT.parent / "frontend/public/demo-art"
# category, family, icon, material, base price
LINES = [
 ("Sarees","Draped saree","1f97b","Cotton",649),("Kurtis and suits","Straight kurta","1f458","Viscose",449),
 ("Women Western","Day dress","1f457","Cotton",389),("Men","Collared shirt","1f454","Poplin",449),
 ("Kids","Junior tee","1f455","Cotton",199),("Shoes and footwear","Running shoe","1f45f","Mesh",699),
 ("Bags and accessories","Everyday backpack","1f392","Canvas",499),("Jewellery","Band ring","1f48d","Alloy",249),
 ("Beauty and personal care","Lip colour","1f484","Wax blend",179),("Electronics","Over-ear headphones","1f3a7","ABS",899),
 ("Home and kitchen","Tea cup","2615","Ceramic",199),("Grocery and daily essentials","Loose leaf tea","1f375","Tea leaves",169),
 ("Books and stationery","Ruled notebook","1f4d3","Recycled paper",99)]
COLORS = ["Rose", "Ocean", "Moss", "Amber", "Plum"]
BRANDS = ["Kora Studio","Indigo House","Mogra Works","Saffron Lane","Juniper Goods","Nila Atelier","Tara Craft","Aster Market"]
TINTS = ["#f5ddd9","#d9eaf0","#dfe9d9","#f8e8c6","#e9dcec"]
def seed():
    load_dotenv(ROOT / ".env")
    with connect() as conn, conn.cursor() as cur:
        for group,(category,family,icon,material,base) in enumerate(LINES):
            artwork = (ASSETS / (icon+".svg")).read_text(encoding="utf8")
            for tone,color in enumerate(COLORS):
                image_paths = []
                for view, inset in [("front",22),("detail",7)]:
                    filename = f"{icon}-{tone}-{view}.svg"
                    size = 160-2*inset
                    inner = artwork[artwork.index(">", artwork.index("<svg"))+1:artwork.rindex("</svg>")]
                    (ASSETS/filename).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" fill="{TINTS[tone]}"/><svg x="{inset}" y="{inset}" width="{size}" height="{size}" viewBox="0 0 36 36">{inner}</svg></svg>',encoding="utf8")
                    image_paths.append("/demo-art/"+filename)
                for line,brand in enumerate(BRANDS):
                    sku = f"PF-{group+1:02}-{tone+1:02}-{line+1:02}"
                    name = f"{brand} {family} · {color} edition"
                    price = base+line*20+tone*10
                    mrp = price+150
                    sizes = ["S","M","L","XL"] if group<5 else ["Free Size"]
                    product = Product(id=sku,name=name,description=f"{family} from the {color} collection by {brand}. Material: {material}. Illustrated educational sample.",category=category,price=price,original_price=mrp,discount=round(100*(mrp-price)/mrp),images=image_paths,sizes=sizes,colors=[color],stock=12+line,rating=4,reviews=1,seller_name=brand,return_policy="7-day returns" if group!=11 else "Sealed items only").model_dump()
                    product.update(sku=sku,brand=brand,subcategory=family,fabric=material,gender=("Women" if group<3 else "Men" if group==3 else "Kids" if group==4 else "Unisex"),specifications={"Material":material,"Collection":color},shipping="Standard demo delivery in 4–7 days",demo=True)
                    review=dict(id=sku+"-R",product_id=name,user_name="Demo reviewer",rating=4,review="Illustrative review for this portfolio catalog.",created_at=product["created_at"],verified_purchase=False,demo=True)
                    for table,row in [("products",product),("reviews",review)]:
                        cur.execute(f"INSERT INTO {table}(id,doc) VALUES(%s,%s) ON DUPLICATE KEY UPDATE id=id",(row["id"],encode(row)))
            cur.execute("SELECT id FROM categories WHERE doc->>'$.name'=%s",(category,))
            if not cur.fetchone():
                doc=dict(id=f"PF-C-{group}",name=category,image=image_paths[0])
                cur.execute("INSERT INTO categories(id,doc) VALUES(%s,%s)",(doc["id"],encode(doc)))
        conn.commit()

if __name__ == "__main__":
    seed()
