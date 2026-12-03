import type { Schema } from '../../data/resource';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, ScanCommand } from '@aws-sdk/lib-dynamodb';

const db = DynamoDBDocumentClient.from(new DynamoDBClient());

export const handler: Schema['totalsByCourse']['functionHandler'] = async (event) => {
  // The caller's Cognito user id. Amplify stores owner as "<sub>::<username>".
  const { sub } = event.identity as { sub: string };
  const totals: Record<string, number> = {};

  let startKey: Record<string, unknown> | undefined;
  do {
    const page = await db.send(
      new ScanCommand({
        TableName: process.env.STUDY_TABLE,
        FilterExpression: 'begins_with(#owner, :sub)',
        ExpressionAttributeNames: { '#owner': 'owner' },
        ExpressionAttributeValues: { ':sub': sub },
        ExclusiveStartKey: startKey,
      })
    );
    for (const item of page.Items ?? []) {
      totals[item.course] = (totals[item.course] ?? 0) + item.minutes;
    }
    startKey = page.LastEvaluatedKey;
  } while (startKey);

  return Object.entries(totals)
    .map(([course, minutes]) => ({ course, minutes }))
    .sort((a, b) => b.minutes - a.minutes);
};
