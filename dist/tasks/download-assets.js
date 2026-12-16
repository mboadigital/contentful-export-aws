"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.default = downloadAssets;
var _stream = require("stream");
var _bluebird = _interopRequireDefault(require("bluebird"));
var _figures = _interopRequireDefault(require("figures"));
var _getEntityName = require("contentful-batch-libs/dist/get-entity-name");
var _s = require("../utils/s3");
function _interopRequireDefault(e) { return e && e.__esModule ? e : { default: e }; }
async function downloadAsset(url, s3Client, {
  awsBucket,
  folderName
}) {
  // The S3 key is the asset url without protocol. contentful-import builds the same key to restore the file.
  const localFile = url.split('//').pop();

  // handle urls without protocol
  if (url.startsWith('//')) {
    url = 'https:' + url;
  }
  const response = await fetch(url);
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('error response status: ' + response.status);
  }
  await (0, _s.uploadToS3)(s3Client, {
    Bucket: awsBucket,
    Key: `${folderName}/assets/${localFile}`,
    Body: _stream.Readable.fromWeb(response.body)
  });
}
function downloadAssets(options) {
  return (ctx, task) => {
    let successCount = 0;
    let warningCount = 0;
    let errorCount = 0;
    const s3Client = (0, _s.createS3Client)(options);
    return _bluebird.default.map(ctx.data.assets, asset => {
      if (!asset.fields.file) {
        task.output = `${_figures.default.warning} asset ${(0, _getEntityName.getEntityName)(asset)} has no file(s)`;
        warningCount++;
        return;
      }
      const locales = Object.keys(asset.fields.file);
      return _bluebird.default.mapSeries(locales, locale => {
        const url = asset.fields.file[locale].url || asset.fields.file[locale].upload;
        return downloadAsset(url, s3Client, options).then(() => {
          task.output = `${_figures.default.tick} downloaded ${(0, _getEntityName.getEntityName)(asset)} (${url})`;
          successCount++;
        }).catch(error => {
          task.output = `${_figures.default.cross} error downloading ${url}: ${error.message}`;
          errorCount++;
        });
      });
    }, {
      concurrency: 6
    }).then(() => {
      ctx.assetDownloads = {
        successCount,
        warningCount,
        errorCount
      };
    });
  };
}
module.exports = exports.default;