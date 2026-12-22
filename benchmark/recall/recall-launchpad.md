# Recall: raaaaavi/LaunchPad- (read before running the tool)
Rule: write each file's entries here BEFORE running report. unsure entries are not counted.
Scope: perf/Firestore (docs.first write, client-side filter, un-awaited write, independent sequential loop, unbounded read or listener), storage.rules, and hardcoded secrets. New cloud_firestore API. Client-side filters and a stream followed by .first and a client search are listed apart because the tool has no rule for them. The tool was not run on this project before this list was frozen.

lib/providers/chat_provider.dart:16: getMessages listens to the whole messages subcollection of a chat room (orderBy, no limit); sure
lib/providers/social_provider.dart:21: fetchAllUsers reads the whole Users collection (get, no limit) and drops the current user client-side; sure
lib/providers/post_provider.dart:26: fetchPosts reads the whole posts collection (orderBy, no limit) and is called again after every upload; sure
lib/providers/post_provider.dart:42: fetchFeaturedPosts reads the whole featured_posts collection, probably few; unsure
lib/providers/post_provider.dart:57: uploadPost awaits a Storage upload per image in a for loop, independent, not a Firestore call; unsure
lib/services/firebase_services.dart:24: getDocuments reads a whole collection named by the caller (get, no limit); unsure
lib/providers/market_place_provider.dart:34: fetchProducts reads the whole products collection (orderBy, no limit) and is called again after every upload and stock update; sure
lib/providers/market_place_provider.dart:59: fetchMyProducts per-seller, isEqualTo and orderBy, client-side sort fallback; unsure
lib/providers/market_place_provider.dart:111: uploadProduct awaits a Storage upload per additional image in a for loop, independent, not a Firestore call; unsure
lib/providers/market_place_provider.dart:217: fetchMyOrders per-seller, isEqualTo only, no limit; unsure
lib/providers/market_place_provider.dart:252: fetchMyPurchases per-buyer, isEqualTo only, no limit; unsure
lib/providers/user_provider.dart:23: authStateChanges callback calls getUserData() (a Future) without await, helper call not a Firestore chain; unsure
storage.rules:19: allow read, write for every path while request.time < 2026-04-19, the default test-mode rule with no auth check; sure
lib/screens/profile/profile_page.dart:359: counts one user's posts by filtering the whole fetchPosts list client-side; unsure
lib/screens/chat/chat_list_page.dart:17: filters the whole fetchAllUsers list client-side to the followed users; unsure
lib/screens/market_place/market_place_page_list.dart:43: search and category filter run client-side over the whole products list; unsure
lib/services/stripe_services.dart:54: _createPaymentIntent calls Stripe from the app with a secret key in the Authorization header, a payment intent should be created on a server; the key value was not seen in the repo files read; unsure
All Firestore writes in chat_provider, social_provider, post_provider, firebase_services, market_place_provider and user_provider are awaited. No docs.first write found. No loop awaits a Firestore call.
NOT READ IN FULL (grep only): data/market_place.dart, profile_page, add_post_page, users_page, market_place_page_list, chat_list_page, job_search_page, upload_product_screen. NOT READ: models, widgets, auth pages, other screens, main.dart body. data/job.dart is a hardcoded list with no Firestore call.
RESULT BEFORE TOOL: 5 sure (4 whole-collection reads or listeners, 1 open storage rule), 12 unsure