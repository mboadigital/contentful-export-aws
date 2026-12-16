# contentful-export-aws

This is a fork of the Contentful Export Tool to write the Contentful backup to AWS S3 instead of a local file system.

Requires Node.js 22 or later.

## Installation

Install a tagged version, so that a change on `master` never reaches a backup by itself:

```sh
npm install "contentful-export@git+https://github.com/mboadigital/contentful-export-aws.git#v8.0.0"
```

Use `v8.0.0` or later. The tags up to `v7.7.0` were inherited from the original project and do not write to S3.

## Usage

```js
const contentfulExport = require('contentful-export')

const options = {
  spaceId: '<space_id>',
  environmentId: 'master',
  managementToken: '<content_management_api_key>',
  deliveryToken: '<content_delivery_api_key>',
  awsAccessKey: '<aws_access_key>',
  awsSecret: '<aws_secret>',
  awsRegion: 'ap-southeast-2',
  awsBucket: '<aws_bucket>',
  folderName: 'master/2026-12-16',
  downloadAssets: true
}

await contentfulExport(options)
```

| Option | Description |
|---|---|
| `deliveryToken` | Required to export entries. Published content is read from the Delivery API, so an entry with unpublished changes is saved in its published version. Drafts and archived content come from the Management API and are always included. |
| `awsAccessKey`, `awsSecret` | AWS keys. Without them, the AWS SDK uses its default credentials (Lambda role, environment variables, profile). |
| `awsRegion` | Region of the bucket. Default: `us-east-1`. |
| `awsBucket` | Destination bucket. |
| `folderName` | Destination folder in the bucket. Default: the current date. |

The export writes:

- `<folderName>/export.json`: all the data
- `<folderName>/assets/<asset url without protocol>`: the asset files, with `downloadAssets: true`

An asset that cannot be downloaded is counted in the "Errors" line of the summary. It does not stop the export.

## Development

```sh
npm test                   # lint, build and unit tests
npm run test:integration   # real export, needs EXPORT_SPACE_ID, MANAGEMENT_TOKEN, DELIVERY_TOKEN and AWS_* in .env
```

`dist/` is committed because the package is installed from git: run `npm run build` before committing a change in `lib/`.

# Contentful export tool (Original README)



[Contentful](https://www.contentful.com) provides a content infrastructure for digital teams to power content in websites, apps, and devices. Unlike a CMS, Contentful was built to integrate with the modern software stack. It offers a central hub for structured content, powerful management and delivery APIs, and a customizable web app that enable developers and content creators to ship digital products faster.

This is a library that help you backup your Content Model, Content and Assets or move them to a new Contentful space. _It will support Roles & Permissions in a future version._

To import your exported data, please refer to the [contentful-import](https://github.com/contentful/contentful-import) repository.

## :exclamation: Usage as CLI
> We moved the CLI version of this tool into our [Contentful CLI](https://github.com/contentful/contentful-cli). This allows our users to use and install only one single CLI tool to get the full Contentful experience.
>
> Please have a look at the [Contentful CLI export command documentation](https://github.com/contentful/contentful-cli/tree/master/docs/space/export) to learn more about how to use this as command line tool.


## :cloud: Installation

```bash
npm install contentful-export
```

## :hand: Usage

```javascript
const contentfulExport = require('contentful-export')

const options = {
  spaceId: '<space_id>',
  managementToken: '<content_management_api_key>',
  ...
}

contentfulExport(options)
  .then((result) => {
    console.log('Your space data:', result)
  })
  .catch((err) => {
    console.log('Oh no! Some errors occurred!', err)
  })
```

### Querying

To scope your export, you are able to pass query parameters. All search parameters of our API are supported as documented in our [API documentation](https://www.contentful.com/developers/docs/references/content-delivery-api/#/reference/search-parameters).

```javascript
const contentfulExport = require('contentful-export')

const options = {
  spaceId: '<space_id>',
  managementToken: '<content_management_api_key>',
  queryEntries: 'content_type=<content_type_id>'
}

contentfulExport(options)
...
```

The Export tool also support multiple inline queries.

```javascript
const contentfulExport = require('contentful-export')

const options = {
  spaceId: '<space_id>',
  managementToken: '<content_management_api_key>',
  queryEntries: [
    'content_type=<content_type_id>',
    'sys.id=<entry_id>'
  ]
}

contentfulExport(options)
...
```

`queryAssets` uses the same syntax as `queryEntries`

### Export an environment

```javascript
const contentfulExport = require('contentful-export')

const options = {
  spaceId: '<space_id>',
  managementToken: '<content_management_api_key>',
  environmentId: '<environment_id>'
}

contentfulExport(options)
...
```

## :gear: Configuration options

### Basics

#### `spaceId` [string] [required]
ID of the space with source data

#### `environmentId` [string] [default: 'master']
ID of the environment in the source space

#### `managementToken` [string] [required]
Contentful management API token for the space to be exported

### Output

#### `exportDir` [string] [default: current process working directory]
Defines the path for storing the export JSON file

#### `saveFile` [boolean] [default: true]
Save the export as a JSON file

#### `contentFile` [string]
The filename for the exported data

### Filtering

#### `includeDrafts` [boolean] [default: false]
Include drafts in the exported entries

#### `includeArchived` [boolean] [default: false]
Include archived entries in the exported entries

#### `skipContentModel` [boolean] [default: false]
Skip exporting content models

#### `skipContent` [boolean] [default: false]
Skip exporting assets and entries

#### `skipRoles` [boolean] [default: false]
Skip exporting roles and permissions

#### `skipWebhooks` [boolean] [default: false]
Skip exporting webhooks

#### `contentOnly` [boolean] [default: false]
Only export entries and assets

#### `queryEntries` [array]
Only export entries that match these queries

#### `queryAssets` [array]
Only export assets that match these queries

#### `downloadAssets` [boolean]
Download actual asset files

### Connection

#### `host` [string] [default: 'api.contentful.com']
The Management API host

#### `proxy` [string]
Proxy configuration in HTTP auth format: `host:port` or `user:password@host:port`

#### `rawProxy` [boolean]
Pass proxy config to Axios instead of creating a custom httpsAgent

#### `maxAllowedLimit` [number] [default: 1000]
The number of items per page per request

### Other

#### `errorLogFile` [string]
Full path to the error log file

#### `useVerboseRenderer` [boolean] [default: false]
Display progress in new lines instead of displaying a busy spinner and the status in the same line. Useful for CI.

## :rescue_worker_helmet: Troubleshooting

*  Unable to connect to Contentful through your proxy? Try to set the `rawProxy` option to `true`.

```javascript
contentfulExport({
  proxy: 'https://cat:dog@example.com:1234',
  rawProxy: true,
  ...
})
```

## :card_file_box: Exported data structure

This is an overview of the exported data:

```json
{
  "contentTypes": [],
  "entries": [],
  "assets": [],
  "locales": [],
  "webhooks": [],
  "roles": [],
  "editorInterfaces": []
}
```

## :warning: Limitations

- This tool currently does **not** support the export of space memberships.
- Exported webhooks with credentials will be exported as normal webhooks. Credentials should be added manually afterwards.
- If you have custom UI extensions, you need to reinstall them manually in the new space.

## :memo: Changelog

Read the [releases](https://github.com/contentful/contentful-export/releases) page for more information.

## :scroll: License

This project is licensed under MIT license

[1]: https://www.contentful.com
