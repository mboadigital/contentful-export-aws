import { resolve } from 'path'

import {
  setupLogging,
  displayErrorLog,
  writeErrorLogFile
} from 'contentful-batch-libs/dist/logging'

import downloadAssets, { downloadAssetsMock } from '../../lib/tasks/download-assets'
import getSpaceData from '../../lib/tasks/get-space-data'
import initClient from '../../lib/tasks/init-client'
import { createS3Client, uploadToS3 } from '../../lib/utils/s3'
import runContentfulExport from '../../lib/index'

jest.mock('../../lib/tasks/download-assets', () => {
  const downloadAssetsMock = jest.fn((ctx) => {
    ctx.assetDownloads = {
      successCount: 3,
      warningCount: 2,
      errorCount: 1
    }
    return Promise.resolve()
  })
  const downloadAssets = jest.fn(() => downloadAssetsMock)
  downloadAssets.downloadAssetsMock = downloadAssetsMock
  return downloadAssets
})
jest.mock('../../lib/tasks/get-space-data', () => jest.fn(() => {
  const Listr = require('listr')
  return new Listr([
    {
      title: 'mocked get full source space',
      task: (ctx) => {
        ctx.data = {
          'contentTypes': [],
          'entries': [],
          'assets': [
            {
              sys: {
                id: 'someValidAsset'
              },
              fields: {
                file: {
                  'en-US': {
                    url: '//images.contentful.com/kq9lln4hyr8s/2MTd2wBirYikEYkIIc0YSw/7aa4c06f3054996e45bb3f13964cb254/rocka-nutrition.png'
                  }
                }
              }
            },
            {
              sys: {
                id: 'someBrokenAsset'
              },
              fields: {}
            }
          ],
          'locales': []
        }
      }
    }
  ])
}))
jest.mock('../../lib/tasks/init-client', () => jest.fn())
jest.mock('contentful-batch-libs/dist/logging', () => ({
  setupLogging: jest.fn(),
  displayErrorLog: jest.fn(),
  logToTaskOutput: () => jest.fn(),
  writeErrorLogFile: jest.fn((destination, errorLog) => {
    const multiError = new Error('Errors occured')
    multiError.name = 'ContentfulMultiError'
    multiError.errors = errorLog
    throw multiError
  })
}))
jest.mock('../../lib/utils/s3', () => ({
  createS3Client: jest.fn(() => 's3Client'),
  uploadToS3: jest.fn(() => Promise.resolve())
}))
jest.spyOn(global.console, 'log')

afterEach(() => {
  initClient.mockClear()
  getSpaceData.mockClear()
  setupLogging.mockClear()
  displayErrorLog.mockClear()
  createS3Client.mockClear()
  uploadToS3.mockClear()
  writeErrorLogFile.mockClear()
  downloadAssets.mockClear()
  downloadAssetsMock.mockClear()
  global.console.log.mockClear()
})

test('Runs Contentful Export with default config', () => {
  return runContentfulExport({
    errorLogFile: 'errorlogfile',
    spaceId: 'someSpaceId',
    managementToken: 'someManagementToken'
  })
    .then(() => {
      expect(initClient.mock.calls).toHaveLength(1)
      expect(getSpaceData.mock.calls).toHaveLength(1)
      expect(setupLogging.mock.calls).toHaveLength(1)
      expect(downloadAssets.mock.calls).toHaveLength(1)
      expect(downloadAssetsMock.mock.calls).toHaveLength(0)
      expect(displayErrorLog.mock.calls).toHaveLength(1)
      expect(uploadToS3.mock.calls).toHaveLength(1)
      expect(writeErrorLogFile.mock.calls).toHaveLength(0)
      const exportedTable = global.console.log.mock.calls.find((call) => call[0].match(/Exported entities/))
      expect(exportedTable).not.toBeUndefined()
      expect(exportedTable[0]).toMatch(/Exported entities/)
      expect(exportedTable[0]).toMatch(/Content Types.+0/)
      expect(exportedTable[0]).toMatch(/Entries.+0/)
      expect(exportedTable[0]).toMatch(/Assets.+2/)
      expect(exportedTable[0]).toMatch(/Locales.+0/)
      const assetsTable = global.console.log.mock.calls.find((call) => call[0].match(/Asset file download results/))
      expect(assetsTable).toBeUndefined()
    })
})

test('Runs Contentful Export and downloads assets', () => {
  return runContentfulExport({
    errorLogFile: 'errorlogfile',
    spaceId: 'someSpaceId',
    managementToken: 'someManagementToken',
    downloadAssets: true
  })
    .then(() => {
      expect(initClient.mock.calls).toHaveLength(1)
      expect(getSpaceData.mock.calls).toHaveLength(1)
      expect(setupLogging.mock.calls).toHaveLength(1)
      expect(downloadAssets.mock.calls).toHaveLength(1)
      expect(downloadAssetsMock.mock.calls).toHaveLength(1)
      expect(displayErrorLog.mock.calls).toHaveLength(1)
      expect(uploadToS3.mock.calls).toHaveLength(1)
      expect(writeErrorLogFile.mock.calls).toHaveLength(0)
      const exportedTable = global.console.log.mock.calls.find((call) => call[0].match(/Exported entities/))
      expect(exportedTable).not.toBeUndefined()
      expect(exportedTable[0]).toMatch(/Exported entities/)
      expect(exportedTable[0]).toMatch(/Content Types.+0/)
      expect(exportedTable[0]).toMatch(/Entries.+0/)
      expect(exportedTable[0]).toMatch(/Assets.+2/)
      expect(exportedTable[0]).toMatch(/Locales.+0/)
      const assetsTable = global.console.log.mock.calls.find((call) => call[0].match(/Asset file download results/))
      expect(assetsTable).not.toBeUndefined()
      expect(assetsTable[0]).toMatch(/Asset file download results/)
      expect(assetsTable[0]).toMatch(/Successful.+3/)
      expect(assetsTable[0]).toMatch(/Warnings.+2/)
      expect(assetsTable[0]).toMatch(/Errors.+1/)
    })
})

