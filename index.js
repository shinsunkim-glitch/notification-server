const express = require('express');
const admin = require('firebase-admin');
const app = express();

app.use(express.json());

// Firebase Admin 초기화
const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

// Firestore 메시지 감지 → FCM 발송
db.collectionGroup('messages').onSnapshot(async (snapshot) => {
  for (const change of snapshot.docChanges()) {
    if (change.type !== 'added') continue;

    const msg = change.doc.data();
    const roomKey = change.doc.ref.parent.parent.id;
    const senderName = msg.sender;

    // FCM 토큰 불러오기
    const tokensSnapshot = await db.collection('fcm_tokens').get();

    for (const tokenDoc of tokensSnapshot.docs) {
      // 발신자 본인에게는 알람 안 보냄
      if (tokenDoc.id === senderName) continue;

      const token = tokenDoc.data().token;
      if (!token) continue;

      try {
        await admin.messaging().send({
          token,
          notification: {
            title: `들엔봄 💬`,
            body: msg.text || '사진을 보냈어요',
          },
          webpush: {
            notification: {
              icon: '/icons/Icon-192.png',
            },
          },
        });
      } catch (e) {
        console.log('FCM 발송 실패:', e.message);
      }
    }
  }
});

app.get('/', (req, res) => res.send('들엔봄 알림 서버 작동 중'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`서버 실행 중: ${PORT}`));
