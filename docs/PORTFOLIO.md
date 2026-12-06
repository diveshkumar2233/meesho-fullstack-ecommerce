# Local portfolio store

The React storefront uses FastAPI and a project-specific MySQL 8 instance. Swagger is available at http://127.0.0.1:8000/docs and the storefront is at http://127.0.0.1:3000. Use demo identities only.

## Start on this Windows machine

MySQL runs on 127.0.0.1:3317 with schema meesho_local. The separate MySQL80 Windows service may be running on another port. The supplied start-local.ps1 starts the project database and both servers. For foreground development, start MySQL first, then run the following in separate PowerShell windows. Use only one backend on port 8000.

~~~powershell
cd "C:\Users\DIVESH KUMAR\OneDrive\Desktop\Ecomerce\meesho\backend"
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn server:app --reload --host 127.0.0.1 --port 8000
~~~

~~~powershell
cd "C:\Users\DIVESH KUMAR\OneDrive\Desktop\Ecomerce\meesho\frontend"
npm.cmd run dev
~~~

Inside the activated backend .venv, python is equivalent to .\.venv\Scripts\python.exe. After starting, check /api/health for healthy, connected and mysql. Use backend/open_mysql.py with the configured Python to open the project database without typing credentials.

## Fresh development setup

Use Python 3.12, MySQL 8, Node.js and npm. Create an empty schema and a dedicated MySQL user with migration privileges on that schema. Create a virtual environment, install backend/requirements.txt and copy backend/.env.example to backend/.env. Supply the actual connection parameters and a randomly generated JWT secret. On Windows where optional SQLAlchemy native extensions are blocked, the verified build used SQLAlchemy 2.0.45 with DISABLE_SQLALCHEMY_CEXT=1 and --no-binary sqlalchemy. This leaves Windows Application Control enabled.

From backend, run python -m alembic upgrade head and python seed_portfolio.py. This adds 520 illustrated demo products across 13 families. Re-running the seed preserves existing rows. The 76 legacy products on this machine came from the earlier import. MongoDB is only needed for the optional legacy migration script. Set REACT_APP_BACKEND_URL=http://127.0.0.1:8000 in frontend/.env.local, then run npm.cmd install --legacy-peer-deps and npm.cmd run dev. Use the same loopback hostname for browser and API for the refresh cookie. Run npm.cmd run build to produce static assets.

## Razorpay Test Mode

Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env and restart FastAPI. Use an rzp_test_ key. For signed webhook reconciliation, also set RAZORPAY_WEBHOOK_SECRET and configure the test dashboard to deliver payment.captured to /api/payments/razorpay/webhook on an authorized HTTPS endpoint. Loopback is unreachable from the provider. No public endpoint was deployed.

Sign in with a portfolio customer account. Choose Razorpay Test in checkout. The backend reserves stock and records a pending order before the hosted checkout opens. Card details are entered in the gateway checkout. The server verifies the callback HMAC and fetches the payment to verify capture, currency, amount and gateway order ID. A closed checkout can leave a pending reservation. Expiry and automatic release need further work. Provider-backed checkout and refund settlement require external testing. Gateway reference: https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/

## Development mailbox

Set OTP_PROVIDER=local_smtp and OTP_SMTP_PORT to the port of an explicitly configured local development SMTP catcher. The sender connects to 127.0.0.1 only. Open /recovery to request email verification or reset a password. A challenge expires after ten minutes and has five attempts. The automated reset test substitutes the mail transport. No external email or SMS was sent.

## MySQL records and API mapping

| UI | API | Storage |
| --- | --- | --- |
| Home, search, categories | GET /api/catalog, /api/catalog/facets, /api/categories | products and categories; generated category and price indexes |
| Details, gallery, reviews | GET /api/products/{id}, /api/reviews/product/{name}; POST /api/reviews | products, reviews and delivered order records |
| Login, recovery, profile | /api/auth/register, login, me, profile, refresh, logout, challenge | users; hashed password, refresh digest and expiring challenge |
| Addresses | /api/addresses | addresses scoped by user ID |
| Cart and wishlist | GET/POST /api/basket | basket_items rows keyed by owner, kind, product, size and colour; product foreign key |
| Checkout | POST /api/orders or /api/orders/guest | orders, checkout_requests and products, locked and committed together |
| Online checkout | /api/payments/methods, /razorpay/{id}/session, /confirm, /razorpay/webhook under the payments prefix | server-owned gateway references and payment state inside orders |
| Orders, invoice and tracking | /api/orders/{id}, /invoice and /track | order, shipping and item snapshots with timestamped tracking events |
| Supplier centre | /api/sellers/my-profile, /api/sellers/operations, /api/sellers/my-products/list, /api/products | seller profiles, products, authorized supplier lines from orders |
| Admin | /api/admin/overview, /orders, /products, /products/{id}/approve | live counts and management of existing tables |

The original nine tables retain a sequence primary key, unique application ID and JSON document. Order item snapshots preserve historical prices when products change. checkout_requests.order_id references orders.id. basket_items.product_id references products.id and cascades on deletion. Other existing document associations remain application-managed. schema.py declares migration metadata. Most request paths still use parameterized PyMySQL through repositories or services. Separate normalized tables for all requested business entities and complete ORM conversion remain outstanding.

## Assets

The new seed uses attributed Twemoji illustrations under CC BY 4.0. Each family has five colour treatments and two framing sizes. These are illustrated editions with demo reviews. The two views are crops of one illustration. Attribution is available at /demo-art/ATTRIBUTION.txt. The earlier catalog includes external product snapshots. Redistribution rights for those legacy assets have not been verified. Review or replace them before any publication.

## Tests

API test scripts in tests/portfolio require PORTFOLIO_QA_API pointing to a separately running QA backend and MYSQL_DATABASE naming its isolated meesho_qa_ schema. Set PYTHONPATH to backend. Run python -m unittest discover -s ../tests/portfolio -p "test_*.py" -v from backend. Use a newly migrated schema and seed_portfolio.py before first run. The suite creates persistent test records. Running it repeatedly within one minute can activate the registration rate limit.

Browser tests use Microsoft Edge with playwright-core and accept its installation directory through PLAYWRIGHT_CORE_PATH. browser.cjs checks the local store. browser-checkout.cjs routes browser API calls to the isolated server on port 8104. Both require the frontend on port 3000. See QA.md for the measured scope.
