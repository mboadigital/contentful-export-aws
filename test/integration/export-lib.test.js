import runContentfulExport from '../../dist/index'

jest.setTimeout(1000 * 60 * 10)

const spaceId = process.env.EXPORT_SPACE_ID
const managementToken = process.env.MANAGEMENT_TOKEN
const deliveryToken = process.env.DELIVERY_TOKEN
const awsAccessKey = process.env.AWS_ACCESS_KEY
const awsSecret = process.env.AWS_SECRET
const awsRegion = process.env.AWS_REGION
const awsBucket = process.env.AWS_BUCKET

test('It should export space when used as a library', () => {
  return runContentfulExport({
    spaceId,
    managementToken,
    deliveryToken,
    awsAccessKey,
    awsSecret,
    awsRegion,
    awsBucket,
    folderName: `integration-test/${Date.now()}`,
    downloadAssets: true,
    saveFile: true
  })
    .catch((multierror) => {
      const errors = multierror.errors.filter((error) => Object.hasOwn(error, 'error'))
      expect(errors).toHaveLength(0)
    })
    .then((content) => {
      expect(content).toBeTruthy()
      expect(content.contentTypes.length).toBeTruthy()
      expect(content.editorInterfaces.length).toBeTruthy()
      expect(content.entries.length).toBeTruthy()
      expect(content.assets.length).toBeTruthy()
      expect(content.locales.length).toBeTruthy()
      expect(content.webhooks.length).toBeTruthy()
      expect(content.roles.length).toBeTruthy()
    })
})
