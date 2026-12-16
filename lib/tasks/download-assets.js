import { Readable } from 'stream'

import Promise from 'bluebird'
import figures from 'figures'

import { getEntityName } from 'contentful-batch-libs/dist/get-entity-name'

import { createS3Client, uploadToS3 } from '../utils/s3'

async function downloadAsset (url, s3Client, { awsBucket, folderName }) {
  // The S3 key is the asset url without protocol. contentful-import builds the same key to restore the file.
  const localFile = url.split('//').pop()

  // handle urls without protocol
  if (url.startsWith('//')) {
    url = 'https:' + url
  }

  const response = await fetch(url)
  if (!response.ok) {
    await response.body?.cancel()
    throw new Error('error response status: ' + response.status)
  }

  await uploadToS3(s3Client, {
    Bucket: awsBucket,
    Key: `${folderName}/assets/${localFile}`,
    Body: Readable.fromWeb(response.body)
  })
}

export default function downloadAssets (options) {
  return (ctx, task) => {
    let successCount = 0
    let warningCount = 0
    let errorCount = 0
    const s3Client = createS3Client(options)

    return Promise.map(ctx.data.assets, (asset) => {
      if (!asset.fields.file) {
        task.output = `${figures.warning} asset ${getEntityName(asset)} has no file(s)`
        warningCount++
        return
      }
      const locales = Object.keys(asset.fields.file)
      return Promise.mapSeries(locales, (locale) => {
        const url = asset.fields.file[locale].url || asset.fields.file[locale].upload
        return downloadAsset(url, s3Client, options)
          .then(() => {
            task.output = `${figures.tick} downloaded ${getEntityName(asset)} (${url})`
            successCount++
          })
          .catch((error) => {
            task.output = `${figures.cross} error downloading ${url}: ${error.message}`
            errorCount++
          })
      })
    }, {
      concurrency: 6
    })
      .then(() => {
        ctx.assetDownloads = {
          successCount,
          warningCount,
          errorCount
        }
      })
  }
}
