import { Readable } from 'stream'

import { createS3Client, uploadToS3 } from '../../../lib/utils/s3'

const env = process.env

beforeEach(() => {
  process.env = { ...env }
})

afterEach(() => {
  process.env = env
})

test('Uses the given keys and region', async () => {
  const client = createS3Client({ awsAccessKey: 'key', awsSecret: 'secret', awsRegion: 'ap-southeast-2' })

  expect(await client.config.region()).toBe('ap-southeast-2')
  expect(await client.config.credentials()).toMatchObject({ accessKeyId: 'key', secretAccessKey: 'secret' })
})

test('Falls back to the credentials of the environment (Lambda role) and to us-east-1', async () => {
  process.env.AWS_ACCESS_KEY_ID = 'roleKey'
  process.env.AWS_SECRET_ACCESS_KEY = 'roleSecret'
  process.env.AWS_SESSION_TOKEN = 'roleToken'

  const client = createS3Client({})

  expect(await client.config.region()).toBe('us-east-1')
  expect(await client.config.credentials()).toMatchObject({
    accessKeyId: 'roleKey',
    secretAccessKey: 'roleSecret',
    sessionToken: 'roleToken'
  })
})

test('Uploads a stream', async () => {
  const client = createS3Client({ awsAccessKey: 'key', awsSecret: 'secret' })
  client.send = jest.fn(() => Promise.resolve({ ETag: 'x' }))

  await uploadToS3(client, { Bucket: 'bucket', Key: 'a/b.png', Body: Readable.from([Buffer.from('file')]) })

  expect(client.send).toHaveBeenCalledTimes(1)
  const { input } = client.send.mock.calls[0][0]
  expect(input).toMatchObject({ Bucket: 'bucket', Key: 'a/b.png' })
  expect(input.Body.toString()).toBe('file')
})
