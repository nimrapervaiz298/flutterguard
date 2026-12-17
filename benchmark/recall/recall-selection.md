# Recall selection
- Query: flutter firebase firestore language:Dart, date 8 Dec 2026, search order
- 1 mdanics/fluttergram: taken (pubspec Fluttergram, 9 of 12 Dart files import cloud_firestore, not on disk)
- 2 xinthink/flutter-keep: skipped, already on disk (real-world/flutter-keep)
- 3 vedartm/paginate_firestore: skipped, package not an app (decided from description only, code not opened)
- 4 mohamedHassanKa/ProductAppCourse: candidate (productapp, 3 of 11 files, not on disk), not used yet
- gameskhabar (earlier): skipped, Supabase, no cloud_firestore- fluttergram: read in full (9 Firestore files), list frozen (sha256 CB439CAB...A4D5) before the tool ran; 2 of 3 in-scope bugs caught, 7 un-awaited-write entries outside any rule; no recall claim
- productapp (mohamedHassanKa/ProductAppCourse): next, 3 of 11 Dart files import cloud_firestore
- productapp: read in full (3 Firestore files), list frozen (sha256 2009CE20...84FF) before the tool ran; 0 sure bugs, 5 unsure; tool gave no perf findings; probes show two gaps: getDocuments() (old API) not detected, and collection held in a variable/field not detected; no recall claim
- fluttershare (Amorem/FlutterSocial, pubspec fluttershare, 20 Dart files, not on disk before 17 Dec 2026): read in full except create_account.dart, home.dart 1-49, profile.dart 205-346, post_widget.dart 114-172 (grep only); list frozen (sha256 3ADF5F79...45AF) before the tool ran; 20 sure, 8 unsure; no recall claim
