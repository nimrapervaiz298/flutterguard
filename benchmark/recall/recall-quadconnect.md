# Recall: pjasmat/QuadConnect (read before running the tool)
Rule: write each file's entries here BEFORE running report. unsure entries are not counted.
Scope: perf/Firestore (docs.first write, client-side filter, un-awaited write, independent sequential loop, unbounded read or listener) and firestore-rules (open-access, auth-only-write). New cloud_firestore API (.get, .doc). The tool was not run on this project before this list was frozen.

lib/services/user_service.dart:66: getAllUsers listens to the whole users collection (snapshots, no limit) and drops the current user client-side; sure
lib/services/search_service.dart:13: searchUsers reads the whole users collection (get, no limit) and filters client-side; sure
lib/services/search_service.dart:37: searchPosts reads the whole posts collection and filters client-side; sure
lib/services/search_service.dart:63: searchEvents reads the whole events collection and filters client-side, events may be few; unsure
lib/services/post_service.dart:189: getPosts listens to the whole posts collection (orderBy, no limit) and notifications_page uses it; sure
lib/services/post_service.dart:241: getPostsByUser per-user listener, isEqualTo only, client-side sort; unsure
lib/services/comment_service.dart:117: getComments per-post listener, drops replies client-side; unsure
lib/services/comment_service.dart:145: getReplies per-comment listener, no limit; unsure
lib/services/event_service.dart:159: getEvents listens to the whole events collection (orderBy, no limit); unsure
lib/services/notification_service.dart:46: onTokenRefresh callback calls _saveTokenToFirestore (a Future) without await, helper call not a Firestore chain; unsure
lib/services/message_service.dart:280: getConversations awaits getUnreadCount (a query) per conversation in a for loop, independent; sure
lib/services/message_service.dart:318: same shape in the second loop over received messages; sure
lib/services/message_service.dart:272: getConversations listens to all messages sent by the user, isEqualTo only, no limit; unsure
lib/services/message_service.dart:313: getConversations reads all messages received by the user on every emission; unsure
lib/services/message_service.dart:166: getMessages listener on one conversation, isEqualTo only, client-side isDeleted filter; unsure
lib/services/message_service.dart:189: second half of the same listener pair; unsure
lib/services/message_service.dart:163: markMessagesAsRead(...) Future helper not awaited, the function returns a Stream; unsure
lib/services/notification_helper.dart:156: notifyNewEvent reads the whole users collection (get, no limit) to notify everyone; sure
lib/services/notification_helper.dart:166: notifyNewEvent awaits createNotification (a Firestore set) per user in a for loop, independent; sure
lib/services/notification_helper.dart:129: notifyNewPost awaits createNotification per follower in a for loop, independent; sure
lib/screens/notifications_page.dart:279: onDismissed deletes a notification without await or handling; sure
lib/screens/notifications_page.dart:288: onTap marks a notification read without await, bookkeeping; unsure
lib/screens/notifications_page.dart:299: to open one post it takes getPosts().first (whole posts collection) and searches client-side; sure
lib/screens/notifications_page.dart:329: same for events through getEvents().first; sure
lib/screens/notifications_page.dart:33: per-user notifications listener, isEqualTo only, no limit; unsure
lib/screens/feed_page.dart:31: notifications listener only to count unread client-side; unsure
lib/screens/events_page.dart:146: one snapshots listener per event inside the list; unsure
firestore.rules:96: events allow create, update, delete if isAuthenticated() with no ownership check; sure
firestore.rules:108: notifications allow create if isAuthenticated(), needed by the app but lets anyone notify anyone; unsure
storage.rules:61: event_images write only checks isAuthenticated() although the path has {userId}; sure
storage.rules:69: messages image read only checks isAuthenticated() while the comment says sender and receiver, a login-only read outside both rules; sure
firestore.rules:20: users read if true, documented as intended; no bug
firestore.rules:33: posts read if true, documented as intended; no bug
firestore.rules:52: comments read if true, documented as intended; no bug
firestore.rules:93: events read if true, documented as intended; no bug
All Firestore writes in user_service, post_service, comment_service, event_service, auth_service, message_service and notification_helper are awaited. No docs.first write found.
NOT READ IN FULL (grep only): lib/screens/notifications_page.dart, feed_page.dart, profile_page.dart, events_page.dart. NOT READ: comments_page.dart, event_details_page.dart, create_event_page.dart, edit_event_page.dart, lib/screens/user_service.dart, models, widgets, main.dart.
RESULT BEFORE TOOL: 15 sure (7 whole-collection reads or listeners, 4 sequential awaits in loops, 1 un-awaited write, 2 login-only write rules, 1 login-only read rule), 16 unsure