test('Creates a valid and correct opts object', () => {
  const errorLogFile = 'errorlogfile'
  const exampleConfig = require('../../example-config.json')

  return runContentfulExport({
    errorLogFile,
    config: resolve(__dirname, '..', '..', 'example-config.json')
  })
    .then(() => {
      expect(initClient.mock.calls[0][0].skipContentModel).toBeFalsy()
      expect(initClient.mock.calls[0][0].errorLogFile).toBe(resolve(process.cwd(), errorLogFile))
      expect(initClient.mock.calls[0][0].spaceId).toBe(exampleConfig.spaceId)
      expect(initClient.mock.calls).toHaveLength(1)
      expect(getSpaceData.mock.calls).toHaveLength(1)
      expect(setupLogging.mock.calls).toHaveLength(1)
      expect(downloadAssets.mock.calls).toHaveLength(1)
      expect(downloadAssetsMock.mock.calls).toHaveLength(0)
      expect(displayErrorLog.mock.calls).toHaveLength(1)
      expect(uploadToS3.mock.calls).toHaveLength(1)
      expect(writeErrorLogFile.mock.calls).toHaveLength(0)
      const exportedTable = global.console.log.mock.calls.find((call) => call[0].match(/Exported entities/))
      expect(exportedTable).not.toBeUndefined()
      expect(exportedTable[0]).toMatch(/Exported entities/)
      expect(exportedTable[0]).toMatch(/Content Types.+0/)
      expect(exportedTable[0]).toMatch(/Entries.+0/)
      expect(exportedTable[0]).toMatch(/Assets.+2/)
      expect(exportedTable[0]).toMatch(/Locales.+0/)
    })
})

test('Uploads the export as JSON to the given bucket and folder', async () => {
  const data = await runContentfulExport({
    spaceId: 'someSpaceId',
    managementToken: 'someManagementToken',
    awsBucket: 'someBucket',
    folderName: 'master/2026-12-16'
  })

  const [client, { Bucket, Key, Body }] = uploadToS3.mock.calls[0]
  expect(client).toBe('s3Client')
  expect(Bucket).toBe('someBucket')
  expect(Key).toBe('master/2026-12-16/export.json')
  expect(JSON.parse(Body)).toEqual(data)
})

test('Creates a CDA client only when a delivery token is given', async () => {
  await runContentfulExport({
    spaceId: 'someSpaceId',
    managementToken: 'someManagementToken',
    deliveryToken: 'someDeliveryToken'
  })

  expect(initClient.mock.calls).toHaveLength(2)
  expect(initClient.mock.calls[1][1]).toBe(true)
})

test('Does not upload anything when saveFile is off', async () => {
  await runContentfulExport({
    spaceId: 'someSpaceId',
    managementToken: 'someManagementToken',
    saveFile: false
  })

  expect(uploadToS3.mock.calls).toHaveLength(0)
})

test('Fails when the upload to S3 fails', async () => {
  uploadToS3.mockImplementationOnce(() => Promise.reject(new Error('AccessDenied')))

  await expect(runContentfulExport({
    errorLogFile: 'errorlogfile',
    spaceId: 'someSpaceId',
    managementToken: 'someManagementToken'
  })).rejects.toThrow('Errors occured')
  expect(writeErrorLogFile.mock.calls[0][1][0].error.message).toBe('AccessDenied')
})

test('Run Contentful export fails due to rejection', () => {
  const rejectError = new Error()
  rejectError.request = { uri: 'erroruri' }
  getSpaceData.mockImplementation(() => Promise.reject(rejectError))

  return runContentfulExport({
    errorLogFile: 'errorlogfile',
    spaceId: 'someSpaceId',
    managementToken: 'someManagementToken'
  })
    .then(() => {
      throw new Error('should not resolve')
    })
    .catch(() => {
      expect(initClient.mock.calls).toHaveLength(1)
      expect(getSpaceData.mock.calls).toHaveLength(1)
      expect(setupLogging.mock.calls).toHaveLength(1)
      expect(downloadAssets.mock.calls).toHaveLength(1)
      expect(downloadAssetsMock.mock.calls).toHaveLength(0)
      expect(displayErrorLog.mock.calls).toHaveLength(1)
      expect(uploadToS3.mock.calls).toHaveLength(0)
      expect(writeErrorLogFile.mock.calls).toHaveLength(1)
    })
})
