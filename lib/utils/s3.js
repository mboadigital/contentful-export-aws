import { S3Client } from '@aws-sdk/client-s3'
import { Upload } from '@aws-sdk/lib-storage'

export function createS3Client ({ awsAccessKey, awsSecret, awsRegion }) {
  const config = { region: awsRegion || 'us-east-1' }

  // Without explicit keys, let the SDK find the credentials itself (Lambda role, env variables, profile)
  if (awsAccessKey && awsSecret) {
    config.credentials = {
      accessKeyId: awsAccessKey,
      secretAccessKey: awsSecret
    }
  }

  return new S3Client(config)
}

/**
 * Uploads a string, buffer or stream of any size (multipart when needed).
 */
export function uploadToS3 (client, { Bucket, Key, Body }) {
  return new Upload({ client, params: { Bucket, Key, Body, ContentType: 'application/octet-stream' } }).done()
}
