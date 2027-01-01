const { assertStaffAuth, unpackCallableRequest } = require("./shared");

function createAdminHandlers({
  functions,
  admin,
  cleanupAnonymousRecords,
  mergeCanonicalWithPublicCharacters
}) {
  const getAdminOverviewHandler = async (requestOrData, legacyContext) => {
    const { context } = unpackCallableRequest(requestOrData, legacyContext);
    assertStaffAuth(
      context,
      functions,
      "Authentication required to access the Administration Console."
    );

    try {
      const users = [];
      let nextPageToken;
      do {
        const listResult = await admin.auth().listUsers(1000, nextPageToken);
        listResult.users.forEach((userRecord) => {
          users.push({
            uid: userRecord.uid,
            email: userRecord.email || null,
            displayName: userRecord.displayName || null,
            photoURL: userRecord.photoURL || null,
            emailVerified: Boolean(userRecord.emailVerified),
            disabled: Boolean(userRecord.disabled),
            isAnonymous:
              !userRecord.email &&
              (!userRecord.providerData || userRecord.providerData.length === 0),
            providerIds: (userRecord.providerData || []).map((p) => p.providerId).filter(Boolean),
            createdAt: userRecord.metadata?.creationTime || null,
            lastLoginAt: userRecord.metadata?.lastSignInTime || null,
            source: "firebase-auth"
          });
        });
        nextPageToken = listResult.pageToken;
      } while (nextPageToken);

      const db = admin.firestore();
      const [vaultSnap, publicSnap, teamsSnap] = await Promise.all([
        db.collectionGroup("characters").get(),
        db.collection("public_characters").get(),
        db.collection("teams").get()
      ]);

      const sanitizeCharForTransport = (id, raw, ownerUid) => {
        const copy = { ...raw, id, ownerUid };
        if (copy.aiPortrait && copy.imageUrl && copy.aiPortrait === copy.imageUrl) {
          delete copy.aiPortrait;
        }
        return copy;
      };

      const vaultCharacters = vaultSnap.docs.map((docSnap) => {
        const parentUserDoc = docSnap.ref.parent && docSnap.ref.parent.parent;
        const ownerUid =
          (parentUserDoc && parentUserDoc.id) || docSnap.data().authorId || "unknown";
        return sanitizeCharForTransport(docSnap.id, docSnap.data(), ownerUid);
      });

      const rawPublicDocs = publicSnap.docs.map((docSnap) => ({
        ...docSnap.data(),
        id: docSnap.id
      }));
      const mergedAdminPublic = mergeCanonicalWithPublicCharacters(rawPublicDocs);
      const publicCharacters = mergedAdminPublic.map((d) =>
        sanitizeCharForTransport(d.id, d, d.authorId || "XTdG7JgItJVxETeLTGiPPT1eBpy1")
      );

      const teams = teamsSnap.docs.map((docSnap) => ({
        id: docSnap.id,
        ...docSnap.data()
      }));

      return {
        users,
        vaultCharacters,
        publicCharacters,
        teams
      };
    } catch (err) {
      console.error("Error in getAdminOverview:", err);
      throw new functions.https.HttpsError(
        "internal",
        `Failed to retrieve admin overview: ${err.message}`
      );
    }
  };

  const runAnonymousCleanupHandler = async (requestOrData, legacyContext) => {
    const { context } = unpackCallableRequest(requestOrData, legacyContext);
    assertStaffAuth(
      context,
      functions,
      "Authentication required to run anonymous record cleanup."
    );

    try {
      const summary = await cleanupAnonymousRecords(admin.firestore(), admin.auth(), {
        serverTimestamp: () => admin.firestore.FieldValue.serverTimestamp(),
        fromMillis: (ms) => admin.firestore.Timestamp.fromMillis(ms)
      });
      console.log("Manual admin anonymous record cleanup completed:", JSON.stringify(summary));
      return summary;
    } catch (err) {
      console.error("Error in runAnonymousRecordCleanup:", err);
      throw new functions.https.HttpsError(
        "internal",
        `Anonymous cleanup failed: ${err.message}`
      );
    }
  };

  const getAdminOverview = functions.https.onCall(
    { memory: "256MiB", maxInstances: 5 },
    getAdminOverviewHandler
  );
  getAdminOverview._handler = getAdminOverviewHandler;

  const scheduledAnonymousRecordCleanup = functions.scheduler.onSchedule(
    { schedule: "every 6 hours", maxInstances: 1, timeoutSeconds: 300, memory: "256MiB" },
    async () => {
      const summary = await cleanupAnonymousRecords(admin.firestore(), admin.auth(), {
        serverTimestamp: () => admin.firestore.FieldValue.serverTimestamp(),
        fromMillis: (ms) => admin.firestore.Timestamp.fromMillis(ms)
      });
      console.log("Scheduled anonymous record cleanup completed:", JSON.stringify(summary));
    }
  );

  const runAnonymousRecordCleanup = functions.https.onCall(
    { maxInstances: 2, timeoutSeconds: 300, memory: "256MiB" },
    runAnonymousCleanupHandler
  );
  runAnonymousRecordCleanup._handler = runAnonymousCleanupHandler;

  return {
    getAdminOverview,
    scheduledAnonymousRecordCleanup,
    runAnonymousRecordCleanup
  };
}

module.exports = { createAdminHandlers };
