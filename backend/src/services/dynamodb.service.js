
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  ScanCommand,
  PutCommand,
} from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({
  region: process.env.AWS_REGION || 'ap-south-1',
});

export const dynamoDB = DynamoDBDocumentClient.from(client);

export const TABLE_NAME =
  process.env.DYNAMODB_TABLE || 'CourseHubVideos';

export async function getAllVideos() {
  const result = await dynamoDB.send(
    new ScanCommand({ TableName: TABLE_NAME })
  );

  return result.Items || [];
}

export async function getVideoById(videoId) {
  const result = await dynamoDB.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { videoId },
    })
  );

  return result.Item || null;
}

export async function saveVideo(video) {
  await dynamoDB.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: video,
    })
  );

  return video;
}
