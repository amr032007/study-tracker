import { defineFunction } from '@aws-amplify/backend';

export const totalsByCourse = defineFunction({
  name: 'totals-by-course',
  // Put the function in the data stack to avoid a circular dependency
  // (data -> function as resolver, function -> data's DynamoDB table).
  resourceGroupName: 'data',
});
