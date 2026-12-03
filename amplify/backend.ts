import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';
import { totalsByCourse } from './functions/totals-by-course/resource';

const backend = defineBackend({
  auth,
  data,
  storage,
  totalsByCourse,
});

// Let the totals Lambda read the StudySession table and tell it the table name.
const table = backend.data.resources.tables['StudySession'];
table.grantReadData(backend.totalsByCourse.resources.lambda);
backend.totalsByCourse.addEnvironment('STUDY_TABLE', table.tableName);
