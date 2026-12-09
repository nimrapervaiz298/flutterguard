# Recall: mohamedHassanKa/ProductAppCourse (read before running the tool)
Rule: write each file's entries here BEFORE running report. unsure entries are not counted.
Scope: perf/Firestore (docs.first write, client-side filter, un-awaited write, independent sequential loop, unbounded read or listener). Note: this project uses old cloud_firestore 0.12.9 API (Firestore.instance, getDocuments).

lib/core/services/api.dart:14: getDataCollection reads whole collection (getDocuments, no limit) but collection name comes from the caller; unsure
lib/core/services/api.dart:17: streamDataCollection listens to whole collection (snapshots, no limit), collection name from the caller; unsure
lib/core/services/api.dart: no other bug found (writes return their Future, no docs.first, no loop await, no client-side filter)
lib/core/viewmodels/CRUDModel.dart:15: fetchProducts reads the whole collection via getDataCollection (no limit); collection name not yet confirmed; unsure
lib/core/viewmodels/CRUDModel.dart:23: fetchProductsAsStream listens to the whole collection (no limit); unsure
lib/core/viewmodels/CRUDModel.dart: no other bug found (all writes awaited, no docs.first, no loop await, no client-side filter)
lib/ui/views/homeView.dart:32: StreamBuilder listens to the whole products collection (Api('products') in locator.dart:10), no limit(); rendered with lazy ListView.builder; unsure (tutorial app, size unknown)
lib/ui/views/homeView.dart: no other bug found (no write, no docs.first, no loop await, no client-side filter); fetchProducts() is not called in this file
RESULT BEFORE TOOL: 0 sure bugs, 5 unsure entries (api.dart:14,17; CRUDModel.dart:15,23; homeView.dart:32), all unbounded read or listener on the products collection
