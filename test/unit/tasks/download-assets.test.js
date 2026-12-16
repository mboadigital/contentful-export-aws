import { text } from 'stream/consumers'

import downloadAssets from '../../../lib/tasks/download-assets'
import { uploadToS3 } from '../../../lib/utils/s3'

const uploads = {}

jest.mock('../../../lib/utils/s3', () => ({
  createS3Client: jest.fn(() => 's3Client'),
  uploadToS3: jest.fn()
}))

const asset = (id, file) => ({ sys: { id }, fields: file ? { file } : {} })
const options = { awsBucket: 'bucket', folderName: 'master/2026-12-16' }

beforeEach(() => {
  Object.keys(uploads).forEach((key) => delete uploads[key])
  uploadToS3.mockReset()
  uploadToS3.mockImplementation(async (client, { Bucket, Key, Body }) => {
    uploads[`${Bucket}/${Key}`] = await text(Body)
  })
  jest.spyOn(global, 'fetch').mockImplementation(async (url) => {
    return url.includes('does-not-exist') ? new Response('Not found page', { status: 404 }) : new Response(`content of ${url}`)
  })
})

afterEach(() => {
  global.fetch.mockRestore()
})

test('Uploads every locale of the assets and counts failed attempts', async () => {
  const task = {}
  const ctx = {
    data: {
      assets: [
        asset('existing asset', {
          'en-US': { url: '//images.ctfassets.net/space/id/hash/rocka%20nutrition.png' },
          'de-DE': { upload: 'https://images.ctfassets.net/space/id/hash/de.png' }
        }),
        asset('non-existing asset', { 'en-US': { url: '//images.ctfassets.net/does-not-exist.png' } }),
        asset('corrupt asset')
      ]
    }
  }

  await downloadAssets(options)(ctx, task)

  expect(ctx.assetDownloads).toEqual({ successCount: 2, warningCount: 1, errorCount: 1 })
  // The keys are the ones contentful-import reads; the 404 page must not be stored as the asset
  expect(uploads).toEqual({
    'bucket/master/2026-12-16/assets/images.ctfassets.net/space/id/hash/rocka%20nutrition.png': 'content of https://images.ctfassets.net/space/id/hash/rocka%20nutrition.png',
    'bucket/master/2026-12-16/assets/images.ctfassets.net/space/id/hash/de.png': 'content of https://images.ctfassets.net/space/id/hash/de.png'
  })
})

test('Counts an error when the upload or the download fails', async () => {
  uploadToS3.mockImplementationOnce(() => Promise.reject(new Error('AccessDenied')))
  global.fetch.mockImplementationOnce(() => Promise.reject(new Error('ECONNRESET')))
  const ctx = {
    data: {
      assets: [
        asset('a', { 'en-US': { url: '//images.ctfassets.net/a.png' } }),
        asset('b', { 'en-US': { url: '//images.ctfassets.net/b.png' } }),
        asset('c', { 'en-US': { url: '//images.ctfassets.net/c.png' } })
      ]
    }
  }

  await downloadAssets(options)(ctx, {})

  expect(ctx.assetDownloads).toEqual({ successCount: 1, warningCount: 0, errorCount: 2 })
})
