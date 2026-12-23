# Recall: Ishteee/StallMart (read before running the tool) - PARTIAL READ
Rule: write each file's entries here BEFORE running report. unsure entries are not counted.
Scope: perf/Firestore (docs.first write, client-side filter, un-awaited write, independent sequential loop, unbounded read or listener) and hardcoded secrets. New cloud_firestore API. No rules file was found in the repo. Firestore code sits in the screens, not in services. The tool was not run on this project before this list was frozen.

lib/customerscreens/cart.dart:165: checkout awaits product.reference.delete() per product in a for loop, independent; sure
lib/customerscreens/cart.dart:231: awaits a Firestore update per product in a for loop, independent; sure
lib/customerscreens/cart.dart:688: product delete() in a UI callback without await or handling; sure
lib/customerscreens/cart.dart:1254: delete() per product inside a for loop without await; sure
lib/customerscreens/cart.dart:1281: cart document delete() without await, then a snackbar; sure
lib/customerscreens/cart.dart:722: get().then(...) whose inner cart delete() is not awaited; unsure
lib/customerscreens/cart.dart:1276: batch.commit().then(...) whose inner delete() goes through a variable, not a collection chain; unsure
lib/customerscreens/cart.dart:316: per-user carts listener, isEqualTo only, no limit; unsure
lib/customerscreens/cart.dart:383: a FutureBuilder fetches each cart's products subcollection inside the StreamBuilder, refetched on every rebuild; unsure
lib/sellerscreens/seller_pending_bookings.dart:315: awaits product.reference.delete() per product in a for loop, independent; sure
lib/sellerscreens/seller_pending_bookings.dart:27: per-seller bookings listener, no limit; unsure
lib/sellerscreens/seller_pending_bookings.dart:92: per booking, fetches the whole carts subcollection of the customer and filters isBooked and sellerId client-side; unsure
lib/sellerscreens/seller_pending_bookings.dart:121: per cart, fetches the products subcollection in a FutureBuilder; unsure
lib/sellerscreens/seller_pending_bookings.dart:388: deletes docs.first of a products subcollection read without where or limit, split over two statements; unsure
lib/customerscreens/product_details.dart:580: inside the then of a cart add(), cartDoc.collection('products').doc(...).set(...) is not awaited; sure
lib/customerscreens/product_details.dart:242: per-product images subcollection listener, no limit; unsure
lib/customerscreens/customer_pending_orders.dart:50: awaits a products subcollection query per booked cart in a for loop, independent, N+1; sure
lib/customerscreens/customer_pending_orders.dart:99: cart set() without await inside the build path, runs when 15 minutes have passed; sure
lib/customerscreens/customer_pending_orders.dart:266: deletes docs.first of a products subcollection read without where or limit, split over two statements; unsure
lib/customerscreens/customer_pending_orders.dart:34: per-user carts read with isEqualTo only, no limit; unsure
lib/sellerscreens/seller_product_screen.dart:252: nested for loops await an image delete per product and image, independent; sure
lib/sellerscreens/seller_product_screen.dart:267: awaits a product delete per product in a for loop, independent; sure
lib/sellerscreens/seller_product_screen.dart:89: per-stall products read, no limit; unsure
lib/sellerscreens/seller_product_screen.dart:119: per product, fetches the images subcollection in a FutureBuilder; unsure
lib/customerscreens/cart.dart:35: PhonePe saltKey literal in client code, the X-VERIFY digest is computed in the app; merchantId is a PGTEST test id and the value looks like a sandbox credential, one string copied into 3 files; unsure
lib/customerscreens/phonepe.dart:29: same saltKey string; unsure
lib/customerscreens/product_details.dart:40: same saltKey string; unsure
Seller-side writes in seller_pending_bookings are awaited. No docs.first write that the tool's one-statement pattern would catch was seen.
READ AROUND EACH FIRESTORE CALL (3 lines before and after, not the whole file): cart.dart, seller_pending_bookings.dart, product_details.dart, customer_pending_orders.dart, seller_product_screen.dart. NOT READ: customerscreens merch_details_screen, customer_homescreen, products_screen, merch_products_screen, customer_online_orders, my_orders, customer_cash_orders, customer_settings; sellerscreens seller_productdetails, add_product, seller_online_orders, seller_edit_stall, seller_cash_orders, transactions, sellerForgotPass, edit_product_details, seller_settings; services/auth_services.dart; lib/prac.dart; models and widgets.
RESULT BEFORE TOOL: 11 sure (6 sequential awaits in loops, 5 un-awaited writes), 16 unsure