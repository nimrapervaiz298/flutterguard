# Recall: Amorem/FlutterSocial (read before running the tool)
Rule: write each file's entries here BEFORE running report. unsure entries are not counted.
Scope: perf/Firestore (docs.first write, client-side filter, un-awaited write, independent sequential loop, unbounded read or listener). Note: old cloud_firestore API (Firestore.instance, getDocuments, document()); collections are global variables (usersRef, postsRef, ...).

lib/pages/home.dart:137: createUserInFirestore: usersRef...setData not awaited, line 151 re-reads the same doc; un-awaited write; sure
lib/pages/home.dart:91: configurePushNotifications: updateData inside getToken().then, fire-and-forget token write; unsure
lib/pages/profile.dart:139: handleUnfollowUser: get().then(delete) chain not awaited; un-awaited write; sure
lib/pages/profile.dart:150: same shape (followingRef); sure
lib/pages/profile.dart:161: same shape (activityFeedRef); sure
lib/pages/profile.dart:179: handleFollowUser: followersRef setData not awaited; sure
lib/pages/profile.dart:184: followingRef setData not awaited; sure
lib/pages/profile.dart:191: activityFeedRef setData not awaited; sure
lib/pages/profile.dart:44: getFollowing reads whole userFollowing subcollection only for .length, no limit; unsure (per-user)
lib/pages/profile.dart:54: getFollowers same shape; unsure
lib/pages/profile.dart:78: getProfilePosts reads all of one user's posts, orderBy, no limit; unsure
lib/widgets/post_widget.dart:43: handleLikePost updateData (unlike) not awaited; sure
lib/widgets/post_widget.dart:57: handleLikePost updateData (like) not awaited; sure
lib/widgets/post_widget.dart:82: addLikeToActivityFeed setData not awaited; sure
lib/widgets/post_widget.dart:101: removeLikeToActivityFeed get().then(delete) not awaited; sure
lib/widgets/post_widget.dart:175: deletePost: post delete via get().then not awaited, function async; sure
lib/widgets/post_widget.dart:187: deletePost: storage delete not awaited; sure
lib/widgets/post_widget.dart:195: deletePost: forEach doc.reference.delete() not awaited; sure
lib/widgets/post_widget.dart:206: deletePost: forEach delete of comments not awaited; sure
lib/widgets/post_widget.dart:202: deletePost reads all comments of one post, no limit; unsure
lib/pages/upload.dart:128: createPostInFirestore setData not returned, handleSubmit (150) does not await it, then changes postId (160); sure
lib/pages/comments.dart:53: addComment add() not awaited; sure
lib/pages/comments.dart:62: addComment activity feed add() not awaited; sure
lib/pages/comments.dart:34: comments StreamBuilder listens to all comments of a post, orderBy, no limit; unsure (per-post)
lib/pages/edit_profile.dart:99: updateProfileData updateData not awaited, snackbar shows "Profile updated" right after; sure
lib/pages/search.dart:22: handleSearch where(displayName >= query) on whole users collection, no limit; sure
lib/pages/timeline.dart:32: getFollowing reads whole userFollowing, no limit; unsure (per-user)
lib/pages/timeline.dart:42: getTimeline reads all timelinePosts, orderBy, no limit; unsure (per-user feed)
lib/pages/activity_feed.dart: limit(50), bounded; no bug found
lib/pages/timeline.dart:70: limit(30), bounded; no bug found
lib/pages/post_screen.dart: single doc get; no bug found
No docs.first write, no client-side filter, no await inside a loop found in the files read.
NOT READ IN FULL (grep only): create_account.dart, home.dart 1-49, profile.dart 205-346, post_widget.dart 114-172, models, widgets.
RESULT BEFORE TOOL: 21 sure (19 un-awaited writes, 1 unbounded read on a global collection, 1 write-then-read), 9 unsure