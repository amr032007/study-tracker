import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
  name: 'studyTrackerPhotos',
  access: (allow) => ({
    // {entity_id} is the signed-in user's Cognito identity ID,
    // so each user can only read/write/delete their own folder.
    'note-photos/{entity_id}/*': [allow.entity('identity').to(['read', 'write', 'delete'])],
  }),
});
