import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { logger } from 'firebase-functions';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import {
  CheckpointRecord,
  classifyInvalidTokens,
  findDueUnnotifiedCheckpoints,
  getZonedDateAndTime,
} from './overdueCheckpoints.js';

initializeApp();

export const checkOverdueCheckpoints = onSchedule(
  { schedule: 'every 5 minutes', timeZone: 'UTC', retryCount: 0 },
  async () => {
    const db = getFirestore();
    const messaging = getMessaging();

    const usersSnap = await db
      .collection('users')
      .where('notificationsEnabled', '==', true)
      .get();

    for (const userDoc of usersSnap.docs) {
      const userData = userDoc.data();
      const rawTokens = Array.isArray(userData.fcmTokens) ? userData.fcmTokens : [];
      const tokens = Array.from(
        new Set(
          rawTokens.filter(
            (token): token is string => typeof token === 'string' && token.trim().length > 0,
          ),
        ),
      );

      if (tokens.length === 0) {
        continue;
      }

      const timezone =
        typeof userData.timezone === 'string' && userData.timezone.trim()
          ? userData.timezone
          : 'UTC';
      const { dateStr, timeStr } = getZonedDateAndTime(new Date(), timezone);

      const [checkpointsSnap, logSnap] = await Promise.all([
        userDoc.ref.collection('checkpoints').where('active', '==', true).get(),
        userDoc.ref.collection('logs').doc(dateStr).get(),
      ]);

      const checkpoints: CheckpointRecord[] = checkpointsSnap.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          title: typeof data.title === 'string' ? data.title : '',
          timeSlotStart: typeof data.timeSlotStart === 'string' ? data.timeSlotStart : undefined,
          deadline: typeof data.deadline === 'string' ? data.deadline : undefined,
          notify: data.notify === true,
          active: data.active === true,
          order: typeof data.order === 'number' ? data.order : 0,
        };
      });

      const logData = logSnap.exists ? logSnap.data() : undefined;
      const completedMap = (logData?.completed ?? undefined) as
        | Record<string, boolean>
        | undefined;
      const notifiedMap = (logData?.notifiedCheckpoints ?? undefined) as
        | Record<string, boolean>
        | undefined;

      const dueCheckpoints = findDueUnnotifiedCheckpoints(
        checkpoints,
        completedMap,
        notifiedMap,
        timeStr,
      );

      const invalidTokens = new Set<string>();

      for (const cp of dueCheckpoints) {
        const res = await messaging.sendEachForMulticast({
          tokens,
          data: {
            title: 'Checkpoint Overdue',
            body: `${cp.title} was due at ${cp.deadline}`,
            checkpointId: cp.id,
            date: dateStr,
            deadline: cp.deadline || '',
            timeSlotStart: cp.timeSlotStart || '',
            tag: `track-overdue-${dateStr}-${cp.id}`,
            url: '/?view=today',
          },
          webpush: {
            headers: {
              Urgency: 'high',
              TTL: '3600',
            },
            fcmOptions: {
              link: '/?view=today',
            },
          },
        });

        for (const badToken of classifyInvalidTokens(tokens, res.responses)) {
          invalidTokens.add(badToken);
        }

        if (res.successCount > 0) {
          await userDoc.ref
            .collection('logs')
            .doc(dateStr)
            .set({ notifiedCheckpoints: { [cp.id]: true } }, { merge: true });
        } else {
          logger.warn('Failed to deliver overdue checkpoint notification', {
            uid: userDoc.id,
            checkpointId: cp.id,
            failureCount: res.failureCount,
          });
        }
      }

      if (invalidTokens.size > 0) {
        await userDoc.ref.update({
          fcmTokens: FieldValue.arrayRemove(...Array.from(invalidTokens)),
        });
      }
    }
  },
);
