import { type ClientSchema, a, defineData } from '@aws-amplify/backend';
import { totalsByCourse } from '../functions/totals-by-course/resource';

const schema = a.schema({
  // Each record is owned by the user who created it; other users can't see it.
  StudySession: a
    .model({
      course: a.string().required(),
      minutes: a.integer().required(),
      note: a.string(),
      date: a.date(),
      photoKey: a.string(), // S3 path of an optional photo of notes (Amplify Storage)
    })
    .authorization((allow) => [allow.owner()]),

  CourseTotal: a.customType({
    course: a.string().required(),
    minutes: a.integer().required(),
  }),

  // Totals by course, computed server-side by a Lambda function (approach b).
  totalsByCourse: a
    .query()
    .returns(a.ref('CourseTotal').array())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(totalsByCourse)),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
