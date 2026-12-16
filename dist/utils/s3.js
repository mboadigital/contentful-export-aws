"use strict";

Object.defineProperty(exports, "__esModule", {
  value: true
});
exports.createS3Client = createS3Client;
exports.uploadToS3 = uploadToS3;
var _clientS = require("@aws-sdk/client-s3");
var _libStorage = require("@aws-sdk/lib-storage");
function createS3Client({
  awsAccessKey,
  awsSecret,
  awsRegion
}) {
  const config = {
    region: awsRegion || 'us-east-1'
  };

  // Without explicit keys, let the SDK find the credentials itself (Lambda role, env variables, profile)
  if (awsAccessKey && awsSecret) {
    config.credentials = {
      accessKeyId: awsAccessKey,
      secretAccessKey: awsSecret
    };
  }
  return new _clientS.S3Client(config);
}

/**
 * Uploads a string, buffer or stream of any size (multipart when needed).
 */
function uploadToS3(client, {
  Bucket,
  Key,
  Body
}) {
  return new _libStorage.Upload({
    client,
    params: {
      Bucket,
      Key,
      Body,
      ContentType: 'application/octet-stream'
    }
  }).done();
}